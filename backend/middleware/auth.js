const jwt = require('jsonwebtoken');
const UserModel = require('../models/userModel');

// Vai trò trong hệ thống: Admin (Quản trị viên), Staff (Lễ tân), Customer (Khách hàng)
const ROLES = Object.freeze({ ADMIN: 'Admin', STAFF: 'Staff', CUSTOMER: 'Customer' });
const JWT_ALGORITHM = 'HS256';

const getSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('Thiếu JWT_SECRET trong file .env');
  return secret;
};

const deny = (res, status, message, code) =>
  res.status(status).json({ success: false, message, code });

// Ký JWT. "tv" (token version) phải khớp Users.TokenVersion thì token mới còn hiệu lực
const signToken = (user, { remember = false } = {}) => {
  const expiresIn = remember
    ? process.env.JWT_REMEMBER_EXPIRES_IN || '30d'
    : process.env.JWT_EXPIRES_IN || '1d';
  return jwt.sign(
    { id: user.UserID, role: user.Role, tv: user.TokenVersion ?? 0 },
    getSecret(),
    { expiresIn, algorithm: JWT_ALGORITHM }
  );
};

const extractToken = (req) => {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  return scheme === 'Bearer' && token ? token : null;
};

// Kiểm tra token: chữ ký, hạn dùng, tài khoản còn hoạt động và chưa bị thu hồi (đăng xuất)
const verifyToken = async (req, res, next) => {
  try {
    const secret = getSecret();
    const token = extractToken(req);
    if (!token) return deny(res, 401, 'Bạn chưa đăng nhập', 'NO_TOKEN');

    let payload;
    try {
      payload = jwt.verify(token, secret, { algorithms: [JWT_ALGORITHM] });
    } catch (e) {
      if (e.name === 'TokenExpiredError') {
        return deny(res, 401, 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại', 'TOKEN_EXPIRED');
      }
      return deny(res, 401, 'Phiên đăng nhập không hợp lệ', 'TOKEN_INVALID');
    }

    const user = await UserModel.findAuthById(payload.id);
    if (!user) return deny(res, 401, 'Tài khoản không tồn tại', 'ACCOUNT_NOT_FOUND');
    if (user.Status !== 'Active') {
      return deny(
        res,
        401,
        user.Status === 'Blocked' ? 'Tài khoản đã bị khóa' : 'Tài khoản đã ngừng hoạt động',
        'ACCOUNT_DISABLED'
      );
    }
    if ((payload.tv ?? 0) !== user.TokenVersion) {
      return deny(res, 401, 'Phiên đăng nhập đã kết thúc, vui lòng đăng nhập lại', 'TOKEN_REVOKED');
    }

    // Quyền luôn lấy từ database, không tin vào quyền ghi trong token
    req.user = { id: user.UserID, username: user.Username, role: user.Role, fullName: user.FullName };
    return next();
  } catch (err) {
    console.error(err);
    return deny(res, 500, 'Lỗi máy chủ');
  }
};

// Chỉ cho các quyền được liệt kê đi tiếp
const requireRole =
  (...roles) =>
  (req, res, next) => {
    if (!req.user) return deny(res, 401, 'Bạn chưa đăng nhập', 'NO_TOKEN');
    if (!roles.includes(req.user.role)) {
      return deny(res, 403, 'Bạn không có quyền thực hiện thao tác này', 'FORBIDDEN');
    }
    return next();
  };

module.exports = { ROLES, verifyToken, requireRole, getSecret, signToken };
