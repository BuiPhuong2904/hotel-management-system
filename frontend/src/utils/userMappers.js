// Chuyển đổi dữ liệu tài khoản giữa API (Users) và dạng hiển thị trên các trang quản lý

export const ROLE_LABELS = {
  Admin: 'Quản trị viên',
  Staff: 'Lễ tân',
  Customer: 'Khách hàng',
};

export const STATUS_LABELS = {
  Active: 'Đang hoạt động',
  Inactive: 'Ngừng hoạt động',
  Blocked: 'Bị khóa',
};

const invert = (labels) => Object.fromEntries(Object.entries(labels).map(([key, label]) => [label, key]));
export const ROLE_VALUES = invert(ROLE_LABELS);
export const STATUS_VALUES = invert(STATUS_LABELS);

export const ACCESS_SCOPES = {
  Admin: 'Toàn quyền hệ thống',
  Staff: 'Quản lý Đặt phòng',
};

export const BOOKING_STATUS_LABELS = {
  Pending: 'Chờ xác nhận',
  Confirmed: 'Đã xác nhận',
  CheckedIn: 'Đang lưu trú',
  Completed: 'Đã trả phòng',
  Cancelled: 'Đã hủy',
};

export const formatBookingCode = (id) => `BK-${String(id).padStart(4, '0')}`;

export const formatDate = (value) =>
  value
    ? new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(
        new Date(value),
      )
    : '';

export const formatDateTime = (value) =>
  value
    ? new Intl.DateTimeFormat('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      })
        .format(new Date(value))
        .replace(',', '')
    : '';

const baseView = (user) => ({
  id: user.UserID,
  username: user.Username,
  name: user.FullName,
  phone: user.Phone || '',
  email: user.Email || '',
  identification: user.IdentityNumber || '',
  address: user.Address || '',
  note: user.Note || '',
  statusValue: user.Status,
  status: STATUS_LABELS[user.Status] || user.Status,
});

/** Khách hàng: thêm thống kê lưu trú và lịch sử đặt phòng (nếu API trả về). */
export const toCustomerView = (user) => ({
  ...baseView(user),
  stayCount: Number(user.StayCount || 0),
  totalSpent: Number(user.TotalSpent || 0),
  isStaying: Boolean(user.IsStaying),
  bookingHistory: Array.isArray(user.Bookings)
    ? user.Bookings.map((booking) => ({
        code: formatBookingCode(booking.BookingID),
        date: formatDate(booking.BookingDate),
        total: Number(booking.Total || 0),
        status: BOOKING_STATUS_LABELS[booking.Status] || booking.Status,
      }))
    : undefined,
});

const ACTIVITY_LABELS = {
  Booking: (id) => `Tạo đặt phòng trực tiếp ${formatBookingCode(id)}`,
  Invoice: (id) => `Lập hóa đơn INV-${String(id).padStart(4, '0')}`,
};

/** Nhân viên: thêm vai trò, phạm vi truy cập và nhật ký hoạt động. */
export const toStaffView = (user) => {
  const activities = Array.isArray(user.Activities)
    ? [
        ...user.Activities.map((item) => ({
          action: ACTIVITY_LABELS[item.Type]?.(item.RefID) || item.Type,
          at: item.OccurredAt,
          status: 'Hoàn tất',
        })),
        user.LastLoginAt && { action: 'Đăng nhập hệ thống', at: user.LastLoginAt, status: 'Thành công' },
        user.CreatedAt && { action: 'Tạo tài khoản', at: user.CreatedAt, status: 'Thành công' },
      ]
        .filter(Boolean)
        .sort((a, b) => new Date(b.at) - new Date(a.at))
        .slice(0, 10)
        .map((item) => ({ ...item, date: formatDateTime(item.at) }))
    : undefined;

  return {
    ...baseView(user),
    roleValue: user.Role,
    role: ROLE_LABELS[user.Role] || user.Role,
    accessScope: ACCESS_SCOPES[user.Role] || '',
    activityLogs: activities,
  };
};

/** Form hồ sơ (name, phone…) → body gửi API. */
export const toProfilePayload = (form) => ({
  FullName: form.name,
  Phone: form.phone,
  Email: form.email,
  IdentityNumber: form.identification,
  Address: form.address,
  Note: form.note,
});
