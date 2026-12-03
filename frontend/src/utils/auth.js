import { useSyncExternalStore } from 'react';

// Vai trò lấy từ backend
export const ROLES = { ADMIN: 'Admin', STAFF: 'Staff', CUSTOMER: 'Customer' };
export const STAFF_ROLES = [ROLES.ADMIN, ROLES.STAFF];

// Các trang thuộc khu vực quản trị (dùng Layout có Sidebar)
const STAFF_AREA_PATHS = [
  '/dashboard',
  '/room-management',
  '/bookings',
  '/services',
  '/service-usage',
  '/invoices',
  '/customers',
  '/staff',
  '/promotions',
  '/reports',
  '/settings',
];

// Trang trong khu vực quản trị mà Lễ tân KHÔNG được truy cập (khớp phân quyền ở backend)
export const ADMIN_ONLY_PATHS = ['/dashboard', '/staff', '/promotions', '/reports', '/settings'];

const matchesAny = (paths, path) => paths.some((p) => path === p || path.startsWith(`${p}/`));

const TOKEN_KEY = 'token';
const USER_KEY = 'user';
// Các trang đặt phòng phía khách hàng đọc thông tin từ key này
const CUSTOMER_KEY = 'customerUser';

const listeners = new Set();
const emit = () => listeners.forEach((listener) => listener());

const read = (key) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

const write = (key, value) => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Trình duyệt chặn localStorage: phiên chỉ tồn tại tới khi tải lại trang
  }
};

// Đọc thời điểm hết hạn (exp) trong JWT, không xác minh chữ ký (việc đó do backend làm)
const readTokenExpiry = (token) => {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const { exp } = JSON.parse(atob(payload));
    return typeof exp === 'number' ? exp * 1000 : null;
  } catch {
    return null;
  }
};

// Chuyển user từ API sang dạng lưu trữ; giữ các trường cũ (role thường, name, fullName, phone…)
// để các trang khách hàng hiện có tiếp tục đọc được
export const toStoredUser = (user) => ({
  id: user.UserID,
  UserID: user.UserID,
  username: user.Username,
  Role: user.Role,
  role: String(user.Role || '').toLowerCase(),
  name: user.FullName,
  fullName: user.FullName,
  phone: user.Phone || '',
  email: user.Email || '',
  identityNumber: user.IdentityNumber || '',
  address: user.Address || '',
  status: user.Status,
});

let cachedRaw;
let cachedSession = null;

/** Phiên hiện tại { token, user, expiresAt } hoặc null nếu chưa đăng nhập / token đã hết hạn. */
export const getSession = () => {
  const token = read(TOKEN_KEY);
  const userRaw = read(USER_KEY);
  const raw = `${token}|${userRaw}`;
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedSession = null;
    if (token && userRaw) {
      try {
        const user = JSON.parse(userRaw);
        if (user && user.Role) {
          cachedSession = { token, user, expiresAt: readTokenExpiry(token) };
        }
      } catch {
        cachedSession = null;
      }
    }
  }
  if (cachedSession?.expiresAt && cachedSession.expiresAt <= Date.now()) return null;
  return cachedSession;
};

export const getCustomerUser = () => {
  const user = getSession()?.user;
  return user && (user.Role === ROLES.CUSTOMER || user.role === 'customer') ? user : null;
};

// Token thô đang lưu (kể cả đã hết hạn) để backend trả lỗi TOKEN_EXPIRED rõ ràng
export const getToken = () => read(TOKEN_KEY);

// true khi phiên kết thúc do người dùng tự bấm Đăng xuất (không phải do hết hạn)
let endedByLogout = false;
export const isLoggedOutByUser = () => endedByLogout;

export const saveSession = ({ token, user }) => {
  endedByLogout = false;
  const stored = toStoredUser(user);
  write(TOKEN_KEY, token);
  write(USER_KEY, JSON.stringify(stored));
  write(CUSTOMER_KEY, stored.Role === ROLES.CUSTOMER ? JSON.stringify(stored) : null);
  emit();
};

export const updateStoredUser = (user) => {
  const token = read(TOKEN_KEY);
  if (!token) return;
  saveSession({ token, user });
};

export const replaceToken = (token) => {
  write(TOKEN_KEY, token);
  emit();
};

export const clearSession = ({ byUser = false } = {}) => {
  endedByLogout = byUser;
  write(TOKEN_KEY, null);
  write(USER_KEY, null);
  write(CUSTOMER_KEY, null);
  emit();
};

const subscribe = (listener) => {
  listeners.add(listener);
  window.addEventListener('storage', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
};

/** Hook React: tự render lại khi đăng nhập/đăng xuất (kể cả ở tab khác). */
export const useSession = () => useSyncExternalStore(subscribe, getSession);

export const isStaffRole = (role) => STAFF_ROLES.includes(role);

// Quyền vào một trang của khu vực quản trị
export const canAccessPath = (role, path) => {
  if (role === ROLES.ADMIN) return true;
  if (role === ROLES.STAFF) return !matchesAny(ADMIN_ONLY_PATHS, path);
  return false;
};

// Trang mặc định sau khi đăng nhập
export const getHomePath = (role) => {
  if (role === ROLES.ADMIN) return '/dashboard';
  if (role === ROLES.STAFF) return '/bookings';
  return '/customer';
};

// Chỉ chấp nhận đường dẫn nội bộ (chặn open-redirect kiểu //evil.com)
export const getSafeRedirect = (value) =>
  value && value.startsWith('/') && !value.startsWith('//') ? value : null;

// Đích đến sau đăng nhập: ưu tiên trang được yêu cầu nếu vai trò đó được phép vào
export const resolvePostLoginPath = (role, redirect) => {
  const target = getSafeRedirect(redirect);
  if (target) {
    const path = target.split(/[?#]/)[0];
    const allowed = isStaffRole(role)
      ? matchesAny(STAFF_AREA_PATHS, path) && canAccessPath(role, path)
      : !matchesAny(STAFF_AREA_PATHS, path);
    if (allowed) return target;
  }
  return getHomePath(role);
};
