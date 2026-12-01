import { apiRequest, apiGetData } from './http';
import { formatDateTimeWib } from '../messages';

// ---------------------------------------------------------------------------
// Pembantu tanggal (zona WIB) & pemetaan respons API -> bentuk data halaman mitra
// ---------------------------------------------------------------------------

const WIB = 'Asia/Jakarta';

/** Tanggal "YYYY-MM-DD" menurut WIB dari string ISO. */
const isoDateWib = (iso) => {
  if (!iso) return null;
  const d = new Date(iso);
  if (isNaN(d.getTime())) return null;
  return d.toLocaleDateString('en-CA', { timeZone: WIB });
};

/** Jam "HH:MM" menurut WIB dari string ISO. */
const timeWib = (iso) => {
  if (!iso) return null;
  const d = new Date(iso);
  if (isNaN(d.getTime())) return null;
  return d.toLocaleTimeString('en-GB', { timeZone: WIB, hour: '2-digit', minute: '2-digit', hour12: false });
};

/** "2026-11-12 09:00 WIB" (format dari halaman buat penawaran) -> ISO dengan offset +07:00. */
const toIsoWib = (value) => {
  const m = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})/.exec(value || '');
  return m ? `${m[1]}T${m[2]}:00+07:00` : value;
};

const mapLineItem = (it) => ({
  id: it.id,
  name: it.label,
  price: it.unit_price,
  qty: it.quantity,
  // Nama field asli API (dipakai komponen rincian biaya)
  label: it.label,
  item_type: it.item_type,
  quantity: it.quantity,
  unit_price: it.unit_price,
  subtotal: it.line_total,
});

const mapOffer = (o) => ({
  id: o.id,
  versionNo: o.version_no,
  status: o.offer_status,
  scope: o.scope_description,
  total: o.total_amount,
  plannedStartAt: o.planned_start_at,
  plannedEndAt: o.planned_end_at,
  validUntil: o.valid_until,
  sentAt: o.sent_at,
  items: (o.items || []).map(mapLineItem),
});

/**
 * Sebelum pesanan terbit, API hanya mengirim nama pelanggan, kecamatan, dan titik perkiraan.
 * Nomor HP dan alamat lengkap baru tersedia ketika contact_unlocked bernilai true.
 */
const mapInquiry = (i) => {
  const start = timeWib(i.desired_start_at);
  const end = timeWib(i.desired_end_at);
  const mode = i.service ? i.service.service_mode : null;
  const unlocked = Boolean(i.contact_unlocked);
  const areaName = i.address && i.address.area ? i.address.area.name : null;
  return {
    id: i.id,
    buyerName: i.buyer ? i.buyer.full_name : 'Pelanggan',
    contactUnlocked: unlocked,
    buyerPhone: unlocked && i.buyer && i.buyer.phone ? i.buyer.phone : null,
    fullAddress: unlocked && i.address && i.address.full_address ? i.address.full_address : null,
    accessNotes: unlocked && i.address && i.address.access_notes ? i.address.access_notes : null,
    hasAddress: Boolean(i.address),
    areaName,
    serviceTitle: i.service ? i.service.title : '-',
    mode,
    district: areaName ? `Kecamatan ${areaName}` : mode === 'workshop' ? 'Di kios mitra' : '-',
    distanceEstimate: !i.address ? 'tanpa alamat kunjungan' : unlocked ? 'alamat lengkap terbuka' : 'titik perkiraan',
    problemDescription: i.brief,
    preferredDate: isoDateWib(i.desired_start_at) || 'Segera',
    // Nilai tanggal mentah (YYYY-MM-DD) untuk input form; null bila pelanggan tidak menentukan
    preferredDateIso: isoDateWib(i.desired_start_at),
    preferredStartTime: start,
    preferredEndTime: end,
    preferredTime: start && end ? `${start} - ${end} WIB` : start ? `${start} WIB` : 'Waktu fleksibel',
    createdAt: i.created_at,
    status: i.inquiry_status,
    offers: (i.offers || []).map(mapOffer),
    bookingId: i.booking ? i.booking.id : null,
  };
};

const mapBookingSummary = (b) => ({
  id: b.id,
  bookingCode: b.booking_code,
  inquiryId: b.inquiry_id,
  offerId: b.accepted_offer_id,
  serviceTitle: b.service_title_snapshot,
  mode: b.service_mode_snapshot,
  buyerName: b.buyer ? b.buyer.full_name : 'Pelanggan',
  buyerPhone: b.buyer && b.buyer.phone ? b.buyer.phone : '-',
  hasBuyerContact: Boolean(b.buyer && b.buyer.phone),
  buyerAddress: b.address_snapshot || null,
  scheduledStart: formatDateTimeWib(b.scheduled_start_at),
  scheduledEnd: formatDateTimeWib(b.scheduled_end_at),
  scheduledStartAt: b.scheduled_start_at,
  scheduledEndAt: b.scheduled_end_at,
  status: b.booking_status,
  subtotal: b.current_amount,
  cancellationReason: b.cancellation_reason || null,
  items: (b.items || []).map(mapLineItem),
});

// ---------------------------------------------------------------------------
// Profil & ringkasan kios
// ---------------------------------------------------------------------------

const fetchProfileData = () => apiGetData('/api/v1/provider/profile', 'Gagal memuat profil mitra.');

export const getProviderProfile = async () => {
  const [data, services] = await Promise.all([
    fetchProfileData(),
    apiGetData('/api/v1/provider/services', 'Gagal memuat layanan mitra.'),
  ]);
  const p = data.profile;
  const m = data.metrics || {};

  // Kategori kios = kategori dari layanan yang dimiliki mitra
  const categoryNames = [...new Set((services || []).map((s) => s.category && s.category.name).filter(Boolean))];

  // Lencana diturunkan dari data profil yang benar-benar tercatat
  const badges = [];
  if (p.onboarding_status === 'approved') badges.push('Identitas Diperiksa Admin');
  if (p.experience_years) badges.push(`Pengalaman ${p.experience_years} Tahun`);
  if (p.workshop_address) badges.push('Alamat Kios Terdaftar');

  return {
    id: p.user_id,
    name: p.display_name,
    ownerName: null,
    phone: null,
    category: categoryNames.length > 0 ? categoryNames.join(', ') : 'Belum ada layanan',
    district: p.base_area ? p.base_area.name : '-',
    address: p.workshop_address,
    isAvailable: Boolean(p.is_available),
    onboardingStatus: p.onboarding_status,
    ratingAvg: m.rating_avg,
    reviewCount: m.reviews_count,
    badges,
  };
};

/** Ubah profil. Menerima nama field UI (name, address) maupun nama field API. */
export const updateProviderProfile = async (fields) => {
  const body = { ...fields };
  if ('name' in body) {
    body.display_name = body.name;
    delete body.name;
  }
  if ('address' in body) {
    body.workshop_address = body.address;
    delete body.address;
  }
  await apiRequest('/api/v1/provider/profile', { method: 'PATCH', body, errorMessage: 'Gagal memperbarui profil.' });
  return getProviderProfile();
};

/** Balik status ketersediaan kios. Mengembalikan { isAvailable } sesuai status baru di server. */
export const updateProviderAvailability = async () => {
  const json = await apiRequest('/api/v1/provider/availability', {
    method: 'PATCH',
    errorMessage: 'Gagal mengubah status ketersediaan.',
  });
  return { isAvailable: Boolean(json.is_available) };
};

export const getProviderMetrics = async () => {
  const [data, completed] = await Promise.all([
    fetchProfileData(),
    apiGetData('/api/v1/provider/bookings?status=completed', 'Gagal memuat pesanan selesai.'),
  ]);
  const m = data.metrics || {};
  return {
    openInquiries: m.pending_inquiries || 0,
    activeBookings: m.active_bookings || 0,
    completedBookings: m.completed_bookings || 0,
    // Omset = total nilai akhir pesanan yang sudah selesai
    totalEarnings: (completed || []).reduce((sum, b) => sum + (Number(b.current_amount) || 0), 0),
  };
};

// ---------------------------------------------------------------------------
// Permintaan (inquiry) & penawaran
// ---------------------------------------------------------------------------

export const getProviderInquiries = async () => {
  const data = await apiGetData('/api/v1/provider/inquiries', 'Gagal memuat permintaan layanan.');
  return (data || []).map(mapInquiry);
};

export const getProviderInquiryById = async (id) => {
  const data = await apiGetData(`/api/v1/provider/inquiries/${id}`, 'Permintaan tidak ditemukan.');
  return mapInquiry(data);
};

/**
 * Kirim penawaran. Bila server menolak, Error yang dilempar membawa `fields`
 * (peta nama field -> pesan) supaya halaman dapat menaruh pesan di samping isian terkait.
 */
export const createProviderOffer = async ({ inquiryId, validHours, items, notes, scheduledStart, scheduledEnd }) => {
  let res;
  try {
    res = await fetch(`/api/v1/provider/inquiries/${inquiryId}/offers`, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        scope_description: notes,
        planned_start_at: toIsoWib(scheduledStart),
        planned_end_at: toIsoWib(scheduledEnd),
        valid_days: Math.max(1, Math.ceil((validHours || 24) / 24)),
        items: items.map((it) => ({
          item_type: it.item_type || 'service',
          label: it.name,
          quantity: Number(it.qty || 1),
          unit_price: Number(it.price),
        })),
      }),
    });
  } catch {
    throw new Error('Tidak dapat terhubung ke server. Periksa koneksi Anda lalu coba lagi.');
  }
  const json = await res.json().catch(() => null);
  if (!res.ok || !json || !json.success) {
    const fields = {};
    for (const [key, value] of Object.entries((json && json.errors) || {})) {
      const msg = Array.isArray(value) ? value[0] : value;
      if (typeof msg === 'string' && msg.trim()) fields[key] = msg;
    }
    const err = new Error((json && json.message) || Object.values(fields)[0] || 'Gagal menerbitkan penawaran.');
    err.fields = fields;
    throw err;
  }
  return { ...mapOffer(json.data), inquiryId };
};

// ---------------------------------------------------------------------------
// Pesanan (booking)
// ---------------------------------------------------------------------------

export const getProviderBookings = async () => {
  const data = await apiGetData('/api/v1/provider/bookings', 'Gagal memuat daftar pesanan.');
  return (data || []).map(mapBookingSummary);
};

export const getProviderBookingById = async (id) => {
  const b = await apiGetData(`/api/v1/provider/bookings/${id}`, 'Pesanan tidak ditemukan.');
  return {
    ...mapBookingSummary(b),
    buyerNote: b.address && b.address.access_notes ? b.address.access_notes : null,
    lat: b.destination_latitude,
    lng: b.destination_longitude,
    scope: b.scope_snapshot,
    agreedAmount: b.agreed_amount,
    timeline: (b.status_logs || []).map((l) => ({
      title: l.note || `Status: ${l.to_status}`,
      time: l.created_at,
      actor: l.actor ? l.actor.full_name : 'Sistem',
      status: l.to_status,
      timestamp: l.created_at,
      note: l.note,
    })),
    items: (b.items || []).map(mapLineItem),
    completedAt: b.completed_at || null,
    cancelledAt: b.cancelled_at || null,
    // file_url menunjuk endpoint privat berotorisasi dan bisa langsung dipakai sebagai src gambar
    media: (b.media || []).map((m) => ({
      id: m.id,
      role: m.media_role,
      url: m.file_url,
      caption: m.caption || '',
      createdAt: m.created_at,
    })),
    changeRequests: (b.change_requests || []).map((cr) => ({
      id: cr.id,
      type: cr.change_type,
      reason: cr.reason,
      status: cr.change_status,
      amount: cr.extra_total,
      createdAt: cr.requested_at,
      respondedAt: cr.responded_at || null,
      items: (cr.items || []).map(mapLineItem),
    })),
  };
};

/** Ubah status pesanan (to_status: on_the_way | in_progress | awaiting_buyer_approval | cancelled). */
export const updateBookingStatus = async (bookingId, newStatus, note) => {
  const body = { to_status: newStatus };
  if (note && note.trim()) body.note = note.trim();
  const json = await apiRequest(`/api/v1/provider/bookings/${bookingId}/status`, {
    method: 'POST',
    body,
    errorMessage: 'Gagal memperbarui status pesanan.',
  });
  return json.data;
};

/** changeReq: { type: 'addition' | 'reduction', reason, items: [{ name, qty, price }] } */
export const createChangeRequest = async (bookingId, changeReq) => {
  const json = await apiRequest(`/api/v1/provider/bookings/${bookingId}/change-requests`, {
    method: 'POST',
    body: {
      change_type: changeReq.type || 'addition',
      reason: changeReq.reason,
      items: (changeReq.items || []).map((it) => ({
        label: it.name,
        quantity: Number(it.qty || 1),
        unit_price: Number(it.price),
      })),
    },
    errorMessage: 'Gagal mengajukan perubahan biaya.',
  });
  return json.data;
};

/** Unggah foto bukti kerja. role: before | after | evidence | change_request. */
export const uploadBookingMedia = async (bookingId, { file, role, caption = '' }) => {
  const form = new FormData();
  form.append('media_role', role);
  if (caption.trim()) form.append('caption', caption.trim());
  form.append('file', file);
  const json = await apiRequest(`/api/v1/provider/bookings/${bookingId}/media`, {
    method: 'POST',
    body: form,
    errorMessage: 'Gagal mengunggah foto bukti pengerjaan.',
  });
  return json.data;
};

// ---------------------------------------------------------------------------
// Jadwal operasional & libur
// ---------------------------------------------------------------------------

const DAYS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu']; // weekday 1..7

const mapUnavailability = (u) => ({
  id: u.id,
  date: isoDateWib(u.starts_at),
  reason: u.reason || '-',
});

export const getProviderSchedule = async () => {
  const { profile: p } = await fetchProfileData();
  const schedules = p.weekly_schedules || [];
  // Selalu tampilkan 7 hari; hari tanpa jadwal di server dianggap tutup
  const weekly = DAYS.map((day, idx) => {
    const s = schedules.find((x) => Number(x.weekday) === idx + 1);
    return {
      day,
      isOpen: s ? Boolean(s.is_active) : false,
      startTime: s ? String(s.start_time).slice(0, 5) : '08:00',
      endTime: s ? String(s.end_time).slice(0, 5) : '17:00',
    };
  });
  return { weekly, unavailabilities: (p.unavailabilities || []).map(mapUnavailability) };
};

/**
 * Simpan jadwal mingguan, lalu sinkronkan daftar libur:
 * entri baru (id lokal "blk-...") dibuat, entri yang dihapus dari daftar dihapus di server.
 */
export const updateProviderSchedule = async (newWeekly, newUnavailabilities) => {
  const schedules = newWeekly.map((w) => ({
    weekday: DAYS.indexOf(w.day) + 1,
    start_time: w.startTime,
    end_time: w.endTime,
    is_active: Boolean(w.isOpen),
  }));
  await apiRequest('/api/v1/provider/weekly-schedules', {
    method: 'PUT',
    body: { schedules },
    errorMessage: 'Gagal menyimpan jadwal mingguan.',
  });

  if (Array.isArray(newUnavailabilities)) {
    const { profile } = await fetchProfileData();
    const keepIds = new Set(newUnavailabilities.map((u) => String(u.id)));
    for (const u of profile.unavailabilities || []) {
      if (!keepIds.has(String(u.id))) {
        await apiRequest(`/api/v1/provider/unavailabilities/${u.id}`, {
          method: 'DELETE',
          errorMessage: 'Gagal menghapus tanggal libur.',
        });
      }
    }
    for (const u of newUnavailabilities) {
      if (String(u.id).startsWith('blk-')) {
        await apiRequest('/api/v1/provider/unavailabilities', {
          method: 'POST',
          body: {
            starts_at: `${u.date}T00:00:00+07:00`,
            ends_at: `${u.date}T23:59:59+07:00`,
            reason: u.reason,
          },
          errorMessage: 'Gagal menambahkan tanggal libur.',
        });
      }
    }
  }

  return getProviderSchedule();
};

// ---------------------------------------------------------------------------
// Cakupan wilayah
// ---------------------------------------------------------------------------

export const getProviderCoverage = async () => {
  const [data, areas] = await Promise.all([
    fetchProfileData(),
    apiGetData('/api/v1/areas', 'Gagal memuat daftar wilayah.'),
  ]);
  const p = data.profile;
  const coveredIds = new Set((p.service_areas || []).map((a) => Number(a.id)));
  const byId = new Map((areas || []).map((a) => [Number(a.id), a]));
  // Hanya tampilkan kecamatan di kota yang sama dengan pangkalan mitra (plus yang sudah dicakup)
  const baseArea = byId.get(Number(p.base_area_id ?? p.base_area?.id));
  const cityId = baseArea ? Number(baseArea.parent_id) : null;
  const city = cityId ? byId.get(cityId) : null;
  const districts = (areas || [])
    .filter((a) => a.area_type === 'district')
    .filter((a) => !cityId || Number(a.parent_id) === cityId || coveredIds.has(Number(a.id)))
    .map((a) => {
      const parent = byId.get(Number(a.parent_id));
      return {
        id: a.id,
        name: a.name,
        active: coveredIds.has(Number(a.id)),
        notes: parent ? parent.name : '',
      };
    });
  const areaLabel = [baseArea ? `Kec. ${baseArea.name}` : null, city?.name].filter(Boolean).join(', ');
  return {
    districts,
    radiusKm: Number(p.service_radius_km) || 0,
    baseAddress: p.workshop_address || areaLabel || 'Alamat pangkalan belum diisi',
    baseAreaLabel: areaLabel,
  };
};

export const updateProviderCoverage = async (newDistricts, newRadius) => {
  const activeIds = newDistricts.filter((d) => d.active).map((d) => Number(d.id));
  await apiRequest('/api/v1/provider/service-areas', {
    method: 'PUT',
    body: { area_ids: activeIds, service_radius_km: newRadius },
    errorMessage: 'Gagal menyimpan wilayah layanan.',
  });
  return getProviderCoverage();
};

// ---------------------------------------------------------------------------
// Layanan & portofolio
// ---------------------------------------------------------------------------

export const getProviderServices = async () => {
  const data = await apiGetData('/api/v1/provider/services', 'Gagal memuat layanan kios.');
  return data || [];
};

export const createProviderService = async (data) => {
  const json = await apiRequest('/api/v1/provider/services', {
    method: 'POST',
    body: data,
    errorMessage: 'Gagal menambahkan layanan.',
  });
  return json.data;
};

export const updateProviderService = async (id, data) => {
  const json = await apiRequest(`/api/v1/provider/services/${id}`, {
    method: 'PUT',
    body: data,
    errorMessage: 'Gagal memperbarui layanan.',
  });
  return json.data;
};

export const deleteProviderService = async (id) => {
  return apiRequest(`/api/v1/provider/services/${id}`, {
    method: 'DELETE',
    errorMessage: 'Gagal menonaktifkan layanan.',
  });
};

export const uploadServiceMedia = async (serviceId, file, caption = '') => {
  const form = new FormData();
  if (caption.trim()) form.append('caption', caption.trim());
  form.append('file', file);
  const json = await apiRequest(`/api/v1/provider/services/${serviceId}/media`, {
    method: 'POST',
    body: form,
    errorMessage: 'Gagal mengunggah foto layanan.',
  });
  return json.data;
};

export const deleteServiceMedia = async (serviceId, mediaId) => {
  return apiRequest(`/api/v1/provider/services/${serviceId}/media/${mediaId}`, {
    method: 'DELETE',
    errorMessage: 'Gagal menghapus foto layanan.',
  });
};

/** Batas unggah gambar di server: JPEG/PNG/WEBP, maksimal 5 MB. Mengembalikan pesan error atau null. */
export const validateImageFile = (file) => {
  if (!file) return 'Pilih berkas foto terlebih dahulu.';
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return 'Berkas harus berupa gambar JPEG, PNG, atau WEBP.';
  if (file.size > 5 * 1024 * 1024) return 'Ukuran foto melebihi 5 MB. Perkecil dulu fotonya lalu coba lagi.';
  return null;
};

export const getProviderPortfolios = async () => {
  const data = await apiGetData('/api/v1/provider/portfolios', 'Gagal memuat portofolio.');
  return data || [];
};

/** data: FormData. Membuat karya baru wajib menyertakan field "file". */
export const createProviderPortfolio = async (data) => {
  const json = await apiRequest('/api/v1/provider/portfolios', {
    method: 'POST',
    body: data,
    errorMessage: 'Gagal menyimpan karya portofolio.',
  });
  return json.data;
};

export const updateProviderPortfolio = async (id, data) => {
  const json = await apiRequest(`/api/v1/provider/portfolios/${id}`, {
    method: 'PUT',
    body: data,
    errorMessage: 'Gagal memperbarui portofolio.',
  });
  return json.data;
};

export const deleteProviderPortfolio = async (id) => {
  return apiRequest(`/api/v1/provider/portfolios/${id}`, {
    method: 'DELETE',
    errorMessage: 'Gagal menghapus portofolio.',
  });
};
