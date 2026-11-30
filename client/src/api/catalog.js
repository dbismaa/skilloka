import { apiGetData } from './http';

export const fetchAreas = async () => {
  const data = await apiGetData('/api/v1/areas?area_type=district', 'Gagal memuat daftar wilayah.');
  return data || [];
};

export const fetchCategories = async () => {
  const data = await apiGetData('/api/v1/categories', 'Gagal memuat kategori layanan.');
  return data || [];
};

export const fetchServices = async ({
  keyword = '',
  category_id = '',
  area_id = '',
  service_mode = '',
  lat = null,
  lng = null,
} = {}) => {
  const params = new URLSearchParams();
  if (keyword) params.append('q', keyword);
  if (category_id && category_id !== 'all') params.append('category_id', category_id);
  if (area_id && area_id !== 'all') params.append('area_id', area_id);
  if (service_mode && service_mode !== 'all') params.append('mode', service_mode);
  // Lokasi pengguna dikirim -> server menghitung jarak dan mengurutkan dari yang terdekat
  if (lat !== null && lng !== null) {
    params.append('lat', lat);
    params.append('lng', lng);
    params.append('sort', 'nearest');
  }

  const data = await apiGetData(`/api/v1/services?${params.toString()}`, 'Gagal memuat daftar layanan.');
  // Respons berupa paginasi Laravel ({ data: [...], total, ... }) atau array biasa
  const items = Array.isArray(data) ? data : data && data.data;
  return items || [];
};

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
    provider: {
      ...p,
      name: p.display_name || '',
      identity_verified: badges.includes('Identitas Diperiksa'),
      skill_assessed: badges.includes('Keahlian Terdaftar'),
    },
  };
};

export const fetchProviderDetail = async (id) => {
  return apiGetData(`/api/v1/providers/${id}`, 'Penyedia tidak ditemukan.');
};
