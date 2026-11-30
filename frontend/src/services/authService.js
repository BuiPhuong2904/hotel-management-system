import apiClient from './apiClient';
import { clearSession, getToken, saveSession, updateStoredUser } from '../utils/auth';

// API công khai: không đính kèm token cũ (nếu có)
const PUBLIC = { skipAuth: true };

/** Đăng nhập bằng tên đăng nhập, email hoặc số điện thoại. Trả về user. */
export const login = async ({ username, password, rememberMe = false }) => {
  const { data } = await apiClient.post(
    '/auth/login',
    { Username: username, Password: password, RememberMe: rememberMe },
    PUBLIC,
  );
  saveSession(data.data);
  return data.data.user;
};

/** Khách hàng tự đăng ký; backend trả token nên đăng nhập luôn. */
export const register = async ({ fullName, phone, email, username, password }) => {
  const { data } = await apiClient.post(
    '/auth/register',
    { FullName: fullName, Phone: phone, Email: email, Username: username, Password: password },
    PUBLIC,
  );
  saveSession(data.data);
  return data.data.user;
};

/** Đăng xuất: xóa phiên ở trình duyệt ngay, đồng thời thu hồi token ở backend. */
export const logout = async () => {
  const token = getToken();
  clearSession({ byUser: true });
  if (!token) return;
  try {
    // Body phải là {} chứ không phải null: express.json() từ chối chuỗi "null" (lỗi 400)
    await apiClient.post('/auth/logout', {}, {
      headers: { Authorization: `Bearer ${token}` },
      skipAuthRedirect: true,
    });
  } catch {
    // Token đã hết hạn hoặc mất kết nối: phiên ở trình duyệt vẫn đã được xóa
  }
};

/** Lấy lại thông tin tài khoản hiện tại từ backend (đồng bộ tên, quyền…). */
export const fetchCurrentUser = async () => {
  const { data } = await apiClient.get('/auth/me');
  updateStoredUser(data.data.user);
  return data.data.user;
};

/** Bước 1 quên mật khẩu: gửi OTP + link tới email đăng ký. */
export const requestPasswordReset = async (contact) => {
  const { data } = await apiClient.post('/auth/forgot-password', { Contact: contact }, PUBLIC);
  return data;
};

/** Bước 2: xác thực OTP, trả về resetToken dùng cho bước 3. */
export const verifyResetOtp = async (contact, otp) => {
  const { data } = await apiClient.post(
    '/auth/verify-otp',
    { Contact: contact, Otp: otp },
    PUBLIC,
  );
  return data.data.resetToken;
};

/** Kiểm tra link đặt lại/cài đặt mật khẩu trong email còn hiệu lực. */
export const verifyResetToken = async (token) => {
  const { data } = await apiClient.post('/auth/reset-password/verify', { Token: token }, PUBLIC);
  return data.data;
};

/** Bước 3: đặt mật khẩu mới. */
export const resetPassword = async (token, newPassword) => {
  const { data } = await apiClient.post(
    '/auth/reset-password',
    { Token: token, NewPassword: newPassword },
    PUBLIC,
  );
  return data;
};
