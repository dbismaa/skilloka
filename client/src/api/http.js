// Pembantu request ke REST API SKILLOKA.
// Autentikasi memakai cookie httpOnly (credentials ditambahkan otomatis oleh pembungkus fetch di main.jsx).
// Bila request gagal / respons tidak sukses, fungsi melempar Error berisi pesan dari server.

/** Ambil pesan error paling relevan: error validasi pertama, lalu message, lalu pesan cadangan. */
const errorMessageFrom = (json, fallback) => {
  if (json && json.errors && typeof json.errors === 'object') {
    for (const value of Object.values(json.errors)) {
      const msg = Array.isArray(value) ? value[0] : value;
      if (typeof msg === 'string' && msg.trim()) return msg;
    }
  }
  if (json && typeof json.message === 'string' && json.message.trim()) return json.message;
  return fallback;
};

/**
 * Kirim request ke API. Mengembalikan JSON utuh ({ success, message?, data?, ... }).
 * body berupa objek (dikirim sebagai JSON) atau FormData (multipart).
 */
export const apiRequest = async (url, { method = 'GET', body, errorMessage = 'Permintaan ke server gagal.' } = {}) => {
  const headers = { Accept: 'application/json' };
  let payload;
  if (body instanceof FormData) {
    payload = body;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  let res;
  try {
    res = await fetch(url, { method, headers, body: payload });
  } catch {
    throw new Error('Tidak dapat terhubung ke server. Periksa koneksi Anda lalu coba lagi.');
  }

  const json = await res.json().catch(() => null);
  if (!res.ok || !json || !json.success) {
    throw new Error(errorMessageFrom(json, errorMessage));
  }
  return json;
};

/** GET lalu kembalikan field `data` dari respons. */
export const apiGetData = async (url, errorMessage) => (await apiRequest(url, { errorMessage })).data;
