const UserModel = require('../models/userModel');
const mailer = require('../utils/mailer');
const HttpError = require('../utils/httpError');
const { createLimiter } = require('../utils/rateLimiter');
const { signToken } = require('../middleware/auth');
const {
  hashPassword,
  verifyPassword,
  TOKEN_PATTERN,
  generateToken,
  hashToken,
  generateOtp,
  hashOtp,
  safeEqual,
} = require('../utils/security');
const {
  normalizeEmail,
  normalizePhone,
  assertValidPassword,
  assertValidUsername,
  parseProfile,
} = require('../utils/userValidation');
const DUMMY_HASH = '$2a$12$Yo9f/CkzNlIzzJQqmhyNuO641QmY6qyYP829Smi2g3IPIjb7XLZjO';

const OTP_TTL_SECONDS = 5 * 60; // OTP hiệu lực 5 phút
const RESET_LINK_TTL_SECONDS = 15 * 60; // Link trong email hiệu lực 15 phút
const RESET_TOKEN_TTL_SECONDS = 10 * 60; // Token sau khi xác thực OTP hiệu lực 10 phút
const OTP_MAX_ATTEMPTS = 5;
const OTP_RESEND_COOLDOWN_SECONDS = 60;

const FIFTEEN_MINUTES = 15 * 60 * 1000;
const loginFailures = createLimiter({ windowMs: FIFTEEN_MINUTES, max: 5 });
const registerAttempts = createLimiter({ windowMs: 60 * 60 * 1000, max: 10 });
const forgotAttempts = createLimiter({ windowMs: FIFTEEN_MINUTES, max: 5 });
const otpAttempts = createLimiter({ windowMs: FIFTEEN_MINUTES, max: 15 });

const MESSAGES = {
  tooMany: 'Bạn thao tác quá nhiều lần, vui lòng thử lại sau ít phút',
  contactRequired: 'Vui lòng nhập email, số điện thoại hoặc tên đăng nhập',
  invalidOtp: 'Mã OTP không đúng hoặc đã hết hạn',
  otpLocked: 'Bạn đã nhập sai quá nhiều lần, vui lòng yêu cầu mã mới',
  invalidLink: 'Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn',
};

const consumeAttempt = (limiter, key) => {
  if (limiter.isLimited(key)) throw new HttpError(429, MESSAGES.tooMany);
  limiter.hit(key);
};


const findAccount = (identifier) =>
  UserModel.findByLogin(identifier, {
    email: normalizeEmail(identifier),
    phone: normalizePhone(identifier),
  });

// Lấy giá trị đầu tiên khác rỗng trong các trường của body (frontend cũ có thể gửi Email/Phone)
const readIdentifier = (body, ...keys) => {
  for (const key of keys) {
    const value = String(body[key] ?? '').trim();
    if (value) return value.slice(0, 100);
  }
  return '';
};

// Không bao giờ trả PasswordHash/TokenVersion ra ngoài
const toPublicUser = ({ PasswordHash, TokenVersion, ...user }) => user;

const sessionPayload = (user, options) => ({
  token: signToken(user, options),
  user: toPublicUser(user),
});


// POST /api/v1/auth/register  (khách hàng tự đăng ký, đăng nhập luôn sau khi tạo)
exports.register = async (req, res) => {
  if (registerAttempts.isLimited(req.ip)) throw new HttpError(429, MESSAGES.tooMany);

  const body = req.body || {};
  const Username = String(body.Username ?? '').trim();
  const Password = String(body.Password ?? '');
  assertValidUsername(Username);
  assertValidPassword(Password);
  const profile = parseProfile(body, { requirePhone: true });

  registerAttempts.hit(req.ip);
  const id = await UserModel.create({
    Username,
    PasswordHash: await hashPassword(Password),
    Role: 'Customer',
    FullName: profile.FullName,
    IdentityNumber: profile.IdentityNumber,
    Phone: profile.Phone,
    Email: profile.Email,
    Address: profile.Address,
  });
  await UserModel.touchLastLogin(id);
  const user = await UserModel.findByUsername(Username);
  return res.status(201).json({
    success: true,
    message: 'Đăng ký tài khoản thành công',
    data: sessionPayload(user),
  });
};

// POST /api/v1/auth/login   body: { Username (tên đăng nhập/email/SĐT), Password, RememberMe }
exports.login = async (req, res) => {
  const body = req.body || {};
  const identifier = readIdentifier(body, 'Username', 'Email', 'Phone');
  const Password = String(body.Password ?? '');
  if (!identifier || !Password) {
    throw new HttpError(400, 'Vui lòng nhập tên đăng nhập và mật khẩu');
  }

  // Chỉ đếm lần đăng nhập sai, theo IP + tài khoản
  const limitKey = `${req.ip}|${identifier.toLowerCase()}`;
  if (loginFailures.isLimited(limitKey)) throw new HttpError(429, MESSAGES.tooMany);

  const user = await findAccount(identifier);
  const passwordOk = await verifyPassword(Password, user ? user.PasswordHash : DUMMY_HASH);
  if (!user || !passwordOk) {
    loginFailures.hit(limitKey);
    throw new HttpError(401, 'Sai tên đăng nhập hoặc mật khẩu');
  }
  loginFailures.reset(limitKey);

  if (user.Status !== 'Active') {
    throw new HttpError(
      403,
      user.Status === 'Blocked'
        ? 'Tài khoản đã bị khóa, vui lòng liên hệ khách sạn để được hỗ trợ'
        : 'Tài khoản đã ngừng hoạt động'
    );
  }

  await UserModel.touchLastLogin(user.UserID);
  return res.json({
    success: true,
    message: 'Đăng nhập thành công',
    data: sessionPayload(user, { remember: body.RememberMe === true }),
  });
};

// POST /api/v1/auth/logout  (thu hồi mọi token đang có của tài khoản)
exports.logout = async (req, res) => {
  await UserModel.revokeTokens(req.user.id);
  return res.json({ success: true, message: 'Đã đăng xuất' });
};

// GET /api/v1/auth/me
exports.getMe = async (req, res) => {
  const user = await UserModel.findById(req.user.id);
  if (!user) throw new HttpError(404, 'Không tìm thấy tài khoản');
  return res.json({ success: true, data: { user } });
};


// POST /api/v1/auth/forgot-password   body: { Contact (email/SĐT/tên đăng nhập) }
exports.forgotPassword = async (req, res) => {
  const contact = readIdentifier(req.body || {}, 'Contact', 'Email', 'Username');
  if (!contact) throw new HttpError(400, MESSAGES.contactRequired);
  consumeAttempt(forgotAttempts, req.ip);

  const user = await findAccount(contact);
  if (user && user.Status === 'Active' && user.Email) {
    const latest = await UserModel.findLatestReset(user.UserID);
    const coolingDown = latest && !latest.UsedAt && latest.AgeSeconds < OTP_RESEND_COOLDOWN_SECONDS;
    if (!coolingDown) {
      const otp = generateOtp();
      const token = generateToken();
      await UserModel.createPasswordReset({
        userId: user.UserID,
        purpose: 'Reset',
        otpHash: hashOtp(user.UserID, otp),
        otpTtl: OTP_TTL_SECONDS,
        tokenHash: hashToken(token),
        tokenTtl: RESET_LINK_TTL_SECONDS,
      });
      // Gửi nền để thời gian phản hồi không phụ thuộc việc tài khoản có tồn tại
      mailer.sendInBackground(
        'Gửi email đặt lại mật khẩu',
        mailer.sendPasswordResetMail({
          to: user.Email,
          fullName: user.FullName,
          otp,
          resetLink: mailer.clientUrl(`/forgot-password?token=${token}`),
          otpMinutes: OTP_TTL_SECONDS / 60,
          linkMinutes: RESET_LINK_TTL_SECONDS / 60,
        })
      );
    }
  }

  return res.json({
    success: true,
    message: 'Nếu thông tin trùng khớp với một tài khoản, mã OTP đã được gửi tới email đăng ký',
    data: {
      otpExpiresInSeconds: OTP_TTL_SECONDS,
      resendAfterSeconds: OTP_RESEND_COOLDOWN_SECONDS,
    },
  });
};

// POST /api/v1/auth/verify-otp   body: { Contact, Otp } → trả resetToken để đặt mật khẩu mới
exports.verifyOtp = async (req, res) => {
  const body = req.body || {};
  const contact = readIdentifier(body, 'Contact', 'Email', 'Username');
  const otp = String(body.Otp ?? '').trim();
  if (!contact) throw new HttpError(400, MESSAGES.contactRequired);
  if (!/^\d{6}$/.test(otp)) throw new HttpError(400, 'Mã OTP gồm 6 chữ số');
  consumeAttempt(otpAttempts, req.ip);

  const user = await findAccount(contact);
  if (!user || user.Status !== 'Active') throw new HttpError(400, MESSAGES.invalidOtp);

  const reset = await UserModel.findLatestReset(user.UserID);
  if (!reset || reset.UsedAt || !reset.OtpHash) throw new HttpError(400, MESSAGES.invalidOtp);
  if (reset.OtpExpired) throw new HttpError(400, 'Mã OTP đã hết hạn, vui lòng yêu cầu mã mới');
  if (reset.Attempts >= OTP_MAX_ATTEMPTS) throw new HttpError(429, MESSAGES.otpLocked);

  if (!safeEqual(hashOtp(user.UserID, otp), reset.OtpHash)) {
    await UserModel.recordFailedOtp(reset.ResetID);
    const remaining = OTP_MAX_ATTEMPTS - reset.Attempts - 1;
    throw new HttpError(
      400,
      remaining > 0 ? `Mã OTP không đúng, bạn còn ${remaining} lần thử` : MESSAGES.otpLocked
    );
  }

  const resetToken = generateToken();
  const consumed = await UserModel.consumeOtp(
    reset.ResetID,
    hashToken(resetToken),
    RESET_TOKEN_TTL_SECONDS
  );
  if (!consumed) throw new HttpError(400, MESSAGES.invalidOtp);

  return res.json({
    success: true,
    message: 'Xác thực mã OTP thành công',
    data: { resetToken, expiresInSeconds: RESET_TOKEN_TTL_SECONDS },
  });
};

// Tìm yêu cầu đặt lại mật khẩu còn hiệu lực theo token trong link/sau bước OTP
const findValidReset = async (token) => {
  const reset = TOKEN_PATTERN.test(token) ? await UserModel.findResetByToken(hashToken(token)) : null;
  if (!reset) throw new HttpError(400, MESSAGES.invalidLink);
  return reset;
};

// POST /api/v1/auth/reset-password/verify   body: { Token } → kiểm tra link trong email còn hiệu lực
exports.verifyResetToken = async (req, res) => {
  const reset = await findValidReset(String((req.body || {}).Token ?? '').trim());
  return res.json({ success: true, data: { purpose: reset.Purpose } });
};

// POST /api/v1/auth/reset-password   body: { Token, NewPassword }
exports.resetPassword = async (req, res) => {
  const body = req.body || {};
  const NewPassword = String(body.NewPassword ?? '');
  assertValidPassword(NewPassword);
  const reset = await findValidReset(String(body.Token ?? '').trim());

  const user = await UserModel.findById(reset.UserID);
  if (!user || user.Status !== 'Active') {
    throw new HttpError(403, 'Tài khoản đã bị khóa hoặc ngừng hoạt động');
  }

  const passwordHash = await hashPassword(NewPassword);
  const done = await UserModel.completePasswordReset(reset.ResetID, user.UserID, passwordHash);
  if (!done) throw new HttpError(400, MESSAGES.invalidLink);

  mailer.notifyPasswordChanged(user);
  return res.json({
    success: true,
    message: 'Đặt mật khẩu mới thành công, vui lòng đăng nhập lại',
  });
};
