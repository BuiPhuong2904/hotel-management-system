import { toDateInputValue } from '../data/promotions.js';
import apiClient from './apiClient.js';

const dateFormat = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh' });

const timeFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
});

function fromRow(row) {
  return {
    id: row.PromoID,
    code: row.PromoCode,
    discountPercent: Number(row.DiscountPercent),
    maxDiscount: Number(row.MaxDiscountAmount),
    startDate: dateFormat.format(new Date(row.StartDate)),
    endDate: dateFormat.format(new Date(row.EndDate)),
    startTime: timeFormat.format(new Date(row.StartDate)),
    endTime: timeFormat.format(new Date(row.EndDate)),
    status: row.Status === 'Active' ? 'Đang áp dụng' : 'Tạm ngưng',
    usageCount: Number(row.UsedCount),
    usageLimit: row.UsageLimit,
    note: row.Note ?? '',
  };
}

export async function getPromotionsAPI(token, signal) {
  const response = await apiClient.get('/promotions', {
    headers: { Authorization: `Bearer ${token}` }, signal,
  });
  return response.data.data.map(fromRow);
}

export async function savePromotionAPI(token, values) {
  const timestamp = (date, time) => [toDateInputValue(date), time].filter(Boolean).join(' ');
  const body = {
    PromoCode: values.code, DiscountPercent: values.discountPercent, MaxDiscountAmount: values.maxDiscount,
    StartDate: timestamp(values.startDate, values.startTime), EndDate: timestamp(values.endDate, values.endTime),
    Status: values.status === 'Đang áp dụng' ? 'Active' : 'Inactive', UsageLimit: values.usageLimit, Note: values.note,
  };
  const config = { headers: { Authorization: `Bearer ${token}` } };
  const response = values.id == null
    ? await apiClient.post('/promotions', body, config)
    : await apiClient.put(`/promotions/${values.id}`, body, config);
  return fromRow(response.data.data);
}

export async function changePromotionStatusAPI(token, id, status) {
  await apiClient.patch(`/promotions/${id}/status`, { Status: status }, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return status === 'Active' ? 'Đang áp dụng' : 'Tạm ngưng';
}

export async function deletePromotionAPI(token, id) {
  await apiClient.delete(`/promotions/${id}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export async function getPromotionAPI(token, id, signal) {
  const response = await apiClient.get(`/promotions/${id}`, {
    headers: { Authorization: `Bearer ${token}` }, signal,
  });
  return fromRow(response.data.data);
}
