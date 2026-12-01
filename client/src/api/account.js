import { apiRequest, apiGetData } from './http';

export const IMAGE_MAX_BYTES = 5 * 1024 * 1024;
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/** Mengembalikan pesan kesalahan bila berkas bukan JPEG/PNG/WEBP atau lebih dari 5 MB; string kosong bila valid. */
export const imageFileError = (file) => {
  if (!file) return 'Pilih berkas gambar terlebih dahulu.';
  if (!IMAGE_TYPES.includes(file.type)) return 'Format berkas harus JPEG, PNG, atau WEBP.';
  if (file.size > IMAGE_MAX_BYTES) return 'Ukuran berkas maksimal 5 MB.';
  return '';
};

const fileForm = (file, fields = {}) => {
  const form = new FormData();
  Object.entries(fields).forEach(([key, value]) => form.append(key, value));
  form.append('file', file);
  return form;
};

// --- Akun ---

export const updateAccountProfile = ({ full_name, email }) =>
  apiRequest('/api/v1/me/profile', {
    method: 'PATCH',
    body: { full_name, email },
    errorMessage: 'Gagal menyimpan profil.',
  });

export const uploadAccountPhoto = (file) =>
  apiRequest('/api/v1/me/photo', { method: 'POST', body: fileForm(file), errorMessage: 'Gagal mengunggah foto profil.' });

export const deleteAccountPhoto = () =>
  apiRequest('/api/v1/me/photo', { method: 'DELETE', errorMessage: 'Gagal menghapus foto profil.' });

export const changeAccountPhone = ({ phone, current_password }) =>
  apiRequest('/api/v1/me/phone', {
    method: 'POST',
    body: { phone, current_password },
    errorMessage: 'Gagal mengganti nomor HP.',
  });

export const changeAccountPassword = ({ current_password, new_password }) =>
  apiRequest('/api/v1/me/password', {
    method: 'POST',
    body: { current_password, new_password },
    errorMessage: 'Gagal mengganti kata sandi.',
  });

export const fetchSessions = async () =>
  (await apiGetData('/api/v1/me/sessions', 'Gagal memuat daftar sesi login.')) || [];

export const revokeSession = (id) =>
  apiRequest(`/api/v1/me/sessions/${encodeURIComponent(id)}`, { method: 'DELETE', errorMessage: 'Gagal mengeluarkan sesi.' });

export const revokeOtherSessions = () =>
  apiRequest('/api/v1/me/sessions/revoke-others', { method: 'POST', errorMessage: 'Gagal mengeluarkan perangkat lain.' });

export const becomeProvider = ({ display_name, base_area_id }) =>
  apiRequest('/api/v1/me/become-provider', {
    method: 'POST',
    body: { display_name, base_area_id },
    errorMessage: 'Gagal mendaftar sebagai mitra.',
  });

// --- Wilayah ---

export const fetchCities = async () =>
  (await apiGetData('/api/v1/areas?area_type=city', 'Gagal memuat daftar kota.')) || [];

export const fetchDistricts = async () =>
  (await apiGetData('/api/v1/areas?area_type=district', 'Gagal memuat daftar kecamatan.')) || [];

// --- Profil mitra & verifikasi ---

/** Mengembalikan { profile, metrics } apa adanya dari server. */
export const fetchProviderProfileSettings = () =>
  apiGetData('/api/v1/provider/profile', 'Gagal memuat profil mitra.');

export const updateProviderProfileSettings = (changes) =>
  apiRequest('/api/v1/provider/profile', { method: 'PATCH', body: changes, errorMessage: 'Gagal menyimpan profil kios.' });

/** Respons `data` berisi daftar dokumen verifikasi terbaru. */
export const uploadVerificationDocument = (verificationType, file) =>
  apiRequest('/api/v1/provider/verifications', {
    method: 'POST',
    body: fileForm(file, { verification_type: verificationType }),
    errorMessage: 'Gagal mengunggah dokumen verifikasi.',
  });

export const deleteVerificationDocument = (id) =>
  apiRequest(`/api/v1/provider/verifications/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    errorMessage: 'Gagal menghapus dokumen verifikasi.',
  });

/**
 * Ajukan profil untuk ditinjau admin. Tidak memakai apiRequest karena saat ditolak (422) server
 * mengirim seluruh kekurangan di `errors.profile`, sedangkan apiRequest hanya meneruskan butir pertama.
 * Error yang dilempar membawa `missing` (array kekurangan, bisa kosong).
 */
export const submitProviderOnboarding = async () => {
  let res;
  try {
    res = await fetch('/api/v1/provider/submit-onboarding', {
      method: 'POST',
      credentials: 'include',
      headers: { Accept: 'application/json' },
    });
  } catch {
    throw new Error('Tidak dapat terhubung ke server. Periksa koneksi Anda lalu coba lagi.');
  }
  const json = await res.json().catch(() => null);
  if (!res.ok || !json || !json.success) {
    const error = new Error((json && json.message) || 'Gagal mengajukan verifikasi.');
    const missing = json && json.errors && json.errors.profile;
    error.missing = Array.isArray(missing) ? missing : [];
    throw error;
  }
  return json;
};
