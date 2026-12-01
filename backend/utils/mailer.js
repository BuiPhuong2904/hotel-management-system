const nodemailer = require('nodemailer');

let transporter = null;

const isConfigured = () =>
  Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);

const getTransporter = () => {
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT) || 465;
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: String(process.env.SMTP_SECURE ?? (port === 465)) === 'true',
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
  }
  return transporter;
};

const sendMail = async ({ to, subject, text, html, attachments = [] }) => {
  if (!isConfigured()) {
    const err = new Error('Chưa cấu hình SMTP');
    err.code = 'MAIL_NOT_CONFIGURED';
    throw err;
  }
  return getTransporter().sendMail({
    from: process.env.MAIL_FROM || process.env.SMTP_USER,
    to,
    subject,
    text,
    html,
    attachments,
  });
};

// ---------- Email tài khoản (đăng ký, quên mật khẩu, cấp lại mật khẩu) ----------

const hotelName = () => process.env.HOTEL_NAME || 'Grand Hotel';

// Đường dẫn tới trang frontend, ví dụ clientUrl('/login')
const clientUrl = (path = '') =>
  `${(process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/+$/, '')}${path}`;

const escapeHtml = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]
  );

const layout = (title, body) => `<!doctype html>
<html lang="vi"><body style="margin:0;background:#F7FBFF;font-family:Arial,Helvetica,sans-serif;color:#1E293B">
  <div style="max-width:560px;margin:24px auto;background:#fff;border:1px solid #DCECF8;border-radius:12px;overflow:hidden">
    <div style="background:#075A9C;color:#fff;padding:16px 24px;font-size:18px;font-weight:bold">${escapeHtml(hotelName())}</div>
    <div style="padding:24px">
      <h2 style="margin:0 0 16px;color:#075A9C;font-size:20px">${escapeHtml(title)}</h2>
      ${body}
      <p style="margin-top:24px;font-size:12px;color:#64748B">Đây là email tự động, vui lòng không trả lời.</p>
    </div>
  </div>
</body></html>`;

const button = (href, label) =>
  `<p style="margin:20px 0"><a href="${escapeHtml(href)}" style="background:#0D8BEA;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:bold">${escapeHtml(label)}</a></p>`;

/**
 * Gửi email tài khoản. Nếu chưa cấu hình SMTP và không ở môi trường production,
 * nội dung được in ra console để tiện phát triển/demo.
 * @returns {Promise<{ delivered: boolean }>}
 */
const sendAccountMail = async ({ to, subject, text, html }) => {
  if (!isConfigured()) {
    if (process.env.NODE_ENV === 'production') {
      const err = new Error('Chưa cấu hình SMTP');
      err.code = 'MAIL_NOT_CONFIGURED';
      throw err;
    }
    console.warn(`[mailer] Chưa cấu hình SMTP, email tới ${to} chỉ được in ra console:\n` +
      `--- ${subject} ---\n${text}\n---`);
    return { delivered: false };
  }
  await sendMail({ to, subject, text, html });
  return { delivered: true };
};

const sendPasswordResetMail = ({ to, fullName, otp, resetLink, otpMinutes, linkMinutes }) =>
  sendAccountMail({
    to,
    subject: `[${hotelName()}] Mã xác thực đặt lại mật khẩu`,
    text:
      `Xin chào ${fullName},\n\n` +
      `Mã OTP đặt lại mật khẩu của bạn là: ${otp} (hiệu lực ${otpMinutes} phút).\n` +
      `Hoặc mở liên kết sau để đặt mật khẩu mới (hiệu lực ${linkMinutes} phút):\n${resetLink}\n\n` +
      'Nếu bạn không yêu cầu, hãy bỏ qua email này. Không chia sẻ mã cho bất kỳ ai.',
    html: layout(
      'Đặt lại mật khẩu',
      `<p>Xin chào <strong>${escapeHtml(fullName)}</strong>,</p>
       <p>Mã xác thực (OTP) của bạn là:</p>
       <p style="font-size:28px;letter-spacing:8px;font-weight:bold;color:#0D8BEA;margin:8px 0">${escapeHtml(otp)}</p>
       <p style="font-size:13px;color:#526575">Mã có hiệu lực trong ${otpMinutes} phút.</p>
       <p>Hoặc bấm nút dưới đây để đặt mật khẩu mới (hiệu lực ${linkMinutes} phút):</p>
       ${button(resetLink, 'Đặt lại mật khẩu')}
       <p style="font-size:13px;color:#526575">Nếu bạn không yêu cầu đặt lại mật khẩu, hãy bỏ qua email này.
       Tuyệt đối không chia sẻ mã cho bất kỳ ai.</p>`
    ),
  });

// reason: 'created' (tài khoản mới do khách sạn tạo) | 'reset' (được cấp lại mật khẩu)
const sendCredentialsMail = ({
  to,
  fullName,
  username,
  temporaryPassword,
  setupLink,
  linkHours,
  reason = 'created',
}) => {
  const isReset = reason === 'reset';
  const title = isReset ? 'Mật khẩu của bạn đã được cấp lại' : 'Tài khoản của bạn đã sẵn sàng';
  const intro = isReset
    ? `Khách sạn vừa cấp lại mật khẩu cho tài khoản ${hotelName()} của bạn`
    : `Tài khoản ${hotelName()} của bạn đã được tạo`;
  return sendAccountMail({
    to,
    subject: `[${hotelName()}] ${title}`,
    text:
      `Xin chào ${fullName},\n\n${intro}.\n` +
      `Tên đăng nhập: ${username}\n` +
      (temporaryPassword ? `Mật khẩu tạm thời: ${temporaryPassword}\n` : '') +
      `\nĐể bảo mật, hãy đặt mật khẩu mới tại (hiệu lực ${linkHours} giờ):\n${setupLink}\n` +
      `Trang đăng nhập: ${clientUrl('/login')}`,
    html: layout(
      title,
      `<p>Xin chào <strong>${escapeHtml(fullName)}</strong>,</p>
       <p>${escapeHtml(intro)}:</p>
       <table style="font-size:14px;margin:8px 0">
         <tr><td style="padding:4px 12px 4px 0;color:#526575">Tên đăng nhập</td><td><strong>${escapeHtml(username)}</strong></td></tr>
         ${temporaryPassword ? `<tr><td style="padding:4px 12px 4px 0;color:#526575">Mật khẩu tạm thời</td><td><strong>${escapeHtml(temporaryPassword)}</strong></td></tr>` : ''}
       </table>
       <p>Để bảo mật, vui lòng đặt mật khẩu mới (liên kết có hiệu lực ${linkHours} giờ):</p>
       ${button(setupLink, 'Cài đặt mật khẩu')}
       <p style="font-size:13px;color:#526575">Đăng nhập tại: <a href="${escapeHtml(clientUrl('/login'))}">${escapeHtml(clientUrl('/login'))}</a></p>`
    ),
  });
};

const sendPasswordChangedMail = ({ to, fullName }) =>
  sendAccountMail({
    to,
    subject: `[${hotelName()}] Mật khẩu của bạn đã được thay đổi`,
    text:
      `Xin chào ${fullName},\n\nMật khẩu tài khoản ${hotelName()} của bạn vừa được thay đổi. ` +
      'Nếu không phải bạn thực hiện, hãy liên hệ lễ tân ngay.',
    html: layout(
      'Mật khẩu đã được thay đổi',
      `<p>Xin chào <strong>${escapeHtml(fullName)}</strong>,</p>
       <p>Mật khẩu tài khoản của bạn vừa được thay đổi. Tất cả các phiên đăng nhập cũ đã bị đăng xuất.</p>
       <p style="color:#D9534F">Nếu không phải bạn thực hiện, hãy liên hệ lễ tân ngay.</p>`
    ),
  });

// Gửi email mà không bắt request phải chờ; gửi lỗi thì chỉ ghi log
const sendInBackground = (label, sending) => {
  sending.catch((err) => console.error(`[mailer] ${label} thất bại:`, err.message));
};

// Báo cho chủ tài khoản biết mật khẩu vừa đổi (nếu tài khoản có email)
const notifyPasswordChanged = (user) => {
  if (!user.Email) return;
  sendInBackground(
    'Gửi email thông báo đổi mật khẩu',
    sendPasswordChangedMail({ to: user.Email, fullName: user.FullName })
  );
};

module.exports = {
  isConfigured,
  sendMail,
  clientUrl,
  sendInBackground,
  sendPasswordResetMail,
  sendCredentialsMail,
  sendPasswordChangedMail,
  notifyPasswordChanged,
};
