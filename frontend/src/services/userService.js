import apiClient from './apiClient';
import { replaceToken, updateStoredUser } from '../utils/auth';

export const updateMyProfile = async (payload) => {
  const { data } = await apiClient.put('/users/me', payload);
  updateStoredUser(data.data);
  return data.data;
};

export const changeMyPassword = async (payload) => {
  const { data } = await apiClient.put('/users/me/password', payload);
  replaceToken(data.data.token);
  return data.message;
};

/**
 * Danh sách tài khoản kèm số liệu tổng hợp.
 * @param {{ role?: string, status?: string, search?: string }} params role có thể là "Admin,Staff"
 * @returns {Promise<{ data: object[], summary: object }>}
 */
export const listUsers = async (params) => {
  const { data } = await apiClient.get('/users', { params });
  return { data: data.data, summary: data.summary };
};

/** Chi tiết tài khoản (kèm Bookings với khách hàng hoặc Activities với nhân viên). */
export const getUser = async (id) => {
  const { data } = await apiClient.get(`/users/${id}`);
  return data.data;
};

/** Tạo tài khoản. Trả { user, credentials, message }. */
export const createUser = async (payload) => {
  const { data } = await apiClient.post('/users', payload);
  return { user: data.data, credentials: data.credentials, message: data.message };
};

export const updateUser = async (id, payload) => {
  const { data } = await apiClient.put(`/users/${id}`, payload);
  return data.data;
};

export const lockUser = async (id) => {
  const { data } = await apiClient.patch(`/users/${id}/lock`);
  return data.data;
};

export const unlockUser = async (id) => {
  const { data } = await apiClient.patch(`/users/${id}/unlock`);
  return data.data;
};

/** Cấp lại mật khẩu tạm (gửi email). Trả { credentials, message }. */
export const resetUserPassword = async (id) => {
  const { data } = await apiClient.patch(`/users/${id}/password`, {});
  return { credentials: data.credentials, message: data.message };
};

export const deleteUser = async (id) => {
  const { data } = await apiClient.delete(`/users/${id}`);
  return data;
};
