import apiClient from './apiClient';

const fields = {
  hotelName: 'HotelName',
  timezone: 'HotelTimezone',
  checkIn: 'StandardCheckInTime',
  checkOut: 'StandardCheckOutTime',
  onlineDeposit: 'MinDepositRateOnline',
  earlyCheckInFee: 'EarlyCheckInSurchargeRate',
  lateCheckOutFee: 'LateCheckOutSurchargeRate',
  thirdGuestFee: 'SurchargeThirdGuestRate',
  foreignGuestMultiplier: 'ForeignerCoefficient',
  vat: 'VATRate',
};

const percentFields = new Set(['onlineDeposit', 'earlyCheckInFee', 'lateCheckOutFee', 'thirdGuestFee', 'vat']);

export async function getSettingsAPI(token, signal) {
  const { data } = await apiClient.get('/settings', {
    headers: { Authorization: `Bearer ${token}` }, signal,
  });
  const map = Object.fromEntries(data.data.map((row) => [row.SettingKey, row.SettingValue]));
  const settings = {};
  for (const [field, key] of Object.entries(fields)) {
    if (map[key] == null || map[key] === '') throw new Error(`Thiếu cấu hình ${key}`);
    settings[field] = percentFields.has(field)
      ? String(Number((Number(map[key]) * 100).toPrecision(15)))
      : map[key];
    if (percentFields.has(field) && !Number.isFinite(Number(map[key]))) {
      throw new Error(`Cấu hình ${key} không hợp lệ`);
    }
  }
  new Intl.DateTimeFormat('vi-VN', { timeZone: settings.timezone });
  const timestamps = data.data.map((row) => Date.parse(row.UpdatedAt)).filter(Number.isFinite);
  return { settings, updatedAt: timestamps.length ? new Date(Math.max(...timestamps)) : null };
}

export async function updateSettingAPI(token, field, displayValue) {
  const key = fields[field];
  if (!key) throw new Error('Không có cấu hình này');
  const value = percentFields.has(field) ? Number(displayValue) / 100 : displayValue;
  const { data } = await apiClient.put(`/settings/${key}`, { value }, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const row = data.data;
  return {
    value: percentFields.has(field)
      ? String(Number((Number(row.SettingValue) * 100).toPrecision(15)))
      : row.SettingValue,
    updatedAt: new Date(row.UpdatedAt),
  };
}
