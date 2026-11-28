import { useEffect, useState } from 'react';
import {
  FiDownload,
  FiInfo,
  FiPrinter,
  FiRefreshCw,
  FiSliders,
  FiTrendingUp,
} from 'react-icons/fi';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Cell,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { getReportData } from '../services/reportService';

// Static UI - DB không lưu: English room names, room descriptions, and chart colors.
const ROOM_PRESENTATION = {
  A: {
    englishName: 'Standard',
    englishDescription: 'Standard Room',
    amenity: 'Tiện ích tiêu chuẩn',
    color: '#0D8BEA',
  },
  B: {
    englishName: 'Deluxe',
    englishDescription: 'Deluxe Room',
    amenity: 'Ban công view phố',
    color: '#FFC542',
  },
  C: {
    englishName: 'VIP Suite',
    englishDescription: 'VIP Executive Suite',
    amenity: 'Dịch vụ phòng 24/7',
    color: '#2E8B57',
  },
};

// Static UI - DB không lưu: historical occupancy percentages shown on the chart.
const OCCUPANCY_RATES = [60, 70, 82, 75, 42];
// Static UI - DB không lưu: sample growth insight retained from the original design.
const GROWTH_NOTE =
  'Tốc độ tăng trưởng thu đạt đỉnh điểm vào Tuần 3 (+25.5%) nhờ hội nghị du lịch thương vụ.';

const EMPTY_REPORT = {
  roomRevenue: 0,
  serviceRevenue: 0,
  discountTotal: 0,
  totalRevenue: 0,
  invoiceCount: 0,
  discountAppliedCount: 0,
  weeklyBreakdown: [],
  roomTypeBreakdown: [],
};

const toNumber = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
};

const formatMoney = (value) =>
  `${new Intl.NumberFormat('vi-VN').format(Math.abs(toNumber(value)))} đ`;

const formatTableMoney = (value) =>
  `${toNumber(value) < 0 ? '- ' : ''}${formatMoney(value)}`;

const formatPercent = (value) => `${toNumber(value).toFixed(1)}%`;
const formatDateLabel = (value) =>
  value ? `${value.slice(8, 10)}/${value.slice(5, 7)}/${value.slice(0, 4)}` : '';

const formatCompactCurrency = (value) => {
  const amount = toNumber(value);
  const absoluteAmount = Math.abs(amount);
  if (absoluteAmount >= 1000000) {
    return `${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 }).format(amount / 1000000)} tr`;
  }
  if (absoluteAmount >= 1000) {
    return `${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 }).format(amount / 1000)} k`;
  }
  return new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 }).format(amount);
};

const getAxisMaximum = (maximum) => {
  if (!Number.isFinite(maximum) || maximum <= 0) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(maximum));
  const fraction = maximum / magnitude;
  const niceFraction = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 5 ? 5 : 10;
  return niceFraction * magnitude;
};

function KpiCard({ label, value, detail, color }) {
  return (
    <article className="flex h-34 min-w-0 flex-col gap-2 rounded-xl border border-[#DCECF8] bg-white p-4.25 shadow-[0_1px_1px_rgba(0,0,0,0.05)]">
      <h2 className={`truncate text-sm font-bold ${color}`}>{label}</h2>
      <div className="pt-2">
        <p className={`whitespace-nowrap text-xl font-bold ${color}`}>{value}</p>
        {detail && <p className="mt-1 text-xs text-[#526575]">{detail}</p>}
      </div>
    </article>
  );
}

function ChartTooltip({ active, payload, label }) {
  const visiblePayload = payload?.filter(
    (item) => item.dataKey !== 'rate' || Number.isFinite(Number(item.value)),
  );
  if (!active || !visiblePayload?.length) return null;

  return (
    <div className="rounded-lg border border-[#DCECF8] bg-white p-3 text-xs shadow-lg">
      <p className="mb-1 font-bold text-[#075A9C]">{label}</p>
      {visiblePayload.map((item) => (
        <p key={item.dataKey} style={{ color: item.color }}>
          {item.name}: {item.dataKey === 'rate' ? `${item.value}%` : formatMoney(item.value)}
        </p>
      ))}
    </div>
  );
}

function RoomMixChart({ roomTypes }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <PieChart>
        <Pie
          data={roomTypes}
          dataKey="share"
          nameKey="name"
          cx="50%"
          cy="50%"
          innerRadius={48}
          outerRadius={68}
          paddingAngle={1}
          stroke="none"
        >
          {roomTypes.map((room) => (
            <Cell key={room.roomTypeId} fill={room.color} />
          ))}
        </Pie>
        <Tooltip formatter={(value) => [`${value}%`, 'Tỷ trọng']} />
      </PieChart>
    </ResponsiveContainer>
  );
}

function ReportPage() {
  const [fromDate, setFromDate] = useState('2026-10-01');
  const [toDate, setToDate] = useState('2026-10-31');
  const [reportData, setReportData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedYear, selectedMonth, selectedDay] = fromDate.split('-').map(Number);
  const [endYear, endMonth, endDay] = toDate.split('-').map(Number);
  const lastDayOfMonth = new Date(selectedYear, selectedMonth, 0).getDate();
  const isFullMonth =
    selectedDay === 1 &&
    selectedYear === endYear &&
    selectedMonth === endMonth &&
    endDay === lastDayOfMonth;
  const displayPeriod = isFullMonth
    ? `Tháng ${String(selectedMonth).padStart(2, '0')}/${selectedYear}`
    : `${formatDateLabel(fromDate)} – ${formatDateLabel(toDate)}`;
  const filterError = !fromDate || !toDate
    ? 'Vui lòng chọn đầy đủ khoảng ngày báo cáo.'
    : fromDate > toDate
      ? 'Từ ngày không được sau đến ngày.'
      : '';

  useEffect(() => {
    if (filterError) return undefined;

    const filters = isFullMonth
      ? { month: selectedMonth, year: selectedYear }
      : { from: fromDate, to: toDate };
    let active = true;

    Promise.resolve()
      .then(() => {
        if (!active) return null;
        setLoading(true);
        setError('');
        setReportData(null);
        return getReportData(filters);
      })
      .then((data) => {
        if (!active || !data) return;
        setReportData({
          ...EMPTY_REPORT,
          ...data,
          weeklyBreakdown: Array.isArray(data?.weeklyBreakdown)
            ? data.weeklyBreakdown
            : [],
          roomTypeBreakdown: Array.isArray(data?.roomTypeBreakdown)
            ? data.roomTypeBreakdown
            : [],
          serviceBreakdown: Array.isArray(data?.serviceBreakdown)
            ? data.serviceBreakdown
            : [],
          cancellationStats: data?.cancellationStats || {
            totalBookings: 0,
            cancelledBookings: 0,
            cancellationRate: 0,
          },
        });
      })
      .catch((requestError) => {
        if (active) {
          setReportData(null);
          setError(requestError.message || 'Không thể tải dữ liệu báo cáo.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [filterError, fromDate, isFullMonth, selectedMonth, selectedYear, toDate]);

  const visibleError = filterError || error;
  const data = filterError || error ? EMPTY_REPORT : reportData || EMPTY_REPORT;
  const roomTypes = data.roomTypeBreakdown.map((room) => {
    const presentation =
      ROOM_PRESENTATION[String(room.roomTypeId)] || {
        englishName: '',
        englishDescription: '',
        amenity: '',
        color: '#0D8BEA',
      };
    const rate = toNumber(room.basePrice);
    const rateLabel = `${formatMoney(rate)}/đêm`;
    return {
      ...room,
      name: `${room.typeName}${presentation.englishName ? ` (${presentation.englishName})` : ''}`,
      description: `${room.typeName}${presentation.englishDescription ? ` (${presentation.englishDescription})` : ''}`,
      rate,
      rateLabel,
      revenue: toNumber(room.revenue),
      share: toNumber(room.sharePercent),
      color: presentation.color,
      detail: presentation.amenity
        ? `Đơn giá định mức: ${rateLabel} • ${presentation.amenity}`
        : `Đơn giá định mức: ${rateLabel}`,
    };
  });
  const weeklyData = data.weeklyBreakdown.map((week, index) => ({
    name: week.label,
    room: toNumber(week.roomRevenue),
    service: toNumber(week.serviceRevenue),
    rate: OCCUPANCY_RATES[index],
  }));
  const axisMaximum = getAxisMaximum(
    Math.max(
      0,
      ...weeklyData.map((week) => week.room + week.service),
    ),
  );
  const topRoomType = roomTypes.reduce(
    (top, room) => (room.revenue > (top?.revenue || 0) ? room : top),
    null,
  );
  const hasRoomRevenue = Boolean(topRoomType && topRoomType.revenue > 0);
  const totalShare = (amount) =>
    toNumber(data.totalRevenue) > 0
      ? (toNumber(amount) / toNumber(data.totalRevenue)) * 100
      : 0;

  const resetFilters = () => {
    setFromDate('2026-10-01');
    setToDate('2026-10-31');
  };

  const exportCsv = () => {
    const rows = [
      ['#', 'Loại phòng & đơn giá quy chuẩn', 'Doanh thu (VND)', 'Tỷ lệ (%)', 'Số đêm'],
      ...roomTypes.map((room, index) => [
        index + 1,
        `${room.description} - ${room.detail}`,
        room.revenue,
        `${totalShare(room.revenue).toFixed(1)}%`,
        toNumber(room.roomNights),
      ]),
      [
        roomTypes.length + 1,
        'Doanh thu dịch vụ',
        toNumber(data.serviceRevenue),
        `${totalShare(data.serviceRevenue).toFixed(1)}%`,
        '',
      ],
      [
        roomTypes.length + 2,
        'Trừ chiết khấu khuyến mãi',
        -toNumber(data.discountTotal),
        `${totalShare(-toNumber(data.discountTotal)).toFixed(1)}%`,
        '',
      ],
      ['', 'TỔNG CỘNG DOANH THU THỰC NHẬN', toNumber(data.totalRevenue), '100%', ''],
    ];
    const csv = rows
      .map((row) =>
        row
          .map((value) => `"${String(value).replaceAll('"', '""')}"`)
          .join(','),
      )
      .join('\r\n');
    const blob = new Blob([`\uFEFF${csv}`], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `bao-cao-doanh-thu-${displayPeriod.replaceAll('/', '-')}.csv`;
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  // Static UI - DB không lưu: retained growth note and financial-reconciliation copy.
  return (
    <div className="-mt-2 flex w-full min-w-0 flex-col gap-4">
      <section
        aria-label="Bộ lọc báo cáo"
        className="flex min-h-18.5 flex-col gap-3 rounded-xl border border-[#DCECF8] bg-white p-4 sm:flex-row sm:items-center sm:justify-between sm:p-4"
      >
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <div className="flex h-10 items-center gap-2 rounded-lg border border-[#DCECF8] bg-white px-3 text-sm text-[#526575]">
            <FiSliders aria-hidden="true" className="h-3.5 w-3.5" />
            <span className="whitespace-nowrap">Kỳ báo cáo:</span>
            <span aria-live="polite" className="whitespace-nowrap font-bold text-[#1E293B]">
              {displayPeriod}
            </span>
          </div>

          <label className="flex h-10 w-52 items-center justify-between gap-2 rounded-lg border border-[#DCECF8] px-3 text-sm text-[#526575]">
            <span>Từ:</span>
            <input
              aria-label="Từ ngày"
              type="date"
              value={fromDate}
              onChange={(event) => setFromDate(event.target.value)}
              className="min-w-0 flex-1 bg-transparent outline-none"
            />
          </label>

          <label className="flex h-10 w-52 items-center justify-between gap-2 rounded-lg border border-[#DCECF8] px-3 text-sm text-[#526575]">
            <span>Đến:</span>
            <input
              aria-label="Đến ngày"
              type="date"
              value={toDate}
              onChange={(event) => setToDate(event.target.value)}
              className="min-w-0 flex-1 bg-transparent outline-none"
            />
          </label>

          <button
            type="button"
            aria-label="Làm mới bộ lọc"
            onClick={resetFilters}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#DCECF8] text-[#526575] transition-colors hover:bg-[#F7FBFF] focus-visible:outline-2 focus-visible:outline-[#0D8BEA]"
          >
            <FiRefreshCw aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>

        <div className="flex shrink-0 items-center justify-end gap-3">
          <button
            type="button"
            onClick={exportCsv}
            disabled={loading || Boolean(visibleError) || !reportData}
            className="flex h-10 items-center justify-center gap-2 rounded-lg border border-[#DCECF8] bg-[#F7FBFF] px-4 text-sm font-bold text-[#0D8BEA] transition-colors hover:bg-[#E8F5FF] focus-visible:outline-2 focus-visible:outline-[#0D8BEA] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <FiDownload aria-hidden="true" className="h-4 w-4" />
            Xuất Excel
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="flex h-10 items-center justify-center gap-2 rounded-lg bg-[#0D8BEA] px-4 text-sm font-bold text-white shadow-[0_1px_1px_rgba(0,0,0,0.05)] transition-colors hover:bg-[#075A9C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D8BEA]"
          >
            <FiPrinter aria-hidden="true" className="h-4 w-4" />
            In báo cáo
          </button>
        </div>
      </section>

      {loading && !filterError && !error && (
        <p role="status" className="text-sm text-[#526575]">
          Đang tải báo cáo...
        </p>
      )}
      {visibleError && (
        <p role="alert" className="rounded-lg border border-[#F3C6C4] bg-white p-3 text-sm text-[#D9534F]">
          {visibleError}
        </p>
      )}
      {!loading && !visibleError && reportData && toNumber(data.invoiceCount) === 0 && (
        <p role="status" className="rounded-lg border border-[#DCECF8] bg-white p-3 text-sm text-[#526575]">
          Không có hóa đơn đã thanh toán trong kỳ này. Các chỉ số doanh thu đang bằng 0.
        </p>
      )}

      <section aria-label="Tổng quan doanh thu" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="TỔNG DOANH THU"
          value={formatMoney(data.totalRevenue)}
          detail={`Đã trừ chiết khấu • ${toNumber(data.invoiceCount)} hóa đơn`}
          color="text-[#075A9C]"
        />
        <KpiCard
          label="DOANH THU PHÒNG"
          value={formatMoney(data.roomRevenue)}
          detail={`Chiếm ${formatPercent(data.totalRevenue > 0 ? (toNumber(data.roomRevenue) / toNumber(data.totalRevenue)) * 100 : 0)} tổng thu`}
          color="text-[#0D8BEA]"
        />
        <KpiCard
          label="DỊCH VỤ & PHỤ THU"
          value={formatMoney(data.serviceRevenue)}
          detail={`Chiếm ${formatPercent(data.totalRevenue > 0 ? (toNumber(data.serviceRevenue) / toNumber(data.totalRevenue)) * 100 : 0)} tổng thu`}
          color="text-[#2E8B57]"
        />
        <KpiCard
          label="TỔNG CHIẾT KHẤU"
          value={formatTableMoney(-toNumber(data.discountTotal))}
          detail={`${toNumber(data.discountAppliedCount)} hóa đơn áp dụng`}
          color="text-[#D9534F]"
        />
      </section>

      <section
        aria-label="Biểu đồ doanh thu"
        className="grid grid-cols-1 gap-3 lg:grid-cols-[2fr_1fr]"
      >
        <article className="flex min-h-99.25 flex-col rounded-xl border border-[#DCECF8] bg-white p-5 shadow-[0_1px_1px_rgba(0,0,0,0.05)]">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[#075A9C]">
                Xu hướng doanh thu {isFullMonth
                  ? `tháng ${String(selectedMonth).padStart(2, '0')}/${selectedYear}`
                  : `kỳ ${displayPeriod}`}
              </h2>
              <p className="text-xs text-[#526575]">
                Biểu đồ đối soát doanh thu tiền phòng và dịch vụ theo từng tuần
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-xs text-[#526575]">
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span className="h-2.5 w-2.5 rounded-full bg-[#0D8BEA]" />
                Tiền phòng
              </span>
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span className="h-2.5 w-2.5 rounded-full bg-[#FFC542]" />
                Dịch vụ phát sinh
              </span>
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span className="h-0.5 w-4 bg-[#075A9C]" />
                Tỷ lệ lấp đầy
              </span>
            </div>
          </div>

          <div className="mt-4 min-h-55 flex-1">
            <ResponsiveContainer width="100%" height="100%" minHeight={220}>
              <ComposedChart
                data={weeklyData}
                margin={{ top: 4, right: 4, left: -14, bottom: 0 }}
              >
                <CartesianGrid stroke="#DEE8FF" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: '#526575', fontSize: 10 }}
                  tickLine={false}
                  axisLine={false}
                  interval={0}
                />
                <YAxis
                  yAxisId="revenue"
                  domain={[0, axisMaximum]}
                  tickCount={5}
                  tickFormatter={formatCompactCurrency}
                  tick={{ fill: '#707884', fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  width={48}
                />
                <YAxis
                  yAxisId="rate"
                  orientation="right"
                  domain={[0, 100]}
                  hide
                />
                <Tooltip content={<ChartTooltip />} />
                <Bar
                  yAxisId="revenue"
                  dataKey="room"
                  name="Tiền phòng"
                  stackId="revenue"
                  fill="#0D8BEA"
                  radius={[0, 0, 0, 0]}
                />
                <Bar
                  yAxisId="revenue"
                  dataKey="service"
                  name="Dịch vụ phát sinh"
                  stackId="revenue"
                  fill="#FFC542"
                  radius={[5, 5, 0, 0]}
                />
                <Line
                  yAxisId="rate"
                  dataKey="rate"
                  name="Tỷ lệ lấp đầy"
                  type="monotone"
                  stroke="#075A9C"
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 4 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#E8F5FF] pt-3 text-xs text-[#64748B]">
            <p className="flex items-center gap-1.5">
              <FiTrendingUp aria-hidden="true" className="h-3.5 w-3.5 text-[#2E8B57]" />
              {GROWTH_NOTE}
            </p>
            <span className="whitespace-nowrap">Đơn vị: VNĐ</span>
          </div>
        </article>

        <article className="flex min-h-99.25 flex-col rounded-xl border border-[#DCECF8] bg-white p-5 shadow-[0_1px_1px_rgba(0,0,0,0.05)]">
          <h2 className="text-lg font-bold text-[#075A9C]">
            Tỷ trọng theo loại phòng
          </h2>
          <p className="text-xs text-[#526575]">
            Phân bổ nguồn thu theo các phân hạng phòng
          </p>

          <div className="relative mx-auto mt-1 h-37.5 w-full max-w-65">
          <RoomMixChart roomTypes={roomTypes} />
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="flex flex-col items-center">
              <span className="whitespace-nowrap text-[10px] font-semibold text-[#526575]">
                {hasRoomRevenue ? topRoomType.typeName : 'DOANH THU'}
              </span>
              <span className="whitespace-nowrap text-lg font-bold text-[#075A9C]">
                {formatPercent(hasRoomRevenue ? topRoomType.share : 0)}
              </span>
            </div>
          </div>
          </div>

          <ul className="mt-auto flex flex-col divide-y divide-[#E8F5FF]">
            {roomTypes.map((room) => (
              <li
                key={room.roomTypeId}
                className="flex items-center justify-between gap-2 py-2"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="h-3.5 w-3.5 shrink-0 rounded-full"
                    style={{ backgroundColor: room.color }}
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-[#075A9C]">
                      {room.name}
                    </p>
                    <p className="text-[10px] text-[#64748B]">
                      {room.rateLabel}
                    </p>
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-xs font-bold text-[#075A9C]">
                    {formatCompactCurrency(room.revenue)}
                  </p>
                  <p className="text-[10px] text-[#64748B]">
                    {formatPercent(room.share)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </article>
      </section>

      <section className="overflow-hidden rounded-xl border border-[#DCECF8] bg-white">
        <div className="flex h-14.25 shrink-0 items-center justify-between gap-3 border-b border-[#DCECF8] px-4 py-3">
          <h2 className="text-lg font-bold text-[#075A9C]">
            Báo cáo doanh thu theo Loại phòng
          </h2>
          <span className="hidden items-center gap-1.5 rounded-md bg-[#F7FBFF] px-2 py-1 text-[10px] text-[#64748B] sm:inline-flex">
            <FiInfo aria-hidden="true" className="h-3 w-3 text-[#0D8BEA]" />
            Dữ liệu đối soát tài chính
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-225 table-fixed border-collapse text-sm text-[#526575]">
            <colgroup>
              <col className="w-[5.3%]" />
              <col className="w-[45.3%]" />
              <col className="w-[24.7%]" />
              <col className="w-[24.7%]" />
            </colgroup>
            <thead className="border-b-2 border-[#DCECF8] bg-[#F8FAFC]">
              <tr className="h-12">
                <th className="px-3 text-center text-sm font-bold whitespace-nowrap text-[#526575]">
                  #
                </th>
                <th className="px-3 text-left text-sm font-bold whitespace-nowrap text-[#526575]">
                  LOẠI PHÒNG &amp; ĐƠN GIÁ QUY CHUẨN
                </th>
                <th className="px-3 text-right text-sm font-bold whitespace-nowrap text-[#526575]">
                  DOANH THU
                </th>
                <th className="px-3 text-center text-sm font-bold whitespace-nowrap text-[#526575]">
                  TỶ LỆ (%)
                </th>
              </tr>
            </thead>
            <tbody className="text-sm text-[#526575]">
              {roomTypes.map((room, index) => (
                <tr
                  key={room.roomTypeId}
                  className="h-12 border-b border-[#E8F5FF] bg-white transition-colors hover:bg-[#F7FBFF]"
                >
                  <td className="px-3 py-2 text-center">{index + 1}</td>
                  <td className="px-3 py-2">
                    <p className="truncate text-sm font-bold text-[#1E293B]">
                      {room.description}
                    </p>
                    <p className="truncate text-sm text-[#64748B]">
                      {room.detail}
                    </p>
                  </td>
                  <td className="px-3 py-2 text-right text-sm">
                    {formatMoney(room.revenue)}
                  </td>
                  <td className="px-3 py-2 text-center text-sm text-[#2E8B57]">
                    {formatPercent(totalShare(room.revenue))}
                  </td>
                </tr>
              ))}
              <tr className="h-12 border-b border-[#E8F5FF] bg-white transition-colors hover:bg-[#F7FBFF]">
                <td className="px-3 text-center">{roomTypes.length + 1}</td>
                <td className="px-3 font-bold text-[#1E293B]">
                  Doanh thu dịch vụ
                </td>
                <td className="px-3 text-right text-sm">
                  {formatMoney(data.serviceRevenue)}
                </td>
                <td className="px-3 text-center text-sm">
                  {formatPercent(
                    totalShare(data.serviceRevenue),
                  )}
                </td>
              </tr>
              <tr className="h-12 border-b border-[#E8F5FF] bg-white transition-colors hover:bg-[#F7FBFF]">
                <td className="px-3 text-center text-[#D9534F]">{roomTypes.length + 2}</td>
                <td className="px-3 font-bold text-[#D9534F]">
                  Trừ chiết khấu khuyến mãi
                </td>
                <td className="px-3 text-right text-sm text-[#D9534F]">
                  {formatTableMoney(-toNumber(data.discountTotal))}
                </td>
                <td className="px-3 text-center text-sm text-[#D9534F]">
                  {formatPercent(
                    data.totalRevenue > 0
                      ? (-toNumber(data.discountTotal) / toNumber(data.totalRevenue)) * 100
                      : 0,
                  )}
                </td>
              </tr>
              <tr className="h-12 bg-[#F7FBFF] text-base font-bold text-[#075A9C]">
                <td colSpan={2} className="px-4">
                  TỔNG CỘNG DOANH THU THỰC NHẬN
                </td>
                <td className="px-3 text-right whitespace-nowrap">
                  {formatMoney(data.totalRevenue)}
                </td>
                <td className="px-3 text-center">100%</td>
              </tr>
            </tbody>
          </table>
        </div>

        <p className="flex min-h-12 items-center gap-2 border-t border-[#E8F5FF] px-4 py-2 text-xs text-[#64748B]">
          <FiInfo aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
          Số liệu đã tự động tổng hợp và hạch toán trên Folio thanh toán của toàn bộ buồng phòng trong kỳ {displayPeriod}. Booking tạo trong kỳ: {toNumber(data.cancellationStats?.totalBookings)}, đã hủy: {toNumber(data.cancellationStats?.cancelledBookings)} ({formatPercent(data.cancellationStats?.cancellationRate)}).
        </p>
      </section>
    </div>
  );
}

export default ReportPage;
