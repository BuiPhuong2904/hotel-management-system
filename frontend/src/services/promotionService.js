import apiClient from './apiClient';

const dateFormat = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh' });

export async function getPromotionsAPI(token, signal) {
  const response = await apiClient.get('/promotions', {
    headers: { Authorization: `Bearer ${token}` },
    signal,
  });
  return response.data.data.map((row) => ({
    id: row.PromoID,
    code: row.PromoCode,
    discountPercent: Number(row.DiscountPercent),
    maxDiscount: Number(row.MaxDiscountAmount),
    startDate: dateFormat.format(new Date(row.StartDate)),
    endDate: dateFormat.format(new Date(row.EndDate)),
    status: row.Status === 'Active' ? 'Đang áp dụng' : 'Tạm ngưng',
    usageCount: Number(row.UsedCount),
    usageLimit: row.UsageLimit,
    note: row.Note ?? '',
  }));
}
