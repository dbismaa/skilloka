import { apiRequest, apiGetData } from './http';

export const fetchConversations = async () => {
  const data = await apiGetData('/api/v1/conversations', 'Gagal mengambil daftar percakapan.');
  return data || [];
};

export const fetchConversationDetail = async (id) => {
  return apiGetData(`/api/v1/conversations/${id}`, 'Gagal memuat percakapan.');
};

export const startConversation = async ({ service_id, initial_message }) => {
  const json = await apiRequest('/api/v1/conversations', {
    method: 'POST',
    body: { service_id, initial_message },
    errorMessage: 'Gagal memulai percakapan.',
  });
  return json.data;
};

export const sendMessage = async (conversationId, { body, message_type = 'text' }) => {
  const json = await apiRequest(`/api/v1/conversations/${conversationId}/messages`, {
    method: 'POST',
    body: { body, message_type },
    errorMessage: 'Gagal mengirim pesan.',
  });
  return json.data;
};

export const markConversationRead = async (conversationId) => {
  await apiRequest(`/api/v1/conversations/${conversationId}/read`, {
    method: 'PATCH',
    errorMessage: 'Gagal menandai percakapan sebagai dibaca.',
  });
  return true;
};

/** Mengembalikan respons utuh: { success, unread_count, data: [...] }. */
export const fetchNotifications = async () => {
  return apiRequest('/api/v1/notifications', { errorMessage: 'Gagal memuat notifikasi.' });
};

export const markNotificationRead = async (id) => {
  await apiRequest(`/api/v1/notifications/${id}/read`, {
    method: 'PATCH',
    errorMessage: 'Gagal menandai notifikasi.',
  });
  return true;
};

export const markAllNotificationsRead = async () => {
  await apiRequest('/api/v1/notifications/read-all', {
    method: 'POST',
    errorMessage: 'Gagal menandai semua notifikasi.',
  });
  return true;
};
