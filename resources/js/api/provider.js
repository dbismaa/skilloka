import { mockInquiries, mockOffers, mockBookings } from './mockData';

const getStoredProviderId = () => {
    try {
        const saved = localStorage.getItem('skilloka_auth_user');
        if (saved) {
            const u = JSON.parse(saved);
            if (u.primary_role === 'provider') {
                return String(u.id);
            }
        }
    } catch (e) {
    }
    return '2';
};

let providerProfile = {
    id: 2,
    name: 'Bengkel Servis Dinamo & Elektronik Pak Joko',
    ownerName: 'Joko Prasetyo',
    phone: '0812-9876-5432',
    category: 'Elektronik Rumah Tangga',
    district: 'Bogor Tengah',
    address: 'Jl. Suryakencana No. 128, Bogor Tengah',
    isAvailable: true,
    onboardingStatus: 'approved',
    ratingAvg: 5.0,
    reviewCount: 1,
    badges: ['Kontak Terverifikasi', 'Identitas Diperiksa', 'Keahlian Terdaftar']
};

let providerInquiries = [
    {
        id: 1,
        buyerName: 'Ahmad Fauzi',
        buyerPhone: '0812-3456-7890',
        serviceTitle: 'Servis Mesin Cuci 1 & 2 Tabung Panggilan',
        mode: 'onsite',
        district: 'Bogor Timur',
        distanceEstimate: '2.5 km dari pangkalan',
        problemDescription: 'Mesin cuci Samsung 1 tabung bagian pengering bergetar kencang dan bersuara besi bergesekan saat spin. Lokasi di Baranangsiang.',
        preferredDate: 'Besok',
        preferredTime: '09:00 - 12:00 WIB',
        createdAt: 'Hari ini',
        status: 'open'
    }
];

let providerBookings = [
    {
        id: 1,
        bookingCode: 'SKL-202611-0001',
        inquiryId: 1,
        offerId: 1,
        serviceTitle: 'Servis Mesin Cuci 1 & 2 Tabung Panggilan',
        mode: 'onsite',
        buyerName: 'Ahmad Fauzi',
        buyerPhone: '0812-3456-7890',
        buyerAddress: 'Jl. Pajajaran No. 42, RT 02 / RW 05, Baranangsiang, Bogor Timur',
        buyerNote: 'Dekat Masjid Al-Barakah, pagar hitam',
        lat: -6.6015,
        lng: 106.8052,
        scheduledStart: 'Besok 09:30 WIB',
        scheduledEnd: 'Besok 11:30 WIB',
        status: 'confirmed',
        subtotal: 165000,
        timeline: [
            { title: 'Penawaran Disetujui & SPK Diterbitkan', time: 'Hari ini', actor: 'Pelanggan' }
        ],
        items: [
            { name: 'Jasa Bongkar & Balancing Drum Pengering', price: 140000, qty: 1 },
            { name: 'Biaya Transport Teknisi Kunjungan', price: 25000, qty: 1 }
        ],
        beforePhotos: [],
        afterPhotos: [],
        changeRequests: []
    },
    {
        id: 2,
        bookingCode: 'SKL-202611-0002',
        inquiryId: 2,
        offerId: 2,
        serviceTitle: 'Perbaikan Kulkas & Freezer Tidak Dingin',
        mode: 'onsite',
        buyerName: 'Ahmad Fauzi',
        buyerPhone: '0812-3456-7890',
        buyerAddress: 'Jl. Pajajaran No. 42, RT 02 / RW 05, Baranangsiang, Bogor Timur',
        buyerNote: 'Pagar hitam samping pos',
        lat: -6.6015,
        lng: 106.8052,
        scheduledStart: '5 hari yang lalu',
        scheduledEnd: '5 hari yang lalu',
        status: 'completed',
        subtotal: 250000,
        timeline: [
            { title: 'Penawaran Disetujui', time: '5 hari lalu', actor: 'Pelanggan' },
            { title: 'Teknisi Memulai Pengerjaan', time: '5 hari lalu', actor: 'Mitra' },
            { title: 'Pekerjaan Selesai & Dites Normal', time: '5 hari lalu', actor: 'Mitra' }
        ],
        items: [
            { name: 'Pembersihan Defrost & Penggantian Bimetal Sensor', price: 180000, qty: 1 },
            { name: 'Suku Cadang Sensor Bimetal Kulkas', price: 45000, qty: 1 },
            { name: 'Biaya Transport Panggilan', price: 25000, qty: 1 }
        ],
        beforePhotos: [],
        afterPhotos: [],
        changeRequests: []
    }
];

let weeklySchedule = [
    { day: 'Senin', isOpen: true, startTime: '08:00', endTime: '17:00' },
    { day: 'Selasa', isOpen: true, startTime: '08:00', endTime: '17:00' },
    { day: 'Rabu', isOpen: true, startTime: '08:00', endTime: '17:00' },
    { day: 'Kamis', isOpen: true, startTime: '08:00', endTime: '17:00' },
    { day: 'Jumat', isOpen: true, startTime: '08:00', endTime: '17:00' },
    { day: 'Sabtu', isOpen: true, startTime: '08:00', endTime: '17:00' },
    { day: 'Minggu', isOpen: false, startTime: '09:00', endTime: '14:00' }
];

let unavailabilities = [];

let coverageDistricts = [
    { id: 201, name: 'Bogor Tengah', active: true, notes: 'Wilayah Pangkalan Utama' },
    { id: 202, name: 'Bogor Timur', active: true, notes: 'Radius 2 - 5 km' },
    { id: 203, name: 'Bogor Selatan', active: true, notes: 'Radius 3 - 7 km' },
    { id: 204, name: 'Bogor Utara', active: true, notes: 'Radius 4 - 8 km' },
    { id: 205, name: 'Bogor Barat', active: true, notes: 'Radius 5 - 10 km' },
    { id: 206, name: 'Tanah Sareal', active: true, notes: 'Radius 4 - 9 km' }
];

let coverageRadiusKm = 15;

export const getProviderProfile = async () => {
    try {
        const res = await fetch('/api/v1/provider/profile', {
            headers: { 'X-Provider-Id': getStoredProviderId(), 'Accept': 'application/json' },
        });
        if (res.ok) {
            const json = await res.json();
            if (json.success && json.data && json.data.profile) {
                const p = json.data.profile;
                const m = json.data.metrics || {};
                providerProfile = {
                    id: p.user_id,
                    name: p.display_name,
                    ownerName: 'Joko Prasetyo',
                    phone: '0812-9876-5432',
                    category: 'Elektronik Rumah Tangga',
                    district: p.base_area ? p.base_area.name : 'Bogor Tengah',
                    address: p.workshop_address || 'Jl. Suryakencana No. 128, Bogor Tengah',
                    isAvailable: Boolean(p.is_available),
                    onboardingStatus: p.onboarding_status,
                    ratingAvg: m.rating_avg || 5.0,
                    reviewCount: m.reviews_count || 1,
                    badges: ['Kontak Terverifikasi', 'Identitas Diperiksa', 'Keahlian Terdaftar'],
                };
            }
        }
    } catch (e) {
    }
    return { ...providerProfile };
};

export const updateProviderProfile = async (fields) => {
    try {
        const res = await fetch('/api/v1/provider/profile', {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json',
                'X-Provider-Id': getStoredProviderId(),
                'Accept': 'application/json',
            },
            body: JSON.stringify(fields),
        });
        if (res.ok) {
            const json = await res.json();
            if (json.success && json.data) {
                providerProfile = { ...providerProfile, ...fields };
                return { ...providerProfile };
            }
        }
    } catch (e) {
    }
    providerProfile = { ...providerProfile, ...fields };
    return { ...providerProfile };
};

export const updateProviderAvailability = async () => {
    try {
        const res = await fetch('/api/v1/provider/availability', {
            method: 'PATCH',
            headers: { 'X-Provider-Id': getStoredProviderId(), 'Accept': 'application/json' },
        });
        if (res.ok) {
            const json = await res.json();
            if (json.success) {
                providerProfile.isAvailable = Boolean(json.is_available);
                return { ...providerProfile };
            }
        }
    } catch (e) {
    }
    providerProfile.isAvailable = !providerProfile.isAvailable;
    return { ...providerProfile };
};

export const getProviderMetrics = async () => {
    try {
        const res = await fetch('/api/v1/provider/profile', {
            headers: { 'X-Provider-Id': getStoredProviderId(), 'Accept': 'application/json' },
        });
        if (res.ok) {
            const json = await res.json();
            if (json.success && json.data && json.data.metrics) {
                const m = json.data.metrics;
                return {
                    openInquiries: m.pending_inquiries || 0,
                    activeBookings: m.active_bookings || 0,
                    completedBookings: m.completed_bookings || 0,
                    totalEarnings: 250000,
                };
            }
        }
    } catch (e) {
    }

    const openInquiries = providerInquiries.filter(i => i.status === 'open').length;
    const activeBookings = providerBookings.filter(b => b.status === 'confirmed' || b.status === 'in_progress').length;
    const completedBookings = providerBookings.filter(b => b.status === 'completed').length;
    const totalEarnings = providerBookings
        .filter(b => b.status === 'completed')
        .reduce((acc, curr) => acc + curr.subtotal, 0);

    return {
        openInquiries,
        activeBookings,
        completedBookings,
        totalEarnings,
    };
};

export const getProviderInquiries = async () => {
    try {
        const res = await fetch('/api/v1/provider/inquiries', {
            headers: { 'X-Provider-Id': getStoredProviderId(), 'Accept': 'application/json' },
        });
        if (res.ok) {
            const json = await res.json();
            if (json.success && json.data && json.data.length > 0) {
                return json.data.map(i => ({
                    id: i.id,
                    buyerName: i.buyer ? i.buyer.full_name : 'Pelanggan',
                    buyerPhone: i.buyer ? i.buyer.phone : '0812-xxxx-xxxx',
                    serviceTitle: i.service ? i.service.title : 'Layanan Jasa',
                    mode: i.service ? i.service.service_mode : 'onsite',
                    district: i.address && i.address.area ? i.address.area.name : 'Bogor Timur',
                    distanceEstimate: 'Radius 3 km',
                    problemDescription: i.brief,
                    preferredDate: i.desired_start_at ? i.desired_start_at.slice(0, 10) : 'Segera',
                    preferredTime: '09:00 - 12:00 WIB',
                    createdAt: i.created_at,
                    status: i.inquiry_status,
                }));
            }
        }
    } catch (e) {
    }
    return [...providerInquiries];
};

export const getProviderInquiryById = async (id) => {
    try {
        const res = await fetch(`/api/v1/provider/inquiries/${id}`, {
            headers: { 'X-Provider-Id': getStoredProviderId(), 'Accept': 'application/json' },
        });
        if (res.ok) {
            const json = await res.json();
            if (json.success && json.data) {
                const i = json.data;
                return {
                    id: i.id,
                    buyerName: i.buyer ? i.buyer.full_name : 'Pelanggan',
                    buyerPhone: i.buyer ? i.buyer.phone : '0812-xxxx-xxxx',
                    serviceTitle: i.service ? i.service.title : 'Layanan Jasa',
                    mode: i.service ? i.service.service_mode : 'onsite',
                    district: i.address && i.address.area ? i.address.area.name : 'Bogor Timur',
                    distanceEstimate: 'Radius 3 km',
                    problemDescription: i.brief,
                    preferredDate: i.desired_start_at ? i.desired_start_at.slice(0, 10) : 'Segera',
                    preferredTime: '09:00 - 12:00 WIB',
                    createdAt: i.created_at,
                    status: i.inquiry_status,
                };
            }
        }
    } catch (e) {
    }

    const item = providerInquiries.find(i => String(i.id) === String(id));
    if (!item) throw new Error('Pertanyaan tidak ditemukan.');
    return { ...item };
};

export const createProviderOffer = async ({ inquiryId, validHours, items, notes, scheduledStart, scheduledEnd }) => {
    try {
        const res = await fetch(`/api/v1/provider/inquiries/${inquiryId}/offers`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Provider-Id': getStoredProviderId(),
                'Accept': 'application/json',
            },
            body: JSON.stringify({
                scope_description: notes || 'Pekerjaan perbaikan sesuai keluhan pelanggan.',
                planned_start_at: scheduledStart || new Date().toISOString(),
                planned_end_at: scheduledEnd || new Date(Date.now() + 2 * 3600 * 1000).toISOString(),
                valid_days: Math.ceil((validHours || 24) / 24),
                items: items.map(it => ({
                    item_type: 'service',
                    label: it.name,
                    quantity: Number(it.qty || 1),
                    unit_price: Number(it.price),
                })),
            }),
        });
        if (res.ok) {
            const json = await res.json();
            if (json.success && json.data) {
                const o = json.data;
                return {
                    id: o.id,
                    inquiryId,
                    providerName: providerProfile.name,
                    scheduledStart: o.planned_start_at,
                    scheduledEnd: o.planned_end_at,
                    validUntil: o.valid_until,
                    status: o.offer_status,
                    subtotal: o.subtotal_amount,
                    items: (o.items || []).map(it => ({
                        name: it.label,
                        price: it.unit_price,
                        qty: it.quantity,
                    })),
                };
            }
        }
    } catch (e) {
    }

    const inquiry = providerInquiries.find(i => String(i.id) === String(inquiryId));
    const subtotal = items.reduce((acc, item) => acc + (Number(item.price) * Number(item.qty || 1)), 0);

    const newOffer = {
        id: Date.now(),
        inquiryId,
        providerName: providerProfile.name,
        serviceTitle: inquiry ? inquiry.serviceTitle : 'Servis Jasa',
        mode: inquiry ? inquiry.mode : 'onsite',
        scheduledStart: scheduledStart || 'Besok 09:00 WIB',
        scheduledEnd: scheduledEnd || 'Besok 11:00 WIB',
        validUntil: new Date(Date.now() + (validHours || 24) * 3600 * 1000).toISOString(),
        status: 'sent',
        subtotal,
        notes: notes || '',
        items: items.map(item => ({
            name: item.name,
            price: Number(item.price),
            qty: Number(item.qty || 1),
        })),
    };

    if (inquiry) inquiry.status = 'quoted';
    return newOffer;
};

export const getProviderBookings = async () => {
    try {
        const res = await fetch('/api/v1/provider/bookings', {
            headers: { 'X-Provider-Id': getStoredProviderId(), 'Accept': 'application/json' },
        });
        if (res.ok) {
            const json = await res.json();
            if (json.success && json.data && json.data.length > 0) {
                return json.data.map(b => ({
                    id: b.id,
                    bookingCode: b.booking_code,
                    inquiryId: b.inquiry_id,
                    offerId: b.accepted_offer_id,
                    serviceTitle: b.service_title_snapshot,
                    mode: b.service_mode_snapshot,
                    buyerName: b.buyer ? b.buyer.full_name : 'Pelanggan',
                    buyerPhone: b.buyer ? b.buyer.phone : '0812-xxxx-xxxx',
                    buyerAddress: b.address_snapshot,
                    scheduledStart: b.scheduled_start_at,
                    scheduledEnd: b.scheduled_end_at,
                    status: b.booking_status,
                    subtotal: b.current_amount,
                }));
            }
        }
    } catch (e) {
    }
    return [...providerBookings];
};

export const getProviderBookingById = async (id) => {
    try {
        const res = await fetch(`/api/v1/provider/bookings/${id}`, {
            headers: { 'X-Provider-Id': getStoredProviderId(), 'Accept': 'application/json' },
        });
        if (res.ok) {
            const json = await res.json();
            if (json.success && json.data) {
                const b = json.data;
                return {
                    id: b.id,
                    bookingCode: b.booking_code,
                    inquiryId: b.inquiry_id,
                    offerId: b.accepted_offer_id,
                    serviceTitle: b.service_title_snapshot,
                    mode: b.service_mode_snapshot,
                    buyerName: b.buyer ? b.buyer.full_name : 'Pelanggan',
                    buyerPhone: b.buyer ? b.buyer.phone : '0812-xxxx-xxxx',
                    buyerAddress: b.address_snapshot,
                    buyerNote: b.address ? b.address.access_notes : 'Lokasi tujuan pesanan',
                    lat: b.destination_latitude || -6.6015,
                    lng: b.destination_longitude || 106.8052,
                    scheduledStart: b.scheduled_start_at,
                    scheduledEnd: b.scheduled_end_at,
                    status: b.booking_status,
                    subtotal: b.current_amount,
                    timeline: (b.status_logs || []).map(l => ({
                        title: l.note || `Status: ${l.to_status}`,
                        time: l.created_at,
                        actor: l.actor ? l.actor.full_name : 'Sistem',
                    })),
                    items: (b.items || []).map(it => ({
                        name: it.label,
                        price: it.unit_price,
                        qty: it.quantity,
                    })),
                    beforePhotos: [],
                    afterPhotos: [],
                    changeRequests: (b.change_requests || []).map(cr => ({
                        id: cr.id,
                        type: cr.change_type,
                        reason: cr.reason,
                        status: cr.change_status,
                        amount: cr.extra_total,
                        items: (cr.items || []).map(ci => ({
                            name: ci.label,
                            price: ci.unit_price,
                            qty: ci.quantity,
                        })),
                    })),
                };
            }
        }
    } catch (e) {
    }

    const item = providerBookings.find(b => String(b.id) === String(id));
    if (!item) throw new Error('Pesanan tidak ditemukan.');
    return { ...item };
};

export const updateBookingStatus = async (bookingId, newStatus, note) => {
    try {
        const res = await fetch(`/api/v1/provider/bookings/${bookingId}/status`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Provider-Id': getStoredProviderId(),
                'Accept': 'application/json',
            },
            body: JSON.stringify({
                to_status: newStatus,
                note: note || `Status diperbarui menjadi ${newStatus}`,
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

    const item = providerBookings.find(b => String(b.id) === String(bookingId));
    if (!item) throw new Error('Pesanan tidak ditemukan.');

    item.status = newStatus;
    item.timeline.push({
        title: note || `Status diubah menjadi: ${newStatus}`,
        time: 'Baru saja',
        actor: 'Mitra',
    });
    return { ...item };
};

export const createChangeRequest = async (bookingId, changeReq) => {
    try {
        const res = await fetch(`/api/v1/provider/bookings/${bookingId}/change-requests`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Provider-Id': getStoredProviderId(),
                'Accept': 'application/json',
            },
            body: JSON.stringify({
                change_type: changeReq.type || 'addition',
                reason: changeReq.reason,
                items: (changeReq.items || []).map(it => ({
                    label: it.name,
                    quantity: Number(it.qty || 1),
                    unit_price: Number(it.price),
                })),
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

    const item = providerBookings.find(b => String(b.id) === String(bookingId));
    if (!item) throw new Error('Pesanan tidak ditemukan.');

    item.changeRequests.push({ ...changeReq, status: 'pending' });
    return changeReq;
};

export const uploadBookingMedia = async (bookingId, payload) => {
    const isFormData = payload instanceof FormData;
    const headers = {
        'X-Provider-Id': getStoredProviderId(),
        'Accept': 'application/json',
    };
    if (!isFormData) {
        headers['Content-Type'] = 'application/json';
    }

    const res = await fetch(`/api/v1/provider/bookings/${bookingId}/media`, {
        method: 'POST',
        headers,
        body: isFormData ? payload : JSON.stringify(payload),
    });

    const json = await res.json();
    if (!res.ok || !json.success) {
        throw new Error(json.message || 'Gagal mengunggah foto bukti pengerjaan.');
    }

    return json.data;
};

export const uploadWorkPhoto = async (bookingId, type, photoUrl, caption = '') => {
    return uploadBookingMedia(bookingId, {
        media_role: type,
        demo_url: photoUrl,
        caption,
    });
};

export const getProviderSchedule = async () => {
    try {
        const res = await fetch('/api/v1/provider/profile', {
            headers: { 'X-Provider-Id': getStoredProviderId(), 'Accept': 'application/json' },
        });
        if (res.ok) {
            const json = await res.json();
            if (json.success && json.data && json.data.profile) {
                const p = json.data.profile;
                if (p.weekly_schedules && p.weekly_schedules.length > 0) {
                    const daysMap = { 1: 'Senin', 2: 'Selasa', 3: 'Rabu', 4: 'Kamis', 5: 'Jumat', 6: 'Sabtu', 7: 'Minggu' };
                    const weekly = p.weekly_schedules.map(s => ({
                        day: daysMap[s.weekday] || `Hari ${s.weekday}`,
                        isOpen: Boolean(s.is_active),
                        startTime: s.start_time.slice(0, 5),
                        endTime: s.end_time.slice(0, 5),
                    }));
                    return { weekly, unavailabilities: [] };
                }
            }
        }
    } catch (e) {
    }

    return {
        weekly: [...weeklySchedule],
        unavailabilities: [...unavailabilities],
    };
};

export const updateProviderSchedule = async (newWeekly, newUnavailabilities) => {
    try {
        const daysMapReverse = { 'Senin': 1, 'Selasa': 2, 'Rabu': 3, 'Kamis': 4, 'Jumat': 5, 'Sabtu': 6, 'Minggu': 7 };
        const payload = newWeekly.map(w => ({
            weekday: daysMapReverse[w.day] || 1,
            start_time: `${w.startTime}:00`,
            end_time: `${w.endTime}:00`,
            is_active: Boolean(w.isOpen),
        }));

        const res = await fetch('/api/v1/provider/weekly-schedules', {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'X-Provider-Id': getStoredProviderId(),
                'Accept': 'application/json',
            },
            body: JSON.stringify({ schedules: payload }),
        });
        if (res.ok) {
            weeklySchedule = [...newWeekly];
            return {
                weekly: [...weeklySchedule],
                unavailabilities: [...unavailabilities],
            };
        }
    } catch (e) {
    }

    weeklySchedule = [...newWeekly];
    if (newUnavailabilities) {
        unavailabilities = [...newUnavailabilities];
    }
    return {
        weekly: [...weeklySchedule],
        unavailabilities: [...unavailabilities],
    };
};

export const getProviderCoverage = async () => {
    try {
        const res = await fetch('/api/v1/provider/profile', {
            headers: { 'X-Provider-Id': getStoredProviderId(), 'Accept': 'application/json' },
        });
        if (res.ok) {
            const json = await res.json();
            if (json.success && json.data && json.data.profile) {
                const p = json.data.profile;
                const coveredIds = (p.service_areas || []).map(a => a.id);
                const allDistricts = coverageDistricts.map(d => ({
                    ...d,
                    active: coveredIds.includes(d.id),
                }));
                return {
                    districts: allDistricts,
                    radiusKm: Number(p.service_radius_km) || 15,
                };
            }
        }
    } catch (e) {
    }

    return {
        districts: [...coverageDistricts],
        radiusKm: coverageRadiusKm,
    };
};

export const updateProviderCoverage = async (newDistricts, newRadius) => {
    try {
        const activeIds = newDistricts.filter(d => d.active).map(d => d.id);
        const res = await fetch('/api/v1/provider/service-areas', {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'X-Provider-Id': getStoredProviderId(),
                'Accept': 'application/json',
            },
            body: JSON.stringify({
                area_ids: activeIds,
                service_radius_km: newRadius,
            }),
        });
        if (res.ok) {
            coverageDistricts = [...newDistricts];
            coverageRadiusKm = newRadius;
            return {
                districts: [...coverageDistricts],
                radiusKm: coverageRadiusKm,
            };
        }
    } catch (e) {
    }

    coverageDistricts = [...newDistricts];
    coverageRadiusKm = newRadius;
    return {
        districts: [...coverageDistricts],
        radiusKm: coverageRadiusKm,
    };
};

export const getProviderServices = async () => {
    try {
        const res = await fetch('/api/v1/provider/services', {
            headers: {
                'X-Provider-Id': getStoredProviderId(),
                'Accept': 'application/json',
            },
        });
        if (res.ok) {
            const json = await res.json();
            return json.data || [];
        }
    } catch (e) {
    }
    return [];
};

export const createProviderService = async (data) => {
    const res = await fetch('/api/v1/provider/services', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'X-Provider-Id': getStoredProviderId(),
            'Accept': 'application/json',
        },
        body: JSON.stringify(data),
    });
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Gagal menambahkan layanan');
    }
    const json = await res.json();
    return json.data;
};

export const updateProviderService = async (id, data) => {
    const res = await fetch(`/api/v1/provider/services/${id}`, {
        method: 'PUT',
        headers: {
            'Content-Type': 'application/json',
            'X-Provider-Id': getStoredProviderId(),
            'Accept': 'application/json',
        },
        body: JSON.stringify(data),
    });
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Gagal memperbarui layanan');
    }
    const json = await res.json();
    return json.data;
};

export const deleteProviderService = async (id) => {
    const res = await fetch(`/api/v1/provider/services/${id}`, {
        method: 'DELETE',
        headers: {
            'X-Provider-Id': getStoredProviderId(),
            'Accept': 'application/json',
        },
    });
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Gagal menonaktifkan layanan');
    }
    const json = await res.json();
    return json;
};

export const getProviderPortfolios = async () => {
    try {
        const res = await fetch('/api/v1/provider/portfolios', {
            headers: {
                'X-Provider-Id': getStoredProviderId(),
                'Accept': 'application/json',
            },
        });
        if (res.ok) {
            const json = await res.json();
            return json.data || [];
        }
    } catch (e) {
    }
    return [];
};

export const createProviderPortfolio = async (data) => {
    const res = await fetch('/api/v1/provider/portfolios', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'X-Provider-Id': getStoredProviderId(),
            'Accept': 'application/json',
        },
        body: JSON.stringify(data),
    });
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Gagal menyimpan karya portofolio');
    }
    const json = await res.json();
    return json.data;
};

export const updateProviderPortfolio = async (id, data) => {
    const res = await fetch(`/api/v1/provider/portfolios/${id}`, {
        method: 'PUT',
        headers: {
            'Content-Type': 'application/json',
            'X-Provider-Id': getStoredProviderId(),
            'Accept': 'application/json',
        },
        body: JSON.stringify(data),
    });
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Gagal memperbarui portofolio');
    }
    const json = await res.json();
    return json.data;
};

export const deleteProviderPortfolio = async (id) => {
    const res = await fetch(`/api/v1/provider/portfolios/${id}`, {
        method: 'DELETE',
        headers: {
            'X-Provider-Id': getStoredProviderId(),
            'Accept': 'application/json',
        },
    });
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Gagal menghapus portofolio');
    }
    const json = await res.json();
    return json;
};
