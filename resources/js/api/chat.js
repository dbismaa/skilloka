const getStoredUserId = () => {
  try {
    const saved = localStorage.getItem('skilloka_auth_user');
    if (saved) {
      const u = JSON.parse(saved);
      return String(u.id);
    }
  } catch (e) {
  }
  return '1';
};

export const fetchConversations = async () => {
  try {
    const res = await fetch('/api/v1/conversations', {
      headers: {
        'X-User-Id': getStoredUserId(),
        'Accept': 'application/json',
      },
    });
    if (!res.ok) throw new Error('Gagal mengambil daftar percakapan');
    const json = await res.json();
    return json.data || [];
  } catch (err) {
    return [];
  }
};

export const fetchConversationDetail = async (id) => {
  const res = await fetch(`/api/v1/conversations/${id}`, {
    headers: {
      'X-User-Id': getStoredUserId(),
      'Accept': 'application/json',
    },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Gagal memuat percakapan');
  }
  const json = await res.json();
  return json.data;
};

export const startConversation = async ({ service_id, initial_message }) => {
  const res = await fetch('/api/v1/conversations', {
    method: 'POST',
    headers: {
      'X-User-Id': getStoredUserId(),
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    },
    body: JSON.stringify({ service_id, initial_message }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Gagal memulai percakapan');
  }
  const json = await res.json();
  return json.data;
};

export const sendMessage = async (conversationId, { body, message_type = 'text' }) => {
  const res = await fetch(`/api/v1/conversations/${conversationId}/messages`, {
    method: 'POST',
    headers: {
      'X-User-Id': getStoredUserId(),
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    },
    body: JSON.stringify({ body, message_type }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Gagal mengirim pesan');
  }
  const json = await res.json();
  return json.data;
};

export const markConversationRead = async (conversationId) => {
  try {
    await fetch(`/api/v1/conversations/${conversationId}/read`, {
      method: 'PATCH',
      headers: {
        'X-User-Id': getStoredUserId(),
        'Accept': 'application/json',
      },
    });
  } catch (e) {
  }
};

export const fetchNotifications = async () => {
  try {
    const res = await fetch('/api/v1/notifications', {
      headers: {
        'X-User-Id': getStoredUserId(),
        'Accept': 'application/json',
      },
    });
    if (!res.ok) throw new Error('Gagal memuat notifikasi');
    return await res.json();
  } catch (err) {
    return { success: true, unread_count: 0, data: [] };
  }
};

export const markNotificationRead = async (id) => {
  try {
    await fetch(`/api/v1/notifications/${id}/read`, {
      method: 'PATCH',
      headers: {
        'X-User-Id': getStoredUserId(),
        'Accept': 'application/json',
      },
    });
  } catch (e) {
  }
};

export const markAllNotificationsRead = async () => {
  try {
    await fetch('/api/v1/notifications/read-all', {
      method: 'POST',
      headers: {
        'X-User-Id': getStoredUserId(),
        'Accept': 'application/json',
      },
    });
  } catch (e) {
  }
};
