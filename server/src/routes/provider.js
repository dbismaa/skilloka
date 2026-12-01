// REST API dasbor mitra (penyedia jasa).
// Semua endpoint wajib login sebagai mitra; id mitra SELALU diambil dari sesi (req.user.id).
import { Router } from 'express';
import path from 'node:path';
import crypto from 'node:crypto';
import { STORAGE_DIR, ensureLocalFile } from '../storage.js';
import { query, pool } from '../db.js';
import { safeDecrypt } from '../utils/crypto.js';
import { ok, fail, wrap, idParam, HttpError } from '../utils/http.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { uploadLimiter } from '../middleware/security.js';
import { imageUpload, removeFile } from '../utils/upload.js';
import { checkProviderSlot } from '../utils/schedule.js';

const router = Router();
const auth = [requireAuth, requireRole('provider')];

// ---------------------------------------------------------------------------
// Lokasi penyimpanan berkas
// ---------------------------------------------------------------------------
const PRIVATE_DIR = path.join(STORAGE_DIR, 'private');
const BOOKING_MEDIA_DIR = path.join(PRIVATE_DIR, 'booking-media'); // bukti kerja: TIDAK publik
const VERIFICATION_DIR = path.join(PRIVATE_DIR, 'verifications'); // dokumen verifikasi: TIDAK publik
const PORTFOLIO_DIR = path.join(STORAGE_DIR, 'public', 'portfolios'); // disajikan via /uploads
const SERVICE_MEDIA_DIR = path.join(STORAGE_DIR, 'public', 'services'); // disajikan via /uploads

const bookingMediaUpload = imageUpload(BOOKING_MEDIA_DIR);
const portfolioUpload = imageUpload(PORTFOLIO_DIR);
const serviceMediaUpload = imageUpload(SERVICE_MEDIA_DIR);
const verificationUpload = imageUpload(VERIFICATION_DIR);

const MAX_SERVICE_PHOTOS = 6;
const VERIFICATION_TYPES = ['identity', 'skill', 'workshop'];

// ---------------------------------------------------------------------------
// Serialisasi baris PostgreSQL -> bentuk JSON model Laravel
// ---------------------------------------------------------------------------
// Kolom NUMERIC/BIGINT dikembalikan pg sebagai string -> ubah ke number
const NUMERIC_KEYS = new Set([
  'latitude', 'longitude', 'center_latitude', 'center_longitude', 'approximate_latitude', 'approximate_longitude',
  'service_radius_km', 'workshop_latitude', 'workshop_longitude', 'base_price', 'subtotal_amount', 'total_amount',
  'quantity', 'unit_price', 'line_total', 'destination_latitude', 'destination_longitude', 'agreed_amount',
  'current_amount', 'extra_total', 'osm_id', 'bookings_count', 'reviews_avg_rating',
]);
const HIDDEN_KEYS = new Set(['password', 'phone_hash']);

/**
 * Membersihkan satu baris:
 * - kolom *_enc didekripsi dan dikirim dengan nama asli Laravel (phone_enc -> phone, brief_enc -> brief, ...)
 * - id / *_id / *_by / kolom NUMERIC -> number
 * - kolom rahasia (password, phone_hash) dibuang
 */
function clean(row) {
  if (!row) return null;
  const out = {};
  for (const [key, value] of Object.entries(row)) {
    if (HIDDEN_KEYS.has(key)) continue;
    if (key.endsWith('_enc')) {
      out[key.slice(0, -4)] = safeDecrypt(value);
    } else if (value !== null && (key === 'id' || /_(id|by)$/.test(key) || NUMERIC_KEYS.has(key))) {
      out[key] = Number(value);
    } else {
      out[key] = value;
    }
  }
  return out;
}

// Data pelanggan yang boleh dilihat mitra. Nomor HP (phone_enc) hanya disertakan untuk pesanan yang sudah terbit.
const USER_PUBLIC_COLS = 'id, full_name, photo_path';
const USER_CONTACT_COLS = `${USER_PUBLIC_COLS}, phone_enc`;

/** Ambil baris berdasarkan daftar id, hasil berupa Map(id -> baris bersih). */
async function mapByIds(sql, ids) {
  const unique = [...new Set(ids.filter((v) => v !== null && v !== undefined).map(Number))];
  if (unique.length === 0) return new Map();
  const { rows } = await query(sql, [unique]);
  return new Map(rows.map((r) => [Number(r.id), clean(r)]));
}

/** Ambil baris anak (hasMany) dikelompokkan berdasarkan kolom foreign key. */
async function groupBy(sql, ids, fk) {
  const unique = [...new Set(ids.map(Number))];
  const groups = new Map(unique.map((id) => [id, []]));
  if (unique.length === 0) return groups;
  const { rows } = await query(sql, [unique]);
  for (const r of rows) groups.get(Number(r[fk]))?.push(clean(r));
  return groups;
}

const loadUsers = (ids, withContact = false) =>
  mapByIds(`SELECT ${withContact ? USER_CONTACT_COLS : USER_PUBLIC_COLS} FROM users WHERE id = ANY($1)`, ids);
const loadServices = (ids) => mapByIds('SELECT * FROM services WHERE id = ANY($1)', ids);
const loadAreas = (ids) => mapByIds('SELECT * FROM areas WHERE id = ANY($1)', ids);
const loadCategories = (ids) => mapByIds('SELECT * FROM service_categories WHERE id = ANY($1)', ids);

/** URL untuk menampilkan media booking. File privat dialirkan lewat endpoint berotorisasi. */
function withMediaUrl(m) {
  const p = m.file_private_path || '';
  m.file_url = p.startsWith('booking-media/') ? `/api/v1/provider/bookings/${m.booking_id}/media/${m.id}/file` : p;
  return m;
}

// ---------------------------------------------------------------------------
// Validasi sederhana setara aturan $request->validate() Laravel
// ---------------------------------------------------------------------------
const isBlank = (v) => v === undefined || v === null || (typeof v === 'string' && v.trim() === '');
const isNumeric = (v) => (typeof v === 'number' && Number.isFinite(v)) || (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)));
const isInteger = (v) => isNumeric(v) && Number.isInteger(Number(v));
const isDate = (v) => typeof v === 'string' && v.trim() !== '' && !Number.isNaN(Date.parse(v));
const BOOL_TRUE = [true, 1, '1', 'true'];
const BOOL_FALSE = [false, 0, '0', 'false'];
const isBool = (v) => BOOL_TRUE.includes(v) || BOOL_FALSE.includes(v);
const toBool = (v) => BOOL_TRUE.includes(v);
const isTime = (v) => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(v.trim());

class Validator {
  constructor() {
    this.errors = {};
  }
  add(field, msg) {
    (this.errors[field] ||= []).push(msg);
  }
  /** Lempar 422 bila ada error (pesan utama = pesan error pertama, seperti Laravel). */
  check() {
    const fields = Object.keys(this.errors);
    if (fields.length) throw new HttpError(422, this.errors[fields[0]][0], this.errors);
  }
}

/** Validasi daftar item penawaran / change request. Mengembalikan item yang sudah dihitung line_total-nya. */
function validateItems(v, items, withType) {
  if (!Array.isArray(items) || items.length < 1) {
    v.add('items', 'Minimal satu rincian biaya wajib diisi.');
    return [];
  }
  return items.map((it, i) => {
    const f = (k) => `items.${i}.${k}`;
    it = it && typeof it === 'object' ? it : {};
    if (withType && !['service', 'transport', 'material', 'other'].includes(it.item_type)) v.add(f('item_type'), 'Jenis item tidak valid.');
    if (isBlank(it.label) || typeof it.label !== 'string') v.add(f('label'), 'Nama item wajib diisi.');
    else if (it.label.length > 180) v.add(f('label'), 'Nama item maksimal 180 karakter.');
    if (!isNumeric(it.quantity) || Number(it.quantity) < 0.1 || Number(it.quantity) > 1e6) v.add(f('quantity'), 'Jumlah minimal 0,1.');
    if (!isNumeric(it.unit_price) || Number(it.unit_price) < 0 || Number(it.unit_price) > 1e11) v.add(f('unit_price'), 'Harga satuan tidak valid.');
    const quantity = Number(it.quantity);
    const unitPrice = Number(it.unit_price);
    return {
      item_type: it.item_type,
      label: typeof it.label === 'string' ? it.label.trim() : '',
      quantity,
      unit_price: unitPrice,
      line_total: Math.round(quantity * unitPrice * 100) / 100,
    };
  });
}

/** Menjalankan fungsi di dalam transaksi database. */
async function tx(fn) {
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    const result = await fn(c);
    await c.query('COMMIT');
    return result;
  } catch (err) {
    await c.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    c.release();
  }
}

async function notify(db, userId, eventType, title, message, relatedType, relatedId) {
  await db.query(
    `INSERT INTO notifications (user_id, event_type, title, message, related_type, related_id)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [userId, eventType, title, message, relatedType, relatedId]
  );
}

// ---------------------------------------------------------------------------
// Helper data mitra
// ---------------------------------------------------------------------------
async function findProfile(providerId) {
  const { rows } = await query('SELECT * FROM provider_profiles WHERE user_id = $1', [providerId]);
  if (!rows[0]) throw new HttpError(404, 'Profil mitra tidak ditemukan.');
  return clean(rows[0]);
}

async function loadServiceAreas(providerId) {
  const { rows } = await query(
    `SELECT a.*, psa.provider_id AS pivot_provider_id, psa.area_id AS pivot_area_id
       FROM provider_service_areas psa JOIN areas a ON a.id = psa.area_id
      WHERE psa.provider_id = $1 ORDER BY a.name`,
    [providerId]
  );
  return rows.map(({ pivot_provider_id, pivot_area_id, ...a }) => ({
    ...clean(a),
    pivot: { provider_id: Number(pivot_provider_id), area_id: Number(pivot_area_id) },
  }));
}

async function loadWeeklySchedules(providerId) {
  const { rows } = await query('SELECT * FROM provider_weekly_schedules WHERE provider_id = $1 ORDER BY weekday, start_time, id', [providerId]);
  return rows.map(clean);
}

/** Cari baris milik mitra; 404 bila tidak ada / bukan miliknya. */
async function loadVerifications(providerId) {
  const { rows } = await query(
    `SELECT id, verification_type, verification_status, requested_at, reviewed_at, reviewer_notes
       FROM provider_verifications WHERE provider_id = $1 ORDER BY id`,
    [providerId]
  );
  return rows.map((r) => ({ ...clean(r), file_url: `/api/v1/provider/verifications/${r.id}/file` }));
}

async function findOwned(table, id, providerId, message = 'Data tidak ditemukan.') {
  const { rows } = await query(`SELECT * FROM ${table} WHERE id = $1 AND provider_id = $2`, [id, providerId]);
  if (!rows[0]) throw new HttpError(404, message);
  return rows[0];
}

async function serviceWithCategory(serviceId) {
  const { rows } = await query('SELECT * FROM services WHERE id = $1', [serviceId]);
  const svc = clean(rows[0]);
  svc.category = (await loadCategories([svc.category_id])).get(svc.category_id) || null;
  return svc;
}

async function portfolioWithService(portfolioId) {
  const { rows } = await query('SELECT * FROM provider_portfolios WHERE id = $1', [portfolioId]);
  const p = clean(rows[0]);
  p.service = p.service_id ? (await loadServices([p.service_id])).get(p.service_id) || null : null;
  return p;
}

// ===========================================================================
// PROFIL, KETERSEDIAAN, WILAYAH, JADWAL
// ===========================================================================

// GET /provider/profile — profil lengkap + metrik ringkas dasbor
router.get('/provider/profile', auth, wrap(async (req, res) => {
  const providerId = req.user.id;
  const profile = await findProfile(providerId);

  const [baseArea, serviceAreas, weeklySchedules, verifications, serviceCount, unavail, metrics] = await Promise.all([
    loadAreas([profile.base_area_id]),
    loadServiceAreas(providerId),
    loadWeeklySchedules(providerId),
    loadVerifications(providerId),
    query('SELECT COUNT(*)::int AS n FROM services WHERE provider_id = $1', [providerId]),
    query('SELECT * FROM provider_unavailabilities WHERE provider_id = $1 ORDER BY starts_at', [providerId]),
    query(
      `SELECT
         (SELECT COUNT(*) FROM service_inquiries WHERE provider_id = $1 AND inquiry_status = 'open') AS pending_inquiries,
         (SELECT COUNT(*) FROM bookings WHERE provider_id = $1
             AND booking_status IN ('confirmed','on_the_way','in_progress','awaiting_buyer_approval')) AS active_bookings,
         (SELECT COUNT(*) FROM bookings WHERE provider_id = $1 AND booking_status = 'completed') AS completed_bookings,
         (SELECT AVG(rating) FROM reviews WHERE provider_id = $1) AS rating_avg,
         (SELECT COUNT(*) FROM reviews WHERE provider_id = $1) AS reviews_count`,
      [providerId]
    ),
  ]);

  profile.base_area = baseArea.get(profile.base_area_id) || null;
  profile.service_areas = serviceAreas;
  profile.weekly_schedules = weeklySchedules;
  profile.unavailabilities = unavail.rows.map(clean);
  profile.verifications = verifications;
  profile.services_count = serviceCount.rows[0].n;

  const m = metrics.rows[0];
  return ok(res, {
    profile,
    metrics: {
      pending_inquiries: Number(m.pending_inquiries),
      active_bookings: Number(m.active_bookings),
      completed_bookings: Number(m.completed_bookings),
      rating_avg: m.rating_avg === null ? 0 : Math.round(Number(m.rating_avg) * 10) / 10,
      reviews_count: Number(m.reviews_count),
    },
  });
}));

// PATCH /provider/profile — ubah sebagian data profil (aturan "sometimes"/"nullable" seperti PHP)
router.patch('/provider/profile', auth, wrap(async (req, res) => {
  const providerId = req.user.id;
  await findProfile(providerId);
  const b = req.body || {};
  const v = new Validator();
  const sets = {};
  const has = (k) => Object.prototype.hasOwnProperty.call(b, k);

  if (has('display_name')) {
    if (typeof b.display_name !== 'string' || b.display_name.trim() === '') v.add('display_name', 'Nama tampilan wajib berupa teks.');
    else if (b.display_name.length > 130) v.add('display_name', 'Nama tampilan maksimal 130 karakter.');
    else sets.display_name = b.display_name.trim();
  }
  for (const k of ['bio', 'workshop_address']) {
    if (!has(k)) continue;
    if (b[k] !== null && typeof b[k] !== 'string') v.add(k, 'Isian harus berupa teks.');
    else sets[k] = isBlank(b[k]) ? null : b[k];
  }
  if (has('experience_years')) {
    if (isBlank(b.experience_years)) sets.experience_years = null;
    else if (!isInteger(b.experience_years) || b.experience_years < 0 || b.experience_years > 60) v.add('experience_years', 'Pengalaman harus angka 0 - 60 tahun.');
    else sets.experience_years = Number(b.experience_years);
  }
  if (has('service_radius_km')) {
    if (!isNumeric(b.service_radius_km) || b.service_radius_km < 1 || b.service_radius_km > 50) v.add('service_radius_km', 'Radius layanan harus 1 - 50 km.');
    else sets.service_radius_km = Number(b.service_radius_km);
  }
  if (has('base_area_id')) {
    const okArea = isInteger(b.base_area_id) &&
      (await query(`SELECT 1 FROM areas WHERE id = $1 AND area_type = 'district'`, [Number(b.base_area_id)])).rowCount;
    if (!okArea) v.add('base_area_id', 'Kecamatan domisili tidak valid.');
    else sets.base_area_id = Number(b.base_area_id);
  }
  for (const [k, max] of [
    ['workshop_latitude', 90], ['workshop_longitude', 180], ['approximate_latitude', 90], ['approximate_longitude', 180],
  ]) {
    if (!has(k)) continue;
    if (isBlank(b[k])) sets[k] = null;
    else if (!isNumeric(b[k]) || Math.abs(Number(b[k])) > max) v.add(k, 'Koordinat tidak valid.');
    else sets[k] = Number(b[k]);
  }
  v.check();

  const keys = Object.keys(sets); // nama kolom berasal dari daftar tetap di atas, bukan dari input pengguna
  if (keys.length) {
    const assignments = keys.map((k, i) => `${k} = $${i + 2}`).join(', ');
    await query(`UPDATE provider_profiles SET ${assignments}, updated_at = NOW() WHERE user_id = $1`, [providerId, ...keys.map((k) => sets[k])]);
  }
  return ok(res, await findProfile(providerId), 'Profil mitra berhasil diperbarui.');
}));

// PATCH /provider/availability — balik status siap menerima pesanan
router.patch('/provider/availability', auth, wrap(async (req, res) => {
  const { rows } = await query(
    'UPDATE provider_profiles SET is_available = NOT is_available, updated_at = NOW() WHERE user_id = $1 RETURNING is_available',
    [req.user.id]
  );
  if (!rows[0]) throw new HttpError(404, 'Profil mitra tidak ditemukan.');
  // Bentuk respons PHP: is_available di level atas (tanpa "data")
  return res.json({ success: true, message: 'Status ketersediaan berhasil diubah.', is_available: rows[0].is_available });
}));

// PUT /provider/service-areas — sinkronkan kelurahan/kecamatan cakupan layanan
router.put('/provider/service-areas', auth, wrap(async (req, res) => {
  const providerId = req.user.id;
  await findProfile(providerId);
  const { area_ids: areaIds, service_radius_km: radius } = req.body || {};
  const v = new Validator();

  if (!Array.isArray(areaIds)) v.add('area_ids', 'Daftar wilayah wajib diisi.');
  else areaIds.forEach((id, i) => { if (!isInteger(id)) v.add(`area_ids.${i}`, 'Wilayah tidak valid.'); });
  if (!isBlank(radius) && (!isNumeric(radius) || radius < 1 || radius > 50)) v.add('service_radius_km', 'Radius layanan harus 1 - 50 km.');
  v.check();

  const ids = [...new Set(areaIds.map(Number))];
  if (ids.length) {
    const { rows } = await query('SELECT id FROM areas WHERE id = ANY($1)', [ids]);
    const found = new Set(rows.map((r) => Number(r.id)));
    areaIds.forEach((id, i) => { if (!found.has(Number(id))) v.add(`area_ids.${i}`, 'Wilayah yang dipilih tidak ditemukan.'); });
    v.check();
  }

  await tx(async (db) => {
    // sync(): hapus yang tidak dipilih, tambahkan yang baru
    await db.query('DELETE FROM provider_service_areas WHERE provider_id = $1 AND NOT (area_id = ANY($2))', [providerId, ids]);
    if (ids.length) {
      await db.query(
        `INSERT INTO provider_service_areas (provider_id, area_id)
         SELECT $1, unnest($2::bigint[]) ON CONFLICT DO NOTHING`,
        [providerId, ids]
      );
    }
    if (!isBlank(radius)) {
      await db.query('UPDATE provider_profiles SET service_radius_km = $2, updated_at = NOW() WHERE user_id = $1', [providerId, Number(radius)]);
    }
  });

  const profile = await findProfile(providerId);
  profile.service_areas = await loadServiceAreas(providerId);
  return ok(res, profile, 'Cakupan wilayah layanan berhasil diperbarui.');
}));

// PUT /provider/weekly-schedules — ganti seluruh jadwal mingguan (weekday 1 = Senin ... 7 = Minggu)
router.put('/provider/weekly-schedules', auth, wrap(async (req, res) => {
  const providerId = req.user.id;
  await findProfile(providerId);
  const schedules = req.body?.schedules;
  const v = new Validator();

  if (!Array.isArray(schedules)) v.add('schedules', 'Jadwal mingguan wajib diisi.');
  else {
    const seen = new Set();
    schedules.forEach((s, i) => {
      s = s && typeof s === 'object' ? s : {};
      if (!isInteger(s.weekday) || s.weekday < 1 || s.weekday > 7) v.add(`schedules.${i}.weekday`, 'Hari harus bernilai 1 - 7.');
      if (!isTime(s.start_time)) v.add(`schedules.${i}.start_time`, 'Jam mulai tidak valid (format HH:MM).');
      if (!isTime(s.end_time)) v.add(`schedules.${i}.end_time`, 'Jam selesai tidak valid (format HH:MM).');
      if (!isBool(s.is_active)) v.add(`schedules.${i}.is_active`, 'Status aktif harus boolean.');
      const key = `${s.weekday}|${s.start_time}|${s.end_time}`;
      if (seen.has(key)) v.add(`schedules.${i}.weekday`, 'Jadwal ganda pada hari dan jam yang sama.');
      seen.add(key);
    });
  }
  v.check();

  await tx(async (db) => {
    await db.query('DELETE FROM provider_weekly_schedules WHERE provider_id = $1', [providerId]);
    for (const s of schedules) {
      await db.query(
        'INSERT INTO provider_weekly_schedules (provider_id, weekday, start_time, end_time, is_active) VALUES ($1, $2, $3, $4, $5)',
        [providerId, Number(s.weekday), s.start_time.trim(), s.end_time.trim(), toBool(s.is_active)]
      );
    }
  });

  return ok(res, await loadWeeklySchedules(providerId), 'Jadwal operasional mingguan berhasil disimpan.');
}));

// POST /provider/unavailabilities — blokir jadwal (libur/cuti)
router.post('/provider/unavailabilities', auth, wrap(async (req, res) => {
  const providerId = req.user.id;
  await findProfile(providerId);
  const { starts_at: startsAt, ends_at: endsAt, reason } = req.body || {};
  const v = new Validator();
  if (!isDate(startsAt)) v.add('starts_at', 'Waktu mulai wajib berupa tanggal yang valid.');
  if (!isDate(endsAt)) v.add('ends_at', 'Waktu selesai wajib berupa tanggal yang valid.');
  else if (isDate(startsAt) && Date.parse(endsAt) <= Date.parse(startsAt)) v.add('ends_at', 'Waktu selesai harus setelah waktu mulai.');
  if (!isBlank(reason) && (typeof reason !== 'string' || reason.length > 180)) v.add('reason', 'Alasan maksimal 180 karakter.');
  v.check();

  const { rows } = await query(
    'INSERT INTO provider_unavailabilities (provider_id, starts_at, ends_at, reason) VALUES ($1, $2, $3, $4) RETURNING *',
    [providerId, startsAt, endsAt, isBlank(reason) ? null : reason]
  );
  return ok(res, clean(rows[0]), 'Blokir jadwal berhasil ditambahkan.', 201);
}));

// DELETE /provider/unavailabilities/:id — hanya milik mitra sendiri (PHP tidak mengecek kepemilikan)
router.delete('/provider/unavailabilities/:id', auth, wrap(async (req, res) => {
  const { rowCount } = await query('DELETE FROM provider_unavailabilities WHERE id = $1 AND provider_id = $2', [idParam(req), req.user.id]);
  if (!rowCount) throw new HttpError(404, 'Blokir jadwal tidak ditemukan.');
  return res.json({ success: true, message: 'Blokir jadwal berhasil dihapus.' });
}));

// ===========================================================================
// VERIFIKASI & PENGAJUAN ONBOARDING
// ===========================================================================

// POST /provider/verifications — unggah dokumen verifikasi (privat): identitas, bukti keahlian, atau foto kios
router.post('/provider/verifications', auth, uploadLimiter, verificationUpload, wrap(async (req, res) => {
  try {
    const providerId = req.user.id;
    await findProfile(providerId);
    const type = req.body?.verification_type;
    const v = new Validator();
    if (!VERIFICATION_TYPES.includes(type)) v.add('verification_type', 'Jenis dokumen tidak valid.');
    if (!req.file) v.add('file', 'Berkas dokumen wajib dilampirkan.');
    v.check();

    // Satu dokumen aktif per jenis: dokumen lama yang belum disetujui digantikan
    const old = await query(
      `DELETE FROM provider_verifications
        WHERE provider_id = $1 AND verification_type = $2 AND verification_status <> 'approved'
        RETURNING evidence_private_path`,
      [providerId, type]
    );
    for (const o of old.rows) if (o.evidence_private_path) removeFile(path.join(PRIVATE_DIR, o.evidence_private_path));
    const approved = await query(
      `SELECT 1 FROM provider_verifications WHERE provider_id = $1 AND verification_type = $2 AND verification_status = 'approved'`,
      [providerId, type]
    );
    if (approved.rowCount) throw new HttpError(422, 'Dokumen jenis ini sudah disetujui admin dan tidak perlu diunggah ulang.');

    await query(
      `INSERT INTO provider_verifications (provider_id, verification_type, verification_status, evidence_private_path)
       VALUES ($1, $2, 'pending', $3)`,
      [providerId, type, `verifications/${req.file.filename}`]
    );
    return ok(res, await loadVerifications(providerId), 'Dokumen verifikasi berhasil diunggah.', 201);
  } catch (err) {
    removeFile(req.file?.path);
    throw err;
  }
}));

// DELETE /provider/verifications/:id — hapus dokumen yang belum disetujui
router.delete('/provider/verifications/:id', auth, wrap(async (req, res) => {
  const { rows } = await query(
    `DELETE FROM provider_verifications
      WHERE id = $1 AND provider_id = $2 AND verification_status <> 'approved' RETURNING evidence_private_path`,
    [idParam(req), req.user.id]
  );
  if (!rows[0]) throw new HttpError(404, 'Dokumen tidak ditemukan atau sudah disetujui.');
  if (rows[0].evidence_private_path) removeFile(path.join(PRIVATE_DIR, rows[0].evidence_private_path));
  return ok(res, await loadVerifications(req.user.id), 'Dokumen verifikasi dihapus.');
}));

// GET /provider/verifications/:id/file — pratinjau dokumen milik mitra sendiri
router.get('/provider/verifications/:id/file', auth, wrap(async (req, res) => {
  const { rows } = await query(
    'SELECT evidence_private_path FROM provider_verifications WHERE id = $1 AND provider_id = $2',
    [idParam(req), req.user.id]
  );
  const abs = rows[0]?.evidence_private_path ? path.resolve(PRIVATE_DIR, rows[0].evidence_private_path) : null;
  if (!abs || !abs.startsWith(VERIFICATION_DIR + path.sep) || !(await ensureLocalFile(abs))) throw new HttpError(404, 'Berkas tidak ditemukan.');
  res.set('Cache-Control', 'private, no-store');
  return res.sendFile(abs);
}));

// POST /provider/submit-onboarding — ajukan profil untuk ditinjau admin (draft/rejected -> pending)
router.post('/provider/submit-onboarding', auth, wrap(async (req, res) => {
  const providerId = req.user.id;
  const profile = await findProfile(providerId);
  if (profile.onboarding_status === 'approved') return fail(res, 422, 'Profil Anda sudah disetujui.');
  if (profile.onboarding_status === 'pending') return fail(res, 422, 'Pengajuan Anda sedang ditinjau admin.');

  // Kelengkapan minimum sebelum boleh diajukan
  const missing = [];
  if (!profile.bio || profile.bio.trim().length < 30) missing.push('Deskripsi usaha minimal 30 karakter');
  if (profile.approximate_latitude === null && profile.workshop_latitude === null) missing.push('Titik lokasi usaha di peta');
  const [areas, docs] = await Promise.all([
    query('SELECT 1 FROM provider_service_areas WHERE provider_id = $1 LIMIT 1', [providerId]),
    query(`SELECT 1 FROM provider_verifications WHERE provider_id = $1 AND verification_type = 'identity' LIMIT 1`, [providerId]),
  ]);
  if (!areas.rowCount) missing.push('Minimal satu wilayah layanan');
  if (!docs.rowCount) missing.push('Dokumen identitas (KTP)');
  if (missing.length) {
    return fail(res, 422, `Lengkapi dulu sebelum mengajukan: ${missing.join('; ')}.`, { profile: missing });
  }

  await tx(async (db) => {
    await db.query(
      `UPDATE provider_profiles SET onboarding_status = 'pending', submitted_at = NOW(), rejection_reason = NULL, updated_at = NOW()
        WHERE user_id = $1`,
      [providerId]
    );
    // Dokumen yang sebelumnya ditolak ikut diajukan ulang
    await db.query(
      `UPDATE provider_verifications SET verification_status = 'pending', requested_at = NOW(), reviewed_at = NULL, reviewer_notes = NULL
        WHERE provider_id = $1 AND verification_status = 'rejected'`,
      [providerId]
    );
    await db.query(
      `INSERT INTO notifications (user_id, event_type, title, message, related_type, related_id)
       SELECT ur.user_id, 'provider.submitted', 'Pengajuan Mitra Baru', $1, 'provider_profile', $2
         FROM user_roles ur JOIN roles r ON r.id = ur.role_id
         JOIN users u ON u.id = ur.user_id AND u.deleted_at IS NULL
        WHERE r.code = 'admin'`,
      [`${profile.display_name} mengajukan verifikasi mitra dan menunggu peninjauan.`, providerId]
    );
  });
  return ok(res, await findProfile(providerId), 'Pengajuan verifikasi terkirim. Admin akan meninjau profil Anda.');
}));

// ===========================================================================
// PERMINTAAN (INQUIRY) & PENAWARAN
// ===========================================================================

/**
 * Lengkapi inquiry dengan relasi service, buyer, address.area, offers(.items), booking.
 * Privasi: sebelum pesanan terbit, mitra hanya menerima nama pelanggan, kecamatan, dan titik perkiraan
 * (dibulatkan ~1 km). Nomor HP dan alamat lengkap baru dikirim setelah ada pesanan yang tidak dibatalkan.
 */
async function hydrateInquiries(rows, { offerItems = false } = {}) {
  const list = rows.map(clean);
  if (!list.length) return list;
  const ids = list.map((i) => i.id);

  const [services, buyers, addresses, offers, bookings] = await Promise.all([
    loadServices(list.map((i) => i.service_id)),
    loadUsers(list.map((i) => i.buyer_id), true),
    mapByIds('SELECT * FROM user_addresses WHERE id = ANY($1)', list.map((i) => i.address_id)),
    groupBy('SELECT * FROM offers WHERE inquiry_id = ANY($1) ORDER BY version_no, id', ids, 'inquiry_id'),
    query('SELECT * FROM bookings WHERE inquiry_id = ANY($1)', [ids]),
  ]);
  const areas = await loadAreas([...addresses.values()].map((a) => a.area_id));

  if (offerItems) {
    const allOffers = [...offers.values()].flat();
    const items = await groupBy('SELECT * FROM offer_items WHERE offer_id = ANY($1) ORDER BY id', allOffers.map((o) => o.id), 'offer_id');
    for (const o of allOffers) o.items = items.get(o.id) || [];
  }
  const bookingByInquiry = new Map(bookings.rows.map((b) => [Number(b.inquiry_id), clean(b)]));
  const round2 = (n) => (n === null || n === undefined ? null : Math.round(Number(n) * 100) / 100);

  return list.map((i) => {
    const booking = bookingByInquiry.get(i.id) || null;
    const contactOpen = Boolean(booking) && booking.booking_status !== 'cancelled';
    const buyer = buyers.get(i.buyer_id) || null;
    const addr = i.address_id ? addresses.get(i.address_id) || null : null;
    const area = addr ? areas.get(addr.area_id) || null : null;
    return {
      ...i,
      contact_unlocked: contactOpen,
      service: services.get(i.service_id) || null,
      buyer: buyer && { id: buyer.id, full_name: buyer.full_name, photo_path: buyer.photo_path, ...(contactOpen ? { phone: buyer.phone } : {}) },
      address: addr && (contactOpen
        ? { ...addr, area }
        : { id: addr.id, label: addr.label, area_id: addr.area_id, area, latitude: round2(addr.latitude), longitude: round2(addr.longitude), is_approximate: true }),
      offers: offers.get(i.id) || [],
      booking,
    };
  });
}

// GET /provider/inquiries?status=open|quoted|accepted|...|all
router.get('/provider/inquiries', auth, wrap(async (req, res) => {
  const params = [req.user.id];
  let sql = 'SELECT * FROM service_inquiries WHERE provider_id = $1';
  const status = req.query.status;
  if (typeof status === 'string' && status !== '' && status !== 'all') {
    params.push(status);
    sql += ' AND inquiry_status = $2';
  }
  const { rows } = await query(sql + ' ORDER BY id DESC', params);
  return ok(res, await hydrateInquiries(rows));
}));

// GET /provider/inquiries/:id
router.get('/provider/inquiries/:id', auth, wrap(async (req, res) => {
  const row = await findOwned('service_inquiries', idParam(req), req.user.id, 'Permintaan tidak ditemukan.');
  const [inquiry] = await hydrateInquiries([row], { offerItems: true });
  return ok(res, inquiry);
}));

// POST /provider/inquiries/:id/offers — kirim penawaran resmi (versi baru)
router.post('/provider/inquiries/:id/offers', auth, wrap(async (req, res) => {
  const providerId = req.user.id;
  const inquiryId = idParam(req);
  await findOwned('service_inquiries', inquiryId, providerId, 'Permintaan tidak ditemukan.');

  const b = req.body || {};
  const v = new Validator();
  if (typeof b.scope_description !== 'string' || b.scope_description.trim().length < 10) v.add('scope_description', 'Lingkup pekerjaan minimal 10 karakter.');
  if (!isDate(b.planned_start_at)) v.add('planned_start_at', 'Jadwal mulai wajib berupa tanggal yang valid.');
  if (!isDate(b.planned_end_at)) v.add('planned_end_at', 'Jadwal selesai wajib berupa tanggal yang valid.');
  else if (isDate(b.planned_start_at) && Date.parse(b.planned_end_at) <= Date.parse(b.planned_start_at)) v.add('planned_end_at', 'Jadwal selesai harus setelah jadwal mulai.');
  if (!isInteger(b.valid_days) || b.valid_days < 1 || b.valid_days > 30) v.add('valid_days', 'Masa berlaku penawaran harus 1 - 30 hari.');
  const items = validateItems(v, b.items, true);
  if (isDate(b.planned_start_at) && Date.parse(b.planned_start_at) < Date.now()) v.add('planned_start_at', 'Jadwal mulai sudah lewat.');
  v.check();

  // Jam operasional mingguan tidak dipaksakan di sini (mitra boleh menawarkan waktu khusus),
  // tetapi tanggal libur dan bentrok dengan pesanan aktif tetap ditolak.
  const clash = await checkProviderSlot(pool, providerId, b.planned_start_at, b.planned_end_at, { weekly: false });
  if (clash) {
    const msg = clash.replace('Mitra sedang libur', 'Anda menandai libur').replace('Mitra sudah memiliki', 'Anda sudah memiliki').replace(' Silakan pilih tanggal lain.', '').replace(' Silakan pilih waktu lain.', '');
    throw new HttpError(422, `${msg} Pilih jadwal lain untuk penawaran ini.`, { planned_start_at: [msg] });
  }

  const subtotal = Math.round(items.reduce((s, it) => s + it.line_total, 0) * 100) / 100;

  const offerId = await tx(async (db) => {
    // Kunci baris inquiry agar nomor versi tidak bentrok bila dikirim bersamaan
    const inq = (await db.query('SELECT * FROM service_inquiries WHERE id = $1 FOR UPDATE', [inquiryId])).rows[0];
    if (['accepted', 'closed', 'declined'].includes(inq.inquiry_status)) {
      throw new HttpError(422, 'Permintaan ini sudah tidak dapat diberi penawaran baru.');
    }
    const { rows: [{ max }] } = await db.query('SELECT COALESCE(MAX(version_no), 0) AS max FROM offers WHERE inquiry_id = $1', [inquiryId]);
    const versionNo = Number(max) + 1;

    const { rows: [offer] } = await db.query(
      `INSERT INTO offers (inquiry_id, provider_id, version_no, scope_description, planned_start_at, planned_end_at,
                           subtotal_amount, total_amount, valid_until, offer_status, sent_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $7, NOW() + make_interval(days => $8::int), 'sent', NOW())
       RETURNING id`,
      [inquiryId, providerId, versionNo, b.scope_description.trim(), b.planned_start_at, b.planned_end_at, subtotal, Number(b.valid_days)]
    );
    for (const it of items) {
      await db.query(
        'INSERT INTO offer_items (offer_id, item_type, label, quantity, unit_price, line_total) VALUES ($1, $2, $3, $4, $5, $6)',
        [offer.id, it.item_type, it.label, it.quantity, it.unit_price, it.line_total]
      );
    }
    await db.query("UPDATE service_inquiries SET inquiry_status = 'quoted', updated_at = NOW() WHERE id = $1", [inquiryId]);

    const name = (await db.query('SELECT display_name FROM provider_profiles WHERE user_id = $1', [providerId])).rows[0]?.display_name || 'Mitra';
    // Penawaran versi lama yang belum dijawab digantikan versi baru
    await db.query(
      `UPDATE offers SET offer_status = 'superseded' WHERE inquiry_id = $1 AND id <> $2 AND offer_status = 'sent'`,
      [inquiryId, offer.id]
    );
    await notify(db, inq.buyer_id, 'offer.sent', 'Penawaran Baru Diterima',
      `${name} mengirim penawaran resmi (versi ${versionNo}) untuk permintaan Anda #${inquiryId}.`, 'offer', offer.id);
    return offer.id;
  });

  const offer = clean((await query('SELECT * FROM offers WHERE id = $1', [offerId])).rows[0]);
  offer.items = (await query('SELECT * FROM offer_items WHERE offer_id = $1 ORDER BY id', [offerId])).rows.map(clean);
  return ok(res, offer, 'Penawaran resmi berhasil dikirim ke pelanggan.', 201);
}));

// ===========================================================================
// PESANAN (BOOKING)
// ===========================================================================

// GET /provider/bookings?status=...
router.get('/provider/bookings', auth, wrap(async (req, res) => {
  const params = [req.user.id];
  let sql = 'SELECT * FROM bookings WHERE provider_id = $1';
  const status = req.query.status;
  if (typeof status === 'string' && status !== '' && status !== 'all') {
    params.push(status);
    sql += ' AND booking_status = $2';
  }
  const list = (await query(sql + ' ORDER BY id DESC', params)).rows.map(clean);
  if (!list.length) return ok(res, []);

  const [services, buyers, reviews] = await Promise.all([
    loadServices(list.map((b) => b.service_id)),
    loadUsers(list.map((b) => b.buyer_id), true),
    query('SELECT * FROM reviews WHERE booking_id = ANY($1)', [list.map((b) => b.id)]),
  ]);
  const reviewByBooking = new Map(reviews.rows.map((r) => [Number(r.booking_id), clean(r)]));
  const itemsByBooking = await groupBy('SELECT * FROM booking_items WHERE booking_id = ANY($1) ORDER BY id', list.map((b) => b.id), 'booking_id');

  return ok(res, list.map((b) => ({
    ...b,
    address_snapshot: b.booking_status === 'cancelled' ? null : b.address_snapshot,
    service: services.get(b.service_id) || null,
    buyer: buyerFor(b, buyers.get(b.buyer_id)),
    items: itemsByBooking.get(b.id) || [],
    review: reviewByBooking.get(b.id) || null,
  })));
}));

/** Kontak pelanggan ditutup kembali bila pesanan dibatalkan. */
function buyerFor(booking, buyer) {
  if (!buyer) return null;
  const { phone, ...rest } = buyer;
  return booking.booking_status === 'cancelled' ? rest : buyer;
}

/** Status log beserta pelakunya (actor). */
async function loadStatusLogs(bookingId, withActor) {
  const logs = (await query('SELECT * FROM booking_status_logs WHERE booking_id = $1 ORDER BY created_at, id', [bookingId])).rows.map(clean);
  if (withActor) {
    const actors = await loadUsers(logs.map((l) => l.actor_id));
    for (const l of logs) l.actor = l.actor_id ? actors.get(l.actor_id) || null : null;
  }
  return logs;
}

// GET /provider/bookings/:id — detail lengkap pesanan
router.get('/provider/bookings/:id', auth, wrap(async (req, res) => {
  const booking = clean(await findOwned('bookings', idParam(req), req.user.id, 'Pesanan tidak ditemukan.'));

  const [services, buyers, items, logs, media, changeRequests, review] = await Promise.all([
    loadServices([booking.service_id]),
    loadUsers([booking.buyer_id], true),
    query('SELECT * FROM booking_items WHERE booking_id = $1 ORDER BY id', [booking.id]),
    loadStatusLogs(booking.id, true),
    query('SELECT * FROM booking_media WHERE booking_id = $1 ORDER BY created_at, id', [booking.id]),
    query('SELECT * FROM booking_change_requests WHERE booking_id = $1 ORDER BY requested_at, id', [booking.id]),
    query('SELECT * FROM reviews WHERE booking_id = $1', [booking.id]),
  ]);

  const crs = changeRequests.rows.map(clean);
  const crItems = await groupBy('SELECT * FROM booking_change_request_items WHERE change_request_id = ANY($1) ORDER BY id', crs.map((c) => c.id), 'change_request_id');
  for (const c of crs) c.items = crItems.get(c.id) || [];

  // Patokan lokasi (catatan akses) dari alamat pelanggan — didekripsi untuk mitra pemilik pesanan
  let address = null;
  if (booking.address_id && booking.booking_status !== 'cancelled') {
    const a = (await query('SELECT id, label, access_notes_enc FROM user_addresses WHERE id = $1', [booking.address_id])).rows[0];
    if (a) address = { id: Number(a.id), label: a.label, access_notes: safeDecrypt(a.access_notes_enc) };
  }

  if (booking.booking_status === 'cancelled') booking.address_snapshot = null;
  return ok(res, {
    ...booking,
    address,
    service: services.get(booking.service_id) || null,
    buyer: buyerFor(booking, buyers.get(booking.buyer_id)),
    items: items.rows.map(clean),
    status_logs: logs,
    media: media.rows.map((m) => withMediaUrl(clean(m))),
    change_requests: crs,
    review: review.rows[0] ? clean(review.rows[0]) : null,
  });
}));

// Transisi status yang boleh dilakukan mitra (status tujuan -> status asal yang diizinkan).
// Mitra TIDAK bisa menandai "completed" sendiri: pekerjaan selesai setelah pelanggan mengonfirmasi
// (atau otomatis 3x24 jam setelah mitra mengajukan penyelesaian — lihat maintenance.js).
const ALLOWED_FROM = {
  on_the_way: ['confirmed'],
  in_progress: ['confirmed', 'on_the_way'],
  awaiting_buyer_approval: ['in_progress'],
  cancelled: ['confirmed', 'on_the_way'],
};
const STATUS_TEXT = {
  on_the_way: 'Mitra sedang dalam perjalanan ke lokasi Anda',
  in_progress: 'Mitra mulai mengerjakan pesanan',
  awaiting_buyer_approval: 'Mitra mengajukan penyelesaian pekerjaan. Mohon periksa hasilnya dan konfirmasi',
  cancelled: 'Pesanan dibatalkan oleh mitra',
};
const DEFAULT_NOTE = {
  on_the_way: 'Mitra berangkat menuju lokasi pelanggan.',
  in_progress: 'Mitra mulai mengerjakan pesanan.',
  awaiting_buyer_approval: 'Mitra mengajukan penyelesaian dan menunggu konfirmasi pelanggan.',
};

// POST /provider/bookings/:id/status — ubah status pesanan + catat log + beri tahu pembeli
router.post('/provider/bookings/:id/status', auth, wrap(async (req, res) => {
  const providerId = req.user.id;
  const bookingId = idParam(req);
  await findOwned('bookings', bookingId, providerId, 'Pesanan tidak ditemukan.');

  const { to_status: toStatus, note } = req.body || {};
  const v = new Validator();
  if (!Object.keys(ALLOWED_FROM).includes(toStatus)) v.add('to_status', 'Status tujuan tidak valid.');
  if (!isBlank(note) && (typeof note !== 'string' || note.length > 500)) v.add('note', 'Catatan maksimal 500 karakter.');
  if (toStatus === 'cancelled' && (isBlank(note) || String(note).trim().length < 10)) v.add('note', 'Alasan pembatalan wajib diisi (minimal 10 karakter).');
  v.check();
  const cleanNote = isBlank(note) ? null : note.trim();

  await tx(async (db) => {
    const booking = (await db.query('SELECT * FROM bookings WHERE id = $1 FOR UPDATE', [bookingId])).rows[0];
    const fromStatus = booking.booking_status;
    if (!ALLOWED_FROM[toStatus].includes(fromStatus)) {
      throw new HttpError(422, 'Status pesanan tidak dapat diubah ke tahap tersebut dari kondisi saat ini.', {
        to_status: ['Transisi status tidak diizinkan.'],
      });
    }
    if (toStatus === 'on_the_way' && booking.service_mode_snapshot !== 'onsite') {
      throw new HttpError(422, 'Status "dalam perjalanan" hanya untuk layanan panggilan ke lokasi pelanggan.');
    }
    if (toStatus === 'awaiting_buyer_approval') {
      const pending = await db.query(`SELECT 1 FROM booking_change_requests WHERE booking_id = $1 AND change_status = 'pending'`, [bookingId]);
      if (pending.rowCount) throw new HttpError(422, 'Masih ada pengajuan perubahan biaya yang belum dijawab pelanggan.');
      // Layanan dengan pekerjaan fisik wajib menyertakan foto hasil sebagai bukti
      if (booking.service_mode_snapshot !== 'remote') {
        const after = await db.query(`SELECT 1 FROM booking_media WHERE booking_id = $1 AND media_role = 'after' LIMIT 1`, [bookingId]);
        if (!after.rowCount) throw new HttpError(422, 'Unggah minimal satu foto hasil pekerjaan ("Sesudah") sebelum mengajukan penyelesaian.');
      }
    }
    await db.query(
      `UPDATE bookings SET booking_status = $2::varchar,
              cancelled_at = CASE WHEN $2::varchar = 'cancelled' THEN NOW() ELSE cancelled_at END,
              cancellation_reason = CASE WHEN $2::varchar = 'cancelled' THEN $3::text ELSE cancellation_reason END,
              updated_at = NOW()
        WHERE id = $1`,
      [bookingId, toStatus, cleanNote]
    );
    await db.query(
      'INSERT INTO booking_status_logs (booking_id, actor_id, from_status, to_status, note) VALUES ($1, $2, $3, $4, $5)',
      [bookingId, providerId, fromStatus, toStatus,
        toStatus === 'cancelled' ? `Pesanan dibatalkan oleh mitra. Alasan: ${cleanNote}` : cleanNote || DEFAULT_NOTE[toStatus]]
    );
    await notify(db, booking.buyer_id, toStatus === 'cancelled' ? 'booking.cancelled' : 'booking.status_updated',
      toStatus === 'cancelled' ? 'Pesanan Dibatalkan Mitra' : 'Status Pesanan Diperbarui',
      `${STATUS_TEXT[toStatus]} (pesanan ${booking.booking_code}).${toStatus === 'cancelled' ? ` Alasan: ${cleanNote}` : ''}`, 'booking', bookingId);
  });

  const booking = clean((await query('SELECT * FROM bookings WHERE id = $1', [bookingId])).rows[0]);
  booking.status_logs = await loadStatusLogs(bookingId, false);
  return ok(res, booking, 'Status pesanan berhasil diperbarui.');
}));

// POST /provider/bookings/:id/change-requests — ajukan perubahan biaya
router.post('/provider/bookings/:id/change-requests', auth, wrap(async (req, res) => {
  const providerId = req.user.id;
  const bookingId = idParam(req);
  const booking = await findOwned('bookings', bookingId, providerId, 'Pesanan tidak ditemukan.');

  if (!['confirmed', 'on_the_way', 'in_progress'].includes(booking.booking_status)) {
    return fail(res, 422, 'Perubahan biaya hanya dapat diajukan selama pesanan masih berjalan.');
  }
  const pending = await query("SELECT 1 FROM booking_change_requests WHERE booking_id = $1 AND change_status = 'pending' LIMIT 1", [bookingId]);
  if (pending.rowCount) return fail(res, 422, 'Masih ada pengajuan perubahan biaya yang berstatus pending.');

  const b = req.body || {};
  const v = new Validator();
  if (!['addition', 'reduction'].includes(b.change_type)) v.add('change_type', 'Jenis perubahan harus addition atau reduction.');
  if (typeof b.reason !== 'string' || b.reason.trim().length < 10) v.add('reason', 'Alasan perubahan minimal 10 karakter.');
  const items = validateItems(v, b.items, false);
  v.check();

  const extraTotal = Math.round(items.reduce((s, it) => s + it.line_total, 0) * 100) / 100;
  if (extraTotal <= 0) return fail(res, 422, 'Nilai perubahan biaya harus lebih dari nol.');
  if (b.change_type === 'reduction' && extraTotal > Number(booking.current_amount)) {
    return fail(res, 422, 'Potongan harga tidak boleh melebihi total biaya pesanan saat ini.');
  }

  const crId = await tx(async (db) => {
    const { rows: [cr] } = await db.query(
      `INSERT INTO booking_change_requests (booking_id, provider_id, change_type, reason, extra_total, change_status, requested_at)
       VALUES ($1, $2, $3, $4, $5, 'pending', NOW()) RETURNING id`,
      [bookingId, providerId, b.change_type, b.reason.trim(), extraTotal]
    );
    for (const it of items) {
      await db.query(
        'INSERT INTO booking_change_request_items (change_request_id, label, quantity, unit_price, line_total) VALUES ($1, $2, $3, $4, $5)',
        [cr.id, it.label, it.quantity, it.unit_price, it.line_total]
      );
    }
    await notify(db, booking.buyer_id, 'booking.change_requested', 'Pengajuan Perubahan Biaya',
      `Mitra mengajukan ${b.change_type === 'addition' ? 'penambahan' : 'pengurangan'} biaya pada pesanan ${booking.booking_code}. Mohon tinjau dan beri persetujuan.`,
      'booking', bookingId);
    return cr.id;
  });

  const cr = clean((await query('SELECT * FROM booking_change_requests WHERE id = $1', [crId])).rows[0]);
  cr.items = (await query('SELECT * FROM booking_change_request_items WHERE change_request_id = $1 ORDER BY id', [crId])).rows.map(clean);
  return ok(res, cr, 'Pengajuan perubahan biaya berhasil dikirim ke pelanggan.', 201);
}));

// POST /provider/bookings/:id/media — unggah foto bukti kerja (multipart, field "file"). Wajib berkas gambar asli.
router.post('/provider/bookings/:id/media', auth, uploadLimiter, bookingMediaUpload, wrap(async (req, res) => {
  const filePath = req.file?.path;
  try {
    const providerId = req.user.id;
    const bookingId = idParam(req);
    const booking = await findOwned('bookings', bookingId, providerId, 'Pesanan tidak ditemukan.');
    if (['cancelled', 'completed'].includes(booking.booking_status)) {
      throw new HttpError(422, 'Bukti pengerjaan tidak dapat ditambahkan pada pesanan yang sudah selesai atau dibatalkan.');
    }

    const { media_role: role, caption } = req.body || {};
    const v = new Validator();
    if (!['before', 'after', 'evidence', 'change_request'].includes(role)) v.add('media_role', 'Jenis media tidak valid.');
    if (!isBlank(caption) && (typeof caption !== 'string' || caption.length > 250)) v.add('caption', 'Keterangan maksimal 250 karakter.');
    if (!req.file) v.add('file', 'Berkas foto wajib dilampirkan.');
    v.check();

    // Simpan path RELATIF terhadap storage/private (bukan path absolut server)
    const { rows } = await query(
      `INSERT INTO booking_media (booking_id, uploaded_by, media_role, file_private_path, caption)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [bookingId, providerId, role, `booking-media/${req.file.filename}`, isBlank(caption) ? null : caption]
    );
    return ok(res, withMediaUrl(clean(rows[0])), 'Bukti pengerjaan berhasil diunggah.', 201);
  } catch (err) {
    removeFile(filePath); // jangan tinggalkan file yatim bila validasi/insert gagal
    throw err;
  }
}));

// GET /provider/bookings/:id/media/:mediaId/file — alirkan file privat hanya ke mitra pemilik pesanan
// (tambahan: versi PHP tidak punya endpoint penayangan file privat)
router.get('/provider/bookings/:id/media/:mediaId/file', auth, wrap(async (req, res) => {
  const { rows } = await query(
    `SELECT m.file_private_path FROM booking_media m JOIN bookings b ON b.id = m.booking_id
      WHERE m.id = $1 AND m.booking_id = $2 AND b.provider_id = $3`,
    [idParam(req, 'mediaId'), idParam(req), req.user.id]
  );
  const rel = rows[0]?.file_private_path;
  if (!rel || !rel.startsWith('booking-media/')) throw new HttpError(404, 'Berkas tidak ditemukan.');
  const abs = path.resolve(PRIVATE_DIR, rel);
  if (!abs.startsWith(BOOKING_MEDIA_DIR + path.sep) || !(await ensureLocalFile(abs))) throw new HttpError(404, 'Berkas tidak ditemukan.');
  res.set('Cache-Control', 'private, no-store');
  return res.sendFile(abs);
}));

// ===========================================================================
// LAYANAN (SERVICES)
// ===========================================================================

/** Setara Str::slug(): huruf kecil ASCII, pemisah "-". */
function slugify(text) {
  return String(text)
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'layanan';
}

/** Slug unik per mitra: <judul>-<3 digit acak> (seperti PHP), diulang bila bentrok. */
async function uniqueSlug(providerId, title) {
  const base = slugify(title).slice(0, 180);
  for (let i = 0; i < 20; i++) {
    const digits = i < 10 ? 100 + crypto.randomInt(900) : 1000 + crypto.randomInt(9000);
    const slug = `${base}-${digits}`;
    const { rowCount } = await query('SELECT 1 FROM services WHERE provider_id = $1 AND slug = $2', [providerId, slug]);
    if (!rowCount) return slug;
  }
  return `${base}-${Date.now()}`;
}

/** Validasi data layanan (dipakai saat tambah & ubah). */
async function validateService(body, providerId, isUpdate) {
  const b = body || {};
  const v = new Validator();
  if (typeof b.title !== 'string' || b.title.trim() === '') v.add('title', 'Judul layanan wajib diisi.');
  else if (b.title.length > 160) v.add('title', 'Judul layanan maksimal 160 karakter.');
  if (!isInteger(b.category_id)) v.add('category_id', 'Kategori wajib dipilih.');
  else if (!(await query('SELECT 1 FROM service_categories WHERE id = $1', [Number(b.category_id)])).rowCount) v.add('category_id', 'Kategori yang dipilih tidak ditemukan.');
  if (typeof b.description !== 'string' || b.description.trim().length < 20) v.add('description', 'Deskripsi layanan minimal 20 karakter.');
  if (!['onsite', 'workshop', 'remote'].includes(b.service_mode)) v.add('service_mode', 'Mode layanan tidak valid.');
  if (!['starting_from', 'fixed', 'quote_only'].includes(b.price_type)) v.add('price_type', 'Jenis harga tidak valid.');
  if (!isNumeric(b.base_price) || Number(b.base_price) < 0 || Number(b.base_price) > 1e11) v.add('base_price', 'Harga dasar wajib berupa angka >= 0.');
  if (!isBlank(b.estimated_duration_minutes) && (!isInteger(b.estimated_duration_minutes) || b.estimated_duration_minutes < 15 || b.estimated_duration_minutes > 32767)) {
    v.add('estimated_duration_minutes', 'Estimasi durasi minimal 15 menit.');
  }
  if (isUpdate && !isBlank(b.listing_status) && !['published', 'draft', 'suspended'].includes(b.listing_status)) v.add('listing_status', 'Status listing tidak valid.');
  v.check();

  if (b.service_mode === 'workshop') {
    const { rows } = await query('SELECT workshop_address FROM provider_profiles WHERE user_id = $1', [providerId]);
    if (isBlank(rows[0]?.workshop_address)) {
      throw new HttpError(422, 'Layanan workshop memerlukan alamat kios fisik yang terdaftar pada profil mitra.');
    }
  }
  return {
    title: b.title.trim(),
    category_id: Number(b.category_id),
    description: b.description,
    service_mode: b.service_mode,
    price_type: b.price_type,
    base_price: Number(b.base_price),
    estimated_duration_minutes: isBlank(b.estimated_duration_minutes) ? null : Number(b.estimated_duration_minutes),
    listing_status: isBlank(b.listing_status) ? null : b.listing_status,
  };
}

// GET /provider/services — daftar layanan + kategori, media, jumlah booking, rata-rata rating
router.get('/provider/services', auth, wrap(async (req, res) => {
  const { rows } = await query(
    `SELECT s.*,
            (SELECT COUNT(*) FROM bookings bk WHERE bk.service_id = s.id) AS bookings_count,
            (SELECT AVG(r.rating) FROM reviews r WHERE r.service_id = s.id) AS reviews_avg_rating
       FROM services s WHERE s.provider_id = $1 ORDER BY s.id DESC`,
    [req.user.id]
  );
  const list = rows.map(clean);
  const [categories, media] = await Promise.all([
    loadCategories(list.map((s) => s.category_id)),
    groupBy('SELECT * FROM service_media WHERE service_id = ANY($1) ORDER BY sort_order, id', list.map((s) => s.id), 'service_id'),
  ]);
  return ok(res, list.map((s) => ({ ...s, category: categories.get(s.category_id) || null, media: media.get(s.id) || [] })));
}));

// POST /provider/services — terbitkan layanan baru
router.post('/provider/services', auth, wrap(async (req, res) => {
  const providerId = req.user.id;
  await findProfile(providerId);
  const d = await validateService(req.body, providerId, false);
  const slug = await uniqueSlug(providerId, d.title);

  const { rows } = await query(
    `INSERT INTO services (provider_id, category_id, title, slug, description, service_mode, price_type, base_price,
                           estimated_duration_minutes, listing_status, published_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'published', NOW()) RETURNING id`,
    [providerId, d.category_id, d.title, slug, d.description, d.service_mode, d.price_type, d.base_price, d.estimated_duration_minutes ?? 60]
  );
  return ok(res, await serviceWithCategory(rows[0].id), 'Layanan baru berhasil diterbitkan.', 201);
}));

// PUT /provider/services/:id
router.put('/provider/services/:id', auth, wrap(async (req, res) => {
  const providerId = req.user.id;
  const serviceId = idParam(req);
  await findOwned('services', serviceId, providerId, 'Layanan tidak ditemukan.');
  const d = await validateService(req.body, providerId, true);

  await query(
    `UPDATE services SET title = $2, category_id = $3, description = $4, service_mode = $5, price_type = $6, base_price = $7,
            estimated_duration_minutes = COALESCE($8, estimated_duration_minutes),
            listing_status = COALESCE($9, listing_status),
            published_at = CASE WHEN COALESCE($9, listing_status) = 'published' AND published_at IS NULL THEN NOW() ELSE published_at END,
            updated_at = NOW()
      WHERE id = $1`,
    [serviceId, d.title, d.category_id, d.description, d.service_mode, d.price_type, d.base_price, d.estimated_duration_minutes, d.listing_status]
  );
  return ok(res, await serviceWithCategory(serviceId), 'Layanan berhasil diperbarui.');
}));

// DELETE /provider/services/:id — nonaktifkan (soft: listing_status = suspended)
router.delete('/provider/services/:id', auth, wrap(async (req, res) => {
  const serviceId = idParam(req);
  await findOwned('services', serviceId, req.user.id, 'Layanan tidak ditemukan.');

  const active = await query(
    `SELECT 1 FROM bookings WHERE service_id = $1
        AND booking_status IN ('confirmed','on_the_way','in_progress','awaiting_buyer_approval') LIMIT 1`,
    [serviceId]
  );
  if (active.rowCount) return fail(res, 422, 'Layanan tidak dapat dihapus karena masih memiliki pesanan aktif.');

  await query("UPDATE services SET listing_status = 'suspended', updated_at = NOW() WHERE id = $1", [serviceId]);
  return res.json({ success: true, message: 'Layanan berhasil dinonaktifkan.' });
}));

// POST /provider/services/:id/media — tambah foto layanan (multipart, field "file"; maks. 6 foto per layanan)
router.post('/provider/services/:id/media', auth, uploadLimiter, serviceMediaUpload, wrap(async (req, res) => {
  try {
    const serviceId = idParam(req);
    await findOwned('services', serviceId, req.user.id, 'Layanan tidak ditemukan.');
    const caption = req.body?.caption;
    const v = new Validator();
    if (!req.file) v.add('file', 'Berkas foto wajib dilampirkan.');
    if (!isBlank(caption) && (typeof caption !== 'string' || caption.length > 200)) v.add('caption', 'Keterangan maksimal 200 karakter.');
    v.check();

    const { rows: [{ n, next }] } = await query(
      'SELECT COUNT(*)::int AS n, COALESCE(MAX(sort_order), -1) + 1 AS next FROM service_media WHERE service_id = $1',
      [serviceId]
    );
    if (n >= MAX_SERVICE_PHOTOS) throw new HttpError(422, `Maksimal ${MAX_SERVICE_PHOTOS} foto per layanan. Hapus foto lama terlebih dahulu.`);

    const { rows } = await query(
      `INSERT INTO service_media (service_id, file_path, media_type, caption, sort_order)
       VALUES ($1, $2, 'image', $3, $4) RETURNING *`,
      [serviceId, `/uploads/services/${req.file.filename}`, isBlank(caption) ? null : caption.trim(), next]
    );
    return ok(res, clean(rows[0]), 'Foto layanan berhasil ditambahkan.', 201);
  } catch (err) {
    removeFile(req.file?.path);
    throw err;
  }
}));

// DELETE /provider/services/:id/media/:mediaId — hapus foto layanan
router.delete('/provider/services/:id/media/:mediaId', auth, wrap(async (req, res) => {
  const serviceId = idParam(req);
  await findOwned('services', serviceId, req.user.id, 'Layanan tidak ditemukan.');
  const { rows } = await query('DELETE FROM service_media WHERE id = $1 AND service_id = $2 RETURNING file_path', [idParam(req, 'mediaId'), serviceId]);
  if (!rows[0]) throw new HttpError(404, 'Foto tidak ditemukan.');
  if (rows[0].file_path?.startsWith('/uploads/services/')) removeFile(path.join(SERVICE_MEDIA_DIR, path.basename(rows[0].file_path)));
  return res.json({ success: true, message: 'Foto layanan dihapus.' });
}));

// ===========================================================================
// PORTOFOLIO
// ===========================================================================

/** Validasi portofolio. Menerima JSON (media_path string, seperti PHP) atau multipart dengan field "file". */
async function validatePortfolio(req, providerId) {
  const b = req.body || {};
  const v = new Validator();
  if (typeof b.title !== 'string' || b.title.trim() === '') v.add('title', 'Judul karya wajib diisi.');
  else if (b.title.length > 160) v.add('title', 'Judul karya maksimal 160 karakter.');
  if (!isBlank(b.description) && (typeof b.description !== 'string' || b.description.length > 1000)) v.add('description', 'Deskripsi maksimal 1000 karakter.');
  if (!isBlank(b.service_id)) {
    // Layanan harus milik mitra ini sendiri
    if (!isInteger(b.service_id) || !(await query('SELECT 1 FROM services WHERE id = $1 AND provider_id = $2', [Number(b.service_id), providerId])).rowCount) {
      v.add('service_id', 'Layanan yang dipilih tidak ditemukan.');
    }
  }
  if (!isBlank(b.media_path) && (typeof b.media_path !== 'string' || b.media_path.length > 255)) v.add('media_path', 'Path media maksimal 255 karakter.');
  if (!isBlank(b.is_published) && !isBool(b.is_published)) v.add('is_published', 'Status publikasi harus boolean.');
  v.check();

  return {
    title: b.title.trim(),
    description: isBlank(b.description) ? null : b.description,
    service_id: isBlank(b.service_id) ? null : Number(b.service_id),
    media_path: req.file ? `/uploads/portfolios/${req.file.filename}` : isBlank(b.media_path) ? null : b.media_path.trim(),
    is_published: isBlank(b.is_published) ? null : toBool(b.is_published),
  };
}

// GET /provider/portfolios
router.get('/provider/portfolios', auth, wrap(async (req, res) => {
  const list = (await query('SELECT * FROM provider_portfolios WHERE provider_id = $1 ORDER BY id DESC', [req.user.id])).rows.map(clean);
  const services = await loadServices(list.map((p) => p.service_id));
  return ok(res, list.map((p) => ({ ...p, service: p.service_id ? services.get(p.service_id) || null : null })));
}));

// POST /provider/portfolios
router.post('/provider/portfolios', auth, uploadLimiter, portfolioUpload, wrap(async (req, res) => {
  try {
    const providerId = req.user.id;
    await findProfile(providerId);
    const d = await validatePortfolio(req, providerId);
    if (!d.media_path) throw new HttpError(422, 'Foto karya wajib diunggah.', { file: ['Foto karya wajib diunggah.'] });
    const { rows } = await query(
      `INSERT INTO provider_portfolios (provider_id, service_id, title, description, media_path, is_published)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [providerId, d.service_id, d.title, d.description, d.media_path, d.is_published ?? true]
    );
    return ok(res, await portfolioWithService(rows[0].id), 'Karya portofolio berhasil disimpan.', 201);
  } catch (err) {
    removeFile(req.file?.path);
    throw err;
  }
}));

// PUT /provider/portfolios/:id — field kosong mempertahankan nilai lama (seperti PHP)
router.put('/provider/portfolios/:id', auth, uploadLimiter, portfolioUpload, wrap(async (req, res) => {
  try {
    const portfolioId = idParam(req);
    const old = await findOwned('provider_portfolios', portfolioId, req.user.id, 'Portofolio tidak ditemukan.');
    const d = await validatePortfolio(req, req.user.id);
    await query(
      `UPDATE provider_portfolios SET title = $2, description = COALESCE($3, description), service_id = COALESCE($4, service_id),
              media_path = COALESCE($5, media_path), is_published = COALESCE($6, is_published), updated_at = NOW()
        WHERE id = $1`,
      [portfolioId, d.title, d.description, d.service_id, d.media_path, d.is_published]
    );
    // Hapus berkas unggahan lama bila diganti file baru
    if (req.file && old.media_path?.startsWith('/uploads/portfolios/')) removeFile(path.join(PORTFOLIO_DIR, path.basename(old.media_path)));
    return ok(res, await portfolioWithService(portfolioId), 'Portofolio berhasil diperbarui.');
  } catch (err) {
    removeFile(req.file?.path);
    throw err;
  }
}));

// DELETE /provider/portfolios/:id
router.delete('/provider/portfolios/:id', auth, wrap(async (req, res) => {
  const { rows } = await query('DELETE FROM provider_portfolios WHERE id = $1 AND provider_id = $2 RETURNING media_path', [idParam(req), req.user.id]);
  if (!rows[0]) throw new HttpError(404, 'Portofolio tidak ditemukan.');
  if (rows[0].media_path?.startsWith('/uploads/portfolios/')) removeFile(path.join(PORTFOLIO_DIR, path.basename(rows[0].media_path)));
  return res.json({ success: true, message: 'Karya portofolio berhasil dihapus.' });
}));

export default router;
