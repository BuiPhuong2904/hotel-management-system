const crypto = require('crypto');
const UserModel = require('../models/userModel');
const mailer = require('../utils/mailer');
const HttpError = require('../utils/httpError');
const { signToken } = require('../middleware/auth');
const {
  hashPassword,
  verifyPassword,
  generateTemporaryPassword,
  generateToken,
  hashToken,
} = require('../utils/security');
const {
  ROLES,
  STAFF_ROLES,
  STATUSES,
  MESSAGES,
  isValidId,
  assertValidPassword,
  assertValidUsername,
  parseProfile,
  profileRulesFor,
} = require('../utils/userValidation');

// Lỗi trong các hàm async được Express 5 chuyển tới middleware/errorHandler.js

const SETUP_LINK_TTL_HOURS = 72;

// ---------- Tiện ích ----------

// Admin thao tác được với mọi tài khoản; Lễ tân (Staff) chỉ với khách hàng
const canManage = (actor, target) => actor.role === 'Admin' || target.Role === 'Customer';
const isSelf = (actor, target) => actor.id === target.UserID;

// Không cho tự đổi quyền/trạng thái/xóa chính mình (tránh tự khóa mất quyền quản trị)
const assertNotSelf = (req, target, message) => {
  if (isSelf(req.user, target)) throw new HttpError(400, message);
};

// Lấy tài khoản theo :id và kiểm tra quyền thao tác; không hợp lệ thì ném lỗi 400/403/404
const loadTarget = async (req, action) => {
  if (!isValidId(req.params.id)) throw new HttpError(400, MESSAGES.invalidId);
  const target = await UserModel.findById(req.params.id);
  if (!target) throw new HttpError(404, 'Không tìm thấy người dùng');
  if (!canManage(req.user, target)) {
    throw new HttpError(403, `Bạn không có quyền ${action} tài khoản này`);
  }
  return target;
};

// Mật khẩu không bắt buộc trong body: trả '' nếu không gửi, sai định dạng thì báo lỗi
const readOptionalPassword = (value) => {
  const password = value === undefined ? '' : String(value);
  if (password) assertValidPassword(password);
  return password;
};

// Sinh tên đăng nhập: khách hàng dùng số điện thoại, nhân viên dùng phần trước @ của email
const generateUsername = async ({ Role, Phone, Email }) => {
  const source = Role === 'Customer' ? Phone : (Email || '').split('@')[0];
  let base = String(source || '').replace(/[^A-Za-z0-9_.]/g, '').slice(0, 45);
  if (base.length < 3) base = `${Role.toLowerCase()}${base}`;
  for (let i = 0; i < 20; i += 1) {
    const candidate = i === 0 ? base : `${base}${i + 1}`;
    if (!(await UserModel.usernameExists(candidate))) return candidate;
  }
  return `${base.slice(0, 40)}${crypto.randomInt(10000, 99999)}`;
};

/**
 * Gửi thông tin đăng nhập (kèm link cài đặt mật khẩu) tới email của tài khoản.
 * Lỗi gửi mail không làm hỏng thao tác chính, chỉ ghi log.
 * @returns {Promise<boolean>} true nếu email thực sự được gửi đi
 */
const sendCredentials = async (user, { temporaryPassword, reason }) => {
  if (!user.Email) return false;
  try {
    const token = generateToken();
    await UserModel.createPasswordReset({
      userId: user.UserID,
      purpose: 'Setup',
      tokenHash: hashToken(token),
      tokenTtl: SETUP_LINK_TTL_HOURS * 3600,
    });
    const { delivered } = await mailer.sendCredentialsMail({
      to: user.Email,
      fullName: user.FullName,
      username: user.Username,
      temporaryPassword,
      setupLink: mailer.clientUrl(`/forgot-password?token=${token}`),
      linkHours: SETUP_LINK_TTL_HOURS,
      reason,
    });
    return delivered;
  } catch (err) {
    console.error('[users] Gửi email thông tin tài khoản thất bại:', err.message);
    return false;
  }
};

// Chỉ trả mật khẩu tạm cho người thao tác khi không gửi được email cho chủ tài khoản
const credentialsMeta = (user, temporaryPassword, emailSent) => ({
  emailSent,
  username: user.Username,
  ...(temporaryPassword && !emailSent ? { temporaryPassword } : {}),
});

const parseRoles = (value) =>
  String(value ?? '')
    .split(',')
    .map((role) => role.trim())
    .filter(Boolean);

// Gắn lịch sử đặt phòng (khách hàng) hoặc nhật ký thao tác (nhân viên)
const withDetails = async (user) =>
  user.Role === 'Customer'
    ? { ...user, Bookings: await UserModel.getBookingHistory(user.UserID) }
    : { ...user, Activities: await UserModel.getStaffActivity(user.UserID) };

// ---------- Dành cho Admin và Lễ tân ----------

// GET /api/v1/users?role=Admin,Staff&status=Active&search=
exports.getUsers = async (req, res) => {
  const { status } = req.query;
  let roles = parseRoles(req.query.role);
  if (roles.some((role) => !ROLES.includes(role))) throw new HttpError(400, 'Quyền không hợp lệ');
  if (status && !STATUSES.includes(status)) throw new HttpError(400, 'Trạng thái không hợp lệ');

  // Lễ tân chỉ được xem danh sách khách hàng
  if (req.user.role === 'Staff') roles = ['Customer'];
  const scope = roles.length ? roles : ROLES;
  const search = String(req.query.search ?? '').trim().slice(0, 100);

  const [users, summary] = await Promise.all([
    UserModel.findAll({ roles: scope, status, search: search || undefined }),
    UserModel.summarize(scope),
  ]);
  return res.json({ success: true, data: users, summary });
};

// GET /api/v1/users/:id
exports.getUserById = async (req, res) => {
  const target = await loadTarget(req, 'xem');
  return res.json({ success: true, data: await withDetails(target) });
};

// POST /api/v1/users
// Admin tạo mọi loại tài khoản; Lễ tân chỉ tạo tài khoản khách hàng.
// Không truyền Username/Password thì hệ thống tự sinh và gửi qua email.
exports.createUser = async (req, res) => {
  const body = req.body || {};
  const actorIsStaff = req.user.role === 'Staff';
  const Role = body.Role ?? (actorIsStaff ? 'Customer' : undefined);
  if (!ROLES.includes(Role)) throw new HttpError(400, MESSAGES.role);
  if (actorIsStaff && Role !== 'Customer') {
    throw new HttpError(403, 'Lễ tân chỉ được tạo tài khoản khách hàng');
  }

  const profile = parseProfile(body, profileRulesFor(Role));
  let Username = String(body.Username ?? '').trim();
  if (Username) assertValidUsername(Username);
  else Username = await generateUsername({ Role, ...profile });

  const providedPassword = readOptionalPassword(body.Password);
  const temporaryPassword = providedPassword ? null : generateTemporaryPassword();
  const PasswordHash = await hashPassword(providedPassword || temporaryPassword);

  const id = await UserModel.create({ Username, PasswordHash, Role, ...profile });
  const user = await UserModel.findById(id);
  const emailSent = await sendCredentials(user, { temporaryPassword, reason: 'created' });

  return res.status(201).json({
    success: true,
    message: emailSent ? 'Đã tạo tài khoản và gửi thông tin đăng nhập qua email' : 'Đã tạo tài khoản',
    data: user,
    credentials: credentialsMeta(user, temporaryPassword, emailSent),
  });
};

// PUT /api/v1/users/:id   body: { FullName, Phone, Email, IdentityNumber, Address, Note, Role?, Status? }
exports.updateUser = async (req, res) => {
  const target = await loadTarget(req, 'sửa');
  const body = req.body || {};

  const Role = body.Role ?? target.Role;
  const Status = body.Status ?? target.Status;
  const roleChanged = Role !== target.Role;
  const statusChanged = Status !== target.Status;

  if (roleChanged) {
    if (!ROLES.includes(Role)) throw new HttpError(400, MESSAGES.role);
    if (req.user.role !== 'Admin') throw new HttpError(403, 'Chỉ quản trị viên được đổi quyền');
    assertNotSelf(req, target, 'Không thể tự thay đổi quyền của chính mình');
  }
  if (statusChanged) {
    if (!STATUSES.includes(Status)) throw new HttpError(400, MESSAGES.status);
    assertNotSelf(req, target, 'Không thể tự thay đổi trạng thái của chính mình');
  }

  const profile = parseProfile({ ...target, ...body }, profileRulesFor(Role));
  // Đổi quyền hoặc trạng thái thì đăng xuất mọi phiên để quyền mới có hiệu lực ngay
  await UserModel.update(
    target.UserID,
    { ...profile, Role, Status },
    { revokeSessions: roleChanged || statusChanged }
  );
  const user = await UserModel.findById(target.UserID);
  return res.json({ success: true, message: 'Đã cập nhật tài khoản', data: user });
};

// DELETE /api/v1/users/:id   (chỉ Admin; tài khoản đã phát sinh giao dịch thì phải khóa thay vì xóa)
exports.deleteUser = async (req, res) => {
  const target = await loadTarget(req, 'xóa');
  assertNotSelf(req, target, 'Không thể tự xóa tài khoản của chính mình');

  if ((await UserModel.countTransactions(target.UserID)) > 0) {
    throw new HttpError(
      409,
      'Tài khoản đã phát sinh đặt phòng/hóa đơn nên không thể xóa, hãy khóa hoặc ngừng hoạt động thay thế'
    );
  }
  await UserModel.remove(target.UserID);
  return res.json({ success: true, message: 'Đã xóa tài khoản' });
};

// PATCH /api/v1/users/:id/role   body: { Role }  (chỉ Admin)
exports.updateRole = async (req, res) => {
  const { Role } = req.body || {};
  if (!ROLES.includes(Role)) throw new HttpError(400, MESSAGES.role);
  const target = await loadTarget(req, 'đổi quyền');
  assertNotSelf(req, target, 'Không thể tự thay đổi quyền của chính mình');
  if (STAFF_ROLES.includes(Role) && !target.Email) {
    throw new HttpError(400, 'Tài khoản nhân viên cần có email, hãy cập nhật hồ sơ trước');
  }

  await UserModel.updateRole(target.UserID, Role);
  const user = await UserModel.findById(target.UserID);
  return res.json({ success: true, message: 'Đã cập nhật quyền', data: user });
};

// ---------- Khóa / mở khóa / đổi trạng thái ----------

const STATUS_MESSAGES = {
  Active: 'Đã mở khóa tài khoản',
  Inactive: 'Đã chuyển tài khoản sang ngừng hoạt động',
  Blocked: 'Đã khóa tài khoản',
};

const changeStatus = async (req, res, Status) => {
  if (!STATUSES.includes(Status)) throw new HttpError(400, MESSAGES.status);
  const target = await loadTarget(req, 'đổi trạng thái');
  assertNotSelf(req, target, 'Không thể tự thay đổi trạng thái của chính mình');

  if (target.Status !== Status) await UserModel.updateStatus(target.UserID, Status);
  const user = await UserModel.findById(target.UserID);
  return res.json({ success: true, message: STATUS_MESSAGES[Status], data: user });
};

// PATCH /api/v1/users/:id/status   body: { Status }  (Active | Inactive | Blocked)
exports.updateStatus = (req, res) => changeStatus(req, res, (req.body || {}).Status);
// PATCH /api/v1/users/:id/lock   → Blocked, mọi phiên đăng nhập bị thu hồi ngay
exports.lockUser = (req, res) => changeStatus(req, res, 'Blocked');
// PATCH /api/v1/users/:id/unlock → Active
exports.unlockUser = (req, res) => changeStatus(req, res, 'Active');

// PATCH /api/v1/users/:id/password   body: { NewPassword? }
// Có NewPassword: đặt đúng mật khẩu đó. Không có: sinh mật khẩu tạm và gửi qua email.
exports.resetPassword = async (req, res) => {
  const target = await loadTarget(req, 'cấp lại mật khẩu cho');
  const provided = readOptionalPassword((req.body || {}).NewPassword);
  const temporaryPassword = provided ? null : generateTemporaryPassword();

  await UserModel.updatePassword(target.UserID, await hashPassword(provided || temporaryPassword));
  const emailSent = temporaryPassword
    ? await sendCredentials(target, { temporaryPassword, reason: 'reset' })
    : false;

  return res.json({
    success: true,
    message: emailSent ? 'Đã cấp lại mật khẩu và gửi qua email' : 'Đã đặt lại mật khẩu',
    credentials: credentialsMeta(target, temporaryPassword, emailSent),
  });
};

// ---------- Mọi người dùng đã đăng nhập ----------

// PUT /api/v1/users/me
exports.updateMe = async (req, res) => {
  const me = await UserModel.findById(req.user.id);
  if (!me) throw new HttpError(404, 'Không tìm thấy tài khoản');

  const profile = parseProfile({ ...me, ...(req.body || {}) }, profileRulesFor(me.Role));
  // Ghi chú hồ sơ do khách sạn quản lý, người dùng không tự sửa được
  await UserModel.updateProfile(me.UserID, { ...profile, Note: me.Note });
  const user = await UserModel.findById(me.UserID);
  return res.json({ success: true, message: 'Đã cập nhật hồ sơ', data: user });
};

// PUT /api/v1/users/me/password   body: { CurrentPassword, NewPassword }
// Đổi mật khẩu đăng xuất các phiên khác và trả token mới cho phiên hiện tại
exports.changeMyPassword = async (req, res) => {
  const body = req.body || {};
  const CurrentPassword = String(body.CurrentPassword ?? '');
  const NewPassword = String(body.NewPassword ?? '');
  if (!CurrentPassword) throw new HttpError(400, 'Vui lòng nhập mật khẩu hiện tại');
  assertValidPassword(NewPassword);
  if (NewPassword === CurrentPassword) {
    throw new HttpError(400, 'Mật khẩu mới phải khác mật khẩu hiện tại');
  }

  const me = await UserModel.findByUsername(req.user.username);
  if (!me || !(await verifyPassword(CurrentPassword, me.PasswordHash))) {
    throw new HttpError(400, 'Mật khẩu hiện tại không đúng');
  }

  await UserModel.updatePassword(me.UserID, await hashPassword(NewPassword));
  const fresh = await UserModel.findAuthById(me.UserID);
  mailer.notifyPasswordChanged(me);
  return res.json({
    success: true,
    message: 'Đã đổi mật khẩu',
    data: { token: signToken(fresh) },
  });
};
