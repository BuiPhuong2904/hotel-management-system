import axios from 'axios';
import { clearSession, getToken } from '../utils/auth';

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Tự gắn JWT vào mọi request khi đã đăng nhập (trừ API công khai truyền { skipAuth: true })
apiClient.interceptors.request.use((config) => {
  const token = getToken();
  if (token && !config.skipAuth && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Token hết hạn / bị thu hồi / tài khoản bị khóa → xóa phiên và đưa về trang đăng nhập.
// Request nào không muốn bị chuyển trang thì truyền { skipAuthRedirect: true }.
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const { config, response } = error;
    if (response?.status === 401 && config?.headers?.Authorization && !config.skipAuthRedirect) {
      clearSession();
      const { pathname, search } = window.location;
      if (!pathname.startsWith('/login')) {
        const params = new URLSearchParams({ redirect: `${pathname}${search}`, reason: 'expired' });
        window.location.replace(`/login?${params}`);
      }
    }
    return Promise.reject(error);
  },
);

/** Lấy thông báo lỗi tiếng Việt từ response của backend. */
export const getErrorMessage = (error, fallback = 'Đã có lỗi xảy ra, vui lòng thử lại.') => {
  if (error?.response?.data?.message) return error.response.data.message;
  if (error?.request && !error?.response) {
    return 'Không thể kết nối tới máy chủ. Vui lòng kiểm tra backend đang chạy.';
  }
  return fallback;
};

export default apiClient;
