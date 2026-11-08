import { mockInquiries, mockOffers, mockBookings } from './mockData';

let providerProfile = {
    id: 'prov-001',
    name: 'Pak Joko Dinamo & Servis AC',
    ownerName: 'Joko Prasetyo',
    phone: '0812-3456-7890',
    category: 'Perbaikan Rumah & Alat',
    district: 'Klojen, Kota Malang',
    address: 'Jl. Basuki Rahmat No. 42 (Pangkalan Pusat)',
    isAvailable: true,
    onboardingStatus: 'approved',
    ratingAvg: 4.9,
    reviewCount: 38,
    badges: ['Kontak Terverifikasi', 'Identitas Diperiksa', 'Keahlian Dinilai']
};

let providerInquiries = [
    {
        id: 'inq-001',
        buyerName: 'Ahmad Fauzi',
        buyerPhone: '0813-9876-5432',
        serviceTitle: 'Servis AC Split 1 PK Cuci & Cek Tekanan Freon',
        mode: 'onsite',
        district: 'Sukun, Kota Malang',
        distanceEstimate: '3.2 km dari pangkalan',
        problemDescription: 'AC di ruang tamu kurang dingin setelah dinyalakan 1 jam, ada bunyi mendengung pelan pada unit indoor. Perlu cuci rutin dan pengecekan tekanan freon.',
        preferredDate: '2026-11-10',
        preferredTime: '09:00 - 11:00 WIB',
        createdAt: '2026-11-08T09:15:00+07:00',
        status: 'open'
    },
    {
        id: 'inq-002',
        buyerName: 'Rina Kusuma',
        buyerPhone: '0821-4455-6677',
        serviceTitle: 'Perbaikan Mesin Cuci 1 Tabung Tidak Bisa Menguras',
        mode: 'onsite',
        district: 'Lowokwaru, Kota Malang',
        distanceEstimate: '5.1 km dari pangkalan',
        problemDescription: 'Air mesin cuci tidak keluar sama sekali saat proses pembuangan (drain error). Sudah dicek selang luar tidak tertekuk.',
        preferredDate: '2026-11-11',
        preferredTime: '13:00 - 15:00 WIB',
        createdAt: '2026-11-08T11:40:00+07:00',
        status: 'open'
    },
    {
        id: 'inq-003',
        buyerName: 'Bambang Sudibyo',
        buyerPhone: '0857-1122-3344',
        serviceTitle: 'Gulung Dinamo Pompa Air Shimizu 128',
        mode: 'workshop',
        district: 'Klojen, Kota Malang',
        distanceEstimate: 'Kios Fisik Bengkel',
        problemDescription: 'Pompa air macet bau gosong, ingin bawa mesin ke bengkel untuk dicek apakah perlu gulung dinamo ulang atau ganti kapasitor.',
        preferredDate: '2026-11-09',
        preferredTime: '10:00 - 12:00 WIB',
        createdAt: '2026-11-07T16:20:00+07:00',
        status: 'quoted'
    }
];

let providerBookings = [
    {
        id: 'bk-001',
        inquiryId: 'inq-001',
        offerId: 'off-001',
        serviceTitle: 'Servis AC Split 1 PK Cuci & Cek Tekanan Freon',
        mode: 'onsite',
        buyerName: 'Ahmad Fauzi',
        buyerPhone: '0813-9876-5432',
        buyerAddress: 'Jl. Danau Toba No. 18, Sawojajar, Kedungkandang, Kota Malang',
        buyerNote: 'Pintu pagar warna cokelat dekat pos ronda, mohon kabari sebelum berangkat.',
        lat: -7.9734,
        lng: 112.6568,
        scheduledStart: '2026-11-09 09:00 WIB',
        scheduledEnd: '2026-11-09 11:00 WIB',
        status: 'confirmed',
        subtotal: 135000,
        timeline: [
            { title: 'Tanya Layanan Terkirim', time: '08 Nov 2026, 09:15 WIB', actor: 'Pelanggan' },
            { title: 'Penawaran Formal Diterbitkan', time: '08 Nov 2026, 10:00 WIB', actor: 'Mitra' },
            { title: 'Penawaran Disetujui & Jadwal Terkunci', time: '08 Nov 2026, 10:20 WIB', actor: 'Sistem' }
        ],
        items: [
            { name: 'Jasa Pembersihan Unit Indoor & Outdoor (Cuci Steam)', price: 75000, qty: 1 },
            { name: 'Pengecekan Tekanan Freon & Arus Kompresor', price: 35000, qty: 1 },
            { name: 'Biaya Panggilan Transportasi (Radius 5 km)', price: 25000, qty: 1 }
        ],
        beforePhotos: [],
        afterPhotos: [],
        changeRequests: []
    },
    {
        id: 'bk-002',
        inquiryId: 'inq-005',
        offerId: 'off-002',
        serviceTitle: 'Perbaikan Instalasi MCB Drop Rumah 1300 VA',
        mode: 'onsite',
        buyerName: 'Hendra Gunawan',
        buyerPhone: '0812-7788-9900',
        buyerAddress: 'Jl. Simpang Wilis No. 7, Klojen, Kota Malang',
        buyerNote: 'Rumah cat hijau di tikungan barat.',
        lat: -7.9782,
        lng: 112.6214,
        scheduledStart: '2026-11-08 14:00 WIB',
        scheduledEnd: '2026-11-08 16:00 WIB',
        status: 'in_progress',
        subtotal: 160000,
        timeline: [
            { title: 'Pesanan Terkonfirmasi', time: '08 Nov 2026, 12:00 WIB', actor: 'Sistem' },
            { title: 'Mitra Tiba di Lokasi & Mulai Pengerjaan', time: '08 Nov 2026, 14:10 WIB', actor: 'Mitra' }
        ],
        items: [
            { name: 'Pemeriksaan Hubung Singkat Jalur Kabel MCB', price: 90000, qty: 1 },
            { name: 'Penggantian Unit MCB Schneider 6A', price: 45000, qty: 1 },
            { name: 'Biaya Panggilan Teknisi', price: 25000, qty: 1 }
        ],
        beforePhotos: ['https://images.unsplash.com/photo-1621905251189-08b45d6a269e?w=600&auto=format&fit=crop&q=80'],
        afterPhotos: [],
        changeRequests: []
    },
    {
        id: 'bk-003',
        inquiryId: 'inq-006',
        offerId: 'off-003',
        serviceTitle: 'Bongkar Pasang Dinamo Kipas Angin Dinding',
        mode: 'workshop',
        buyerName: 'Dewi Lestari',
        buyerPhone: '0856-3344-5566',
        buyerAddress: 'Dikerjakan di Kios Bengkel Pak Joko',
        buyerNote: 'Unit kipas ditinggal di bengkel.',
        lat: -7.9826,
        lng: 112.6308,
        scheduledStart: '2026-11-07 10:00 WIB',
        scheduledEnd: '2026-11-07 12:00 WIB',
        status: 'completed',
        subtotal: 65000,
        timeline: [
            { title: 'Pesanan Terkonfirmasi', time: '07 Nov 2026, 09:30 WIB', actor: 'Sistem' },
            { title: 'Pengerjaan Dimulai di Kios', time: '07 Nov 2026, 10:00 WIB', actor: 'Mitra' },
            { title: 'Pengerjaan Selesai & Unit Diuji', time: '07 Nov 2026, 11:45 WIB', actor: 'Mitra' },
            { title: 'Pelanggan Mengambil Unit & Konfirmasi Selesai', time: '07 Nov 2026, 13:00 WIB', actor: 'Pelanggan' }
        ],
        items: [
            { name: 'Jasa Pembersihan As & Ganti Bushing Kuningan', price: 45000, qty: 1 },
            { name: 'Kapasitor Fan 1.5uF 450V', price: 20000, qty: 1 }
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
    { day: 'Jumat', isOpen: true, startTime: '08:00', endTime: '16:30' },
    { day: 'Sabtu', isOpen: true, startTime: '08:00', endTime: '15:00' },
    { day: 'Minggu', isOpen: false, startTime: '09:00', endTime: '14:00' }
];

let unavailabilities = [
    { id: 'blk-001', date: '2026-11-15', reason: 'Acara Keluarga (Libur Penuh)' }
];

let coverageDistricts = [
    { id: 'dist-01', name: 'Klojen', active: true, notes: 'Wilayah Pangkalan Bebas Ongkir' },
    { id: 'dist-02', name: 'Blimbing', active: true, notes: 'Radius 4 - 8 km' },
    { id: 'dist-03', name: 'Lowokwaru', active: true, notes: 'Radius 3 - 7 km' },
    { id: 'dist-04', name: 'Sukun', active: true, notes: 'Radius 3 - 6 km' },
    { id: 'dist-05', name: 'Kedungkandang', active: true, notes: 'Radius 5 - 10 km' }
];

let coverageRadiusKm = 10;

export const getProviderProfile = () => {
    return Promise.resolve({ ...providerProfile });
};

export const updateProviderProfile = (fields) => {
    providerProfile = { ...providerProfile, ...fields };
    return Promise.resolve({ ...providerProfile });
};

export const getProviderMetrics = () => {
    const openInquiries = providerInquiries.filter(i => i.status === 'open').length;
    const activeBookings = providerBookings.filter(b => b.status === 'confirmed' || b.status === 'in_progress').length;
    const completedBookings = providerBookings.filter(b => b.status === 'completed').length;
    const totalEarnings = providerBookings
        .filter(b => b.status === 'completed')
        .reduce((acc, curr) => acc + curr.subtotal, 0);

    return Promise.resolve({
        openInquiries,
        activeBookings,
        completedBookings,
        totalEarnings
    });
};

export const getProviderInquiries = () => {
    return Promise.resolve([...providerInquiries]);
};

export const getProviderInquiryById = (id) => {
    const item = providerInquiries.find(i => i.id === id);
    if (!item) return Promise.reject(new Error('Pertanyaan tidak ditemukan.'));
    return Promise.resolve({ ...item });
};

export const createProviderOffer = ({ inquiryId, validHours, items, notes, scheduledStart, scheduledEnd }) => {
    const inquiry = providerInquiries.find(i => i.id === inquiryId);
    if (!inquiry) return Promise.reject(new Error('Inquiry tidak valid.'));

    const subtotal = items.reduce((acc, item) => acc + (Number(item.price) * Number(item.qty || 1)), 0);

    const newOffer = {
        id: `off-${Date.now()}`,
        inquiryId,
        providerName: providerProfile.name,
        serviceTitle: inquiry.serviceTitle,
        mode: inquiry.mode,
        scheduledStart: scheduledStart || `${inquiry.preferredDate} ${inquiry.preferredTime.split(' ')[0]}`,
        scheduledEnd: scheduledEnd || `${inquiry.preferredDate} ${inquiry.preferredTime.split(' ')[2] || ''}`,
        validUntil: new Date(Date.now() + (validHours || 24) * 3600 * 1000).toISOString(),
        status: 'sent',
        subtotal,
        notes: notes || '',
        items: items.map(item => ({
            name: item.name,
            price: Number(item.price),
            qty: Number(item.qty || 1)
        }))
    };

    inquiry.status = 'quoted';
    return Promise.resolve(newOffer);
};

export const getProviderBookings = () => {
    return Promise.resolve([...providerBookings]);
};

export const getProviderBookingById = (id) => {
    const item = providerBookings.find(b => b.id === id);
    if (!item) return Promise.reject(new Error('Pesanan tidak ditemukan.'));
    return Promise.resolve({ ...item });
};

export const updateBookingStatus = (id, newStatus) => {
    const item = providerBookings.find(b => b.id === id);
    if (!item) return Promise.reject(new Error('Pesanan tidak ditemukan.'));

    item.status = newStatus;
    const nowStr = new Date().toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
    let title = 'Pembaruan Status Operasional';
    if (newStatus === 'in_progress') title = 'Mitra Tiba & Pengerjaan Dimulai';
    if (newStatus === 'completed') title = 'Pengerjaan Dinyatakan Selesai oleh Mitra';
    if (newStatus === 'cancelled') title = 'Pesanan Dibatalkan';

    item.timeline.push({
        title,
        time: nowStr + ' WIB',
        actor: 'Mitra'
    });

    return Promise.resolve({ ...item });
};

export const createChangeRequest = (bookingId, { reason, additionalAmount, items }) => {
    const item = providerBookings.find(b => b.id === bookingId);
    if (!item) return Promise.reject(new Error('Pesanan tidak ditemukan.'));

    const changeReq = {
        id: `cr-${Date.now()}`,
        reason,
        additionalAmount: Number(additionalAmount),
        items: items || [],
        status: 'pending_buyer_approval',
        createdAt: new Date().toISOString()
    };

    if (!item.changeRequests) item.changeRequests = [];
    item.changeRequests.push(changeReq);

    item.timeline.push({
        title: `Pengajuan Tambahan Biaya (Rp ${Number(additionalAmount).toLocaleString('id-ID')}) Diajukan`,
        time: new Date().toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) + ' WIB',
        actor: 'Mitra'
    });

    return Promise.resolve(changeReq);
};

export const uploadWorkPhoto = (bookingId, type, photoUrl) => {
    const item = providerBookings.find(b => b.id === bookingId);
    if (!item) return Promise.reject(new Error('Pesanan tidak ditemukan.'));

    if (type === 'before') {
        item.beforePhotos.push(photoUrl);
    } else {
        item.afterPhotos.push(photoUrl);
    }

    return Promise.resolve({ ...item });
};

export const getProviderSchedule = () => {
    return Promise.resolve({
        weekly: [...weeklySchedule],
        unavailabilities: [...unavailabilities]
    });
};

export const updateProviderSchedule = (newWeekly, newUnavailabilities) => {
    weeklySchedule = [...newWeekly];
    if (newUnavailabilities) {
        unavailabilities = [...newUnavailabilities];
    }
    return Promise.resolve({
        weekly: [...weeklySchedule],
        unavailabilities: [...unavailabilities]
    });
};

export const getProviderCoverage = () => {
    return Promise.resolve({
        districts: [...coverageDistricts],
        radiusKm: coverageRadiusKm
    });
};

export const updateProviderCoverage = (newDistricts, newRadius) => {
    coverageDistricts = [...newDistricts];
    coverageRadiusKm = newRadius;
    return Promise.resolve({
        districts: [...coverageDistricts],
        radiusKm: coverageRadiusKm
    });
};
