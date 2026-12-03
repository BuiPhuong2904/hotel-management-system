const HttpError = require('./httpError');

const ROLES = ['Admin', 'Staff', 'Customer'];
const STAFF_ROLES = ['Admin', 'Staff'];
const STATUSES = ['Active', 'Inactive', 'Blocked'];

const USERNAME_PATTERN = /^[A-Za-z0-9_.]{3,50}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^\+?\d{9,15}$/;
const IDENTITY_PATTERN = /^[A-Za-z0-9]{6,20}$/;

const MESSAGES = {
  username: 'Tên đăng nhập gồm 3-50 ký tự: chữ, số, dấu chấm hoặc gạch dưới',
  password: 'Mật khẩu phải từ 8 ký tự và không quá 72 byte',
  role: 'Quyền phải là Admin, Staff hoặc Customer',
  status: `Trạng thái phải là một trong: ${STATUSES.join(', ')}`,
  invalidId: 'Mã người dùng không hợp lệ',
};


const optional = (value) => {
  const text = String(value ?? '').trim();
  return text === '' ? null : text;
};

const normalizePhone = (value) => {
  const text = optional(value);
  return text ? text.replace(/[\s.\-()]/g, '') : null;
};

const normalizeEmail = (value) => {
  const text = optional(value);
  return text ? text.toLowerCase() : null;
};


const isValidId = (value) => /^\d+$/.test(String(value)) && Number(value) > 0;

// bcrypt chỉ dùng 72 byte đầu nên giới hạn theo byte, không theo số ký tự
const isValidPassword = (password) =>
  typeof password === 'string' && password.length >= 8 && Buffer.byteLength(password) <= 72;

const assertValidPassword = (password) => {
  if (!isValidPassword(password)) throw new HttpError(400, MESSAGES.password);
};

const assertValidUsername = (username) => {
  if (!USERNAME_PATTERN.test(username)) throw new HttpError(400, MESSAGES.username);
};

/**
 * Kiểm tra và chuẩn hóa các trường hồ sơ.
 * @returns {{ FullName, Phone, Email, IdentityNumber, Address, Note }}
 * @throws {HttpError} 400 kèm thông báo của trường đầu tiên bị sai
 */
const parseProfile = (profile, { requirePhone = false, requireEmail = false } = {}) => {
  const FullName = String(profile.FullName ?? '').trim();
  const Phone = normalizePhone(profile.Phone);
  const Email = normalizeEmail(profile.Email);
  const IdentityNumber = optional(profile.IdentityNumber);
  const Address = optional(profile.Address);
  const Note = optional(profile.Note);

  const check = (failed, message) => {
    if (failed) throw new HttpError(400, message);
  };
  check(!FullName || FullName.length > 100, 'Họ tên bắt buộc và tối đa 100 ký tự');
  check(requirePhone && !Phone, 'Vui lòng nhập số điện thoại');
  check(Phone && !PHONE_PATTERN.test(Phone), 'Số điện thoại không hợp lệ');
  check(requireEmail && !Email, 'Vui lòng nhập email');
  check(Email && (!EMAIL_PATTERN.test(Email) || Email.length > 100), 'Email không hợp lệ');
  check(
    IdentityNumber && !IDENTITY_PATTERN.test(IdentityNumber),
    'CCCD/CMND không hợp lệ (6-20 ký tự chữ và số)'
  );
  check(Address && Address.length > 255, 'Địa chỉ tối đa 255 ký tự');
  check(Note && Note.length > 255, 'Ghi chú tối đa 255 ký tự');

  return { FullName, Phone, Email, IdentityNumber, Address, Note };
};

// Khách hàng cần số điện thoại (dùng để đặt phòng), nhân viên cần email (để nhận thư hệ thống)
const profileRulesFor = (role) => ({
  requirePhone: role === 'Customer',
  requireEmail: STAFF_ROLES.includes(role),
});

module.exports = {
  ROLES,
  STAFF_ROLES,
  STATUSES,
  MESSAGES,
  normalizePhone,
  normalizeEmail,
  isValidId,
  assertValidPassword,
  assertValidUsername,
  parseProfile,
  profileRulesFor,
};
