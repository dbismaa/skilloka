// Pengujian otomatis REST API SKILLOKA (integrasi, menembak server yang sedang menyala).
// Jalankan saat server API menyala:  npm test   (atau: node scripts/api-test.js)
//
// Cakupan:
//   1. Alur utama: daftar -> onboarding mitra -> admin setujui -> layanan -> permintaan -> penawaran
//      -> pesanan -> perubahan biaya -> bukti kerja -> ajukan selesai -> konfirmasi -> ulasan
//   2. Sengketa: komplain + bukti foto -> putusan admin mengubah status pesanan
//   3. Otorisasi lintas pengguna (IDOR): data milik orang lain harus 403/404
//   4. Jadwal: hari tutup, tanggal libur, bentrok pesanan, penawaran kedaluwarsa
//   5. Privasi kontak, favorit, laporan layanan, akun, keamanan (Origin, endpoint demo/UTS)
//
// Semua data uji (akun, layanan, pesanan, berkas) dihapus kembali di akhir.
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { STORAGE_DIR } from '../src/storage.js';

const BASE = process.env.API_URL || `http://localhost:${process.env.PORT || 5000}`;
const API = `${BASE}/api/v1`;
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
const stamp = Date.now().toString().slice(-8);
const PASSWORD = 'uji-rahasia-123';
let passed = 0;
const failures = [];

// PNG 1x1 piksel yang valid (untuk menguji unggahan gambar)
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);

async function call(method, url, { body, form, cookie, headers = {} } = {}) {
  const h = { Accept: 'application/json', ...headers };
  if (cookie) h.Cookie = cookie;
  let payload;
  if (form) {
    payload = new FormData();
    for (const [k, v] of Object.entries(form)) {
      if (v && v.file) payload.append(k, new Blob([v.file], { type: v.type || 'image/png' }), v.name || 'uji.png');
      else payload.append(k, String(v));
    }
  } else if (body !== undefined) {
    h['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const res = await fetch(API + url, { method, headers: h, body: payload });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* bukan JSON (mis. berkas gambar) */
  }
  return { status: res.status, json, data: json?.data, message: json?.message, cookie: (res.headers.get('set-cookie') || '').split(';')[0] };
}

function check(name, condition, detail = '') {
  if (condition) {
    passed++;
    console.log(`  PASS  ${name}`);
  } else {
    failures.push(name);
    console.log(`  FAIL  ${name}${detail ? `  -> ${detail}` : ''}`);
  }
}
const expectStatus = (name, r, status) => check(name, r.status === status, `${r.status} ${r.message ?? ''}`);
const section = (title) => console.log(`\n${title}`);

let userSeq = 0;
async function register(label, role, extra = {}) {
  const n = 10 + userSeq++;
  const r = await call('POST', '/auth/register', {
    body: {
      full_name: `Uji ${label}`, phone: `0855${stamp}${n}`.slice(0, 14), email: `uji.${label.toLowerCase()}.${stamp}@example.com`,
      password: PASSWORD, role, ...extra,
    },
  });
  if (r.status !== 201) throw new Error(`Gagal mendaftarkan akun uji ${label}: ${r.status} ${r.message}`);
  return { id: r.data.id, cookie: r.cookie, email: r.data.email };
}

/** Tanggal hari kerja berikutnya (Senin-Jumat) pada jam tertentu WIB, minimal `minDays` hari dari sekarang. */
function nextWeekdayAt(minDays, hour, minute = 0) {
  const d = new Date(Date.now() + minDays * 86400000);
  for (;;) {
    const wib = new Date(d.getTime() + 7 * 3600000);
    const dow = wib.getUTCDay();
    if (dow >= 1 && dow <= 5) {
      return new Date(Date.UTC(wib.getUTCFullYear(), wib.getUTCMonth(), wib.getUTCDate(), hour - 7, minute));
    }
    d.setTime(d.getTime() + 86400000);
  }
}
/** Hari Minggu berikutnya pukul 10.00 WIB. */
function nextSundayAt10() {
  const d = new Date(Date.now() + 86400000);
  for (;;) {
    const wib = new Date(d.getTime() + 7 * 3600000);
    if (wib.getUTCDay() === 0) return new Date(Date.UTC(wib.getUTCFullYear(), wib.getUTCMonth(), wib.getUTCDate(), 3, 0));
    d.setTime(d.getTime() + 86400000);
  }
}

const userIds = [];
const serviceIds = [];

async function cleanup() {
  if (!userIds.length) return;
  const run = (sql, params = [userIds]) => db.query(sql, params).catch((e) => console.log('  (cleanup)', e.message));
  const bookings = `(SELECT id FROM bookings WHERE buyer_id = ANY($1) OR provider_id = ANY($1))`;
  const inquiries = `(SELECT id FROM service_inquiries WHERE buyer_id = ANY($1) OR provider_id = ANY($1))`;
  const convs = `(SELECT id FROM conversations WHERE buyer_id = ANY($1) OR provider_id = ANY($1))`;
  const services = `(SELECT id FROM services WHERE provider_id = ANY($1))`;

  // Berkas unggahan uji: salinan di tabel stored_files dan file di folder storage/
  const files = await run(
    `DELETE FROM stored_files WHERE file_key IN (
       SELECT 'private/' || file_private_path FROM booking_media WHERE booking_id IN ${bookings}
       UNION SELECT 'private/' || m.file_private_path FROM dispute_media m JOIN disputes d ON d.id = m.dispute_id WHERE d.booking_id IN ${bookings}
       UNION SELECT 'private/' || evidence_private_path FROM provider_verifications WHERE provider_id = ANY($1)
       UNION SELECT 'private/' || attachment_private_path FROM messages WHERE conversation_id IN ${convs} AND attachment_private_path IS NOT NULL
       UNION SELECT 'public' || substr(file_path, 9) FROM service_media WHERE service_id IN ${services} AND file_path LIKE '/uploads/%'
       UNION SELECT 'public' || substr(photo_path, 9) FROM users WHERE id = ANY($1) AND photo_path LIKE '/uploads/%')
     RETURNING file_key`
  );
  for (const f of files?.rows ?? []) fs.rm(path.join(STORAGE_DIR, f.file_key), { force: true }, () => {});
  await run(`DELETE FROM dispute_media WHERE dispute_id IN (SELECT id FROM disputes WHERE booking_id IN ${bookings})`);
  await run(`DELETE FROM admin_audit_logs WHERE (entity_type = 'dispute' AND entity_id IN (SELECT id FROM disputes WHERE booking_id IN ${bookings}))
                OR (entity_type = 'provider_profile' AND entity_id = ANY($1))
                OR (entity_type = 'service' AND entity_id IN ${services})
                OR (entity_type = 'service_report' AND entity_id IN (SELECT id FROM service_reports WHERE reporter_id = ANY($1)))`);
  await run(`DELETE FROM disputes WHERE booking_id IN ${bookings}`);
  await run(`DELETE FROM reviews WHERE booking_id IN ${bookings}`);
  await run(`DELETE FROM booking_change_requests WHERE booking_id IN ${bookings}`);
  await run(`DELETE FROM booking_media WHERE booking_id IN ${bookings}`);
  await run(`DELETE FROM booking_status_logs WHERE booking_id IN ${bookings}`);
  await run(`DELETE FROM booking_items WHERE booking_id IN ${bookings}`);
  await run(`DELETE FROM bookings WHERE buyer_id = ANY($1) OR provider_id = ANY($1)`);
  await run(`DELETE FROM offers WHERE inquiry_id IN ${inquiries}`);
  await run(`DELETE FROM service_inquiries WHERE buyer_id = ANY($1) OR provider_id = ANY($1)`);
  await run(`DELETE FROM messages WHERE conversation_id IN ${convs}`);
  await run(`DELETE FROM conversations WHERE buyer_id = ANY($1) OR provider_id = ANY($1)`);
  await run(`DELETE FROM service_reports WHERE reporter_id = ANY($1) OR service_id IN ${services}`);
  await run(`DELETE FROM notifications WHERE (related_type IN ('service_report', 'service_public') AND related_id IN ${services})
                OR (related_type = 'provider_profile' AND related_id = ANY($1))`);
  await run(`DELETE FROM provider_portfolios WHERE provider_id = ANY($1)`);
  await run(`DELETE FROM services WHERE provider_id = ANY($1)`);
  await run(`DELETE FROM provider_verifications WHERE provider_id = ANY($1)`);
  await run(`DELETE FROM provider_profiles WHERE user_id = ANY($1)`);
  await run(`DELETE FROM user_addresses WHERE user_id = ANY($1)`);
  await run(`DELETE FROM users WHERE id = ANY($1)`);
  await run(`DELETE FROM notifications WHERE event_type IN ('dispute.created', 'provider.submitted', 'service.reported')
                AND created_at > NOW() - INTERVAL '15 minutes' AND message LIKE '%Uji %'`, []);
}

async function main() {
  await db.connect();
  const health = await fetch(`${BASE}/api/health`).catch(() => null);
  if (!health?.ok) throw new Error(`Server API tidak merespons di ${BASE}. Jalankan "npm run dev" terlebih dahulu.`);

  // ------------------------------------------------------------------
  section('1. Keamanan dasar');
  let r = await call('GET', '/security/encrypted-data');
  expectStatus('Endpoint pamer enkripsi /security sudah dihapus (404)', r, 404);
  r = await call('GET', '/auth/me');
  expectStatus('GET /auth/me tanpa login ditolak (401)', r, 401);
  r = await call('POST', '/auth/login', { body: { login: 'tidak.ada@example.com', password: 'salahsandi' } });
  expectStatus('Login dengan akun/sandi salah ditolak (422)', r, 422);
  r = await call('GET', '/endpoint-tidak-ada');
  check('Endpoint tak dikenal menjawab 404 berformat JSON', r.status === 404 && r.json?.success === false);

  // ------------------------------------------------------------------
  section('2. Pendaftaran & enkripsi data');
  const buyerA = await register('PembeliA', 'buyer');
  const buyerB = await register('PembeliB', 'buyer');
  const provA = await register('MitraA', 'provider', { base_area_id: 201 });
  const provB = await register('MitraB', 'provider', { base_area_id: 202 });
  userIds.push(buyerA.id, buyerB.id, provA.id, provB.id);

  const row = (await db.query('SELECT phone_enc, phone_hash, password FROM users WHERE id = $1', [buyerA.id])).rows[0];
  check('Nomor HP tersimpan sebagai ciphertext iv:authTag:data', row.phone_enc.split(':').length === 3 && !row.phone_enc.includes(stamp));
  check('Blind index nomor HP berupa 64 karakter heksadesimal', /^[0-9a-f]{64}$/.test(row.phone_hash));
  check('Kata sandi tersimpan sebagai hash bcrypt', /^\$2[aby]\$/.test(row.password));
  r = await call('GET', '/auth/me', { cookie: buyerA.cookie });
  check('GET /auth/me mengembalikan nomor HP asli (terdekripsi)', /^0\d{9,}$/.test(r.data?.phone || ''));
  r = await call('POST', '/auth/register', { body: { full_name: 'Uji Ganda', phone: '0899' + stamp, email: buyerA.email, password: PASSWORD, role: 'buyer' } });
  expectStatus('Email yang sama tidak bisa didaftarkan dua kali (422)', r, 422);
  r = await call('GET', '/provider/bookings', { cookie: buyerA.cookie });
  expectStatus('Pembeli tidak bisa membuka endpoint mitra (403)', r, 403);
  r = await call('GET', '/admin/dashboard', { cookie: provA.cookie });
  expectStatus('Mitra tidak bisa membuka endpoint admin (403)', r, 403);

  const admin = await call('POST', '/auth/login', { body: { login: 'admin@skilloka.test', password: 'password123' } });
  if (admin.status !== 200) throw new Error('Akun admin contoh (admin@skilloka.test) tidak bisa login; data contoh belum tersedia.');

  // ------------------------------------------------------------------
  section('3. Onboarding & verifikasi mitra');
  r = await call('POST', '/provider/services', {
    cookie: provA.cookie,
    body: { title: `Servis Uji ${stamp}`, category_id: 1, description: 'Layanan uji otomatis untuk memeriksa alur pemesanan dari awal sampai akhir.', service_mode: 'onsite', price_type: 'starting_from', base_price: 100000, estimated_duration_minutes: 60 },
  });
  expectStatus('Mitra draf bisa menyiapkan layanan (201)', r, 201);
  const serviceId = r.data.id;
  serviceIds.push(serviceId);
  r = await call('GET', `/services/${serviceId}`);
  expectStatus('Layanan mitra yang belum disetujui tidak tampil publik (404)', r, 404);

  r = await call('POST', '/provider/submit-onboarding', { cookie: provA.cookie });
  expectStatus('Pengajuan verifikasi ditolak bila profil belum lengkap (422)', r, 422);
  r = await call('PATCH', '/provider/profile', {
    cookie: provA.cookie,
    body: { display_name: `Kios Uji ${stamp}`, bio: 'Kios uji otomatis yang melayani perbaikan elektronik rumah tangga dengan rapi.', experience_years: 3 },
  });
  expectStatus('Mitra melengkapi profil (200)', r, 200);
  r = await call('POST', '/provider/verifications', { cookie: provA.cookie, form: { verification_type: 'identity', file: { file: Buffer.from('bukan gambar') } } });
  expectStatus('Dokumen yang isinya bukan gambar ditolak (422)', r, 422);
  r = await call('POST', '/provider/verifications', { cookie: provA.cookie, form: { verification_type: 'identity', file: { file: PNG } } });
  expectStatus('Mitra mengunggah dokumen identitas (201)', r, 201);
  const verificationId = r.data?.[0]?.id;
  r = await call('GET', `/provider/verifications/${verificationId}/file`, { cookie: provB.cookie });
  expectStatus('IDOR: mitra lain tidak bisa membuka dokumen verifikasi (404)', r, 404);
  r = await call('GET', `/admin/verifications/${verificationId}/file`, { cookie: buyerA.cookie });
  expectStatus('IDOR: pembeli tidak bisa membuka dokumen verifikasi lewat jalur admin (403)', r, 403);
  r = await call('POST', '/provider/submit-onboarding', { cookie: provA.cookie });
  expectStatus('Mitra mengajukan verifikasi (200)', r, 200);
  check('Status onboarding menjadi pending', r.data?.onboarding_status === 'pending');

  r = await call('POST', `/admin/providers/${provA.id}/reject`, { cookie: admin.cookie, body: { reason: 'Foto identitas kurang jelas, mohon unggah ulang.' } });
  expectStatus('Admin menolak pengajuan dengan alasan (200)', r, 200);
  r = await call('GET', '/provider/profile', { cookie: provA.cookie });
  check('Mitra melihat alasan penolakan', r.data?.profile?.onboarding_status === 'rejected' && /kurang jelas/.test(r.data?.profile?.rejection_reason || ''));
  r = await call('POST', '/provider/submit-onboarding', { cookie: provA.cookie });
  expectStatus('Mitra mengajukan ulang setelah ditolak (200)', r, 200);
  r = await call('POST', `/admin/providers/${provA.id}/approve`, { cookie: admin.cookie });
  expectStatus('Admin menyetujui mitra (200)', r, 200);
  r = await call('GET', `/services/${serviceId}`);
  check('Layanan tampil publik setelah mitra disetujui, badge dari data nyata',
    r.status === 200 && r.data.provider.badges.includes('Identitas Diperiksa'), `${r.status} ${JSON.stringify(r.data?.provider?.badges)}`);

  // Jadwal: Senin-Jumat 08.00-17.00
  r = await call('PUT', '/provider/weekly-schedules', {
    cookie: provA.cookie,
    body: { schedules: [1, 2, 3, 4, 5].map((weekday) => ({ weekday, start_time: '08:00', end_time: '17:00', is_active: true })) },
  });
  expectStatus('Mitra menyimpan jadwal mingguan (200)', r, 200);

  r = await call('POST', `/provider/services/${serviceId}/media`, { cookie: provA.cookie, form: { file: { file: PNG }, caption: 'Foto uji' } });
  expectStatus('Mitra mengunggah foto layanan (201)', r, 201);
  const serviceMediaId = r.data?.id;
  r = await call('DELETE', `/provider/services/${serviceId}/media/${serviceMediaId}`, { cookie: provB.cookie });
  expectStatus('IDOR: mitra lain tidak bisa menghapus foto layanan (404)', r, 404);
  r = await call('PUT', `/provider/services/${serviceId}`, {
    cookie: provB.cookie,
    body: { title: 'Dibajak', category_id: 1, description: 'Percobaan mengubah layanan milik mitra lain tanpa izin.', service_mode: 'onsite', price_type: 'fixed', base_price: 1 },
  });
  expectStatus('IDOR: mitra lain tidak bisa mengubah layanan (404)', r, 404);

  // ------------------------------------------------------------------
  section('4. Katalog, favorit, laporan');
  r = await call('GET', `/services?q=${encodeURIComponent(`Servis Uji ${stamp}`)}&min_price=50000&max_price=150000&sort=lowest_price`);
  check('Pencarian + filter harga menemukan layanan uji', r.status === 200 && r.data.data.some((s) => s.id === serviceId));
  r = await call('GET', `/services?q=${encodeURIComponent(`Servis Uji ${stamp}`)}&min_price=500000`);
  check('Filter harga minimum menyaring layanan yang lebih murah', r.status === 200 && r.data.total === 0);
  r = await call('GET', '/services?lat=-6.5971&lng=106.7972&sort=nearest&radius_km=1&per_page=60');
  check('Pencarian radius hanya mengembalikan titik dalam jarak yang diminta',
    r.status === 200 && r.data.data.every((s) => s.distance_km !== null && s.distance_km <= 1) && r.data.data.some((s) => s.id === serviceId));
  r = await call('GET', '/services?bounds=10,11,10,11');
  check('Pencarian area peta di luar jangkauan mengembalikan daftar kosong', r.status === 200 && r.data.total === 0);
  r = await call('POST', `/services/${serviceId}/favorite`, { cookie: buyerA.cookie });
  expectStatus('Pembeli menyimpan layanan ke favorit (200)', r, 200);
  r = await call('GET', '/me/favorites', { cookie: buyerA.cookie });
  check('Daftar favorit berisi layanan tersebut', r.data?.some((s) => s.id === serviceId));
  r = await call('GET', '/me/favorites', { cookie: buyerB.cookie });
  check('Favorit pengguna lain tidak ikut tampil', Array.isArray(r.data) && r.data.length === 0);
  r = await call('POST', `/services/${serviceId}/report`, { cookie: buyerB.cookie, body: { reason: 'misleading', details: 'Deskripsi layanan tidak sesuai kenyataan.' } });
  expectStatus('Pengguna melaporkan layanan (201)', r, 201);
  r = await call('POST', `/services/${serviceId}/report`, { cookie: provA.cookie, body: { reason: 'other', details: 'Melaporkan layanan sendiri.' } });
  expectStatus('Mitra tidak bisa melaporkan layanan sendiri (422)', r, 422);
  r = await call('GET', '/admin/service-reports?status=open', { cookie: admin.cookie });
  const report = r.data?.data?.find((x) => x.service_id === serviceId);
  check('Admin melihat laporan layanan', Boolean(report));
  r = await call('POST', `/admin/service-reports/${report?.id}/resolve`, { cookie: admin.cookie, body: { status: 'dismissed', note: 'Tidak terbukti melanggar.' } });
  expectStatus('Admin menutup laporan (200)', r, 200);
  r = await call('GET', `/providers/${provA.id}`);
  check('Profil publik mitra memuat layanan & portofolio', r.status === 200 && Array.isArray(r.data.portfolios) && r.data.services.length === 1);

  // ------------------------------------------------------------------
  section('5. Buku alamat & otorisasi');
  const addressBody = { label: 'Rumah Uji', recipient_name: 'Uji PembeliA', recipient_phone: '081200001111', area_id: 201, full_address: 'Jl. Uji Coba No. 1, Bogor Tengah', latitude: -6.5971, longitude: 106.7972, access_notes: 'Pagar hijau' };
  r = await call('POST', '/me/addresses', { cookie: buyerA.cookie, body: addressBody });
  expectStatus('Pembeli menambah alamat (201)', r, 201);
  const addressId = r.data.id;
  const enc = (await db.query('SELECT full_address_enc FROM user_addresses WHERE id = $1', [addressId])).rows[0].full_address_enc;
  check('Alamat tersimpan terenkripsi di basis data', !enc.includes('Uji Coba'));
  r = await call('PATCH', `/me/addresses/${addressId}`, { cookie: buyerB.cookie, body: { label: 'Dibajak' } });
  expectStatus('IDOR: pembeli lain tidak bisa mengubah alamat (404)', r, 404);
  r = await call('DELETE', `/me/addresses/${addressId}`, { cookie: buyerB.cookie });
  expectStatus('IDOR: pembeli lain tidak bisa menghapus alamat (404)', r, 404);
  r = await call('PATCH', `/me/addresses/${addressId}`, { cookie: buyerA.cookie, body: { label: 'Rumah Utama Uji', is_default: true } });
  check('Pemilik bisa mengubah alamat & menjadikannya utama', r.status === 200 && r.data.is_default === true && r.data.label === 'Rumah Utama Uji');

  // ------------------------------------------------------------------
  section('6. Permintaan, jadwal, penawaran');
  const brief = 'Mesin cuci tidak mau berputar, mohon dicek ke rumah.';
  r = await call('POST', '/inquiries', { cookie: buyerA.cookie, body: { service_id: serviceId, brief, address_id: addressId, desired_start_at: nextSundayAt10().toISOString() } });
  check('Permintaan pada hari tutup mitra ditolak (422)', r.status === 422 && /tutup/i.test(r.message || ''), `${r.status} ${r.message}`);
  r = await call('POST', '/inquiries', { cookie: buyerA.cookie, body: { service_id: serviceId, brief, address_id: addressId, desired_start_at: nextWeekdayAt(2, 20).toISOString() } });
  check('Permintaan di luar jam operasional ditolak (422)', r.status === 422 && /jam operasional/i.test(r.message || ''), `${r.status} ${r.message}`);

  const leaveDay = nextWeekdayAt(20, 10);
  r = await call('POST', '/provider/unavailabilities', {
    cookie: provA.cookie,
    body: { starts_at: new Date(leaveDay.getTime() - 3 * 3600000).toISOString(), ends_at: new Date(leaveDay.getTime() + 6 * 3600000).toISOString(), reason: 'Libur uji' },
  });
  expectStatus('Mitra menandai tanggal libur (201)', r, 201);
  r = await call('POST', '/inquiries', { cookie: buyerA.cookie, body: { service_id: serviceId, brief, address_id: addressId, desired_start_at: leaveDay.toISOString() } });
  check('Permintaan pada tanggal libur mitra ditolak (422)', r.status === 422 && /libur/i.test(r.message || ''), `${r.status} ${r.message}`);
  r = await call('POST', '/inquiries', { cookie: provA.cookie, body: { service_id: serviceId, brief } });
  expectStatus('Mitra tidak bisa memesan layanan sendiri (422)', r, 422);
  r = await call('POST', '/inquiries', { cookie: buyerA.cookie, body: { service_id: serviceId, brief, address_id: addressId + 999999 } });
  expectStatus('Permintaan dengan alamat milik orang lain / tidak ada ditolak (422)', r, 422);

  const slotStart = nextWeekdayAt(3, 9);
  const slotEnd = new Date(slotStart.getTime() + 2 * 3600000);
  r = await call('POST', '/inquiries', {
    cookie: buyerA.cookie,
    body: { service_id: serviceId, brief, address_id: addressId, desired_start_at: slotStart.toISOString(), desired_end_at: slotEnd.toISOString() },
  });
  expectStatus('Pembeli A mengirim permintaan pada hari kerja (201)', r, 201);
  const inquiryId = r.data.id;
  const conversationId = r.data.conversation_id;
  const briefRow = (await db.query('SELECT brief_enc FROM service_inquiries WHERE id = $1', [inquiryId])).rows[0];
  check('Isi permintaan tersimpan terenkripsi', !briefRow.brief_enc.includes('Mesin cuci'));
  r = await call('GET', '/notifications', { cookie: provA.cookie });
  check('Mitra menerima notifikasi permintaan baru dengan tautan halaman',
    r.json?.data?.some((n) => n.event_type === 'inquiry.created' && n.link === '/mitra/permintaan-langsung'));

  r = await call('GET', `/provider/inquiries/${inquiryId}`, { cookie: provA.cookie });
  check('Privasi: mitra belum melihat nomor HP & alamat lengkap sebelum pesanan terbit',
    r.status === 200 && !('phone' in r.data.buyer) && r.data.address && !('full_address' in r.data.address) && !('recipient_phone' in r.data.address),
    JSON.stringify({ buyer: r.data?.buyer, address: r.data?.address && Object.keys(r.data.address) }));
  r = await call('GET', `/provider/inquiries/${inquiryId}`, { cookie: provB.cookie });
  expectStatus('IDOR: mitra lain tidak bisa membuka permintaan (404)', r, 404);
  r = await call('GET', `/inquiries/${inquiryId}`, { cookie: buyerB.cookie });
  expectStatus('IDOR: pembeli lain tidak bisa membuka permintaan (404)', r, 404);
  r = await call('GET', `/conversations/${conversationId}`, { cookie: buyerB.cookie });
  expectStatus('IDOR: pihak ketiga tidak bisa membuka percakapan (404)', r, 404);
  r = await call('GET', `/conversations/${conversationId}`, { cookie: provA.cookie });
  check('Privasi: nomor HP di chat masih tersembunyi sebelum ada pesanan', r.status === 200 && r.data.other_party.phone === null && r.data.contact_unlocked === false);

  const offerBody = (start, end) => ({
    scope_description: 'Pemeriksaan dan perbaikan motor penggerak mesin cuci.',
    planned_start_at: start.toISOString(), planned_end_at: end.toISOString(), valid_days: 3,
    items: [{ item_type: 'service', label: 'Jasa perbaikan', quantity: 1, unit_price: 150000 }, { item_type: 'transport', label: 'Transport', quantity: 1, unit_price: 20000 }],
  });
  r = await call('POST', `/provider/inquiries/${inquiryId}/offers`, { cookie: provB.cookie, body: offerBody(slotStart, slotEnd) });
  expectStatus('IDOR: mitra lain tidak bisa mengirim penawaran (404)', r, 404);
  r = await call('POST', `/provider/inquiries/${inquiryId}/offers`, { cookie: provA.cookie, body: offerBody(leaveDay, new Date(leaveDay.getTime() + 3600000)) });
  expectStatus('Penawaran pada tanggal libur mitra sendiri ditolak (422)', r, 422);
  r = await call('POST', `/provider/inquiries/${inquiryId}/offers`, { cookie: provA.cookie, body: offerBody(slotStart, slotEnd) });
  expectStatus('Mitra mengirim penawaran (201)', r, 201);
  const expiredOfferId = r.data.id;
  check('Total penawaran dihitung server dari rincian item', r.data.total_amount === 170000);

  // Penawaran kedaluwarsa
  await db.query(`UPDATE offers SET valid_until = NOW() - INTERVAL '1 hour' WHERE id = $1`, [expiredOfferId]);
  r = await call('POST', `/offers/${expiredOfferId}/accept`, { cookie: buyerA.cookie });
  check('Penawaran kedaluwarsa tidak bisa diterima (422)', r.status === 422 && /habis/i.test(r.message || ''), `${r.status} ${r.message}`);
  const expiredRow = (await db.query('SELECT offer_status FROM offers WHERE id = $1', [expiredOfferId])).rows[0];
  check('Penawaran kedaluwarsa ditandai expired', expiredRow.offer_status === 'expired');

  r = await call('POST', `/provider/inquiries/${inquiryId}/offers`, { cookie: provA.cookie, body: offerBody(slotStart, slotEnd) });
  expectStatus('Mitra mengirim penawaran baru (versi 2)', r, 201);
  const offerId = r.data.id;
  r = await call('GET', `/offers/${offerId}`, { cookie: buyerB.cookie });
  expectStatus('IDOR: pembeli lain tidak bisa membuka penawaran (404)', r, 404);
  r = await call('POST', `/offers/${offerId}/accept`, { cookie: buyerB.cookie });
  expectStatus('IDOR: pembeli lain tidak bisa menerima penawaran (404)', r, 404);
  r = await call('POST', `/offers/${offerId}/accept`, { cookie: buyerA.cookie });
  expectStatus('Pembeli A menerima penawaran, pesanan terbit (200)', r, 200);
  const bookingId = r.data.id;
  r = await call('POST', `/offers/${offerId}/accept`, { cookie: buyerA.cookie });
  expectStatus('Penawaran yang sama tidak bisa diterima dua kali (422)', r, 422);

  // Bentrok jadwal: pembeli B meminta slot yang sama
  r = await call('POST', '/me/addresses', { cookie: buyerB.cookie, body: { ...addressBody, label: 'Rumah B' } });
  const addressB = r.data.id;
  r = await call('POST', '/inquiries', { cookie: buyerB.cookie, body: { service_id: serviceId, brief: 'Kulkas tidak dingin, mohon diperiksa di rumah.', address_id: addressB } });
  expectStatus('Pembeli B mengirim permintaan lain (201)', r, 201);
  const inquiryB = r.data.id;
  r = await call('POST', `/provider/inquiries/${inquiryB}/offers`, { cookie: provA.cookie, body: offerBody(new Date(slotStart.getTime() + 3600000), new Date(slotEnd.getTime() + 3600000)) });
  check('Penawaran yang bentrok dengan pesanan aktif ditolak (422)', r.status === 422 && /pesanan lain/i.test(r.message || ''), `${r.status} ${r.message}`);
  const slotB = new Date(slotStart.getTime() + 4 * 3600000);
  r = await call('POST', `/provider/inquiries/${inquiryB}/offers`, { cookie: provA.cookie, body: offerBody(slotB, new Date(slotB.getTime() + 2 * 3600000)) });
  expectStatus('Penawaran di slot yang kosong diterima sistem (201)', r, 201);
  const offerB = r.data.id;

  // ------------------------------------------------------------------
  section('7. Pesanan: status, perubahan biaya, bukti kerja');
  r = await call('GET', `/provider/bookings/${bookingId}`, { cookie: provA.cookie });
  check('Setelah pesanan terbit, mitra melihat nomor HP & alamat pelanggan', r.status === 200 && /^0\d+/.test(r.data.buyer?.phone || '') && /Uji Coba/.test(r.data.address_snapshot || ''));
  r = await call('GET', `/conversations/${conversationId}`, { cookie: provA.cookie });
  check('Nomor HP di chat terbuka setelah pesanan terbit', r.data?.contact_unlocked === true && Boolean(r.data.other_party.phone));
  r = await call('GET', `/bookings/${bookingId}`, { cookie: buyerB.cookie });
  expectStatus('IDOR: pembeli lain tidak bisa membuka pesanan (404)', r, 404);
  r = await call('GET', `/provider/bookings/${bookingId}`, { cookie: provB.cookie });
  expectStatus('IDOR: mitra lain tidak bisa membuka pesanan (404)', r, 404);
  r = await call('POST', `/provider/bookings/${bookingId}/status`, { cookie: provB.cookie, body: { to_status: 'in_progress' } });
  expectStatus('IDOR: mitra lain tidak bisa mengubah status pesanan (404)', r, 404);
  r = await call('DELETE', `/me/addresses/${addressId}`, { cookie: buyerA.cookie });
  expectStatus('Alamat yang dipakai pesanan aktif tidak bisa dihapus (422)', r, 422);

  r = await call('POST', `/provider/bookings/${bookingId}/status`, { cookie: provA.cookie, body: { to_status: 'completed' } });
  expectStatus('Mitra tidak bisa menandai selesai sendiri (422)', r, 422);
  r = await call('POST', `/provider/bookings/${bookingId}/status`, { cookie: provA.cookie, body: { to_status: 'awaiting_buyer_approval' } });
  expectStatus('Tidak bisa melompat dari confirmed langsung ke ajukan selesai (422)', r, 422);
  r = await call('POST', `/bookings/${bookingId}/accept-completion`, { cookie: buyerA.cookie });
  expectStatus('Pembeli tidak bisa mengonfirmasi selesai sebelum pekerjaan dimulai (422)', r, 422);
  r = await call('POST', `/provider/bookings/${bookingId}/status`, { cookie: provA.cookie, body: { to_status: 'on_the_way' } });
  expectStatus('Mitra berangkat ke lokasi: on_the_way (200)', r, 200);
  r = await call('POST', `/bookings/${bookingId}/cancel`, { cookie: buyerA.cookie, body: { reason: 'Berubah pikiran setelah mitra berangkat.' } });
  expectStatus('Pembeli tidak bisa membatalkan setelah mitra berangkat (422)', r, 422);
  r = await call('POST', `/provider/bookings/${bookingId}/status`, { cookie: provA.cookie, body: { to_status: 'in_progress' } });
  expectStatus('Mitra tiba & mulai kerja: in_progress (200)', r, 200);

  r = await call('POST', `/provider/bookings/${bookingId}/change-requests`, {
    cookie: provA.cookie,
    body: { change_type: 'addition', reason: 'Perlu ganti kapasitor dan sabuk penggerak.', items: [{ label: 'Kapasitor', quantity: 1, unit_price: 40000 }, { label: 'Sabuk penggerak', quantity: 1, unit_price: 35000 }] },
  });
  check('Mitra mengajukan biaya tambahan multi-item', r.status === 201 && r.data.extra_total === 75000 && r.data.items.length === 2);
  const changeId = r.data.id;
  r = await call('POST', `/change-requests/${changeId}/respond`, { cookie: buyerB.cookie, body: { action: 'approve' } });
  expectStatus('IDOR: pembeli lain tidak bisa menyetujui perubahan biaya (404)', r, 404);
  r = await call('POST', `/provider/bookings/${bookingId}/status`, { cookie: provA.cookie, body: { to_status: 'awaiting_buyer_approval' } });
  expectStatus('Tidak bisa ajukan selesai saat perubahan biaya belum dijawab (422)', r, 422);
  r = await call('POST', `/change-requests/${changeId}/respond`, { cookie: buyerA.cookie, body: { action: 'approve' } });
  expectStatus('Pembeli menyetujui biaya tambahan (200)', r, 200);
  r = await call('POST', `/provider/bookings/${bookingId}/change-requests`, {
    cookie: provA.cookie, body: { change_type: 'reduction', reason: 'Sabuk penggerak ternyata tidak perlu diganti.', items: [{ label: 'Batal ganti sabuk', quantity: 1, unit_price: 35000 }] },
  });
  expectStatus('Mitra mengajukan potongan harga (201)', r, 201);
  r = await call('POST', `/change-requests/${r.data.id}/respond`, { cookie: buyerA.cookie, body: { action: 'approve' } });
  r = await call('GET', `/bookings/${bookingId}`, { cookie: buyerA.cookie });
  check('Total pesanan mengikuti perubahan biaya (170.000 + 75.000 - 35.000)', r.data.current_amount === 210000 && r.data.change_requests.length === 2, String(r.data?.current_amount));

  r = await call('POST', `/provider/bookings/${bookingId}/status`, { cookie: provA.cookie, body: { to_status: 'awaiting_buyer_approval' } });
  check('Ajukan selesai ditolak bila belum ada foto hasil (422)', r.status === 422 && /foto/i.test(r.message || ''), `${r.status} ${r.message}`);
  r = await call('POST', `/provider/bookings/${bookingId}/media`, { cookie: provA.cookie, body: { media_role: 'after', demo_url: '/images/services/contoh.jpg' } });
  expectStatus('Bukti kerja tanpa berkas asli (demo_url) ditolak (422)', r, 422);
  r = await call('POST', `/provider/bookings/${bookingId}/media`, { cookie: provB.cookie, form: { media_role: 'after', file: { file: PNG } } });
  expectStatus('IDOR: mitra lain tidak bisa mengunggah bukti ke pesanan ini (404)', r, 404);
  r = await call('POST', `/provider/bookings/${bookingId}/media`, { cookie: provA.cookie, form: { media_role: 'after', caption: 'Hasil perbaikan', file: { file: PNG } } });
  expectStatus('Mitra mengunggah foto hasil pekerjaan (201)', r, 201);
  const mediaId = r.data.id;
  r = await call('GET', `/bookings/${bookingId}/media/${mediaId}`, { cookie: buyerB.cookie });
  expectStatus('IDOR: pembeli lain tidak bisa membuka foto bukti kerja (403)', r, 403);
  r = await call('GET', `/bookings/${bookingId}/media/${mediaId}`, { cookie: buyerA.cookie });
  expectStatus('Pembeli pemilik pesanan bisa membuka foto bukti kerja (200)', r, 200);
  r = await call('GET', `/provider/bookings/${bookingId}/media/${mediaId}/file`);
  expectStatus('Foto bukti kerja tidak bisa dibuka tanpa login (401)', r, 401);

  r = await call('POST', `/provider/bookings/${bookingId}/status`, { cookie: provA.cookie, body: { to_status: 'awaiting_buyer_approval' } });
  expectStatus('Mitra mengajukan penyelesaian: awaiting_buyer_approval (200)', r, 200);
  r = await call('POST', `/bookings/${bookingId}/reviews`, { cookie: buyerA.cookie, body: { rating: 5 } });
  expectStatus('Ulasan belum bisa dikirim sebelum pesanan selesai (422)', r, 422);
  r = await call('POST', `/bookings/${bookingId}/accept-completion`, { cookie: buyerB.cookie });
  expectStatus('IDOR: pembeli lain tidak bisa mengonfirmasi selesai (404)', r, 404);
  r = await call('POST', `/bookings/${bookingId}/accept-completion`, { cookie: buyerA.cookie });
  check('Pembeli mengonfirmasi pekerjaan selesai', r.status === 200 && r.data.booking_status === 'completed');
  r = await call('POST', `/bookings/${bookingId}/reviews`, { cookie: buyerA.cookie, body: { rating: 4, comment: 'Pengerjaan rapi dan tepat waktu.' } });
  expectStatus('Pembeli mengirim ulasan (201)', r, 201);
  r = await call('POST', `/bookings/${bookingId}/reviews`, { cookie: buyerA.cookie, body: { rating: 1 } });
  expectStatus('Ulasan kedua untuk pesanan yang sama ditolak (422)', r, 422);
  r = await call('GET', `/services/${serviceId}`);
  check('Rating layanan dihitung dari ulasan nyata', r.data.rating === 4 && r.data.review_count === 1 && r.data.completed_orders === 1);

  // ------------------------------------------------------------------
  section('8. Pembatalan & sengketa');
  r = await call('POST', `/offers/${offerB}/accept`, { cookie: buyerB.cookie });
  expectStatus('Pembeli B menerima penawaran (200)', r, 200);
  const bookingB = r.data.id;
  r = await call('POST', `/bookings/${bookingB}/cancel`, { cookie: buyerB.cookie, body: { reason: 'x' } });
  expectStatus('Pembatalan tanpa alasan yang memadai ditolak (422)', r, 422);
  r = await call('POST', `/bookings/${bookingB}/cancel`, { cookie: buyerA.cookie, body: { reason: 'Mencoba membatalkan pesanan orang lain.' } });
  expectStatus('IDOR: pembeli lain tidak bisa membatalkan pesanan (404)', r, 404);
  r = await call('POST', `/bookings/${bookingB}/cancel`, { cookie: buyerB.cookie, body: { reason: 'Jadwal saya berubah, mohon maaf.' } });
  check('Pembeli membatalkan pesanan yang masih confirmed', r.status === 200 && r.data.booking_status === 'cancelled');
  r = await call('GET', `/provider/bookings/${bookingB}`, { cookie: provA.cookie });
  check('Kontak pelanggan ditutup kembali setelah pesanan dibatalkan', r.status === 200 && !('phone' in (r.data.buyer || {})) && r.data.address_snapshot === null);

  // Pesanan ketiga untuk sengketa
  r = await call('POST', '/inquiries', { cookie: buyerB.cookie, body: { service_id: serviceId, brief: 'Pompa air mati total, mohon diperbaiki.', address_id: addressB } });
  const inquiryC = r.data.id;
  r = await call('POST', `/inquiries/${inquiryC}/close`, { cookie: buyerA.cookie });
  expectStatus('IDOR: pembeli lain tidak bisa menutup permintaan (404)', r, 404);
  const slotC = nextWeekdayAt(6, 13);
  r = await call('POST', `/provider/inquiries/${inquiryC}/offers`, { cookie: provA.cookie, body: offerBody(slotC, new Date(slotC.getTime() + 2 * 3600000)) });
  r = await call('POST', `/offers/${r.data.id}/accept`, { cookie: buyerB.cookie });
  const bookingC = r.data.id;
  await call('POST', `/provider/bookings/${bookingC}/status`, { cookie: provA.cookie, body: { to_status: 'in_progress' } });

  r = await call('POST', `/bookings/${bookingC}/disputes`, {
    cookie: buyerB.cookie,
    form: { dispute_category: 'poor_quality', description: 'Pompa masih mati setelah diperbaiki dan mitra sulit dihubungi.', files: { file: PNG } },
  });
  check('Pembeli mengajukan komplain dengan foto bukti', r.status === 201 && r.data.media.length === 1, `${r.status} ${r.message}`);
  const disputeId = r.data.id;
  const disputeMediaId = r.data.media?.[0]?.id;
  const descRow = (await db.query('SELECT description_enc FROM disputes WHERE id = $1', [disputeId])).rows[0];
  check('Kronologi komplain tersimpan terenkripsi', !descRow.description_enc.includes('Pompa'));
  r = await call('GET', `/disputes/${disputeId}/media/${disputeMediaId}`, { cookie: buyerA.cookie });
  expectStatus('IDOR: pihak luar tidak bisa membuka bukti komplain (404)', r, 404);
  r = await call('GET', `/disputes/${disputeId}/media/${disputeMediaId}`, { cookie: admin.cookie });
  expectStatus('Admin bisa membuka bukti komplain (200)', r, 200);
  r = await call('POST', `/admin/disputes/${disputeId}/resolve`, { cookie: provA.cookie, body: { status: 'resolved', resolution_note: 'Mencoba memutus sendiri.', booking_resolution_status: 'completed' } });
  expectStatus('Mitra tidak bisa memutus sengketa (403)', r, 403);
  r = await call('POST', `/admin/disputes/${disputeId}/resolve`, { cookie: admin.cookie, body: { status: 'resolved', resolution_note: 'Mitra wajib memperbaiki ulang.' } });
  expectStatus('Putusan tanpa kelanjutan status pesanan ditolak (422)', r, 422);
  r = await call('POST', `/admin/disputes/${disputeId}/resolve`, {
    cookie: admin.cookie, body: { status: 'resolved', resolution_note: 'Pekerjaan tidak tuntas, pesanan dibatalkan.', booking_resolution_status: 'cancelled' },
  });
  check('Putusan admin mengeluarkan pesanan dari status disputed', r.status === 200 && r.data.booking?.booking_status === 'cancelled', `${r.status} ${r.message}`);
  r = await call('GET', '/admin/audit-logs', { cookie: admin.cookie });
  check('Tindakan admin tercatat di log audit tanpa data terenkripsi',
    r.data?.data?.some((l) => l.action === 'resolve_dispute' && Number(l.entity_id) === disputeId && !('description_enc' in (l.after_data || {}))));

  // ------------------------------------------------------------------
  section('9. Chat');
  r = await call('POST', `/conversations/${conversationId}/messages`, { cookie: buyerB.cookie, body: { body: 'Menyusup ke percakapan orang.' } });
  expectStatus('IDOR: pihak ketiga tidak bisa mengirim pesan (404)', r, 404);
  r = await call('POST', `/conversations/${conversationId}/messages`, { cookie: buyerA.cookie, form: { body: 'Ini foto kerusakannya', file: { file: PNG } } });
  check('Peserta mengirim pesan berfoto', r.status === 201 && r.data.message_type === 'image' && Boolean(r.data.attachment_url), `${r.status} ${r.message}`);
  const attachment = r.data?.attachment_url?.replace('/api/v1', '');
  r = await call('GET', attachment, { cookie: provA.cookie });
  expectStatus('Lawan bicara bisa membuka lampiran (200)', r, 200);
  r = await call('GET', attachment, { cookie: buyerB.cookie });
  expectStatus('IDOR: pihak ketiga tidak bisa membuka lampiran chat (404)', r, 404);
  const msgRow = (await db.query('SELECT body_enc FROM messages WHERE conversation_id = $1 ORDER BY id DESC LIMIT 1', [conversationId])).rows[0];
  check('Isi pesan tersimpan terenkripsi', !msgRow.body_enc.includes('foto kerusakannya'));

  // ------------------------------------------------------------------
  section('10. Akun & sesi');
  r = await call('POST', '/me/password', { cookie: buyerA.cookie, body: { current_password: 'salah-sandi', new_password: 'sandi-baru-123' } });
  expectStatus('Ganti kata sandi dengan sandi lama yang salah ditolak (422)', r, 422);
  const second = await call('POST', '/auth/login', { body: { login: buyerA.email, password: PASSWORD } });
  r = await call('GET', '/me/sessions', { cookie: buyerA.cookie });
  check('Daftar sesi menampilkan dua perangkat', r.data?.length === 2 && r.data.filter((s) => s.is_current).length === 1);
  r = await call('POST', '/me/password', { cookie: buyerA.cookie, body: { current_password: PASSWORD, new_password: 'sandi-baru-123' } });
  expectStatus('Ganti kata sandi berhasil (200)', r, 200);
  r = await call('GET', '/auth/me', { cookie: second.cookie });
  expectStatus('Sesi di perangkat lain otomatis keluar setelah ganti sandi (401)', r, 401);
  r = await call('PATCH', '/me/profile', { cookie: buyerA.cookie, body: { full_name: 'Uji PembeliA Baru', email: buyerB.email } });
  expectStatus('Email milik akun lain tidak bisa dipakai (422)', r, 422);
  r = await call('PATCH', '/me/profile', { cookie: buyerA.cookie, body: { full_name: 'Uji PembeliA Baru' } });
  check('Ubah nama profil berhasil', r.status === 200 && r.data.full_name === 'Uji PembeliA Baru');
  r = await call('POST', '/me/photo', { cookie: buyerA.cookie, form: { file: { file: PNG } } });
  check('Unggah foto profil berhasil', r.status === 200 && /^\/uploads\/avatars\//.test(r.data.photo_path || ''));
  r = await call('POST', '/me/become-provider', { cookie: buyerB.cookie, body: { display_name: `Usaha Uji ${stamp}`, base_area_id: 203 } });
  check('Pembeli bisa mendaftar juga sebagai mitra (peran ganda)', r.status === 201 && r.data.roles.includes('buyer') && r.data.roles.includes('provider'));
  r = await call('POST', '/auth/logout', { cookie: buyerA.cookie });
  r = await call('GET', '/auth/me', { cookie: buyerA.cookie });
  expectStatus('Token lama tidak berlaku setelah logout (401)', r, 401);

  // ------------------------------------------------------------------
  section('11. Asal request (CSRF)');
  r = await call('POST', '/auth/login', { body: { login: buyerB.email, password: PASSWORD }, headers: { Origin: 'https://situs-jahat.example' } });
  expectStatus('Request mutasi dari situs lain ditolak (403)', r, 403);
  r = await call('GET', '/categories', { headers: { Origin: 'https://situs-jahat.example' } });
  expectStatus('Request baca tetap dilayani (200)', r, 200);

  await call('POST', '/auth/logout', { cookie: admin.cookie });
}

let crashed = null;
try {
  await main();
} catch (err) {
  crashed = err;
} finally {
  await cleanup();
  await db.end().catch(() => {});
}

console.log(`\n${passed} lulus, ${failures.length} gagal.`);
if (failures.length) console.log('Gagal:\n- ' + failures.join('\n- '));
if (crashed) console.error('\nPengujian terhenti:', crashed.message);
process.exit(failures.length || crashed ? 1 : 0);
