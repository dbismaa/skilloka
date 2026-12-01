// Data contoh (demo) SKILLOKA — port dari database/seeders/DatabaseSeeder.php
// Dipanggil oleh migrate.js di dalam transaksi (BEGIN/COMMIT diurus pemanggil).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import { encrypt, blindIndex, normalizePhone } from './utils/crypto.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const IMAGES_DIR = path.join(__dirname, '..', '..', 'client', 'public', 'images', 'services');
const DEFAULT_PHOTO_ID = 'photo-1581092160607-ee22621dd758';
// Sandi akun contoh. Untuk hosting publik isi SEED_PASSWORD agar akun contoh (termasuk admin) tidak memakai sandi bawaan.
const DEMO_PASSWORD = process.env.SEED_PASSWORD && process.env.SEED_PASSWORD.length >= 8 ? process.env.SEED_PASSWORD : 'password123';

// Foto layanan per id layanan (sama dengan map $images di CatalogController.php)
const SERVICE_PHOTOS = {
  1: 'photo-1626806787461-102c1bfaaea1',
  2: 'photo-1584622650111-993a426fbf0a',
  3: 'photo-1558769132-cb1aea458c5e',
  4: 'photo-1621905251189-08b45d6a269e',
  5: 'photo-1581578731548-c64695cc6952',
  6: 'photo-1590381105924-c72589b9ef3f',
};

/** Ubah id foto Unsplash menjadi path lokal; pakai foto bawaan bila berkasnya tidak ada. */
function localPhoto(photoId) {
  const file = `${photoId}.jpg`;
  const exists = fs.existsSync(path.join(IMAGES_DIR, file));
  return `/images/services/${exists ? file : `${DEFAULT_PHOTO_ID}.jpg`}`;
}

// ---------- Helper tanggal (jam mengikuti zona Asia/Jakarta, UTC+7 tanpa DST) ----------
const JKT_OFFSET_MS = 7 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

/** Tanggal "hari ini + offsetDays" di Jakarta, pada jam:menit tertentu (setara Carbon setHour/setMinute). */
function atJakarta(base, offsetDays, hour, minute = 0) {
  const local = new Date(base.getTime() + JKT_OFFSET_MS + offsetDays * DAY);
  local.setUTCHours(hour, minute, 0, 0);
  return new Date(local.getTime() - JKT_OFFSET_MS);
}

/** INSERT sederhana; nama kolom berasal dari kode ini (bukan input pengguna), nilai selalu berparameter. */
async function insert(client, table, row) {
  const cols = Object.keys(row);
  const params = cols.map((_, i) => `$${i + 1}`).join(', ');
  await client.query(
    `INSERT INTO ${table} (${cols.join(', ')}) VALUES (${params})`,
    cols.map((c) => row[c]),
  );
}

async function insertMany(client, table, rows) {
  for (const row of rows) await insert(client, table, row);
}

export async function seed(client) {
  const now = new Date();
  const ago = (ms) => new Date(now.getTime() - ms);

  // ---------- Peran ----------
  await insertMany(client, 'roles', [
    { id: 1, code: 'buyer', display_name: 'Pencari Jasa' },
    { id: 2, code: 'provider', display_name: 'Penyedia Jasa' },
    { id: 3, code: 'admin', display_name: 'Administrator' },
  ]);

  // ---------- Wilayah (id dipakai frontend & data lain, jangan diubah) ----------
  const area = (id, parent_id, area_type, area_code, name, center_latitude, center_longitude) => ({
    id, parent_id, area_type, area_code, name, center_latitude, center_longitude, is_active: true,
  });
  await insertMany(client, 'areas', [
    area(1, null, 'province', '35', 'Jawa Timur', -7.5360639, 112.2384017),
    area(2, null, 'province', '32', 'Jawa Barat', -6.9174639, 107.6191228),
    area(10, 1, 'city', '3573', 'Kota Malang', -7.9826, 112.6308),
    area(20, 2, 'city', '3271', 'Kota Bogor', -6.5971, 106.7972),
    area(101, 10, 'district', '357301', 'Klojen', -7.9778, 112.6288),
    area(102, 10, 'district', '357305', 'Lowokwaru', -7.9439, 112.6146),
    area(103, 10, 'district', '357302', 'Blimbing', -7.9392, 112.645),
    area(104, 10, 'district', '357304', 'Sukun', -8.0069, 112.6133),
    area(105, 10, 'district', '357303', 'Kedungkandang', -7.9944, 112.6599),
    area(201, 20, 'district', '327101', 'Bogor Tengah', -6.5971, 106.7972),
    area(202, 20, 'district', '327103', 'Bogor Timur', -6.6111, 106.8222),
    area(203, 20, 'district', '327102', 'Bogor Selatan', -6.6322, 106.8058),
    area(204, 20, 'district', '327105', 'Bogor Utara', -6.5658, 106.8097),
    area(205, 20, 'district', '327104', 'Bogor Barat', -6.5828, 106.7644),
    area(206, 20, 'district', '327106', 'Tanah Sareal', -6.5594, 106.7869),
  ]);

  // ---------- Kategori layanan ----------
  const cat = (id, name, slug, risk_level) => ({ id, name, slug, risk_level, is_active: true });
  await insertMany(client, 'service_categories', [
    cat(1, 'Elektronik Rumah Tangga', 'elektronik-rumah-tangga', 'normal'),
    cat(2, 'Jahit dan Permak', 'jahit-dan-permak', 'normal'),
    cat(3, 'Kebersihan Rumah', 'kebersihan-rumah', 'normal'),
    cat(4, 'Perbaikan Rumah', 'perbaikan-rumah', 'elevated'),
    cat(5, 'Jasa Digital', 'jasa-digital', 'normal'),
  ]);

  // ---------- Pengguna (nomor HP terenkripsi + blind index, sandi bcrypt per pengguna) ----------
  const users = [
    { id: 1, full_name: 'Ahmad Fauzi', email: 'ahmad.fauzi@example.com', phone: '081234567890', role: 1 },
    { id: 2, full_name: 'Joko Prasetyo', email: 'joko.prasetyo@example.com', phone: '081298765432', role: 2 },
    { id: 3, full_name: 'Siti Aminah', email: 'siti.aminah@example.com', phone: '081345678901', role: 2 },
    { id: 4, full_name: 'Bambang Hermawan', email: 'bambang.ac@example.com', phone: '081388990011', role: 2 },
    { id: 5, full_name: 'Dewi Lestari', email: 'dewi.clean@example.com', phone: '081377889922', role: 2 },
    { id: 6, full_name: 'Suwardi', email: 'wardi.tukang@example.com', phone: '081266554433', role: 2 },
    { id: 7, full_name: 'Administrator Skilloka', email: 'admin@skilloka.test', phone: '081100110011', role: 3 },
  ];
  for (const u of users) {
    const phone = normalizePhone(u.phone);
    await insert(client, 'users', {
      id: u.id,
      full_name: u.full_name,
      email: u.email,
      phone_enc: encrypt(phone),
      phone_hash: blindIndex(phone),
      password: await bcrypt.hash(DEMO_PASSWORD, 10), // salt acak per pengguna
      account_status: 'active',
      phone_verified_at: now,
    });
    await insert(client, 'user_roles', { user_id: u.id, role_id: u.role });
  }

  // ---------- Alamat pembeli (kolom sensitif terenkripsi) ----------
  const buyerAddress = {
    id: 1,
    area_id: 202,
    full_address: 'Jl. Pajajaran No. 42, RT 02 / RW 05, Baranangsiang, Bogor Timur',
    latitude: -6.6015,
    longitude: 106.8052,
  };
  await insert(client, 'user_addresses', {
    id: buyerAddress.id,
    user_id: 1,
    area_id: buyerAddress.area_id,
    label: 'Rumah Utama',
    recipient_name_enc: encrypt('Ahmad Fauzi'),
    recipient_phone_enc: encrypt('081234567890'),
    full_address_enc: encrypt(buyerAddress.full_address),
    access_notes_enc: encrypt('Dekat Masjid Al-Barakah, pagar hitam'),
    latitude: buyerAddress.latitude,
    longitude: buyerAddress.longitude,
    is_default: true,
  });

  // ---------- Profil mitra, wilayah layanan, jadwal mingguan ----------
  const providers = [
    {
      user_id: 2,
      display_name: 'Bengkel Servis Dinamo & Elektronik Pak Joko',
      bio: 'Berpengalaman lebih dari 12 tahun menangani servis mesin cuci front/top loading, kulkas inverter, pompa air, dan dinamo industri rumahan. Pengerjaan rapi, bergaransi personal 30 hari.',
      base_area_id: 201, approximate_latitude: -6.605, approximate_longitude: 106.802, service_radius_km: 15,
      workshop_address: 'Jl. Suryakencana No. 128, Bogor Tengah', workshop_latitude: -6.6052, workshop_longitude: 106.8021,
      experience_years: 12,
      areas: [201, 202, 203, 204, 205, 206],
      schedule: { days: 6, start: '08:00:00', end: '17:00:00' },
    },
    {
      user_id: 3,
      display_name: 'Rumah Jahit & Permak Bu Siti',
      bio: 'Menerima permak jeans rapi dengan jahitan sambung original, ganti resleting YKK, potong gamis, dan pembuatan kebaya modern presisi.',
      base_area_id: 202, approximate_latitude: -6.613, approximate_longitude: 106.815, service_radius_km: 10,
      workshop_address: 'Jl. Sukasari III No. 14, Bogor Timur', workshop_latitude: -6.6134, workshop_longitude: 106.8152,
      experience_years: 8,
      areas: [201, 202, 203],
      schedule: { days: 5, start: '09:00:00', end: '17:00:00' },
    },
    {
      user_id: 4,
      display_name: 'Berkah Teknik AC & Pendingin',
      bio: 'Spesialis cuci AC split berkala, pengecekan freon R32 / R410a, perbaikan kebocoran air indoor, dan instalasi pipa baru.',
      base_area_id: 204, approximate_latitude: -6.5658, approximate_longitude: 106.8097, service_radius_km: 15,
      experience_years: 6,
      areas: [201, 202, 204, 205, 206],
      schedule: { days: 6, start: '08:30:00', end: '17:30:00' },
    },
    {
      user_id: 5,
      display_name: 'Klin Bersih Rumah & Kamar Mandi',
      bio: 'Spesialis pembersihan mendalam kerak keramik, sanitasi toilet, cuci toren air, dan pembersihan rumah sebelum dihuni.',
      base_area_id: 205, approximate_latitude: -6.5828, approximate_longitude: 106.7644, service_radius_km: 12,
      experience_years: 5,
      areas: [201, 202, 205, 206],
      schedule: null, // seeder PHP tidak membuat jadwal untuk mitra ini
    },
    {
      user_id: 6,
      display_name: 'Pak Wardi Tukang Bangunan & Renovasi',
      bio: 'Tukang berpengalaman untuk perbaikan atap genteng bocor, waterproofing talang seng, pasang keramik dinding/lantai, dan partisi gypsum.',
      base_area_id: 203, approximate_latitude: -6.6322, approximate_longitude: 106.8058, service_radius_km: 15,
      experience_years: 15,
      areas: [201, 202, 203, 204, 205, 206],
      schedule: null,
    },
  ];
  for (const { areas, schedule, ...profile } of providers) {
    await insert(client, 'provider_profiles', {
      ...profile,
      time_zone: 'Asia/Jakarta',
      onboarding_status: 'approved',
      is_available: true,
      approved_at: now,
    });
    for (const areaId of areas) {
      await insert(client, 'provider_service_areas', { provider_id: profile.user_id, area_id: areaId });
    }
    // Mitra contoh sudah melewati pemeriksaan identitas (tanpa berkas) agar badge "Identitas Diperiksa" tampil
    await insert(client, 'provider_verifications', {
      provider_id: profile.user_id, verification_type: 'identity', verification_status: 'approved', reviewed_at: now,
    });
    if (schedule) {
      // weekday 1..N = Senin..Sabtu (0 = Minggu, mengikuti Carbon)
      for (let day = 1; day <= schedule.days; day++) {
        await insert(client, 'provider_weekly_schedules', {
          provider_id: profile.user_id, weekday: day,
          start_time: schedule.start, end_time: schedule.end, is_active: true,
        });
      }
    }
  }

  // ---------- Layanan + foto utama (service_media) ----------
  const services = [
    {
      id: 1, provider_id: 2, category_id: 1,
      title: 'Servis Mesin Cuci 1 & 2 Tabung Panggilan', slug: 'servis-mesin-cuci-panggilan',
      description: 'Pemeriksaan tuntas kerusakan mesin cuci berisik, error kode, air mampet, atau tidak berputar. Teknisi datang dengan suku cadang siap pasang dan garansi pengerjaan 30 hari.',
      service_mode: 'onsite', price_type: 'starting_from', base_price: 120000, estimated_duration_minutes: 90,
    },
    {
      id: 2, provider_id: 2, category_id: 1,
      title: 'Perbaikan Kulkas & Freezer Tidak Dingin', slug: 'perbaikan-kulkas-freezer',
      description: 'Pengecekan kompresor, kebocoran pipa freon, kerusakan thermostat, serta pembersihan kipas evaporator kulkas 1 pintu, 2 pintu, dan inverter.',
      service_mode: 'onsite', price_type: 'starting_from', base_price: 150000, estimated_duration_minutes: 120,
    },
    {
      id: 3, provider_id: 3, category_id: 2,
      title: 'Permak Celana Jeans & Potong Rapi', slug: 'permak-celana-jeans',
      description: 'Potong celana jeans dengan metode original lipat balik benang pabrik, penyesuaian lingkar pinggang, serta ganti resleting berkualitas tinggi.',
      service_mode: 'workshop', price_type: 'fixed', base_price: 35000, estimated_duration_minutes: 60,
    },
    {
      id: 4, provider_id: 4, category_id: 1,
      title: 'Cuci AC & Servis Rutin 0.5 - 2 PK', slug: 'cuci-ac-servis-rutin',
      description: 'Pembersihan evaporator, filter udara, blower indoor, talang kondensasi, serta kondensor outdoor menggunakan steam bertekanan tinggi.',
      service_mode: 'onsite', price_type: 'fixed', base_price: 85000, estimated_duration_minutes: 60,
    },
    {
      id: 5, provider_id: 5, category_id: 3,
      title: 'Deep Cleaning Kamar Mandi Berkerak', slug: 'deep-cleaning-kamar-mandi',
      description: 'Pembersihan kerak membandel pada lantai keramik, kloset duduk/jongkok, wastafel, dan dinding tanpa merusak lapisan nat porselen.',
      service_mode: 'onsite', price_type: 'starting_from', base_price: 180000, estimated_duration_minutes: 150,
    },
    {
      id: 6, provider_id: 6, category_id: 4,
      title: 'Perbaikan Atap Bocor & Talang Air Seng', slug: 'perbaikan-atap-bocor',
      description: 'Pemeriksaan titik rembes atap, perapian genteng bergeser, penambalan serat fiber waterproofing, serta penggantian talang seng karatan.',
      service_mode: 'onsite', price_type: 'starting_from', base_price: 250000, estimated_duration_minutes: 180,
    },
  ];
  for (const s of services) {
    await insert(client, 'services', { ...s, listing_status: 'published', published_at: now });
    await insert(client, 'service_media', {
      id: s.id,
      service_id: s.id,
      file_path: localPhoto(SERVICE_PHOTOS[s.id] ?? DEFAULT_PHOTO_ID),
      media_type: 'image',
      caption: s.title,
      sort_order: 0,
    });
  }
  const serviceById = Object.fromEntries(services.map((s) => [s.id, s]));
  const jokoName = providers[0].display_name;

  // ---------- Percakapan 1 + pesan (isi pesan terenkripsi) ----------
  await insert(client, 'conversations', {
    id: 1, service_id: 1, buyer_id: 1, provider_id: 2,
    conversation_status: 'active', last_message_at: ago(2 * HOUR), created_at: ago(3 * HOUR),
  });
  await insertMany(client, 'messages', [
    {
      id: 1, conversation_id: 1, sender_id: 1, message_type: 'text',
      body_enc: encrypt('Selamat siang Pak Joko, mesin cuci Samsung saya tabung pengeringnya berisik dan berdengung kencang, apakah bisa dicek besok lusa?'),
      created_at: ago(3 * HOUR),
    },
    {
      id: 2, conversation_id: 1, sender_id: 2, message_type: 'text',
      body_enc: encrypt('Siang Pak Fauzi. Bisa sekali, saya siapkan penawaran resminya via sistem ya.'),
      created_at: ago(2 * HOUR),
    },
  ]);

  // ---------- Permintaan 1 -> penawaran 1 -> pesanan 1 (dikonfirmasi, besok) ----------
  await insert(client, 'service_inquiries', {
    id: 1, service_id: 1, buyer_id: 1, provider_id: 2, conversation_id: 1, address_id: buyerAddress.id,
    brief_enc: encrypt('Mesin cuci Samsung 1 tabung bagian pengering bergetar kencang dan bersuara besi bergesekan saat spin. Lokasi di Baranangsiang.'),
    desired_start_at: atJakarta(now, 1, 9, 0),
    desired_end_at: atJakarta(now, 1, 12, 0),
    inquiry_status: 'accepted',
    created_at: ago(3 * HOUR),
  });

  const offer1 = {
    id: 1, inquiry_id: 1, provider_id: 2, version_no: 1,
    scope_description: 'Bongkar tabung mesin cuci, pengecekan bearing pengering, balancing damper spring drum, dan pelumasan as girboks utama.',
    planned_start_at: atJakarta(now, 1, 9, 30),
    planned_end_at: atJakarta(now, 1, 11, 30),
    subtotal_amount: 140000, total_amount: 165000,
    valid_until: new Date(now.getTime() + 3 * DAY),
    offer_status: 'accepted', sent_at: ago(2 * HOUR), responded_at: ago(HOUR), created_at: ago(2 * HOUR),
  };
  await insert(client, 'offers', offer1);

  const offerItems1 = [
    { id: 1, offer_id: 1, item_type: 'service', label: 'Jasa Bongkar & Balancing Drum Pengering', quantity: 1, unit_price: 140000, line_total: 140000 },
    { id: 2, offer_id: 1, item_type: 'transport', label: 'Biaya Transport Teknisi Kunjungan', quantity: 1, unit_price: 25000, line_total: 25000 },
  ];
  await insertMany(client, 'offer_items', offerItems1);

  // Data booking yang sama untuk kedua pesanan (snapshot dari penawaran & alamat)
  const bookingBase = (offer, serviceId) => ({
    inquiry_id: offer.inquiry_id,
    accepted_offer_id: offer.id,
    service_id: serviceId,
    buyer_id: 1,
    provider_id: 2,
    service_mode_snapshot: 'onsite',
    address_id: buyerAddress.id,
    scope_snapshot: offer.scope_description,
    service_title_snapshot: serviceById[serviceId].title,
    provider_name_snapshot: jokoName,
    address_snapshot_enc: encrypt(buyerAddress.full_address),
    destination_latitude: buyerAddress.latitude,
    destination_longitude: buyerAddress.longitude,
    time_zone: 'Asia/Jakarta',
    scheduled_start_at: offer.planned_start_at,
    scheduled_end_at: offer.planned_end_at,
    agreed_amount: offer.total_amount,
    current_amount: offer.total_amount,
    payment_arrangement: 'outside_platform',
  });

  await insert(client, 'bookings', {
    id: 1, booking_code: 'SKL-202611-0001', ...bookingBase(offer1, 1),
    booking_status: 'confirmed', created_at: ago(HOUR), updated_at: ago(HOUR),
  });
  await insertMany(client, 'booking_items', offerItems1.map((it) => ({
    id: it.id, booking_id: 1, offer_item_id: it.id, item_type: it.item_type, label: it.label,
    quantity: it.quantity, unit_price: it.unit_price, line_total: it.line_total,
  })));
  await insert(client, 'booking_status_logs', {
    id: 1, booking_id: 1, actor_id: 1, from_status: null, to_status: 'confirmed',
    note: 'Penawaran disetujui pelanggan. Surat Perintah Kerja diterbitkan secara otomatis.',
    created_at: ago(HOUR),
  });

  // ---------- Percakapan 2 -> permintaan 2 -> penawaran 2 -> pesanan 2 (selesai, 5 hari lalu) ----------
  await insert(client, 'conversations', {
    id: 2, service_id: 2, buyer_id: 1, provider_id: 2,
    conversation_status: 'active', last_message_at: ago(5 * DAY), created_at: ago(6 * DAY),
  });
  await insert(client, 'service_inquiries', {
    id: 2, service_id: 2, buyer_id: 1, provider_id: 2, conversation_id: 2, address_id: buyerAddress.id,
    brief_enc: encrypt('Kulkas 2 pintu Sharp inverter bagian bawah tidak dingin, bagian atas normal.'),
    desired_start_at: atJakarta(now, -6, 10),
    desired_end_at: atJakarta(now, -6, 12),
    inquiry_status: 'accepted',
    created_at: ago(6 * DAY),
  });

  const offer2 = {
    id: 2, inquiry_id: 2, provider_id: 2, version_no: 1,
    scope_description: 'Pembersihan saluran defrost, penggantian bimetal sensor dingin kulkas 2 pintu, dan pengujian siklus kompresor.',
    planned_start_at: atJakarta(now, -5, 10),
    planned_end_at: atJakarta(now, -5, 12),
    subtotal_amount: 180000, total_amount: 250000,
    valid_until: ago(3 * DAY),
    offer_status: 'accepted',
    sent_at: ago(5 * DAY + 4 * HOUR),
    responded_at: ago(5 * DAY + 3 * HOUR),
    created_at: ago(5 * DAY + 4 * HOUR),
  };
  await insert(client, 'offers', offer2);

  const completedAt = atJakarta(now, -5, 12, 15);
  await insert(client, 'bookings', {
    id: 2, booking_code: 'SKL-202611-0002', ...bookingBase(offer2, 2),
    booking_status: 'completed', completed_at: completedAt,
    created_at: ago(5 * DAY + 3 * HOUR), updated_at: completedAt,
  });
  await insertMany(client, 'booking_status_logs', [
    {
      id: 2, booking_id: 2, actor_id: 1, from_status: null, to_status: 'confirmed',
      note: 'Penawaran disetujui pelanggan.', created_at: ago(5 * DAY + 3 * HOUR),
    },
    {
      id: 3, booking_id: 2, actor_id: 2, from_status: 'confirmed', to_status: 'in_progress',
      note: 'Teknisi tiba di lokasi dan memulai pengerjaan saluran defrost kulkas.', created_at: atJakarta(now, -5, 10, 5),
    },
    {
      id: 4, booking_id: 2, actor_id: 2, from_status: 'in_progress', to_status: 'completed',
      note: 'Pengerjaan selesai dan telah dites dingin optimal bersama pelanggan.', created_at: completedAt,
    },
  ]);

  // ---------- Ulasan ----------
  await insert(client, 'reviews', {
    id: 1, booking_id: 2, service_id: 2, buyer_id: 1, provider_id: 2, rating: 5,
    comment: 'Pak Joko datang tepat waktu, pengerjaan cepat dan sangat rapi. Kulkas kembali dingin sempurna dan garansi dijelaskan dengan sangat jelas. Sangat direkomendasikan!',
    review_status: 'published',
    created_at: atJakarta(now, -5, 14),
  });

  // ---------- Portofolio mitra (tambahan: seeder PHP tidak mengisinya) ----------
  const portfolios = [
    [2, 2, 'Restorasi Kulkas 2 Pintu Tidak Dingin', 'Penggantian thermostat dan isi ulang freon R134a. Kulkas kembali dingin stabil di suhu 4°C.', 'photo-1571175443880-49e1d25b2bc5'],
    [2, 1, 'Perbaikan Dudukan & Dinamo Mesin Cuci', 'Mesin cuci bergetar keras diperbaiki dengan penggantian karet peredam dan pengencangan dudukan dinamo.', 'photo-1504148455328-c376907d081c'],
    [3, 3, 'Jahit Ulang Tas Kanvas & Ganti Tali', 'Tali tas kanvas yang sobek dijahit ulang dengan benang nilon tebal dan diperkuat jahitan silang.', 'photo-1544816155-12df9643f363'],
    [4, 4, 'Servis Berkala Unit AC Ruang Kerja', 'Cuci dan pengecekan tekanan freon 6 unit AC split di ruang kerja, termasuk pembersihan talang kondensasi.', 'photo-1581092160607-ee22621dd758'],
    [6, 6, 'Perbaikan Rangka Atap Baja Ringan', 'Penguatan rangka atap baja ringan yang melendut serta penggantian reng yang berkarat.', 'photo-1504307651254-35680f356dfd'],
    [6, 6, 'Penambalan Dinding Rembes', 'Dinding rembes akibat talang bocor diplester ulang dan diberi lapisan waterproofing sebelum dicat.', 'photo-1528458876861-544fd1761a91'],
  ];
  for (const [providerId, serviceId, title, description, photo] of portfolios) {
    await client.query(
      `INSERT INTO provider_portfolios (provider_id, service_id, title, description, media_path, is_published)
       VALUES ($1, $2, $3, $4, $5, TRUE)`,
      [providerId, serviceId, title, description, localPhoto(photo)],
    );
  }

  // ---------- Notifikasi awal (tambahan) ----------
  const notifications = [
    [1, 'booking_confirmed', 'Pesanan dikonfirmasi', 'Pesanan servis mesin cuci Anda dijadwalkan besok pukul 09.30 WIB.', 'booking', 1],
    [1, 'review_reminder', 'Terima kasih atas ulasan Anda', 'Ulasan bintang 5 untuk perbaikan kulkas telah dipublikasikan.', 'booking', 2],
    [2, 'booking_confirmed', 'Pesanan baru terkonfirmasi', 'Ahmad Fauzi menyetujui penawaran servis mesin cuci. Cek jadwal kunjungan besok.', 'booking', 1],
    [2, 'review_received', 'Ulasan baru diterima', 'Anda menerima ulasan bintang 5 untuk perbaikan kulkas & freezer.', 'booking', 2],
  ];
  for (const [userId, eventType, title, message, relatedType, relatedId] of notifications) {
    await client.query(
      `INSERT INTO notifications (user_id, event_type, title, message, related_type, related_id)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [userId, eventType, title, message, relatedType, relatedId],
    );
  }

  // ---------- Sinkronkan sequence BIGSERIAL setelah insert dengan id eksplisit ----------
  const serialTables = [
    'users', 'areas', 'user_addresses', 'service_categories', 'services', 'service_media',
    'provider_weekly_schedules', 'conversations', 'messages', 'service_inquiries', 'offers',
    'offer_items', 'bookings', 'booking_items', 'booking_status_logs', 'reviews',
  ];
  for (const t of serialTables) {
    await client.query(
      `SELECT setval(pg_get_serial_sequence('${t}', 'id'), COALESCE(MAX(id), 1)) FROM ${t}`,
    );
  }
}
