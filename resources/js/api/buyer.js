import { mockAddresses, mockInquiries, mockOffers, mockBookings, mockAreas } from './mockData';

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

let localAddresses = [...mockAddresses];
let localInquiries = [...mockInquiries];
let localOffers = [...mockOffers];
let localBookings = [...mockBookings];

export const fetchUserAddresses = async () => {
  try {
    const res = await fetch('/api/v1/me/addresses', {
      headers: { 'X-User-Id': getStoredUserId(), 'Accept': 'application/json' },
    });
    if (res.ok) {
      const json = await res.json();
      if (json.success && json.data) {
        return json.data.map((a) => ({
          id: a.id,
          label: a.label,
          area_id: a.area_id,
          area_name: a.area ? a.area.name : 'Kota Bogor',
          recipient_name: a.recipient_name,
          recipient_phone: a.recipient_phone,
          full_address: a.full_address,
          access_notes: a.access_notes,
          latitude: a.latitude,
          longitude: a.longitude,
          is_default: Boolean(a.is_default),
        }));
      }
    }
  } catch (e) {
  }
  return [...localAddresses];
};

export const createUserAddress = async (data) => {
  try {
    const res = await fetch('/api/v1/me/addresses', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-User-Id': getStoredUserId(),
        'Accept': 'application/json',
      },
      body: JSON.stringify({
        label: data.label || 'Alamat Baru',
        recipient_name: data.recipient_name || 'Ahmad Fauzi',
        recipient_phone: data.recipient_phone || '081234567890',
        area_id: data.area_id,
        full_address: data.full_address,
        access_notes: data.access_notes || null,
        latitude: data.latitude,
        longitude: data.longitude,
        is_default: Boolean(data.is_default),
      }),
    });
    if (res.ok) {
      const json = await res.json();
      if (json.success && json.data) {
        const a = json.data;
        return {
          id: a.id,
          label: a.label,
          area_id: a.area_id,
          area_name: a.area ? a.area.name : 'Kota Bogor',
          recipient_name: a.recipient_name,
          recipient_phone: a.recipient_phone,
          full_address: a.full_address,
          access_notes: a.access_notes,
          latitude: a.latitude,
          longitude: a.longitude,
          is_default: Boolean(a.is_default),
        };
      }
    }
  } catch (e) {
  }

  const areaObj = mockAreas.find((a) => String(a.id) === String(data.area_id));
  const newAddr = {
    id: Date.now(),
    label: data.label || 'Alamat Baru',
    area_id: Number(data.area_id),
    area_name: areaObj ? areaObj.name : 'Kota Bogor',
    full_address: data.full_address,
    access_notes: data.access_notes,
    latitude: Number(data.latitude),
    longitude: Number(data.longitude),
    is_default: localAddresses.length === 0,
  };
  localAddresses.push(newAddr);
  return newAddr;
};

export const deleteUserAddress = async (id) => {
  try {
    const res = await fetch(`/api/v1/me/addresses/${id}`, {
      method: 'DELETE',
      headers: { 'X-User-Id': getStoredUserId(), 'Accept': 'application/json' },
    });
    if (res.ok) {
      return true;
    }
  } catch (e) {
  }
  localAddresses = localAddresses.filter((a) => a.id !== Number(id));
  return true;
};

export const createInquiry = async (data) => {
  try {
    const res = await fetch('/api/v1/inquiries', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-User-Id': getStoredUserId(),
        'Accept': 'application/json',
      },
      body: JSON.stringify({
        service_id: data.service_id,
        brief: data.brief,
        address_id: data.address_id || null,
        desired_start_at: data.desired_date ? `${data.desired_date} 09:00:00` : null,
        desired_end_at: data.desired_date ? `${data.desired_date} 12:00:00` : null,
      }),
    });
    if (res.ok) {
      const json = await res.json();
      if (json.success && json.data) {
        return json.data;
      }
    }
  } catch (e) {
  }

  const newInq = {
    id: Date.now(),
    service_id: Number(data.service_id),
    service_title: data.service_title,
    service_mode: data.service_mode,
    provider: data.provider,
    address_id: data.address_id ? Number(data.address_id) : null,
    address: data.address || null,
    brief: data.brief,
    desired_time_slot: data.desired_time_slot,
    desired_date: data.desired_date,
    status: 'quoted',
    created_at: new Date().toISOString(),
    latest_offer_id: 301,
    is_demo: true,
  };
  localInquiries.unshift(newInq);
  return newInq;
};

export const fetchInquiryDetail = async (id) => {
  try {
    const res = await fetch(`/api/v1/inquiries/${id}`, {
      headers: { 'X-User-Id': getStoredUserId(), 'Accept': 'application/json' },
    });
    if (res.ok) {
      const json = await res.json();
      if (json.success && json.data) {
        const item = json.data;
        return {
          id: item.id,
          service_id: item.service_id,
          service_title: item.service ? item.service.title : '',
          service_mode: item.service ? item.service.service_mode : 'onsite',
          provider: item.provider ? {
            id: item.provider.user_id,
            display_name: item.provider.display_name,
            base_area_name: item.provider.base_area ? item.provider.base_area.name : 'Kota Bogor',
          } : null,
          brief: item.brief,
          status: item.inquiry_status,
          latest_offer_id: item.offers && item.offers.length > 0 ? item.offers[item.offers.length - 1].id : null,
        };
      }
    }
  } catch (e) {
  }

  const inquiry = localInquiries.find((i) => i.id === Number(id));
  if (!inquiry) {
    throw new Error('Pertanyaan layanan tidak ditemukan.');
  }
  return inquiry;
};

export const fetchOfferDetail = async (id) => {
  try {
    const res = await fetch(`/api/v1/offers/${id}`, {
      headers: { 'X-User-Id': getStoredUserId(), 'Accept': 'application/json' },
    });
    if (res.ok) {
      const json = await res.json();
      if (json.success && json.data) {
        const o = json.data;
        return {
          id: o.id,
          version: o.version_no,
          service_id: o.inquiry ? o.inquiry.service_id : 1,
          service_title: o.inquiry && o.inquiry.service ? o.inquiry.service.title : 'Servis Mesin Cuci Panggilan',
          service_mode: o.inquiry && o.inquiry.service ? o.inquiry.service.service_mode : 'onsite',
          provider: {
            id: o.provider ? o.provider.user_id : 2,
            display_name: o.provider ? o.provider.display_name : 'Bengkel Pak Joko',
            base_area_name: o.provider && o.provider.base_area ? o.provider.base_area.name : 'Bogor Tengah',
          },
          scope_description: o.scope_description,
          planned_start_at: o.planned_start_at,
          planned_end_at: o.planned_end_at,
          subtotal: o.subtotal_amount,
          total_amount: o.total_amount,
          status: o.offer_status,
          valid_until: o.valid_until,
          items: (o.items || []).map((it) => ({
            type: it.item_type,
            name: it.label,
            qty: it.quantity,
            price: it.unit_price,
            total: it.line_total,
          })),
        };
      }
    }
  } catch (e) {
  }

  const offer = localOffers.find((o) => o.id === Number(id));
  if (!offer) {
    throw new Error('Penawaran tidak ditemukan.');
  }
  return offer;
};

export const acceptOffer = async (offerId) => {
  try {
    const res = await fetch(`/api/v1/offers/${offerId}/accept`, {
      method: 'POST',
      headers: { 'X-User-Id': getStoredUserId(), 'Accept': 'application/json' },
    });
    if (res.ok) {
      const json = await res.json();
      if (json.success && json.data) {
        const b = json.data;
        return {
          id: b.id,
          booking_code: b.booking_code,
          service_id: b.service_id,
          service_title: b.service_title_snapshot,
          service_mode_snapshot: b.service_mode_snapshot,
          status: b.booking_status,
          current_amount: b.current_amount,
          planned_start_at: b.scheduled_start_at,
          planned_end_at: b.scheduled_end_at,
        };
      }
    }
  } catch (e) {
  }

  const offer = localOffers.find((o) => o.id === Number(offerId));
  if (!offer) {
    throw new Error('Penawaran tidak ditemukan.');
  }
  offer.status = 'accepted';

  let booking = localBookings.find((b) => b.service_id === offer.service_id);
  if (!booking) {
    booking = {
      id: Date.now(),
      booking_code: `SK-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(100000 + Math.random() * 900000)}`,
      service_id: offer.service_id,
      service_title: offer.service_title,
      service_mode_snapshot: offer.service_mode,
      provider: offer.provider,
      buyer: { id: 1, name: 'Ahmad Fauzi', phone: '0813-1234-5678' },
      address_snapshot: 'Jl. Pajajaran No. 24, Baranangsiang, Kec. Bogor Timur',
      access_notes: 'Pagar besi hitam, samping toko kelontong Bu Siti',
      destination_latitude: -6.5971,
      destination_longitude: 106.806,
      status: 'confirmed',
      planned_start_at: offer.planned_start_at,
      planned_end_at: offer.planned_end_at,
      initial_amount: offer.total_amount,
      current_amount: offer.total_amount,
      items: offer.items,
      timeline: [
        {
          status: 'confirmed',
          actor: 'Pelanggan',
          timestamp: new Date().toISOString(),
          note: 'Penawaran disetujui pelanggan. Jadwal resmi dikunci secara atomik.',
        },
      ],
      change_request: null,
      is_demo: true,
    };
    localBookings.unshift(booking);
  }
  return booking;
};

export const declineOffer = async (offerId) => {
  try {
    const res = await fetch(`/api/v1/offers/${offerId}/decline`, {
      method: 'POST',
      headers: { 'X-User-Id': getStoredUserId(), 'Accept': 'application/json' },
    });
    if (res.ok) {
      return true;
    }
  } catch (e) {
  }

  const offer = localOffers.find((o) => o.id === Number(offerId));
  if (offer) {
    offer.status = 'declined';
  }
  return true;
};

export const fetchBookings = async () => {
  try {
    const res = await fetch('/api/v1/bookings', {
      headers: { 'X-User-Id': getStoredUserId(), 'Accept': 'application/json' },
    });
    if (res.ok) {
      const json = await res.json();
      if (json.success && json.data) {
        return json.data.map((b) => ({
          id: b.id,
          booking_code: b.booking_code,
          service_id: b.service_id,
          service_title: b.service_title_snapshot,
          service_mode_snapshot: b.service_mode_snapshot,
          status: b.booking_status,
          current_amount: b.current_amount,
          planned_start_at: b.scheduled_start_at,
          planned_end_at: b.scheduled_end_at,
          provider: {
            id: b.provider_id,
            display_name: b.provider_name_snapshot,
            base_area_name: b.provider && b.provider.base_area ? b.provider.base_area.name : 'Kota Bogor',
          },
          has_review: Boolean(b.review),
        }));
      }
    }
  } catch (e) {
  }
  return [...localBookings];
};

export const fetchBookingDetail = async (id) => {
  try {
    const res = await fetch(`/api/v1/bookings/${id}`, {
      headers: { 'X-User-Id': getStoredUserId(), 'Accept': 'application/json' },
    });
    if (res.ok) {
      const json = await res.json();
      if (json.success && json.data) {
        const b = json.data;
        return {
          id: b.id,
          booking_code: b.booking_code,
          service_id: b.service_id,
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
          provider: {
            id: b.provider_id,
            display_name: b.provider_name_snapshot,
            base_area_name: b.provider && b.provider.base_area ? b.provider.base_area.name : 'Kota Bogor',
          },
          buyer: { id: 1, name: 'Ahmad Fauzi', phone: '081234567890' },
          items: (b.items || []).map((it) => ({
            type: it.item_type,
            name: it.label,
            qty: it.quantity,
            price: it.unit_price,
            total: it.line_total,
          })),
          timeline: (b.status_logs || []).map((l) => ({
            status: l.to_status,
            actor: l.actor ? l.actor.full_name : 'Sistem',
            timestamp: l.created_at,
            note: l.note,
          })),
          change_request: b.change_requests && b.change_requests.length > 0 ? {
            id: b.change_requests[0].id,
            type: b.change_requests[0].change_type,
            status: b.change_requests[0].change_status,
            reason: b.change_requests[0].reason,
            total_change: b.change_requests[0].extra_total,
            items: (b.change_requests[0].items || []).map((ci) => ({
              name: ci.label,
              qty: ci.quantity,
              price: ci.unit_price,
              total: ci.line_total,
            })),
          } : null,
          review: b.review ? {
            rating: b.review.rating,
            comment: b.review.comment,
            created_at: b.review.created_at,
          } : null,
        };
      }
    }
  } catch (e) {
  }

  const booking = localBookings.find((b) => b.id === Number(id));
  if (!booking) {
    throw new Error('Pesanan tidak ditemukan.');
  }
  return booking;
};

export const acceptBookingCompletion = async (bookingId) => {
  try {
    const res = await fetch(`/api/v1/bookings/${bookingId}/accept-completion`, {
      method: 'POST',
      headers: { 'X-User-Id': getStoredUserId(), 'Accept': 'application/json' },
    });
    if (res.ok) {
      return true;
    }
  } catch (e) {
  }
  const booking = localBookings.find((b) => b.id === Number(bookingId));
  if (booking) {
    booking.status = 'completed';
    booking.timeline.push({
      status: 'completed',
      actor: 'Pelanggan',
      timestamp: new Date().toISOString(),
      note: 'Pelanggan mengonfirmasi hasil pekerjaan telah selesai sesuai kesepakatan.',
    });
  }
  return true;
};

export const respondChangeRequest = async (changeRequestId, action) => {
  try {
    const res = await fetch(`/api/v1/change-requests/${changeRequestId}/respond`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-User-Id': getStoredUserId(),
        'Accept': 'application/json',
      },
      body: JSON.stringify({ action: action === true || action === 'approve' ? 'approve' : 'reject' }),
    });
    if (res.ok) {
      return true;
    }
  } catch (e) {
  }

  const booking = localBookings.find((b) => b.change_request && b.change_request.id === Number(changeRequestId));
  if (booking && booking.change_request) {
    if (action === true || action === 'approve') {
      booking.change_request.status = 'approved';
      if (booking.change_request.type === 'addition') {
        booking.current_amount += booking.change_request.total_change;
      } else {
        booking.current_amount -= booking.change_request.total_change;
      }
      booking.timeline.push({
        status: booking.status,
        actor: 'Pelanggan',
        timestamp: new Date().toISOString(),
        note: `Pelanggan menyetujui perubahan biaya sebesar Rp ${booking.change_request.total_change.toLocaleString('id-ID')}. Total baru: Rp ${booking.current_amount.toLocaleString('id-ID')}`,
      });
    } else {
      booking.change_request.status = 'rejected';
      booking.timeline.push({
        status: booking.status,
        actor: 'Pelanggan',
        timestamp: new Date().toISOString(),
        note: 'Pelanggan menolak pengajuan perubahan biaya. Pekerjaan dilanjutkan sesuai biaya awal.',
      });
    }
  }
  return true;
};

export const submitReview = async ({ booking_id, rating, comment }) => {
  try {
    const res = await fetch(`/api/v1/bookings/${booking_id}/reviews`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-User-Id': getStoredUserId(),
        'Accept': 'application/json',
      },
      body: JSON.stringify({ rating, comment }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Gagal mengirim ulasan');
    }
    const json = await res.json();
    return json.data;
  } catch (e) {
    throw e;
  }
};

export const createDispute = async (bookingId, { dispute_category, description }) => {
  const res = await fetch(`/api/v1/bookings/${bookingId}/disputes`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-User-Id': getStoredUserId(),
      'Accept': 'application/json',
    },
    body: JSON.stringify({ dispute_category, description }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Gagal mengajukan komplain');
  }
  const json = await res.json();
  return json.data;
};

export const proxyOsmReverse = async (lat, lon) => {
  try {
    const res = await fetch(`/api/v1/osm/reverse?lat=${lat}&lon=${lon}`);
    if (res.ok) {
      const json = await res.json();
      if (json.success && json.data) {
        return {
          road: json.data.road,
          village: json.data.village,
          district_suggestion: json.data.district_suggestion,
          city: json.data.city,
          province: json.data.province,
          display_name: json.data.display_name,
          matched_area_id: json.data.matched_area ? json.data.matched_area.id : 201,
          attribution: json.data.attribution || '© OpenStreetMap contributors',
        };
      }
    }
  } catch (e) {
  }

  return {
    road: 'Jl. Pajajaran',
    village: 'Baranangsiang',
    district_suggestion: 'Bogor Timur',
    city: 'Kota Bogor',
    province: 'Jawa Barat',
    display_name: 'Jl. Pajajaran, Kel. Baranangsiang, Kec. Bogor Timur, Kota Bogor, Jawa Barat',
    matched_area_id: 202,
    attribution: '© OpenStreetMap contributors',
  };
};

export const proxyOsmSearch = async (query) => {
  return [
    {
      display_name: `${query}, Kota Bogor, Jawa Barat`,
      lat: -6.5971,
      lon: 106.806,
      district_suggestion: 'Bogor Timur',
      matched_area_id: 202,
    },
  ];
};
