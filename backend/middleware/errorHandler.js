const HttpError = require('../utils/httpError');

const DUPLICATE_MESSAGES = {
  username: 'Tên đăng nhập đã tồn tại',
  email: 'Email đã được sử dụng',
  phone: 'Số điện thoại đã được sử dụng',
  identitynumber: 'CCCD/CMND đã được sử dụng',
};

const duplicateMessage = (err) => {
  const match = /for key '([^']+)'/.exec(err.sqlMessage || '');
  const key = match ? match[1].split('.').pop().toLowerCase() : '';
  return DUPLICATE_MESSAGES[key] || 'Thông tin đã tồn tại trong hệ thống';
};

const toResponse = (err) => {
  if (err instanceof HttpError) return [err.status, err.message];
  if (err.code === 'ER_DUP_ENTRY') return [409, duplicateMessage(err)];
  if (err.code === 'ER_ROW_IS_REFERENCED_2') {
    return [409, 'Dữ liệu đang được tham chiếu bởi dữ liệu khác nên không thể xóa'];
  }
  console.error(err);
  return [500, 'Lỗi máy chủ'];
};

const errorHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);
  const [status, message] = toResponse(err);
  return res.status(status).json({ success: false, message });
};

module.exports = errorHandler;
