import { apiRequest, apiGetData } from './http';

// ---------------------------------------------------------------------------
// Pemetaan respons API -> bentuk data yang dipakai halaman
// ---------------------------------------------------------------------------

const mapAddress = (a) => ({
  id: a.id,
  label: a.label,
  area_id: a.area_id,
  area_name: a.area ? a.area.name : '-',
  recipient_name: a.recipient_name,
  recipient_phone: a.recipient_phone,
  full_address: a.full_address,
  access_notes: a.access_notes,
  latitude: a.latitude,
  longitude: a.longitude,
  is_default: Boolean(a.is_default),
});

/** Item penawaran/booking. Menyediakan nama field asli API (dibaca OfferBreakdown) dan alias ringkas. */
const mapLineItem = (it) => ({
  id: it.id,
  item_type: it.item_type,
  label: it.label,
  quantity: it.quantity,
  unit_price: it.unit_price,
  subtotal: it.line_total,
  type: it.item_type,
  name: it.label,
  qty: it.quantity,
  price: it.unit_price,
  total: it.line_total,
});

const mapProviderSummary = (provider, fallbackId, fallbackName) => ({
  id: provider ? provider.user_id : fallbackId,
  display_name: provider ? provider.display_name : fallbackName,
  base_area_name: provider && provider.base_area ? provider.base_area.name : '-',
  phone: provider && provider.phone ? provider.phone : undefined,
});

/** Booking ringkas (daftar pesanan & hasil menyetujui penawaran). */
const mapBookingSummary = (b) => ({
  id: b.id,
  booking_code: b.booking_code,
  service_id: b.service_id,
  service_title: b.service_title_snapshot,
  service_mode_snapshot: b.service_mode_snapshot,
  status: b.booking_status,
  initial_amount: b.agreed_amount,
  current_amount: b.current_amount,
  planned_start_at: b.scheduled_start_at,
  planned_end_at: b.scheduled_end_at,
  address_snapshot: b.address_snapshot,
  provider: mapProviderSummary(b.provider, b.provider_id, b.provider_name_snapshot),
  has_review: Boolean(b.review),
});

/** Ambil "HH:MM - HH:MM" dari label slot waktu, mis. "Pagi (08:00 - 12:00 WIB)". */
const parseTimeSlot = (slot) => {
  const m = /(\d{2}:\d{2})\s*-\s*(\d{2}:\d{2})/.exec(slot || '');
  return m ? [m[1], m[2]] : ['09:00', '12:00'];
};

// ---------------------------------------------------------------------------
// Alamat
// ---------------------------------------------------------------------------

export const fetchUserAddresses = async () => {
  const data = await apiGetData('/api/v1/me/addresses', 'Gagal memuat alamat tersimpan.');
  return (data || []).map(mapAddress);
};

export const createUserAddress = async (data) => {
  const json = await apiRequest('/api/v1/me/addresses', {
    method: 'POST',
    body: {
      label: data.label || 'Alamat Baru',
      recipient_name: data.recipient_name,
      recipient_phone: data.recipient_phone,
      area_id: data.area_id,
      full_address: data.full_address,
      access_notes: data.access_notes || null,
      latitude: data.latitude,
      longitude: data.longitude,
      is_default: Boolean(data.is_default),
    },
    errorMessage: 'Gagal menyimpan alamat.',
  });
  return mapAddress(json.data);
};

export const deleteUserAddress = async (id) => {
  await apiRequest(`/api/v1/me/addresses/${id}`, { method: 'DELETE', errorMessage: 'Gagal menghapus alamat.' });
  return true;
};

// ---------------------------------------------------------------------------
// Permintaan layanan (inquiry) & penawaran
// ---------------------------------------------------------------------------

export const createInquiry = async (data) => {
  const [start, end] = parseTimeSlot(data.desired_time_slot);
  const json = await apiRequest('/api/v1/inquiries', {
    method: 'POST',
    body: {
      service_id: data.service_id,
      brief: data.brief,
      address_id: data.address_id || null,
      // Jam pada slot adalah WIB (UTC+7)
      desired_start_at: data.desired_date ? `${data.desired_date}T${start}:00+07:00` : null,
      desired_end_at: data.desired_date ? `${data.desired_date}T${end}:00+07:00` : null,
    },
    errorMessage: 'Gagal mengirim pertanyaan layanan.',
  });
  const i = json.data;
  const offers = i.offers || [];
  return {
    ...i,
    status: i.inquiry_status,
    latest_offer_id: offers.length > 0 ? offers[offers.length - 1].id : null,
  };
};

export const fetchInquiryDetail = async (id) => {
  const item = await apiGetData(`/api/v1/inquiries/${id}`, 'Pertanyaan layanan tidak ditemukan.');
  const offers = item.offers || [];
  return {
    id: item.id,
    service_id: item.service_id,
    conversation_id: item.conversation_id,
    service_title: item.service ? item.service.title : '',
    service_mode: item.service ? item.service.service_mode : null,
    provider: item.provider ? mapProviderSummary(item.provider) : null,
    brief: item.brief,
    status: item.inquiry_status,
    latest_offer_id: offers.length > 0 ? offers[offers.length - 1].id : null,
  };
};

export const fetchOfferDetail = async (id) => {
  const o = await apiGetData(`/api/v1/offers/${id}`, 'Penawaran tidak ditemukan.');
  const service = o.inquiry && o.inquiry.service;
  return {
    id: o.id,
    version: o.version_no,
    service_id: o.inquiry ? o.inquiry.service_id : null,
    service_title: service ? service.title : '',
    service_mode: service ? service.service_mode : null,
    provider: mapProviderSummary(o.provider, o.provider_id, ''),
    scope_description: o.scope_description,
    planned_start_at: o.planned_start_at,
    planned_end_at: o.planned_end_at,
    subtotal: o.subtotal_amount,
    total_amount: o.total_amount,
    status: o.offer_status,
    valid_until: o.valid_until,
    booking_id: o.booking ? o.booking.id : null,
    items: (o.items || []).map(mapLineItem),
  };
};

export const acceptOffer = async (offerId) => {
  const json = await apiRequest(`/api/v1/offers/${offerId}/accept`, {
    method: 'POST',
    errorMessage: 'Gagal menyetujui penawaran.',
  });
  return mapBookingSummary(json.data);
};

export const declineOffer = async (offerId) => {
  await apiRequest(`/api/v1/offers/${offerId}/decline`, { method: 'POST', errorMessage: 'Gagal menolak penawaran.' });
  return true;
};

// ---------------------------------------------------------------------------
// Pesanan (booking)
// ---------------------------------------------------------------------------

export const fetchBookings = async () => {
  const data = await apiGetData('/api/v1/bookings', 'Gagal memuat daftar pesanan.');
  return (data || []).map(mapBookingSummary);
};

export const fetchBookingDetail = async (id) => {
  const b = await apiGetData(`/api/v1/bookings/${id}`, 'Pesanan tidak ditemukan.');
  const cr = b.change_requests && b.change_requests.length > 0 ? b.change_requests[0] : null;
  const crExtra = cr ? Number(cr.extra_total) || 0 : 0;
  const current = Number(b.current_amount) || 0;

  return {
    id: b.id,
    booking_code: b.booking_code,
    service_id: b.service_id,
    service: b.service || null,
    service_title: b.service_title_snapshot,
    service_mode_snapshot: b.service_mode_snapshot,
    status: b.booking_status,
    planned_start_at: b.scheduled_start_at,
    planned_end_at: b.scheduled_end_at,
    initial_amount: b.agreed_amount,
    current_amount: b.current_amount,
    address_snapshot: b.address_snapshot,
    destination_latitude: b.destination_latitude,
    destination_longitude: b.destination_longitude,
    provider: mapProviderSummary(b.provider, b.provider_id, b.provider_name_snapshot),
    // API detail pesanan pembeli tidak menyertakan objek buyer; pakai bila tersedia
    buyer: b.buyer
      ? { id: b.buyer.id, name: b.buyer.full_name, phone: b.buyer.phone || null }
      : { id: b.buyer_id, name: null, phone: null },
    items: (b.items || []).map(mapLineItem),
    media: b.media || [],
    timeline: (b.status_logs || []).map((l) => ({
      status: l.to_status,
      actor: l.actor ? l.actor.full_name : 'Sistem',
      timestamp: l.created_at,
      note: l.note,
    })),
    change_request: cr
      ? {
          id: cr.id,
          type: cr.change_type,
          status: cr.change_status,
          reason: cr.reason,
          total_change: crExtra,
          additional_amount: crExtra,
          // Total baru bila pengajuan disetujui (selama masih pending, current_amount belum berubah)
          new_total_amount:
            cr.change_status === 'pending'
              ? cr.change_type === 'reduction'
                ? Math.max(0, current - crExtra)
                : current + crExtra
              : current,
          items: (cr.items || []).map(mapLineItem),
        }
      : null,
    review: b.review
      ? {
          rating: b.review.rating,
          comment: b.review.comment,
          created_at: b.review.created_at,
        }
      : null,
    dispute: b.dispute || null,
  };
};

export const acceptBookingCompletion = async (bookingId) => {
  await apiRequest(`/api/v1/bookings/${bookingId}/accept-completion`, {
    method: 'POST',
    errorMessage: 'Gagal mengonfirmasi penyelesaian pekerjaan.',
  });
  return true;
};

/** changeRequestId = id pengajuan perubahan biaya (bukan id booking). */
export const respondChangeRequest = async (changeRequestId, action) => {
  await apiRequest(`/api/v1/change-requests/${changeRequestId}/respond`, {
    method: 'POST',
    body: { action: action === true || action === 'approve' ? 'approve' : 'reject' },
    errorMessage: 'Gagal memproses pengajuan perubahan biaya.',
  });
  return true;
};

export const submitReview = async ({ booking_id, rating, comment }) => {
  const json = await apiRequest(`/api/v1/bookings/${booking_id}/reviews`, {
    method: 'POST',
    body: { rating, comment },
    errorMessage: 'Gagal mengirim ulasan.',
  });
  return json.data;
};

export const createDispute = async (bookingId, { dispute_category, description }) => {
  const json = await apiRequest(`/api/v1/bookings/${bookingId}/disputes`, {
    method: 'POST',
    body: { dispute_category, description },
    errorMessage: 'Gagal mengajukan komplain.',
  });
  return json.data;
};

// ---------------------------------------------------------------------------
// Peta (proxy OpenStreetMap lewat backend)
// ---------------------------------------------------------------------------

export const proxyOsmReverse = async (lat, lon) => {
  const d = await apiGetData(
    `/api/v1/osm/reverse?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`,
    'Gagal membaca alamat dari titik peta.'
  );
  return {
    road: d.road,
    village: d.village,
    district_suggestion: d.district_suggestion,
    city: d.city,
    province: d.province,
    display_name: d.display_name,
    matched_area_id: d.matched_area ? d.matched_area.id : null,
    attribution: d.attribution || '© OpenStreetMap contributors',
  };
};

/**
 * Pencarian alamat berbasis teks belum disediakan backend (hanya /osm/reverse).
 * Lempar error agar pemanggil menampilkan pesan, alih-alih mengembalikan koordinat palsu.
 */
export const proxyOsmSearch = async (q) =>
  apiGetData(`/api/v1/osm/search?q=${encodeURIComponent(q)}`, 'Alamat tidak ditemukan.');
