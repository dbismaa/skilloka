import { mockAddresses, mockInquiries, mockOffers, mockBookings, mockAreas } from './mockData';

let localAddresses = [...mockAddresses];
let localInquiries = [...mockInquiries];
let localOffers = [...mockOffers];
let localBookings = [...mockBookings];

export const fetchUserAddresses = async () => {
  await new Promise((resolve) => setTimeout(resolve, 80));
  return [...localAddresses];
};

export const createUserAddress = async (data) => {
  await new Promise((resolve) => setTimeout(resolve, 150));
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
  await new Promise((resolve) => setTimeout(resolve, 100));
  localAddresses = localAddresses.filter((a) => a.id !== Number(id));
  return true;
};

export const createInquiry = async (data) => {
  await new Promise((resolve) => setTimeout(resolve, 200));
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
  await new Promise((resolve) => setTimeout(resolve, 100));
  const inquiry = localInquiries.find((i) => i.id === Number(id));
  if (!inquiry) {
    throw new Error('Pertanyaan layanan tidak ditemukan.');
  }
  return inquiry;
};

export const fetchOfferDetail = async (id) => {
  await new Promise((resolve) => setTimeout(resolve, 100));
  const offer = localOffers.find((o) => o.id === Number(id));
  if (!offer) {
    throw new Error('Penawaran tidak ditemukan.');
  }
  return offer;
};

export const acceptOffer = async (offerId) => {
  await new Promise((resolve) => setTimeout(resolve, 250));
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
  await new Promise((resolve) => setTimeout(resolve, 150));
  const offer = localOffers.find((o) => o.id === Number(offerId));
  if (offer) {
    offer.status = 'declined';
  }
  return true;
};

export const fetchBookingDetail = async (id) => {
  await new Promise((resolve) => setTimeout(resolve, 100));
  const booking = localBookings.find((b) => b.id === Number(id));
  if (!booking) {
    throw new Error('Pesanan tidak ditemukan.');
  }
  return booking;
};

export const respondChangeRequest = async (bookingId, approved) => {
  await new Promise((resolve) => setTimeout(resolve, 200));
  const booking = localBookings.find((b) => b.id === Number(bookingId));
  if (!booking || !booking.change_request) {
    throw new Error('Pengajuan perubahan biaya tidak ditemukan.');
  }

  if (approved) {
    booking.change_request.status = 'approved';
    booking.current_amount = booking.change_request.new_total_amount;
    booking.items = [...booking.items, ...booking.change_request.items];
    booking.timeline.push({
      status: 'in_progress',
      actor: 'Pelanggan',
      timestamp: new Date().toISOString(),
      note: `Perubahan biaya tambahan Rp${new Intl.NumberFormat('id-ID').format(booking.change_request.additional_amount)} disetujui pelanggan.`,
    });
  } else {
    booking.change_request.status = 'rejected';
    booking.timeline.push({
      status: 'in_progress',
      actor: 'Pelanggan',
      timestamp: new Date().toISOString(),
      note: 'Pengajuan perubahan biaya tambahan ditolak pelanggan. Pengerjaan dilanjutkan sesuai kesepakatan awal.',
    });
  }
  return booking;
};

export const proxyOsmReverse = async (lat, lon) => {
  await new Promise((resolve) => setTimeout(resolve, 200));
  return {
    road: 'Jl. Pajajaran',
    village: 'Baranangsiang',
    district_suggestion: 'Bogor Timur',
    city: 'Kota Bogor',
    province: 'Jawa Barat',
    display_name: 'Jl. Pajajaran, Kel. Baranangsiang, Kec. Bogor Timur, Kota Bogor, Jawa Barat',
    matched_area_id: 2,
    attribution: '© OpenStreetMap contributors',
  };
};

export const proxyOsmSearch = async (query) => {
  await new Promise((resolve) => setTimeout(resolve, 250));
  return [
    {
      display_name: `${query}, Kota Bogor, Jawa Barat`,
      lat: -6.5971,
      lon: 106.806,
      district_suggestion: 'Bogor Timur',
      matched_area_id: 2,
    },
  ];
};
