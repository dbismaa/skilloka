export const formatRupiah = (amount) => {
  if (amount === null || amount === undefined || isNaN(Number(amount))) {
    return 'Rp0';
  }
  const numeric = Math.round(Number(amount));
  return 'Rp' + new Intl.NumberFormat('id-ID').format(numeric);
};

export const formatDateTimeWib = (dateInput) => {
  if (!dateInput) return '-';
  const date = new Date(dateInput);
  if (isNaN(date.getTime())) return '-';

  const formatter = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  return `${formatter.format(date)} WIB`;
};

export const formatDateWib = (dateInput) => {
  if (!dateInput) return '-';
  const date = new Date(dateInput);
  if (isNaN(date.getTime())) return '-';

  const formatter = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return formatter.format(date);
};

export const statusTranslations = {
  onboarding: {
    draft: 'Draf Profil',
    pending: 'Menunggu Verifikasi Admin',
    submitted: 'Menunggu Verifikasi Admin',
    approved: 'Mitra Disetujui',
    rejected: 'Perlu Perbaikan Profil',
    suspended: 'Akun Ditangguhkan',
  },
  listing: {
    draft: 'Draf Layanan',
    published: 'Tayang',
    pending_review: 'Menunggu Moderasi',
    active: 'Aktif',
    inactive: 'Nonaktif',
    suspended: 'Ditangguhkan',
    archived: 'Diarsipkan',
  },
  inquiry: {
    open: 'Menunggu Respons Mitra',
    quoted: 'Penawaran Diterima',
    accepted: 'Menjadi Pesanan',
    declined: 'Ditolak',
    converted: 'Pesanan Dibuat',
    cancelled: 'Dibatalkan',
    closed: 'Ditutup',
  },
  offer: {
    draft: 'Draf Penawaran',
    sent: 'Penawaran Terkirim',
    accepted: 'Disetujui Pelanggan',
    superseded: 'Diganti Versi Baru',
    declined: 'Ditolak Pelanggan',
    expired: 'Kedaluwarsa',
  },
  booking: {
    confirmed: 'Pesanan Terkonfirmasi',
    on_the_way: 'Mitra Menuju Lokasi',
    in_progress: 'Sedang Dikerjakan',
    awaiting_buyer_approval: 'Menunggu Konfirmasi Pelanggan',
    completed: 'Pekerjaan Selesai',
    cancelled: 'Pesanan Dibatalkan',
    disputed: 'Dalam Sengketa',
  },
  change_request: {
    pending: 'Menunggu Persetujuan Pelanggan',
    approved: 'Perubahan Biaya Disetujui',
    rejected: 'Perubahan Biaya Ditolak',
    cancelled: 'Pengajuan Ditarik',
  },
  dispute: {
    open: 'Pengaduan Terbuka',
    in_review: 'Sedang Dimediasi Admin',
    resolved: 'Sengketa Terselesaikan',
    rejected: 'Pengaduan Ditolak',
  },
};

export const serviceModeLabels = {
  onsite: 'Panggilan (Onsite)',
  workshop: 'Kios (Workshop)',
  remote: 'Jarak Jauh (Remote)',
};

export const badgeLabels = {
  contact_verified: 'Kontak Terverifikasi',
  identity_verified: 'Identitas Diperiksa',
  skill_assessed: 'Keahlian Terverifikasi',
};

/** Jarak "± 1,2 km" (null bila jarak tidak diketahui). */
export const formatDistanceKm = (km) =>
  km === null || km === undefined ? null : `± ${Number(km).toLocaleString('id-ID', { maximumFractionDigits: 1 })} km`;

export const reportReasonLabels = {
  misleading: 'Informasi menyesatkan',
  fraud: 'Indikasi penipuan',
  inappropriate: 'Konten tidak pantas',
  wrong_category: 'Kategori salah',
  duplicate: 'Layanan duplikat',
  other: 'Lainnya',
};

export const messages = {
  app: {
    name: 'SKILLOKA',
    tagline: 'Direktori & Pemesanan Jasa Lokal',
  },
  nav: {
    home: 'Beranda',
    services: 'Cari Jasa',
    howItWorks: 'Cara Kerja',
    login: 'Masuk',
    register: 'Daftar',
    providerMode: 'Area Mitra',
    buyerMode: 'Area Pelanggan',
  },
  search: {
    keywordPlaceholder: 'Cari jasa (misal: servis mesin cuci, permak jeans)...',
    selectCategory: 'Semua Kategori',
    selectArea: 'Pilih Kecamatan',
    selectMode: 'Semua Mode Layanan',
    searchButton: 'Cari Jasa',
    filterTitle: 'Filter Pencarian',
    applyFilter: 'Terapkan Filter',
    resetFilter: 'Reset Filter',
    foundCount: '{count} layanan tersedia',
    allKecamatan: 'Semua Kecamatan',
  },
  card: {
    startingFrom: 'Mulai dari',
    noReviews: 'Belum ada ulasan',
    reviewsCount: '{count} ulasan',
    servesArea: 'Melayani: {area}',
    workshopLocation: 'Lokasi kios: {area}',
  },
  detail: {
    askServiceButton: 'Tanyakan Layanan',
    serviceDescription: 'Deskripsi Layanan',
    serviceCoverage: 'Wilayah & Jangkauan Layanan',
    coverageNote: 'Estimasi jangkauan ±{radius} km (garis lurus), bukan jaminan kedatangan pasti.',
    workshopNote: 'Pelanggan datang langsung ke kios mitra.',
    providerProfile: 'Profil Penyedia Jasa',
    viewFullProfile: 'Lihat Profil Lengkap',
    serviceReviews: 'Ulasan Pelanggan Terverifikasi',
    openInMapApp: 'Buka di aplikasi peta',
    priceDisclaimer: 'Harga yang tercantum adalah tarif dasar awal ("mulai dari"). Biaya akhir disepakati melalui penawaran resmi.',
  },
  disclaimer: {
    payment: 'Pembayaran disepakati langsung dengan mitra; SKILLOKA belum memproses dana.',
    mapAttribution: 'Data peta © OpenStreetMap contributors',
  },
  empty: {
    noServicesInArea: 'Belum ada penyedia yang melayani area ini.',
    noServicesSuggestion: 'Coba pilih kecamatan sekitar atau ubah kata kunci pencarian Anda.',
    noResults: 'Layanan tidak ditemukan dengan kriteria pencarian ini.',
  },
  steps: {
    title: 'Cara Pemesanan Jasa di SKILLOKA',
    subtitle: 'Alur transaksi yang jujur, transparan, dan dapat dipertanggungjawabkan.',
    step1Title: '1. Temukan Layanan & Wilayah',
    step1Desc: 'Pilih jasa berdasarkan keahlian dan kecamatan tempat tinggal Anda.',
    step2Title: '2. Ajukan Pertanyaan Langsung',
    step2Desc: 'Jelaskan kebutuhan atau kerusakan barang langsung kepada penyedia.',
    step3Title: '3. Sepakati Rincian Biaya Tertulis',
    step3Desc: 'Mitra menerbitkan rincian jasa, kunjungan, dan bahan secara jelas sebelum jadwal dikunci.',
    step4Title: '4. Bayar Langsung Setelah Selesai',
    step4Desc: 'Pekerjaan dilaksanakan sesuai jadwal. Bayar langsung kepada mitra setelah hasil disetujui.',
  },
};
