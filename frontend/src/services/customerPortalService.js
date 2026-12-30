import apiClient from './apiClient';

export const getAuthConfig = () => {
  const token = localStorage.getItem('accessToken') || localStorage.getItem('token');
  return token ? { headers: { Authorization: `Bearer ${token}` } } : {};
};

const getRequiredAuthConfig = () => {
  const token = localStorage.getItem('accessToken') || localStorage.getItem('token');
  if (!token) {
    throw new Error('Vui lòng đăng nhập để tiếp tục.');
  }
  return { headers: { Authorization: `Bearer ${token}` } };
};

const getResponseData = (response) => {
  if (!response.data?.success) {
    throw new Error(response.data?.message || 'Không thể tải dữ liệu.');
  }
  return response.data.data;
};

export const parseUiDate = (value) => {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value || '');
  if (!match) return null;

  const [, day, month, year] = match;
  const date = new Date(Number(year), Number(month) - 1, Number(day));
  if (
    date.getFullYear() !== Number(year) ||
    date.getMonth() !== Number(month) - 1 ||
    date.getDate() !== Number(day)
  ) {
    return null;
  }
  return date;
};

export const parseApiDate = (value) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || '');
  if (!match) return null;

  const [, year, month, day] = match;
  const date = new Date(Number(year), Number(month) - 1, Number(day));
  if (
    date.getFullYear() !== Number(year) ||
    date.getMonth() !== Number(month) - 1 ||
    date.getDate() !== Number(day)
  ) {
    return null;
  }
  return date;
};

export const formatDateForUi = (date) => {
  const parsedDate =
    date instanceof Date ? date : parseUiDate(date) || parseApiDate(date);
  if (!(parsedDate instanceof Date) || Number.isNaN(parsedDate.getTime())) return '';
  return `${String(parsedDate.getDate()).padStart(2, '0')}/${String(
    parsedDate.getMonth() + 1,
  ).padStart(2, '0')}/${parsedDate.getFullYear()}`;
};

export const formatDateForApi = (value) => {
  const date =
    value instanceof Date ? value : parseUiDate(value) || parseApiDate(value);
  if (!date || Number.isNaN(date.getTime())) {
    throw new Error('Ngày không hợp lệ. Vui lòng chọn lại ngày nhận và trả phòng.');
  }
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate(),
  ).padStart(2, '0')}`;
};

export const getDefaultSearchDates = () => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const checkIn = new Date(today);
  checkIn.setDate(checkIn.getDate() + 1);
  const checkOut = new Date(today);
  checkOut.setDate(checkOut.getDate() + 3);

  return {
    checkIn: formatDateForUi(checkIn),
    checkOut: formatDateForUi(checkOut),
  };
};

export async function getPublicRoomTypes() {
  return getResponseData(await apiClient.get('/room-types'));
}

export async function getAvailableRooms({ checkIn, checkOut }) {
  return getResponseData(
    await apiClient.get('/rooms/available', {
      params: {
        checkIn: formatDateForApi(checkIn),
        checkOut: formatDateForApi(checkOut),
      },
    }),
  );
}

export async function getPublicServices() {
  return getResponseData(await apiClient.get('/services'));
}

export async function getBookingSettings(config = {}) {
  return getResponseData(await apiClient.get('/settings', { ...getAuthConfig(), ...config }));
}

export async function createOnlineBooking(payload) {
  const response = await apiClient.post('/bookings/online', payload, getAuthConfig());
  return response.data.data;
}

export async function getMyBookings() {
  const bookings = getResponseData(await apiClient.get('/bookings/my', getRequiredAuthConfig()));
  if (!Array.isArray(bookings)) {
    throw new Error('Dữ liệu danh sách đặt phòng không hợp lệ.');
  }
  return bookings;
}

export async function getBookingDetail(bookingId) {
  return getResponseData(
    await apiClient.get(`/bookings/${bookingId}`, getRequiredAuthConfig()),
  );
}

export async function cancelMyBooking(bookingId) {
  return getResponseData(
    await apiClient.patch(`/bookings/${bookingId}/cancel`, {}, getRequiredAuthConfig()),
  );
}
