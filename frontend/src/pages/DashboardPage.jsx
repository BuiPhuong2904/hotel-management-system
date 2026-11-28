import { useEffect, useState } from 'react';
import { getDashboardData } from '../services/dashboardService';

const metricColors = {
  total: '#075A9C',
  occupied: '#0D8BEA',
  available: '#2E8B57',
  cleaning: '#D97706',
  maintenance: '#D9534F',
  bookings: '#526575',
};

const roomTypePresentation = {
  A: { name: 'Loại A (Standard)', color: '#0D8BEA' },
  B: { name: 'Loại B (Deluxe)', color: '#FFC542' },
  C: { name: 'Loại C (VIP Suite)', color: '#2E8B57' },
};

const roomStatuses = {
  Available: { color: '#2E8B57', label: 'Trống' },
  Occupied: { color: 'rgba(13,139,234,0.7)', label: 'Có khách' },
  Cleaning: { color: '#FFC542', label: 'Đang dọn dẹp' },
  Maintenance: { color: '#D9534F', label: 'Bảo trì' },
};

// Static UI - DB không lưu
const staticMetricNotes = {
  total: 'Quy mô cơ sở',
  available: 'Sẵn sàng đón khách',
  cleaning: 'Đang xử lý',
  checkOut: 'Đã thanh toán',
  revenue: '+14.2% (so với tuần trước)',
};

// Static UI - DB không lưu
const alerts = [
  {
    title: 'Phòng 204 yêu cầu dọn phòng khẩn',
    description: 'Khách VIP gọi bổ sung khăn tắm & dọn đồ uống tràn',
    color: '#FFC542',
  },
  {
    title: 'Đoàn khách K-9821 check-in trễ',
    description: 'Chuyến bay hoãn, dự kiến đến lúc 15:30 (4 phòng)',
    color: '#0D8BEA',
  },
  {
    title: 'Phòng 305 hết hạn nước minibar',
    description: 'Kiểm kê ca sáng phát hiện 02 chai nước khoáng đã sử dụng',
    color: '#D9534F',
  },
];

const safeNumber = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
};

const formatCount = (value) => String(Math.max(0, safeNumber(value))).padStart(2, '0');
const formatMoney = (value) =>
  `${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 }).format(safeNumber(value))} đ`;
const formatCompactMoney = (value) =>
  `${new Intl.NumberFormat('vi-VN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safeNumber(value) / 1000000)}M`;
const getRevenueAxis = (maxRevenue) => {
  const unit = maxRevenue >= 1000000 ? 1000000 : maxRevenue >= 1000 || maxRevenue === 0 ? 1000 : 1;
  const unitLabel = unit === 1000000 ? 'tr' : unit === 1000 ? 'k' : 'đ';
  const scaledMax = maxRevenue > 0 ? maxRevenue / unit : 1;
  const roughStep = scaledMax / 4;
  const magnitude = 10 ** Math.floor(Math.log10(roughStep));
  const niceMultiplier =
    [1, 2, 2.5, 5, 10].find((multiplier) => multiplier * magnitude >= roughStep) || 10;

  return {
    maximum: niceMultiplier * magnitude * 4,
    unit,
    unitLabel,
  };
};
const formatAxisTick = (value, unitLabel) => {
  const digits = value >= 10 ? 0 : 2;
  return `${Number(value.toFixed(digits))}${unitLabel}`;
};
const getProgress = (value, total) =>
  total > 0 ? Math.min(100, Math.max(0, (safeNumber(value) / total) * 100)) : 0;

const buildMetrics = (overview) => {
  const rooms = overview?.rooms || {};
  const checkIn = overview?.checkInToday || {};
  const checkOut = overview?.checkOutToday || {};
  const newBookingsToday = safeNumber(overview?.newBookingsToday);
  const maintenanceRooms = (Array.isArray(overview?.roomMap) ? overview.roomMap : [])
    .filter((room) => room.Status === 'Maintenance')
    .map((room) => String(room.RoomNumber))
    .sort((roomA, roomB) => roomA.localeCompare(roomB, 'vi', { numeric: true }));
  const maintenanceNote = maintenanceRooms.length
    ? `Phòng ${maintenanceRooms.join(', ')}`
    : 'Hoạt động ổn định';
  const remainingCheckIns = Math.max(
    0,
    safeNumber(checkIn.expected) - safeNumber(checkIn.completed)
  );
  const occupancyRate = safeNumber(rooms.occupancyRate);
  const revenue = safeNumber(overview?.revenue?.totalPaid);
  const metrics = [
    {
      title: 'Tổng số phòng',
      value: formatCount(rooms.total),
      suffix: 'phòng',
      note: staticMetricNotes.total,
      color: metricColors.total,
      progress: null,
    },
    {
      title: 'Đang lưu trú',
      value: formatCount(rooms.Occupied),
      suffix: 'phòng',
      note: `${occupancyRate.toFixed(1)}% lấp đầy`,
      color: metricColors.occupied,
      progress: occupancyRate,
    },
    {
      title: 'Còn trống',
      value: formatCount(rooms.Available),
      suffix: 'phòng',
      note: staticMetricNotes.available,
      color: metricColors.available,
      progress: getProgress(rooms.Available, rooms.total),
    },
    {
      title: 'Đang dọn',
      value: formatCount(rooms.Cleaning),
      suffix: 'phòng',
      note: staticMetricNotes.cleaning,
      color: metricColors.cleaning,
      progress: getProgress(rooms.Cleaning, rooms.total),
    },
    {
      title: 'Bảo trì',
      value: formatCount(rooms.Maintenance),
      suffix: 'phòng',
      note: maintenanceNote,
      color: metricColors.maintenance,
      progress: getProgress(rooms.Maintenance, rooms.total),
    },
    {
      title: 'Nhận phòng',
      value: formatCount(checkIn.completed),
      suffix: `/ ${formatCount(checkIn.expected)}`,
      note: `Còn ${formatCount(remainingCheckIns)} lượt tới • ${formatCount(newBookingsToday)} booking mới`,
      color: metricColors.bookings,
      progress: getProgress(checkIn.completed, checkIn.expected),
    },
    {
      title: 'Trả phòng',
      value: formatCount(checkOut.completed),
      suffix: `/ ${formatCount(checkOut.expected)}`,
      note: staticMetricNotes.checkOut,
      color: metricColors.bookings,
      progress: getProgress(checkOut.completed, checkOut.expected),
    },
    {
      title: 'Doanh thu',
      value: formatCompactMoney(revenue),
      suffix: '',
      note: staticMetricNotes.revenue,
      color: metricColors.total,
      progress: null,
    },
  ];

  return metrics;
};

const groupRoomsByFloor = (rooms) => {
  const floors = new Map();
  (Array.isArray(rooms) ? rooms : []).forEach((room) => {
    const roomNumber = String(room.RoomNumber ?? '');
    const firstDigit = roomNumber.match(/\d/);
    const floor = firstDigit ? Number(firstDigit[0]) : null;
    if (!floors.has(floor)) floors.set(floor, []);
    floors.get(floor).push(room);
  });

  return Array.from(floors.entries())
    .sort(([floorA], [floorB]) => {
      if (floorA === null) return 1;
      if (floorB === null) return -1;
      return floorB - floorA;
    })
    .map(([floor, roomsOnFloor]) => ({
      floor,
      rooms: roomsOnFloor.sort((roomA, roomB) =>
        String(roomA.RoomNumber).localeCompare(String(roomB.RoomNumber), 'vi', {
          numeric: true,
        })
      ),
    }));
};

const getDonutBackground = (roomTypes) => {
  const total = roomTypes.reduce((sum, item) => sum + item.revenue, 0);
  if (total <= 0) return 'conic-gradient(#E2E8F0 0% 100%)';

  let end = 0;
  const segments = roomTypes
    .filter((item) => item.revenue > 0)
    .map((item, index, list) => {
      const start = end;
      end =
        index === list.length - 1
          ? 100
          : Math.min(100, start + (item.revenue / total) * 100);
      return `${item.color} ${start}% ${end}%`;
    });
  return `conic-gradient(${segments.join(', ')})`;
};

// Static UI - DB không lưu
const historicalOccupancy = [62, 68, 79, 94, 89, 50, 72];

const getRoomTypeName = (type) =>
  roomTypePresentation[type.roomTypeId]?.name || type.typeName || 'Loại phòng';

const getRoomTypeColor = (type, index) =>
  roomTypePresentation[type.roomTypeId]?.color ||
  ['#0D8BEA', '#FFC542', '#2E8B57'][index % 3];

const buildRoomTypeData = (items) => {
  const rows = Array.isArray(items) ? items : [];
  const total = rows.reduce((sum, item) => sum + safeNumber(item.revenue), 0);
  return rows.map((item, index) => {
    const revenue = safeNumber(item.revenue);
    return {
      roomTypeId: item.roomTypeId,
      name: getRoomTypeName(item),
      grade: item.roomTypeId ? `HẠNG ${item.roomTypeId}` : 'LOẠI PHÒNG',
      rate: `${formatMoney(item.basePrice)}/đêm`,
      share: total > 0 ? (revenue / total) * 100 : 0,
      total: formatMoney(revenue),
      revenue,
      color: getRoomTypeColor(item, index),
    };
  });
};

function MetricCard({ metric }) {
  return (
    <article className="flex min-w-0 flex-col gap-2 rounded-xl border border-[#DCECF8] bg-white p-3.5 shadow-[0_1px_1px_rgba(0,0,0,0.05)] sm:p-4.25">
      <h2
        className="truncate text-xs font-bold capitalize sm:text-sm"
        style={{ color: metric.color }}
      >
        {metric.title}
      </h2>
      <div className="min-w-0">
        <div className="flex items-baseline gap-1">
          <strong
            className="truncate text-xl leading-7"
            style={{ color: metric.color }}
          >
            {metric.value}
          </strong>
          {metric.suffix && (
            <span className="whitespace-nowrap text-[10px] text-[#526575] sm:text-xs">
              {metric.suffix}
            </span>
          )}
        </div>
        <p
          className="mt-0.5 min-h-4 text-[10px] leading-4 sm:text-xs"
          style={{ color: metric.progress === null ? '#526575' : metric.color }}
        >
          {metric.note}
        </p>
      </div>
      {metric.progress !== null && (
        <div
          aria-label={`${metric.title}: ${metric.progress}%`}
          className="mt-auto h-1.5 overflow-hidden rounded-full bg-[#DCECF8]"
          role="progressbar"
          aria-valuenow={metric.progress}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full rounded-full bg-[#0D8BEA]"
            style={{ width: `${metric.progress}%` }}
          />
        </div>
      )}
    </article>
  );
}

function RevenueChart({ data }) {
  const chart = { left: 44, right: 585, top: 18, bottom: 202 };
  const chartHeight = chart.bottom - chart.top;
  const barWidth = 12;
  const chartData = Array.isArray(data) ? data : [];
  const groupGap = (chart.right - chart.left) / Math.max(chartData.length, 1);
  const maximumRevenue = chartData.reduce(
    (maximum, item) =>
      Math.max(
        maximum,
        safeNumber(item.roomRevenue) + safeNumber(item.serviceRevenue)
      ),
    0
  );
  const axis = getRevenueAxis(maximumRevenue);
  const gridValues = Array.from({ length: 5 }, (_, index) => (axis.maximum * index) / 4);
  const linePoints = chartData
    .map((item, index) => {
      const x = chart.left + groupGap * index + groupGap / 2;
      const occupancy = Math.min(100, Math.max(0, safeNumber(item.occupancy)));
      const y = chart.bottom - (occupancy / 100) * chartHeight;
      return `${x},${y}`;
    })
    .join(' ');

  return (
    <svg
      aria-label="Biểu đồ doanh thu và công suất buồng trong 7 ngày qua"
      className="h-full w-full"
      role="img"
      viewBox="0 0 600 230"
      preserveAspectRatio="xMidYMid meet"
    >
      {gridValues.map((value) => {
        const y = chart.bottom - (value / axis.maximum) * chartHeight;
        return (
          <g key={value}>
            <text
              x="36"
              y={y + 3}
              fill="#64748B"
              fontSize="10"
              textAnchor="end"
            >
              {value === 0 ? '0' : formatAxisTick(value, axis.unitLabel)}
            </text>
            <line
              x1={chart.left}
              x2={chart.right}
              y1={y}
              y2={y}
              stroke="#F1F5F9"
              strokeDasharray="3 4"
            />
          </g>
        );
      })}
      {chartData.map((item, index) => {
        const center = chart.left + groupGap * index + groupGap / 2;
        const roomRevenue = safeNumber(item.roomRevenue) / axis.unit;
        const serviceRevenue = safeNumber(item.serviceRevenue) / axis.unit;
        const roomHeight = (roomRevenue / axis.maximum) * chartHeight;
        const serviceHeight = (serviceRevenue / axis.maximum) * chartHeight;
        return (
          <g key={item.date || item.label}>
            <title>
              {`${item.label}: phòng ${formatMoney(item.roomRevenue)}, dịch vụ ${formatMoney(item.serviceRevenue)}`}
            </title>
            <rect
              x={center - barWidth / 2}
              y={chart.bottom - roomHeight}
              width={barWidth}
              height={roomHeight}
              rx="2"
              fill="#0D8BEA"
            />
            <rect
              x={center - barWidth / 2}
              y={chart.bottom - roomHeight - serviceHeight}
              width={barWidth}
              height={serviceHeight}
              rx="2"
              fill="#FFC542"
            />
            <text
              x={center}
              y="220"
              fill={index === chartData.length - 1 ? '#0D8BEA' : '#64748B'}
              fontSize="10"
              fontWeight={index === chartData.length - 1 ? '700' : '400'}
              textAnchor="middle"
            >
              {item.label}
            </text>
          </g>
        );
      })}
      <polyline
        points={linePoints}
        fill="none"
        stroke="#075A9C"
        strokeWidth="2"
      />
      {chartData.map((item, index) => {
        const cx = chart.left + groupGap * index + groupGap / 2;
        const occupancy = Math.min(100, Math.max(0, safeNumber(item.occupancy)));
        const cy = chart.bottom - (occupancy / 100) * chartHeight;
        return (
          <circle
            key={item.date || item.label}
            cx={cx}
            cy={cy}
            r="3"
            fill="#FFFFFF"
            stroke="#075A9C"
            strokeWidth="1.5"
          />
        );
      })}
    </svg>
  );
}

function ChartLegend({ color, label, line = false }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs text-[#475569]">
      <span
        aria-hidden="true"
        className={line ? 'h-0.5 w-3' : 'h-2.5 w-2.5 rounded-xs'}
        style={{ backgroundColor: color }}
      />
      {label}
    </span>
  );
}

function Panel({ children, className = '' }) {
  return (
    <section
      className={`min-w-0 rounded-xl border border-[#DCECF8] bg-white p-4 shadow-[0_1px_1px_rgba(0,0,0,0.05)] sm:p-4.25 ${className}`}
    >
      {children}
    </section>
  );
}

function DashboardPage() {
  const [dashboardData, setDashboardData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    let active = true;
    getDashboardData()
      .then((data) => {
        if (active) setDashboardData(data);
      })
      .catch((error) => {
        console.error('Không thể tải dữ liệu Dashboard.', error);
        if (!active) return;
        const status = error.response?.status;
        setErrorMessage(
          status === 401 || status === 403
            ? 'Không có quyền xem Dashboard. Vui lòng đăng nhập bằng tài khoản Admin.'
            : error.response?.data?.message ||
                error.message ||
                'Không thể tải dữ liệu Dashboard.'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const overview = dashboardData?.overview || {};
  const metrics = buildMetrics(overview);
  const dailyRevenue = Array.isArray(dashboardData?.dailyRevenue)
    ? dashboardData.dailyRevenue
    : [];
  const chartData = dailyRevenue.map((item, index) => ({
    ...item,
    occupancy: historicalOccupancy[index] ?? 0,
  }));
  const roomTypes = buildRoomTypeData(dashboardData?.roomTypeRevenue);
  const roomMap = Array.isArray(overview.roomMap) ? overview.roomMap : [];
  const floorRooms = groupRoomsByFloor(roomMap);
  const topRoomType = roomTypes.length
    ? roomTypes.reduce((top, type) => (type.revenue > top.revenue ? type : top))
    : null;

  return (
    <div className="min-w-0">
            <div className="mx-auto flex w-full max-w-360 flex-col gap-4 sm:gap-6">
              {loading && (
                <p className="text-xs text-[#526575]" role="status">
                  Đang tải dữ liệu Dashboard...
                </p>
              )}
              {errorMessage && (
                <p
                  className="rounded-lg border border-[#D9534F] bg-white px-3 py-2 text-sm text-[#D9534F]"
                  role="alert"
                >
                  {errorMessage}
                </p>
              )}

              <section
                aria-label="Chỉ số tổng quan"
                className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-8 xl:gap-2"
              >
                {metrics.map((metric) => (
                  <MetricCard key={metric.title} metric={metric} />
                ))}
              </section>

              <section
                aria-label="Biểu đồ doanh thu"
                className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-12"
              >
                <Panel className="flex min-h-85 flex-col gap-4 xl:col-span-7 xl:min-h-94">
                  <div className="flex flex-col gap-2">
                    <div>
                      <h1 className="text-base font-bold text-[#075A9C] sm:text-lg">
                        Công suất buồng &amp; Doanh thu 7 ngày qua
                      </h1>
                      <p className="mt-1 text-xs text-[#526575]">
                        Tổng hợp dữ liệu đối soát thực nhận theo ca trực
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-2">
                      <ChartLegend color="#0D8BEA" label="Doanh thu phòng" />
                      <ChartLegend color="#FFC542" label="Doanh thu dịch vụ" />
                      <ChartLegend color="#075A9C" label="% Lấp đầy" line />
                    </div>
                  </div>
                  <div className="min-h-57.5 flex-1 rounded-lg border border-[#F1F5F9] bg-[#F8FAFC]/70 p-2 sm:p-3">
                    <RevenueChart data={chartData} />
                  </div>
                </Panel>

                <Panel className="flex min-h-85 flex-col gap-5 xl:col-span-5 xl:min-h-94">
                  <div>
                    <h2 className="text-base font-bold text-[#075A9C] sm:text-lg">
                      Cơ cấu doanh thu theo loại phòng
                    </h2>
                    <p className="mt-1 text-xs text-[#526575]">
                      Phân bổ tỷ trọng định mức doanh số thực thu theo loại phòng
                    </p>
                  </div>
                  <div className="flex flex-1 flex-wrap items-center justify-center gap-5 sm:gap-8">
                    <div
                      aria-label={
                        topRoomType
                          ? `${topRoomType.grade} chiếm ${topRoomType.share.toFixed(0)}%`
                          : 'Chưa có doanh thu theo loại phòng'
                      }
                      className="relative flex h-36 w-36 shrink-0 items-center justify-center rounded-full"
                      role="img"
                      style={{ background: getDonutBackground(roomTypes) }}
                    >
                      <div className="flex h-23 w-23 flex-col items-center justify-center rounded-full bg-white">
                        <span className="text-[10px] font-semibold text-[#526575]">
                          {topRoomType?.grade || 'DOANH THU'}
                        </span>
                        <strong className="text-xl text-[#075A9C]">
                          {topRoomType ? `${topRoomType.share.toFixed(0)}%` : '0%'}
                        </strong>
                      </div>
                    </div>
                    <div className="flex min-w-42.5 flex-col gap-3">
                      {roomTypes.map((type) => (
                        <div key={type.name} className="flex items-start gap-2">
                          <span
                            aria-hidden="true"
                            className="mt-1 h-2.5 w-2.5 shrink-0 rounded-[3px]"
                            style={{ backgroundColor: type.color }}
                          />
                          <div className="min-w-0">
                            <h3 className="text-xs font-bold text-[#075A9C]">
                              {type.name}
                            </h3>
                            <p className="text-[10px] leading-4 text-[#64748B]">
                              {type.rate} • {type.share.toFixed(0)}%
                              <br />({type.total})
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </Panel>
              </section>

              <section
                aria-label="Tình trạng phòng và cảnh báo"
                className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-12"
              >
                <Panel className="flex flex-col gap-4 xl:col-span-7">
                  <div>
                    <h2 className="text-base font-bold text-[#075A9C] sm:text-lg">
                      Sơ đồ ma trận phòng trực quan
                    </h2>
                    <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1.5">
                      {Object.entries(roomStatuses).map(([key, item]) => (
                        <span
                          key={key}
                          className="inline-flex items-center gap-1.5 text-[10px] text-[#526575] sm:text-xs"
                        >
                          <span
                            aria-hidden="true"
                            className="h-2 w-2 rounded-xs"
                            style={{ backgroundColor: item.color }}
                          />
                          {item.label}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col justify-center gap-2">
                    {floorRooms.map(({ floor, rooms }) => (
                      <div
                        key={floor}
                        className="flex min-w-0 items-center gap-2"
                      >
                        <span className="w-13 shrink-0 text-center text-[10px] font-bold text-[#526575] sm:text-xs">
                          {floor === null ? 'KHÁC' : `TẦNG ${floor}`}
                        </span>
                        <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto pb-1">
                          {rooms.map((room) => {
                            const status = roomStatuses[room.Status] || {
                              color: '#64748B',
                              label: 'Không xác định',
                            };
                            return (
                              <span
                                key={room.RoomID}
                                aria-label={`Phòng ${room.RoomNumber}: ${status.label}, ${room.TypeName}`}
                                className="flex h-6 w-10 shrink-0 items-center justify-center rounded text-[10px] font-semibold text-white sm:text-xs"
                                style={{ backgroundColor: status.color }}
                                title={`${room.RoomNumber} • ${room.TypeName}`}
                              >
                                {room.RoomNumber}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </Panel>

                <Panel className="xl:col-span-5">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <h2 className="text-base font-bold text-[#075A9C] sm:text-lg">
                      Cảnh báo &amp; Việc cần xử lý ngay
                    </h2>
                    {/* Static UI - DB không lưu */}
                    <span className="shrink-0 rounded-full bg-[#D9534F] px-2.5 py-1 text-[9px] font-bold text-white">
                      3 YÊU CẦU
                    </span>
                  </div>
                  <div className="flex flex-col gap-2.5">
                    {alerts.map((alert) => (
                      <article
                        key={alert.title}
                        className="rounded-lg border p-2"
                        style={{ borderColor: alert.color }}
                      >
                        <h3 className="text-[11px] font-bold leading-4 text-[#526575] sm:text-xs">
                          {alert.title}
                        </h3>
                        <p className="text-[10px] leading-4 text-[#64748B]">
                          {alert.description}
                        </p>
                      </article>
                    ))}
                  </div>
                </Panel>
              </section>
            </div>
    </div>
  );
}

export default DashboardPage;
