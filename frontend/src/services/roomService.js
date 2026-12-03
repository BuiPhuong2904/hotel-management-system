import apiClient from './apiClient.js';

export async function getRoomsAPI(params = {}) {
  return (await apiClient.get('/rooms', { params })).data;
}

export async function getRoomAPI(id) {
  return (await apiClient.get(`/rooms/${id}`)).data;
}

export async function getRoomTypesAPI() {
  return (await apiClient.get('/room-types')).data;
}

export async function createRoomAPI(room) {
  return (await apiClient.post('/rooms', room)).data;
}

export async function updateRoomAPI(id, room) {
  return (await apiClient.put(`/rooms/${id}`, room)).data;
}

export async function updateRoomStatusAPI(id, status) {
  return (await apiClient.patch(`/rooms/${id}/status`, { status })).data;
}

export async function deleteRoomAPI(id) {
  return (await apiClient.delete(`/rooms/${id}`)).data;
}

export async function updateRoomTypeAPI(id, changes) {
  return (await apiClient.put(`/room-types/${encodeURIComponent(id)}`, changes)).data;
}
