import { apiGetData, apiRequest } from './http';

/** Kecamatan aktif (setiap baris punya parent_id = id kota). */
export const fetchAreas = async () => {
  const data = await apiGetData('/api/v1/areas?area_type=district', 'Gagal memuat daftar wilayah.');
  return data || [];
};

export const fetchCities = async () => {
  const data = await apiGetData('/api/v1/areas?area_type=city', 'Gagal memuat daftar kota.');
  return data || [];
};

export const fetchCategories = async () => {
  const data = await apiGetData('/api/v1/categories', 'Gagal memuat kategori layanan.');
  return data || [];
};

/**
 * Pencarian katalog dengan paginasi. Mengembalikan { items, total, page, lastPage, perPage, sort }.
 * `bounds` = { minLat, maxLat, minLng, maxLng } untuk "cari di area peta ini".
 */
export const searchServices = async ({
  keyword = '',
  category_id = '',
  city_id = '',
  area_id = '',
  service_mode = '',
  min_price = '',
  max_price = '',
  available = false,
  sort = '',
  page = 1,
  per_page = '',
  lat = null,
  lng = null,
  radius_km = '',
  bounds = null,
} = {}) => {
  const params = new URLSearchParams();
  const set = (key, value) => {
    if (value !== '' && value !== null && value !== undefined && value !== 'all') params.set(key, value);
  };
  set('q', String(keyword || '').trim());
  set('category_id', category_id);
  if (area_id) set('area_id', area_id);
  else set('city_id', city_id);
  set('mode', service_mode);
  set('min_price', min_price);
  set('max_price', max_price);
  if (available) params.set('available', '1');
  if (lat !== null && lng !== null) {
    params.set('lat', lat);
    params.set('lng', lng);
    set('radius_km', radius_km);
  }
  if (bounds) params.set('bounds', [bounds.minLat, bounds.maxLat, bounds.minLng, bounds.maxLng].join(','));
  set('sort', sort && sort !== 'latest' ? sort : '');
  if (page > 1) params.set('page', page);
  set('per_page', per_page);

  const data = await apiGetData(`/api/v1/services?${params.toString()}`, 'Gagal memuat daftar layanan.');
  return {
    items: (data && data.data) || [],
    total: (data && data.total) || 0,
    page: (data && data.current_page) || 1,
    lastPage: (data && data.last_page) || 1,
    perPage: (data && data.per_page) || 12,
    sort: (data && data.sort) || 'latest',
  };
};

/** Versi ringkas: hanya daftar layanan halaman pertama. */
export const fetchServices = async (filters = {}) => (await searchServices(filters)).items;

/**
 * Detail layanan. Respons API menaruh data lokasi/jangkauan di dalam `provider`,
 * sedangkan halaman detail membacanya di level layanan -> dilengkapi di sini.
 */
export const fetchServiceDetail = async (id) => {
  const s = await apiGetData(`/api/v1/services/${id}`, 'Layanan tidak ditemukan.');
  const p = s.provider || {};
  const badges = Array.isArray(p.badges) ? p.badges : [];
  return {
    ...s,
    duration_hours: s.estimated_duration_minutes ? Math.round((s.estimated_duration_minutes / 60) * 10) / 10 : null,
    approximate_lat: p.approximate_latitude,
    approximate_lon: p.approximate_longitude,
    service_radius_km: p.service_radius_km,
    workshop_address: p.workshop_address,
    workshop_lat: p.workshop_latitude,
    workshop_lon: p.workshop_longitude,
    reviews: s.reviews || [],
    media: s.media || [],
    provider: {
      ...p,
      name: p.display_name || '',
      identity_verified: badges.includes('Identitas Diperiksa'),
      skill_assessed: badges.includes('Keahlian Terverifikasi'),
    },
  };
};

export const fetchProviderDetail = async (id) => {
  return apiGetData(`/api/v1/providers/${id}`, 'Penyedia tidak ditemukan.');
};

// ---- Favorit ----
export const fetchFavorites = async () =>
  (await apiGetData('/api/v1/me/favorites', 'Gagal memuat layanan tersimpan.')) || [];

export const setFavorite = async (serviceId, isFavorite) => {
  const json = await apiRequest(`/api/v1/services/${serviceId}/favorite`, {
    method: isFavorite ? 'POST' : 'DELETE',
    errorMessage: 'Gagal memperbarui layanan tersimpan.',
  });
  return json.data;
};

// ---- Laporan layanan ----
export const reportService = async (serviceId, { reason, details }) =>
  apiRequest(`/api/v1/services/${serviceId}/report`, {
    method: 'POST',
    body: { reason, details },
    errorMessage: 'Gagal mengirim laporan.',
  });
