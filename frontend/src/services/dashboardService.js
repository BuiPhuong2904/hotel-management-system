import apiClient from './apiClient';

const getAuthConfig = () => {
  const token =
    localStorage.getItem('accessToken') || localStorage.getItem('token');
  return token ? { headers: { Authorization: `Bearer ${token}` } } : {};
};

const getResponseData = (response) => {
  if (!response.data?.success) {
    throw new Error(response.data?.message || 'Không thể tải dữ liệu Dashboard.');
  }
  return response.data.data;
};

export async function getDashboardData() {
  const config = getAuthConfig();
  const [overviewResponse, revenueResponse, roomTypeResponse] = await Promise.all([
    apiClient.get('/dashboard/overview', config),
    apiClient.get('/dashboard/revenue/last-7-days', config),
    apiClient.get('/dashboard/room-type-revenue', config),
  ]);

  return {
    overview: getResponseData(overviewResponse),
    dailyRevenue: getResponseData(revenueResponse)?.days,
    roomTypeRevenue: getResponseData(roomTypeResponse)?.roomTypes,
  };
}
