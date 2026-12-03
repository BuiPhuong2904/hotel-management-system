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
  vat: 'VatRate',
};

const percentFields = new Set(['onlineDeposit', 'earlyCheckInFee', 'lateCheckOutFee', 'thirdGuestFee', 'vat']);

export async function getSettingsAPI(signal) {
  const { data } = await apiClient.get('/settings', { signal });
  const map = Object.fromEntries(data.data.map((row) => [row.SettingKey, row.SettingValue]));
  const settings = {};
  for (const [field, key] of Object.entries(fields)) {
    const value = key === 'VatRate'
      ? map.VatRate ?? Object.entries(map).find(([storedKey]) => storedKey.toLowerCase() === 'vatrate')?.[1]
      : map[key];
    if (value == null || value === '') throw new Error(`Thiếu cấu hình ${key}`);
    settings[field] = percentFields.has(field)
      ? String(Number((Number(value) * 100).toPrecision(15)))
      : value;
    if (percentFields.has(field) && !Number.isFinite(Number(value))) {
      throw new Error(`Cấu hình ${key} không hợp lệ`);
    }
  }
  new Intl.DateTimeFormat('vi-VN', { timeZone: settings.timezone });
  const timestamps = data.data.map((row) => Date.parse(row.UpdatedAt)).filter(Number.isFinite);
  return { settings, updatedAt: timestamps.length ? new Date(Math.max(...timestamps)) : null };
}

export async function updateSettingAPI(field, displayValue) {
  const key = fields[field];
  if (!key) throw new Error('Không có cấu hình này');
  const value = percentFields.has(field) ? Number(displayValue) / 100 : displayValue;
  const { data } = await apiClient.put(`/settings/${key}`, { value });
  const row = data.data;
  return {
    value: percentFields.has(field)
      ? String(Number((Number(row.SettingValue) * 100).toPrecision(15)))
      : row.SettingValue,
    updatedAt: new Date(row.UpdatedAt),
  };
}
