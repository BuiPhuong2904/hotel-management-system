const db = require('../config/db');

const PUBLIC_COLUMNS = `u.UserID, u.Username, u.Role, u.FullName, u.IdentityNumber,
  u.Phone, u.Email, u.Address, u.Status, u.Note, u.LastLoginAt, u.CreatedAt, u.UpdatedAt`;

// Số lượt lưu trú, tổng chi tiêu (hóa đơn đã thanh toán) và việc khách có đang ở hay không
const STATS_COLUMNS = `
  (SELECT COUNT(*) FROM Bookings b
    WHERE b.UserID = u.UserID AND b.Status IN ('CheckedIn', 'Completed')) AS StayCount,
  (SELECT COALESCE(SUM(i.TotalAmount), 0) FROM Invoices i
    JOIN Bookings b ON b.BookingID = i.BookingID
    WHERE b.UserID = u.UserID AND i.PaymentStatus = 'Paid') AS TotalSpent,
  EXISTS (SELECT 1 FROM Bookings b
    WHERE b.UserID = u.UserID AND b.Status = 'CheckedIn') AS IsStaying`;

const withStats = (row) => ({
  ...row,
  StayCount: Number(row.StayCount),
  TotalSpent: Number(row.TotalSpent),
  IsStaying: Boolean(row.IsStaying),
});

const escapeLike = (text) => `%${text.replace(/[\\%_]/g, '\\$&')}%`;

const withTransaction = async (work) => {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const result = await work(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
};

// Cột được phép cập nhật qua UserModel.update
const UPDATABLE = ['FullName', 'IdentityNumber', 'Phone', 'Email', 'Address', 'Note', 'Role', 'Status'];

const UserModel = {

  async findAll({ roles, status, search } = {}) {
    let sql = `SELECT ${PUBLIC_COLUMNS}, ${STATS_COLUMNS} FROM Users u WHERE 1 = 1`;
    const params = [];
    if (roles && roles.length) {
      sql += ' AND u.Role IN (?)';
      params.push(roles);
    }
    if (status) {
      sql += ' AND u.Status = ?';
      params.push(status);
    }
    if (search) {
      const like = escapeLike(search);
      sql += ` AND (u.Username LIKE ? OR u.FullName LIKE ? OR u.Phone LIKE ?
                    OR u.Email LIKE ? OR u.IdentityNumber LIKE ?)`;
      params.push(like, like, like, like, like);
    }
    sql += ' ORDER BY u.UserID';
    const [rows] = await db.query(sql, params);
    return rows.map(withStats);
  },

  // Số liệu tổng hợp cho các thẻ thống kê (không phụ thuộc bộ lọc tìm kiếm)
  async summarize(roles) {
    const [rows] = await db.query(
      `SELECT COUNT(*) AS Total,
              COALESCE(SUM(s.Status = 'Active'), 0) AS Active,
              COALESCE(SUM(s.Status = 'Inactive'), 0) AS Inactive,
              COALESCE(SUM(s.Status = 'Blocked'), 0) AS Blocked,
              COALESCE(SUM(s.Role = 'Admin'), 0) AS Admins,
              COALESCE(SUM(s.Role = 'Staff'), 0) AS Staffs,
              COALESCE(SUM(s.Email IS NULL OR s.IdentityNumber IS NULL), 0) AS Incomplete,
              COALESCE(SUM(s.IsStaying), 0) AS Staying
       FROM (SELECT u.Role, u.Status, u.Email, u.IdentityNumber,
                    EXISTS (SELECT 1 FROM Bookings b
                            WHERE b.UserID = u.UserID AND b.Status = 'CheckedIn') AS IsStaying
             FROM Users u
             WHERE u.Role IN (?)) s`,
      [roles]
    );
    return Object.fromEntries(Object.entries(rows[0]).map(([key, value]) => [key, Number(value)]));
  },

  async findById(id) {
    const [rows] = await db.query(
      `SELECT ${PUBLIC_COLUMNS}, ${STATS_COLUMNS} FROM Users u WHERE u.UserID = ?`,
      [id]
    );
    return rows[0] ? withStats(rows[0]) : null;
  },

  // Thông tin tối thiểu để middleware xác thực token
  async findAuthById(id) {
    const [rows] = await db.query(
      `SELECT UserID, Username, Role, FullName, Status, TokenVersion FROM Users WHERE UserID = ?`,
      [id]
    );
    return rows[0] || null;
  },

  async findByUsername(username) {
    const [rows] = await db.query(
      `SELECT ${PUBLIC_COLUMNS}, u.PasswordHash, u.TokenVersion FROM Users u WHERE u.Username = ?`,
      [username]
    );
    return rows[0] || null;
  },

  // Tìm theo tên đăng nhập, email hoặc số điện thoại (ưu tiên khớp tên đăng nhập)
  async findByLogin(identifier, { phone, email } = {}) {
    const [rows] = await db.query(
      `SELECT ${PUBLIC_COLUMNS}, u.PasswordHash, u.TokenVersion
       FROM Users u
       WHERE u.Username = ? OR u.Email = ? OR u.Phone = ?
       ORDER BY (u.Username = ?) DESC
       LIMIT 1`,
      [identifier, email || identifier, phone || identifier, identifier]
    );
    return rows[0] || null;
  },

  async usernameExists(username) {
    const [rows] = await db.query('SELECT 1 FROM Users WHERE Username = ? LIMIT 1', [username]);
    return rows.length > 0;
  },

  // Lịch sử đặt phòng của khách hàng
  async getBookingHistory(userId, limit = 10) {
    const [rows] = await db.query(
      `SELECT b.BookingID, b.BookingDate, b.ExpectedCheckIn, b.ExpectedCheckOut,
              b.Status, b.BookingSource, i.PaymentStatus,
              COALESCE(i.TotalAmount,
                (SELECT COALESCE(SUM(d.SubTotal + d.TimeSurcharge), 0)
                 FROM BookingDetails d WHERE d.BookingID = b.BookingID)) AS Total
       FROM Bookings b
       LEFT JOIN Invoices i ON i.BookingID = b.BookingID
       WHERE b.UserID = ?
       ORDER BY b.BookingDate DESC, b.BookingID DESC
       LIMIT ?`,
      [userId, limit]
    );
    return rows.map((row) => ({ ...row, Total: Number(row.Total) }));
  },

  // Các thao tác nghiệp vụ nhân viên đã thực hiện (đặt phòng trực tiếp, lập hóa đơn)
  async getStaffActivity(userId, limit = 10) {
    const [rows] = await db.query(
      `(SELECT 'Booking' AS Type, b.BookingID AS RefID, b.BookingDate AS OccurredAt,
               b.Status AS RefStatus
        FROM Bookings b WHERE b.CreatedBy = ?)
       UNION ALL
       (SELECT 'Invoice' AS Type, i.InvoiceID AS RefID, i.PaidAt AS OccurredAt,
               i.PaymentStatus AS RefStatus
        FROM Invoices i WHERE i.CreatedBy = ? AND i.PaidAt IS NOT NULL)
       ORDER BY OccurredAt DESC
       LIMIT ?`,
      [userId, userId, limit]
    );
    return rows;
  },

  // Số giao dịch gắn với tài khoản (đặt phòng, hóa đơn) — có giao dịch thì không được xóa
  async countTransactions(id) {
    const [rows] = await db.query(
      `SELECT (SELECT COUNT(*) FROM Bookings WHERE UserID = ? OR CreatedBy = ?)
            + (SELECT COUNT(*) FROM Invoices WHERE CreatedBy = ?) AS Total`,
      [id, id, id]
    );
    return Number(rows[0].Total);
  },

  // ---------- Ghi dữ liệu ----------

  async create({
    Username,
    PasswordHash,
    Role = 'Customer',
    FullName,
    IdentityNumber = null,
    Phone = null,
    Email = null,
    Address = null,
    Note = null,
  }) {
    const [result] = await db.query(
      `INSERT INTO Users (Username, PasswordHash, Role, FullName, IdentityNumber, Phone, Email, Address, Note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [Username, PasswordHash, Role, FullName, IdentityNumber, Phone, Email, Address, Note]
    );
    return result.insertId;
  },

  // Cập nhật các trường được truyền vào; đổi quyền/trạng thái thì thu hồi mọi phiên đăng nhập
  async update(id, fields, { revokeSessions = false } = {}) {
    const columns = UPDATABLE.filter((column) => fields[column] !== undefined);
    if (!columns.length && !revokeSessions) return false;
    const sets = columns.map((column) => `${column} = ?`);
    if (revokeSessions) sets.push('TokenVersion = TokenVersion + 1');
    const [result] = await db.query(`UPDATE Users SET ${sets.join(', ')} WHERE UserID = ?`, [
      ...columns.map((column) => fields[column]),
      id,
    ]);
    return result.affectedRows > 0;
  },

  async updateProfile(id, { FullName, IdentityNumber, Phone, Email, Address, Note }) {
    return UserModel.update(id, { FullName, IdentityNumber, Phone, Email, Address, Note });
  },

  async updateRole(id, role) {
    return UserModel.update(id, { Role: role }, { revokeSessions: true });
  },

  // Khóa / mở khóa / ngừng hoạt động tài khoản
  async updateStatus(id, status) {
    return UserModel.update(id, { Status: status }, { revokeSessions: true });
  },

  // Đổi mật khẩu đồng thời đăng xuất mọi phiên cũ
  async updatePassword(id, passwordHash) {
    const [result] = await db.query(
      'UPDATE Users SET PasswordHash = ?, TokenVersion = TokenVersion + 1 WHERE UserID = ?',
      [passwordHash, id]
    );
    return result.affectedRows > 0;
  },

  // Vô hiệu hóa mọi token đã cấp (dùng khi đăng xuất)
  async revokeTokens(id) {
    const [result] = await db.query(
      'UPDATE Users SET TokenVersion = TokenVersion + 1 WHERE UserID = ?',
      [id]
    );
    return result.affectedRows > 0;
  },

  async touchLastLogin(id) {
    await db.query('UPDATE Users SET LastLoginAt = NOW() WHERE UserID = ?', [id]);
  },

  async remove(id) {
    const [result] = await db.query('DELETE FROM Users WHERE UserID = ?', [id]);
    return result.affectedRows > 0;
  },

  // ---------- Đặt lại / cài đặt mật khẩu ----------

  // Tạo yêu cầu mới và hủy các yêu cầu cũ chưa dùng của tài khoản
  async createPasswordReset({ userId, purpose = 'Reset', otpHash = null, otpTtl = 0, tokenHash, tokenTtl }) {
    return withTransaction(async (conn) => {
      await conn.query(
        'UPDATE PasswordResets SET UsedAt = NOW() WHERE UserID = ? AND UsedAt IS NULL',
        [userId]
      );
      const [result] = await conn.query(
        `INSERT INTO PasswordResets
           (UserID, Purpose, OtpHash, OtpExpiresAt, TokenHash, TokenExpiresAt)
         VALUES (?, ?, ?, IF(? IS NULL, NULL, DATE_ADD(NOW(), INTERVAL ? SECOND)),
                 ?, DATE_ADD(NOW(), INTERVAL ? SECOND))`,
        [userId, purpose, otpHash, otpHash, otpTtl, tokenHash, tokenTtl]
      );
      return result.insertId;
    });
  },

  // Yêu cầu gần nhất của tài khoản kèm trạng thái hết hạn (tính theo giờ database)
  async findLatestReset(userId) {
    const [rows] = await db.query(
      `SELECT ResetID, UserID, Purpose, OtpHash, Attempts, UsedAt,
              (OtpExpiresAt IS NULL OR OtpExpiresAt <= NOW()) AS OtpExpired,
              TIMESTAMPDIFF(SECOND, CreatedAt, NOW()) AS AgeSeconds
       FROM PasswordResets
       WHERE UserID = ?
       ORDER BY CreatedAt DESC, ResetID DESC
       LIMIT 1`,
      [userId]
    );
    return rows[0] ? { ...rows[0], OtpExpired: Boolean(rows[0].OtpExpired) } : null;
  },

  async recordFailedOtp(resetId) {
    await db.query('UPDATE PasswordResets SET Attempts = Attempts + 1 WHERE ResetID = ?', [resetId]);
  },

  // OTP đúng: xóa OTP (chỉ dùng 1 lần) và cấp token đặt mật khẩu mới
  async consumeOtp(resetId, tokenHash, tokenTtl) {
    const [result] = await db.query(
      `UPDATE PasswordResets
       SET OtpHash = NULL, TokenHash = ?, TokenExpiresAt = DATE_ADD(NOW(), INTERVAL ? SECOND)
       WHERE ResetID = ? AND OtpHash IS NOT NULL AND UsedAt IS NULL AND OtpExpiresAt > NOW()`,
      [tokenHash, tokenTtl, resetId]
    );
    return result.affectedRows > 0;
  },

  async findResetByToken(tokenHash) {
    const [rows] = await db.query(
      `SELECT ResetID, UserID, Purpose
       FROM PasswordResets
       WHERE TokenHash = ? AND UsedAt IS NULL AND TokenExpiresAt > NOW()`,
      [tokenHash]
    );
    return rows[0] || null;
  },

  // Đánh dấu token đã dùng và đổi mật khẩu trong cùng một transaction
  async completePasswordReset(resetId, userId, passwordHash) {
    return withTransaction(async (conn) => {
      const [used] = await conn.query(
        `UPDATE PasswordResets SET UsedAt = NOW()
         WHERE ResetID = ? AND UsedAt IS NULL AND TokenExpiresAt > NOW()`,
        [resetId]
      );
      if (used.affectedRows === 0) return false;
      await conn.query(
        'UPDATE PasswordResets SET UsedAt = NOW() WHERE UserID = ? AND UsedAt IS NULL',
        [userId]
      );
      await conn.query(
        'UPDATE Users SET PasswordHash = ?, TokenVersion = TokenVersion + 1 WHERE UserID = ?',
        [passwordHash, userId]
      );
      return true;
    });
  },
};

module.exports = UserModel;
