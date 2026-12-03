import apiClient from './apiClient';

const getAuthConfig = () => {
  const token =
    localStorage.getItem('token') || localStorage.getItem('accessToken');
  return token ? { headers: { Authorization: `Bearer ${token}` } } : {};
};

export async function getReportData(filters) {
  let response;
  try {
    response = await apiClient.get('/reports/monthly', {
      ...getAuthConfig(),
      params: filters,
    });
  } catch (error) {
    const status = error.response?.status;
    if (status === 401 || status === 403) {
      throw new Error('Cần đăng nhập bằng tài khoản Admin để xem báo cáo.', {
        cause: error,
      });
    }
    throw new Error(
      error.response?.data?.message ||
        error.message ||
        'Không thể tải dữ liệu báo cáo.',
      { cause: error },
    );
  }

  if (!response.data?.success) {
    throw new Error(response.data?.message || 'Không thể tải dữ liệu báo cáo.');
  }
  return response.data.data;
}
