const StatsModel = require('../models/statsModel');
const pricing = require('../utils/pricing');
const rules = require('../utils/bookingRules');

const fail = (res, status, message) => res.status(status).json({ success: false, message });
const pad = (n) => String(n).padStart(2, '0');

const handleError = (res, err) => {
  console.error(err);
  return fail(res, 500, 'Lỗi máy chủ');
};

// Đọc năm/tháng từ query
const readYear = (value, fallback) => {
  if (value === undefined || value === '') return fallback;
  if (!/^\d{4}$/.test(String(value))) return null;
  const year = Number(value);
  return year >= 2000 && year <= 2100 ? year : null;
};
const readMonth = (value, fallback) => {
  if (value === undefined || value === '') return fallback;
  if (!/^\d{1,2}$/.test(String(value))) return null;
  const month = Number(value);
  return month >= 1 && month <= 12 ? month : null;
};

const monthRange = (year, month) => {
  const nextYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;
  return {
    from: `${year}-${pad(month)}-01`,
    to: `${nextYear}-${pad(nextMonth)}-01`,
  };
};

// Ngày hôm sau của một chuỗi YYYY-MM-DD
const nextDay = (dateStr) => {
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m - 1, d + 1);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

const offsetDay = (dateStr, offset) => {
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m - 1, d + offset);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

const num = (value) => pricing.round2(Number(value) || 0);

const parseDate = (value) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ''));
  if (!match) return null;
  const [, yearText, monthText, dayText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  if (year < 2000 || year > 2100 || month < 1 || month > 12) return null;
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return `${yearText}-${monthText}-${dayText}`;
};

const resolvePeriod = (query, today) => {
  const hasFrom = query.from !== undefined;
  const hasTo = query.to !== undefined;
  const hasQuarter = query.quarter !== undefined;

  if (hasFrom || hasTo) {
    if (!hasFrom || !hasTo || hasQuarter || query.month !== undefined) {
      return { error: 'Cần chọn đủ from/to và không kết hợp với tháng/quý' };
    }
    const from = parseDate(query.from);
    const endDate = parseDate(query.to);
    if (!from || !endDate) return { error: 'Ngày phải hợp lệ theo định dạng YYYY-MM-DD' };
    if (from > endDate) return { error: 'Từ ngày không được sau đến ngày' };
    return {
      type: 'range',
      from,
      endDate,
      to: nextDay(endDate),
    };
  }

  if (hasQuarter) {
    if (query.month !== undefined || !/^[1-4]$/.test(String(query.quarter))) {
      return { error: 'Quý không hợp lệ (1 đến 4)' };
    }
    const year = readYear(query.year, null);
    if (year === null) return { error: 'Năm không hợp lệ' };
    const quarter = Number(query.quarter);
    const month = (quarter - 1) * 3 + 1;
    const from = `${year}-${pad(month)}-01`;
    const lastMonth = month + 2;
    const lastDay = new Date(year, lastMonth, 0).getDate();
    const endDate = `${year}-${pad(lastMonth)}-${pad(lastDay)}`;
    return {
      type: 'quarter',
      year,
      quarter,
      from,
      endDate,
      to: nextDay(endDate),
    };
  }

  const month = readMonth(query.month, Number(today.slice(5, 7)));
  const year = readYear(query.year, Number(today.slice(0, 4)));
  if (month === null) return { error: 'Tháng không hợp lệ (1 đến 12)' };
  if (year === null) return { error: 'Năm không hợp lệ' };
  const range = monthRange(year, month);
  const lastDay = new Date(year, month, 0).getDate();
  return {
    type: 'month',
    month,
    year,
    from: range.from,
    endDate: `${year}-${pad(month)}-${pad(lastDay)}`,
    to: range.to,
  };
};

const buildWeeklyBreakdown = (dailyRows, from, to) => {
  const dailyRevenue = new Map(
    dailyRows.map((row) => [
      rules.dateOnly(row.PaidDate),
      {
        roomRevenue: Number(row.RoomRevenue) || 0,
        serviceRevenue: Number(row.ServiceRevenue) || 0,
      },
    ])
  );
  const weeks = [];
  let start = from;
  let week = 1;

  while (start < to) {
    const next = offsetDay(start, 7) < to ? offsetDay(start, 7) : to;
    const end = offsetDay(next, -1);
    const startLabel =
      start.slice(5, 7) === end.slice(5, 7)
        ? start.slice(8, 10)
        : `${start.slice(8, 10)}/${start.slice(5, 7)}`;
    const endLabel =
      start.slice(5, 7) === end.slice(5, 7)
        ? end.slice(8, 10)
        : `${end.slice(8, 10)}/${end.slice(5, 7)}`;
    let roomRevenue = 0;
    let serviceRevenue = 0;
    for (let date = start; date < next; date = offsetDay(date, 1)) {
      const daily = dailyRevenue.get(date);
      if (daily) {
        roomRevenue += daily.roomRevenue;
        serviceRevenue += daily.serviceRevenue;
      }
    }
    weeks.push({
      week,
      label: `Tuần ${week} (${startLabel}–${endLabel})`,
      startDate: start,
      endDate: end,
      roomRevenue: num(roomRevenue),
      serviceRevenue: num(serviceRevenue),
    });
    start = next;
    week += 1;
  }
  return weeks;
};

// GET /api/v1/reports/monthly?month=10&year=2026
exports.monthlyReport = async (req, res) => {
  try {
    const today = rules.todayString();
    const period = resolvePeriod(req.query, today);
    if (period.error) return fail(res, 400, period.error);

    const [byType, totals, dailyRows, services, cancellations] = await Promise.all([
      StatsModel.revenueByRoomType(period.from, period.to),
      StatsModel.reportInvoiceTotals(period.from, period.to),
      StatsModel.reportPaidRevenueByDay(period.from, period.to),
      StatsModel.reportServiceBreakdown(period.from, period.to),
      StatsModel.reportCancellationStats(period.from, period.to),
    ]);

    const roomRevenue = pricing.round2(byType.reduce((sum, row) => sum + Number(row.Revenue), 0));
    const roomTypeBreakdown = byType.map((row, index) => {
      const revenue = num(row.Revenue);
      return {
        no: index + 1,
        roomTypeId: row.RoomTypeID,
        typeName: row.TypeName,
        basePrice: num(row.BasePrice),
        revenue,
        roomNights: Number(row.RoomNights),
        sharePercent: roomRevenue > 0 ? pricing.round2((revenue / roomRevenue) * 100) : 0,
      };
    });
    const discountAppliedCount = Number(totals.DiscountAppliedCount) || 0;
    const totalBookings = Number(cancellations.TotalBookings) || 0;
    const cancelledBookings = Number(cancellations.CancelledBookings) || 0;

    return res.json({
      success: true,
      data: {
        period: {
          type: period.type,
          startDate: period.from,
          endDate: period.endDate,
          ...(period.month ? { month: period.month } : {}),
          ...(period.year ? { year: period.year } : {}),
          ...(period.quarter ? { quarter: period.quarter } : {}),
        },
        ...(period.month ? { month: period.month } : {}),
        ...(period.year ? { year: period.year } : {}),
        ...(period.quarter ? { quarter: period.quarter } : {}),
        items: roomTypeBreakdown.map((item) => ({
          ...item,
          ratePercent: item.sharePercent,
        })),
        roomTypeBreakdown,
        weeklyBreakdown: buildWeeklyBreakdown(dailyRows, period.from, period.to),
        serviceBreakdown: services.map((row) => ({
          serviceId: row.ServiceID,
          serviceName: row.ServiceName,
          unit: row.Unit,
          revenue: num(row.Revenue),
          usageCount: Number(row.UsageCount) || 0,
          usageRecords: Number(row.UsageRecords) || 0,
        })),
        cancellationStats: {
          totalBookings,
          cancelledBookings,
          cancellationRate:
            totalBookings > 0
              ? pricing.round2((cancelledBookings / totalBookings) * 100)
              : 0,
        },
        roomRevenue,
        serviceRevenue: num(totals.ServiceRevenue),
        // totalRevenue = roomRevenue + serviceRevenue - discountTotal + vatTotal
        discountTotal: num(totals.DiscountTotal),
        vatTotal: num(totals.VatTotal),
        totalRevenue: num(totals.TotalRevenue),
        invoiceCount: Number(totals.InvoiceCount),
        discountAppliedCount,
      },
    });
  } catch (err) {
    return handleError(res, err);
  }
};

// GET /api/v1/dashboard/overview
exports.overview = async (req, res) => {
  try {
    const today = rules.todayString();
    const tomorrow = nextDay(today);
    const year = Number(today.slice(0, 4));
    const month = Number(today.slice(5, 7));
    const thisMonth = monthRange(year, month);
    const lastMonth = monthRange(month === 1 ? year - 1 : year, month === 1 ? 12 : month - 1);

    const dayStart = `${today} 00:00:00`;
    const dayEnd = `${tomorrow} 00:00:00`;
    const [
      statusRows,
      guests,
      arrivals,
      departures,
      pending,
      thisTotals,
      lastTotals,
      totalPaidRevenue,
      roomMap,
      checkInToday,
      checkOutToday,
      newBookingsToday,
    ] = await Promise.all([
      StatsModel.roomStatusCounts(),
      StatsModel.guestsInHouse(),
      StatsModel.expectedArrivals(dayStart, dayEnd),
      StatsModel.expectedDepartures(dayStart, dayEnd),
      StatsModel.pendingBookings(),
      StatsModel.invoiceTotals(thisMonth.from, thisMonth.to),
      StatsModel.invoiceTotals(lastMonth.from, lastMonth.to),
      StatsModel.totalPaidRevenue(),
      StatsModel.listRooms(),
      StatsModel.checkInStats(dayStart, dayEnd),
      StatsModel.checkOutStats(dayStart, dayEnd),
      StatsModel.bookingsCreated(dayStart, dayEnd),
    ]);

    const rooms = { Available: 0, Occupied: 0, Cleaning: 0, Maintenance: 0 };
    statusRows.forEach((row) => {
      rooms[row.Status] = Number(row.Count);
    });
    const totalRooms = Object.values(rooms).reduce((a, b) => a + b, 0);
    // Công suất = phòng đang có khách / tổng số phòng
    const occupancyRate = totalRooms > 0 ? pricing.round2((rooms.Occupied / totalRooms) * 100) : 0;

    const thisRevenue = num(thisTotals.TotalRevenue);
    const lastRevenue = num(lastTotals.TotalRevenue);
    const changePercent =
      lastRevenue > 0 ? pricing.round2(((thisRevenue - lastRevenue) / lastRevenue) * 100) : null;

    return res.json({
      success: true,
      data: {
        today,
        rooms: { total: totalRooms, ...rooms, occupancyRate },
        roomMap,
        checkInToday,
        checkOutToday,
        newBookingsToday,
        guestsInHouse: guests,
        arrivalsToday: arrivals,
        departuresToday: departures,
        pendingBookings: pending,
        revenue: {
          totalPaid: num(totalPaidRevenue),
          thisMonth: thisRevenue,
          lastMonth: lastRevenue,
          changePercent,
        },
      },
    });
  } catch (err) {
    return handleError(res, err);
  }
};

// GET /api/v1/dashboard/revenue/last-7-days
exports.revenueLastSevenDays = async (req, res) => {
  try {
    const today = rules.todayString();
    let endDate = today;
    let firstDay = offsetDay(endDate, -6);
    let rows = await StatsModel.paidRevenueByDay(
      `${firstDay} 00:00:00`,
      `${nextDay(endDate)} 00:00:00`
    );
    const totalRevenue = rows.reduce((sum, row) => sum + Number(row.TotalRevenue || 0), 0);

    if (totalRevenue === 0) {
      const latestPaidAt = await StatsModel.latestPaidInvoiceDate();
      if (latestPaidAt) {
        endDate = rules.dateOnly(latestPaidAt);
        firstDay = offsetDay(endDate, -6);
        rows = await StatsModel.paidRevenueByDay(
          `${firstDay} 00:00:00`,
          `${nextDay(endDate)} 00:00:00`
        );
      }
    }

    const byDate = new Map(
      rows.map((row) => [
        rules.dateOnly(row.PaidDate),
        {
          roomRevenue: num(row.RoomRevenue),
          serviceRevenue: num(row.ServiceRevenue),
          totalRevenue: num(row.TotalRevenue),
        },
      ])
    );
    const days = Array.from({ length: 7 }, (_, index) => {
      const date = offsetDay(firstDay, index);
      const revenue = byDate.get(date) || {
        roomRevenue: 0,
        serviceRevenue: 0,
        totalRevenue: 0,
      };
      return {
        date,
        label:
          date === today
            ? 'Hôm nay'
            : `${date.slice(8, 10)}/${date.slice(5, 7)}`,
        ...revenue,
      };
    });

    return res.json({ success: true, data: { days } });
  } catch (err) {
    return handleError(res, err);
  }
};

// GET /api/v1/dashboard/room-type-revenue
exports.roomTypeRevenue = async (req, res) => {
  try {
    const rows = await StatsModel.paidRevenueByRoomType();
    const totalRevenue = rows.reduce((sum, row) => sum + Number(row.Revenue), 0);
    return res.json({
      success: true,
      data: {
        totalRevenue: num(totalRevenue),
        roomTypes: rows.map((row) => {
          const revenue = num(row.Revenue);
          return {
            roomTypeId: row.RoomTypeID,
            typeName: row.TypeName,
            basePrice: num(row.BasePrice),
            revenue,
            roomNights: Number(row.RoomNights),
            sharePercent:
              totalRevenue > 0 ? pricing.round2((revenue / totalRevenue) * 100) : 0,
          };
        }),
      },
    });
  } catch (err) {
    return handleError(res, err);
  }
};

// GET /api/v1/dashboard/revenue?year=2026
exports.revenueByYear = async (req, res) => {
  try {
    const year = readYear(req.query.year, Number(rules.todayString().slice(0, 4)));
    if (year === null) return fail(res, 400, 'Năm không hợp lệ');

    const invoices = await StatsModel.paidInvoices(`${year}-01-01`, `${year + 1}-01-01`);
    const months = Array.from({ length: 12 }, (_, i) => ({
      month: i + 1,
      roomRevenue: 0,
      serviceRevenue: 0,
      discountTotal: 0,
      totalRevenue: 0,
      invoiceCount: 0,
    }));
    invoices.forEach((inv) => {
      const paidAt = rules.toDateTimeString(inv.PaidAt);
      const m = months[Number(paidAt.slice(5, 7)) - 1];
      m.roomRevenue += Number(inv.RoomTotal) + Number(inv.TimeSurchargeTotal);
      m.serviceRevenue += Number(inv.ServiceTotal);
      m.discountTotal += Number(inv.DiscountAmount);
      m.totalRevenue += Number(inv.TotalAmount);
      m.invoiceCount += 1;
    });
    months.forEach((m) => {
      m.roomRevenue = pricing.round2(m.roomRevenue);
      m.serviceRevenue = pricing.round2(m.serviceRevenue);
      m.discountTotal = pricing.round2(m.discountTotal);
      m.totalRevenue = pricing.round2(m.totalRevenue);
    });

    return res.json({
      success: true,
      data: {
        year,
        months,
        yearTotal: pricing.round2(months.reduce((sum, m) => sum + m.totalRevenue, 0)),
      },
    });
  } catch (err) {
    return handleError(res, err);
  }
};

// GET /api/v1/dashboard/top-services?month=10&year=2026&limit=5
exports.topServices = async (req, res) => {
  try {
    const today = rules.todayString();
    const month = readMonth(req.query.month, Number(today.slice(5, 7)));
    const year = readYear(req.query.year, Number(today.slice(0, 4)));
    if (month === null) return fail(res, 400, 'Tháng không hợp lệ (1 đến 12)');
    if (year === null) return fail(res, 400, 'Năm không hợp lệ');

    let limit = 5;
    if (req.query.limit !== undefined && req.query.limit !== '') {
      if (!/^\d+$/.test(String(req.query.limit)) || Number(req.query.limit) < 1) {
        return fail(res, 400, 'limit phải là số nguyên dương');
      }
      limit = Math.min(Number(req.query.limit), 50);
    }

    const { from, to } = monthRange(year, month);
    const rows = await StatsModel.topServices(from, to, limit);
    return res.json({
      success: true,
      data: {
        month,
        year,
        services: rows.map((row) => ({
          serviceId: row.ServiceID,
          serviceName: row.ServiceName,
          unit: row.Unit,
          totalQuantity: Number(row.TotalQuantity),
          revenue: num(row.Revenue),
        })),
      },
    });
  } catch (err) {
    return handleError(res, err);
  }
};