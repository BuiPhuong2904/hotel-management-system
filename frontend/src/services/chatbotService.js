import apiClient from './apiClient';

export async function sendChatbotMessage(message, history) {
  const { data } = await apiClient.post(
    '/chatbot',
    { message, history },
    { skipAuth: true, skipAuthRedirect: true },
  );
  if (!data?.success || typeof data.data?.reply !== 'string') {
    throw new Error(data?.message || 'Chatbot trả về dữ liệu không hợp lệ.');
  }
  return data.data.reply;
}
