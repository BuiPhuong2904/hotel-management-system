import apiClient from './apiClient';

export const getRoomsAPI = async () => {
    const response = await apiClient.get('/rooms');
    return response.data;
};