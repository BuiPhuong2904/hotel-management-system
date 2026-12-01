const db = require('../config/db');

const StatsModel = {
  // Doanh thu tiền phòng theo từng loại phòng
  async revenueByRoomType(from, to) {
    const [rows] = await db.query(
      `SELECT rt.RoomTypeID, rt.TypeName,
              rt.BasePrice,
              COALESCE(x.Revenue, 0) AS Revenue,
              COALESCE(x.RoomNights, 0) AS RoomNights
       FROM RoomTypes rt
       LEFT JOIN (
         SELECT r.RoomTypeID,
                SUM(bd.SubTotal + bd.TimeSurcharge) AS Revenue,
                SUM(bd.RentalDays) AS RoomNights
         FROM Invoices i
         JOIN BookingDetails bd ON bd.BookingID = i.BookingID
         JOIN Rooms r ON r.RoomID = bd.RoomID
         WHERE i.PaymentStatus = 'Paid' AND i.PaidAt >= ? AND i.PaidAt < ?
         GROUP BY r.RoomTypeID
       ) x ON x.RoomTypeID = rt.RoomTypeID
       ORDER BY rt.RoomTypeID`,
      [from, to]
    );
    return rows;
  },

  // Doanh thu tiền phòng theo loại sau khi phân bổ giảm giá hóa đơn
  async paidRevenueByRoomType() {
    const [rows] = await db.query(
      `SELECT rt.RoomTypeID, rt.TypeName, rt.BasePrice,
              COALESCE(x.Revenue, 0) AS Revenue,
              COALESCE(x.RoomNights, 0) AS RoomNights
       FROM RoomTypes rt
       LEFT JOIN (
         SELECT r.RoomTypeID,
                SUM(
                  bd.SubTotal + bd.TimeSurcharge -
                  CASE WHEN i.RoomTotal > 0
                    THEN i.DiscountAmount * bd.SubTotal / i.RoomTotal
                    ELSE 0
                  END
                ) AS Revenue,
                SUM(bd.RentalDays) AS RoomNights
         FROM Invoices i
         JOIN BookingDetails bd ON bd.BookingID = i.BookingID
         JOIN Rooms r ON r.RoomID = bd.RoomID
         WHERE i.PaymentStatus = 'Paid'
         GROUP BY r.RoomTypeID
       ) x ON x.RoomTypeID = rt.RoomTypeID
       ORDER BY rt.RoomTypeID`
    );
    return rows;
  },

  // Tổng hợp các hóa đơn đã thanh toán
  async invoiceTotals(from, to) {
    const [rows] = await db.query(
      `SELECT COUNT(*) AS InvoiceCount,
              COALESCE(SUM(RoomTotal + TimeSurchargeTotal), 0) AS RoomRevenue,
              COALESCE(SUM(ServiceTotal), 0) AS ServiceRevenue,
              COALESCE(SUM(DiscountAmount), 0) AS DiscountTotal,
              COALESCE(SUM(VatAmount), 0) AS VatTotal,
              COALESCE(SUM(TotalAmount), 0) AS TotalRevenue
       FROM Invoices
       WHERE PaymentStatus = 'Paid' AND PaidAt >= ? AND PaidAt < ?`,
      [from, to]
    );
    return rows[0];
  },

  // Totals for the Report page; keep dashboard invoiceTotals unchanged.
  async reportInvoiceTotals(from, to) {
    const [rows] = await db.query(
      `SELECT COUNT(*) AS InvoiceCount,
              COALESCE(SUM(RoomTotal + TimeSurchargeTotal), 0) AS RoomRevenue,
              COALESCE(SUM(ServiceTotal), 0) AS ServiceRevenue,
              COALESCE(SUM(DiscountAmount), 0) AS DiscountTotal,
              COALESCE(SUM(CASE WHEN DiscountAmount > 0 THEN 1 ELSE 0 END), 0) AS DiscountAppliedCount,
              COALESCE(SUM(TotalAmount), 0) AS TotalRevenue
       FROM Invoices
       WHERE PaymentStatus = 'Paid' AND PaidAt >= ? AND PaidAt < ?`,
      [from, to]
    );
    return rows[0];
  },

  // Daily invoice values used to construct Report-period weekly buckets.
  async reportPaidRevenueByDay(from, to) {
    const [rows] = await db.query(
      `SELECT DATE(PaidAt) AS PaidDate,
              COALESCE(SUM(RoomTotal + TimeSurchargeTotal), 0) AS RoomRevenue,
              COALESCE(SUM(ServiceTotal), 0) AS ServiceRevenue
       FROM Invoices
       WHERE PaymentStatus = 'Paid' AND PaidAt >= ? AND PaidAt < ?
       GROUP BY DATE(PaidAt)
       ORDER BY DATE(PaidAt)`,
      [from, to]
    );
    return rows;
  },

  // Service usage for bookings whose invoices were paid in the selected period.
  async reportServiceBreakdown(from, to) {
    const [rows] = await db.query(
      `SELECT s.ServiceID, s.ServiceName, s.Unit,
              COALESCE(SUM(su.SubTotal), 0) AS Revenue,
              COALESCE(SUM(su.Quantity), 0) AS UsageCount,
              COUNT(su.UsageID) AS UsageRecords
       FROM Services s
       LEFT JOIN ServiceUsages su ON su.ServiceID = s.ServiceID
       LEFT JOIN BookingDetails bd ON bd.DetailID = su.DetailID
       LEFT JOIN Invoices i ON i.BookingID = bd.BookingID
         AND i.PaymentStatus = 'Paid'
         AND i.PaidAt >= ? AND i.PaidAt < ?
       WHERE i.InvoiceID IS NOT NULL
       GROUP BY s.ServiceID, s.ServiceName, s.Unit
       ORDER BY Revenue DESC, s.ServiceID`,
      [from, to]
    );
    return rows;
  },

  // Booking cancellations are attributed to the booking creation date.
  async reportCancellationStats(from, to) {
    const [rows] = await db.query(
      `SELECT COUNT(*) AS TotalBookings,
              COALESCE(SUM(CASE WHEN Status = 'Cancelled' THEN 1 ELSE 0 END), 0) AS CancelledBookings
       FROM Bookings
       WHERE BookingDate >= ? AND BookingDate < ?`,
      [from, to]
    );
    return rows[0];
  },

  // Từng hóa đơn đã thanh toán
  async paidInvoices(from, to) {
    const [rows] = await db.query(
      `SELECT PaidAt, RoomTotal, TimeSurchargeTotal, ServiceTotal, DiscountAmount, TotalAmount
       FROM Invoices
       WHERE PaymentStatus = 'Paid' AND PaidAt >= ? AND PaidAt < ?`,
      [from, to]
    );
    return rows;
  },

  // Tổng doanh thu đã thanh toán
  async totalPaidRevenue() {
    const [rows] = await db.query(
      `SELECT COALESCE(SUM(TotalAmount), 0) AS TotalRevenue
       FROM Invoices
       WHERE PaymentStatus = 'Paid'`
    );
    return Number(rows[0].TotalRevenue);
  },

  // Doanh thu theo ngày, phân biệt tiền phòng sau giảm giá và dịch vụ
  async paidRevenueByDay(from, to) {
    const [rows] = await db.query(
      `SELECT DATE(PaidAt) AS PaidDate,
              COALESCE(SUM(RoomTotal + TimeSurchargeTotal - DiscountAmount), 0) AS RoomRevenue,
              COALESCE(SUM(ServiceTotal), 0) AS ServiceRevenue,
              COALESCE(SUM(TotalAmount), 0) AS TotalRevenue
       FROM Invoices
       WHERE PaymentStatus = 'Paid' AND PaidAt >= ? AND PaidAt < ?
       GROUP BY DATE(PaidAt)
       ORDER BY DATE(PaidAt)`,
      [from, to]
    );
    return rows;
  },

  // Ngày thanh toán gần nhất của hóa đơn đã thanh toán
  async latestPaidInvoiceDate() {
    const [rows] = await db.query(
      `SELECT MAX(PaidAt) AS LatestPaidAt
       FROM Invoices
       WHERE PaymentStatus = 'Paid'`
    );
    return rows[0].LatestPaidAt;
  },

  // Danh sách phòng thật cùng loại phòng
  async listRooms() {
    const [rows] = await db.query(
      `SELECT r.RoomID, r.RoomNumber, r.Status, r.RoomTypeID, rt.TypeName
       FROM Rooms r
       JOIN RoomTypes rt ON rt.RoomTypeID = r.RoomTypeID
       ORDER BY r.RoomNumber`
    );
    return rows;
  },

  // Thống kê booking dự kiến và đã check-in trong khoảng ngày
  async checkInStats(from, to) {
    const [rows] = await db.query(
      `SELECT
         (SELECT COUNT(*) FROM Bookings
          WHERE ExpectedCheckIn >= ? AND ExpectedCheckIn < ?
            AND Status IN ('Confirmed', 'CheckedIn', 'Completed')) AS Expected,
         (SELECT COUNT(DISTINCT b.BookingID)
          FROM Bookings b
          JOIN BookingDetails bd ON bd.BookingID = b.BookingID
          WHERE b.ExpectedCheckIn >= ? AND b.ExpectedCheckIn < ?
            AND b.Status IN ('Confirmed', 'CheckedIn', 'Completed')
            AND bd.ActualCheckIn >= ? AND bd.ActualCheckIn < ?) AS Completed`,
      [from, to, from, to, from, to]
    );
    return {
      expected: Number(rows[0].Expected),
      completed: Number(rows[0].Completed),
    };
  },

  // Thống kê booking dự kiến và đã check-out trong khoảng ngày
  async checkOutStats(from, to) {
    const [rows] = await db.query(
      `SELECT
         (SELECT COUNT(*) FROM Bookings
          WHERE ExpectedCheckOut >= ? AND ExpectedCheckOut < ?
            AND Status IN ('CheckedIn', 'Completed')) AS Expected,
         (SELECT COUNT(DISTINCT b.BookingID)
          FROM Bookings b
          JOIN BookingDetails bd ON bd.BookingID = b.BookingID
          WHERE b.ExpectedCheckOut >= ? AND b.ExpectedCheckOut < ?
            AND b.Status IN ('CheckedIn', 'Completed')
            AND bd.ActualCheckOut >= ? AND bd.ActualCheckOut < ?) AS Completed`,
      [from, to, from, to, from, to]
    );
    return {
      expected: Number(rows[0].Expected),
      completed: Number(rows[0].Completed),
    };
  },

  // Booking được tạo trong khoảng ngày
  async bookingsCreated(from, to) {
    const [rows] = await db.query(
      `SELECT COUNT(*) AS Total
       FROM Bookings
       WHERE BookingDate >= ? AND BookingDate < ?`,
      [from, to]
    );
    return Number(rows[0].Total);
  },

  // Dịch vụ bán chạy nhất
  async topServices(from, to, limit) {
    const [rows] = await db.query(
      `SELECT s.ServiceID, s.ServiceName, s.Unit,
              SUM(su.Quantity) AS TotalQuantity, SUM(su.SubTotal) AS Revenue
       FROM ServiceUsages su
       JOIN Services s ON s.ServiceID = su.ServiceID
       JOIN BookingDetails bd ON bd.DetailID = su.DetailID
       JOIN Invoices i ON i.BookingID = bd.BookingID
       WHERE i.PaymentStatus = 'Paid' AND i.PaidAt >= ? AND i.PaidAt < ?
       GROUP BY s.ServiceID, s.ServiceName, s.Unit
       ORDER BY Revenue DESC, s.ServiceID
       LIMIT ?`,
      [from, to, limit]
    );
    return rows;
  },

  // Số phòng theo từng trạng thái
  async roomStatusCounts() {
    const [rows] = await db.query('SELECT Status, COUNT(*) AS Count FROM Rooms GROUP BY Status');
    return rows;
  },

  // Tổng số khách đang ở
  async guestsInHouse() {
    const [rows] = await db.query(
      `SELECT COALESCE(SUM(bd.GuestCount), 0) AS Total
       FROM BookingDetails bd
       JOIN Bookings b ON b.BookingID = bd.BookingID
       WHERE b.Status = 'CheckedIn'`
    );
    return Number(rows[0].Total);
  },

  // Số đơn đã cọc dự kiến nhận phòng
  async expectedArrivals(from, to) {
    const [rows] = await db.query(
      `SELECT COUNT(*) AS n FROM Bookings
       WHERE Status = 'Confirmed' AND ExpectedCheckIn >= ? AND ExpectedCheckIn < ?`,
      [from, to]
    );
    return Number(rows[0].n);
  },

  // Số đơn đang ở dự kiến trả phòng
  async expectedDepartures(from, to) {
    const [rows] = await db.query(
      `SELECT COUNT(*) AS n FROM Bookings
       WHERE Status = 'CheckedIn' AND ExpectedCheckOut >= ? AND ExpectedCheckOut < ?`,
      [from, to]
    );
    return Number(rows[0].n);
  },

  // Số đơn đang chờ cọc
  async pendingBookings() {
    const [rows] = await db.query("SELECT COUNT(*) AS n FROM Bookings WHERE Status = 'Pending'");
    return Number(rows[0].n);
  },
};

module.exports = StatsModel;