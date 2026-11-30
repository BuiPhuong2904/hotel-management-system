import { useEffect } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { fetchCurrentUser } from '../services/authService';
import { getHomePath, getToken, isLoggedOutByUser, useSession } from '../utils/auth';

/**
 * Chặn truy cập khi chưa đăng nhập hoặc sai vai trò.
 * - roles: danh sách vai trò được phép (bỏ trống = chỉ cần đăng nhập)
 * - verifySession: hỏi lại backend một lần để phát hiện token bị thu hồi/tài khoản bị khóa
 */
function ProtectedRoute({ roles, verifySession = false }) {
  const session = useSession();
  const location = useLocation();
  const hasSession = Boolean(session);

  useEffect(() => {
    // Lỗi 401 được apiClient xử lý (xóa phiên, chuyển về đăng nhập)
    if (verifySession && hasSession) fetchCurrentUser().catch(() => {});
  }, [verifySession, hasSession]);

  if (!session) {
    // Tự bấm Đăng xuất: về trang đăng nhập "sạch", không ghi nhớ trang cũ
    if (isLoggedOutByUser()) return <Navigate to="/login" replace />;
    const params = new URLSearchParams({ redirect: `${location.pathname}${location.search}` });
    // Còn token trong máy nhưng không còn phiên hợp lệ nghĩa là token đã hết hạn
    if (getToken()) params.set('reason', 'expired');
    return <Navigate to={`/login?${params}`} replace />;
  }
  if (roles && !roles.includes(session.user.Role)) {
    return <Navigate to={getHomePath(session.user.Role)} replace />;
  }
  return <Outlet />;
}

export default ProtectedRoute;
