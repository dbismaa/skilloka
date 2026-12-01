import { apiRequest, apiGetData } from './http';

const BASE = '/api/v1/admin';

const post = (path, body, errorMessage) =>
  apiRequest(`${BASE}${path}`, { method: 'POST', body, errorMessage });

export const fetchAdminDashboard = () =>
  apiGetData(`${BASE}/dashboard`, 'Gagal memuat ringkasan panel admin.');

/** Daftar berpaginasi: mengembalikan { data: [...], current_page, last_page, total, ... }. */
export const fetchAdminList = (resource, { status, page = 1 } = {}) => {
  const params = new URLSearchParams();
  if (status) params.set('status', status);
  params.set('page', String(page));
  return apiGetData(`${BASE}/${resource}?${params.toString()}`, 'Gagal memuat data dari server.');
};

export const approveProvider = (userId) =>
  post(`/providers/${userId}/approve`, undefined, 'Gagal menyetujui mitra.');

export const rejectProvider = (userId, reason) =>
  post(`/providers/${userId}/reject`, { reason }, 'Gagal menolak pengajuan mitra.');

export const moderateService = (serviceId, status, note) =>
  post(`/services/${serviceId}/moderate`, note ? { status, note } : { status }, 'Gagal mengubah status layanan.');

export const resolveServiceReport = (reportId, status, note) =>
  post(`/service-reports/${reportId}/resolve`, { status, note }, 'Gagal menutup laporan.');

export const resolveDispute = (disputeId, payload) =>
  post(`/disputes/${disputeId}/resolve`, payload, 'Gagal menerbitkan putusan sengketa.');
