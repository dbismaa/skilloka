// REST API sisi PEMBELI: buku alamat, permintaan layanan (inquiry), penawaran, pesanan (booking),
// perubahan biaya, ulasan, komplain, dan berkas bukti (privat).
import { Router } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { STORAGE_DIR, ensureLocalFile } from '../storage.js';
import { query, pool } from '../db.js';
import { encrypt, safeDecrypt } from '../utils/crypto.js';
import { ok, fail, wrap, idParam, num, HttpError } from '../utils/http.js';
import { requireAuth } from '../middleware/auth.js';
import { inquiryLimiter, uploadLimiter } from '../middleware/security.js';
import { imageUpload, removeFile } from '../utils/upload.js';
import { checkProviderSlot } from '../utils/schedule.js';

const router = Router();
const PRIVATE_DIR = path.resolve(STORAGE_DIR, 'private');
const DISPUTE_MEDIA_DIR = path.join(PRIVATE_DIR, 'dispute-media'); // bukti komplain: TIDAK publik
const MAX_DISPUTE_FILES = 4;
const disputeUpload = imageUpload(DISPUTE_MEDIA_DIR, { field: 'files', max: MAX_DISPUTE_FILES });

// =====================================================================
// Validasi sederhana (setara aturan $request->validate Laravel)
// =====================================================================
const has = (body, k) => body[k] !== undefined;
const isStr = (v) => typeof v === 'string';
const isNumeric = (v) => (typeof v === 'number' && Number.isFinite(v)) || (isStr(v) && v.trim() !== '' && Number.isFinite(Number(v)));
const BOOL_VALUES = [true, false, 0, 1, '0', '1'];
const toBool = (v) => v === true || v === 1 || v === '1';
const isDate = (v) => isStr(v) && !Number.isNaN(Date.parse(v.replace(' ', 'T')));

function validationError(errors) {
  const first = Object.values(errors)[0][0];
  return new HttpError(422, first, errors);
}

function addErr(errors, field, msg) {
  (errors[field] ||= []).push(msg);
}

function checkString(errors, body, field, label, { required = false, max, min, nullable = false } = {}) {
  const v = body[field];
  if (v === undefined || v === null || (isStr(v) && v.trim() === '')) {
    if (required) addErr(errors, field, `${label} wajib diisi.`);
    else if (v !== undefined && v !== null && !nullable && v.trim() === '') addErr(errors, field, `${label} tidak boleh kosong.`);
    return;
  }
  if (!isStr(v)) return addErr(errors, field, `${label} harus berupa teks.`);
  if (max && v.length > max) addErr(errors, field, `${label} maksimal ${max} karakter.`);
  if (min && v.length < min) addErr(errors, field, `${label} minimal ${min} karakter.`);
}

// =====================================================================
// Serialisasi baris database -> JSON (nama field asli Laravel, nilai terdekripsi)
// =====================================================================
const sArea = (a) =>
  a && {
    id: Number(a.id),
    parent_id: a.parent_id === null ? null : Number(a.parent_id),
    area_type: a.area_type,
    area_code: a.area_code,
    name: a.name,
    center_latitude: num(a.center_latitude),
    center_longitude: num(a.center_longitude),
    is_active: a.is_active,
  };

// Alamat: 4 kolom sensitif didekripsi, kolom *_enc tidak pernah dikirim ke klien
const sAddress = (a, area) => {
  if (!a) return null;
  const out = {
    id: Number(a.id),
    user_id: Number(a.user_id),
    area_id: Number(a.area_id),
    label: a.label,
    recipient_name: safeDecrypt(a.recipient_name_enc),
    recipient_phone: safeDecrypt(a.recipient_phone_enc),
    full_address: safeDecrypt(a.full_address_enc),
    latitude: num(a.latitude),
    longitude: num(a.longitude),
    osm_type: a.osm_type,
    osm_id: a.osm_id === null ? null : Number(a.osm_id),
    access_notes: safeDecrypt(a.access_notes_enc),
    is_default: a.is_default,
    deleted_at: a.deleted_at,
    created_at: a.created_at,
    updated_at: a.updated_at,
  };
  if (area !== undefined) out.area = sArea(area);
  return out;
};

// Pengguna (tanpa password / hash). Nomor HP hanya disertakan bila withPhone (data milik sendiri).
const sUser = (u, withPhone = false) => {
  if (!u) return null;
  const out = {
    id: Number(u.id),
    full_name: u.full_name,
    email: u.email,
    photo_path: u.photo_path,
    phone_verified_at: u.phone_verified_at,
    account_status: u.account_status,
    last_login_at: u.last_login_at,
    created_at: u.created_at,
    updated_at: u.updated_at,
    deleted_at: u.deleted_at,
  };
  if (withPhone) out.phone = safeDecrypt(u.phone_enc);
  return out;
};

const sProvider = (p) =>
  p && {
    user_id: Number(p.user_id),
    display_name: p.display_name,
    bio: p.bio,
    photo_path: p.photo_path,
    time_zone: p.time_zone,
    base_area_id: Number(p.base_area_id),
    approximate_latitude: num(p.approximate_latitude),
    approximate_longitude: num(p.approximate_longitude),
    service_radius_km: num(p.service_radius_km),
    workshop_address: p.workshop_address,
    workshop_latitude: num(p.workshop_latitude),
    workshop_longitude: num(p.workshop_longitude),
    experience_years: p.experience_years,
    onboarding_status: p.onboarding_status,
    is_available: p.is_available,
    approved_at: p.approved_at,
    approved_by: p.approved_by === null ? null : Number(p.approved_by),
    created_at: p.created_at,
    updated_at: p.updated_at,
  };

const sService = (s) =>
  s && {
    id: Number(s.id),
    provider_id: Number(s.provider_id),
    category_id: Number(s.category_id),
    title: s.title,
    slug: s.slug,
    description: s.description,
    service_mode: s.service_mode,
    price_type: s.price_type,
    base_price: num(s.base_price),
    estimated_duration_minutes: s.estimated_duration_minutes,
    listing_status: s.listing_status,
    published_at: s.published_at,
    created_at: s.created_at,
    updated_at: s.updated_at,
  };

const sInquiry = (i) => ({
  id: Number(i.id),
  service_id: Number(i.service_id),
  buyer_id: Number(i.buyer_id),
  provider_id: Number(i.provider_id),
  conversation_id: Number(i.conversation_id),
  address_id: i.address_id === null ? null : Number(i.address_id),
  brief: safeDecrypt(i.brief_enc),
  desired_start_at: i.desired_start_at,
  desired_end_at: i.desired_end_at,
  inquiry_status: i.inquiry_status,
  created_at: i.created_at,
  updated_at: i.updated_at,
});

const sOffer = (o) => ({
  id: Number(o.id),
  inquiry_id: Number(o.inquiry_id),
  provider_id: Number(o.provider_id),
  version_no: o.version_no,
  scope_description: o.scope_description,
  planned_start_at: o.planned_start_at,
  planned_end_at: o.planned_end_at,
  subtotal_amount: num(o.subtotal_amount),
  total_amount: num(o.total_amount),
  valid_until: o.valid_until,
  offer_status: o.offer_status,
  sent_at: o.sent_at,
  responded_at: o.responded_at,
  created_at: o.created_at,
});

const sOfferItem = (it) => ({
  id: Number(it.id),
  offer_id: Number(it.offer_id),
  item_type: it.item_type,
  label: it.label,
  quantity: num(it.quantity),
  unit_price: num(it.unit_price),
  line_total: num(it.line_total),
});

const sBooking = (b) => ({
  id: Number(b.id),
  booking_code: b.booking_code,
  inquiry_id: Number(b.inquiry_id),
  accepted_offer_id: Number(b.accepted_offer_id),
  service_id: Number(b.service_id),
  buyer_id: Number(b.buyer_id),
  provider_id: Number(b.provider_id),
  service_mode_snapshot: b.service_mode_snapshot,
  address_id: b.address_id === null ? null : Number(b.address_id),
  scope_snapshot: b.scope_snapshot,
  service_title_snapshot: b.service_title_snapshot,
  provider_name_snapshot: b.provider_name_snapshot,
  address_snapshot: safeDecrypt(b.address_snapshot_enc),
  destination_latitude: num(b.destination_latitude),
  destination_longitude: num(b.destination_longitude),
  time_zone: b.time_zone,
  scheduled_start_at: b.scheduled_start_at,
  scheduled_end_at: b.scheduled_end_at,
  agreed_amount: num(b.agreed_amount),
  current_amount: num(b.current_amount),
  payment_arrangement: b.payment_arrangement,
  booking_status: b.booking_status,
  completed_at: b.completed_at,
  cancelled_at: b.cancelled_at,
  cancellation_reason: b.cancellation_reason,
  created_at: b.created_at,
  updated_at: b.updated_at,
});

const sBookingItem = (it) => ({
  id: Number(it.id),
  booking_id: Number(it.booking_id),
  offer_item_id: it.offer_item_id === null ? null : Number(it.offer_item_id),
  item_type: it.item_type,
  label: it.label,
  quantity: num(it.quantity),
  unit_price: num(it.unit_price),
  line_total: num(it.line_total),
});

const sStatusLog = (l) => ({
  id: Number(l.id),
  booking_id: Number(l.booking_id),
  actor_id: l.actor_id === null ? null : Number(l.actor_id),
  from_status: l.from_status,
  to_status: l.to_status,
  note: l.note,
  created_at: l.created_at,
});

// Media bukti kerja: file_url menunjuk ke endpoint privat (bukan path fisik di server)
const sMedia = (m) => ({
  id: Number(m.id),
  booking_id: Number(m.booking_id),
  uploaded_by: Number(m.uploaded_by),
  media_role: m.media_role,
  file_url: `/api/v1/bookings/${m.booking_id}/media/${m.id}`,
  caption: m.caption,
  created_at: m.created_at,
});

const sChangeRequest = (c) => ({
  id: Number(c.id),
  booking_id: Number(c.booking_id),
  provider_id: Number(c.provider_id),
  change_type: c.change_type,
  reason: c.reason,
  extra_total: num(c.extra_total),
  change_status: c.change_status,
  requested_at: c.requested_at,
  responded_at: c.responded_at,
  responded_by: c.responded_by === null ? null : Number(c.responded_by),
});

const sChangeItem = (it) => ({
  id: Number(it.id),
  change_request_id: Number(it.change_request_id),
  label: it.label,
  quantity: num(it.quantity),
  unit_price: num(it.unit_price),
  line_total: num(it.line_total),
});

const sReview = (r) =>
  r && {
    id: Number(r.id),
    booking_id: Number(r.booking_id),
    service_id: Number(r.service_id),
    buyer_id: Number(r.buyer_id),
    provider_id: Number(r.provider_id),
    rating: r.rating,
    comment: r.comment,
    review_status: r.review_status,
    created_at: r.created_at,
  };

// Sengketa: kronologi (description) didekripsi
const sDispute = (d) =>
  d && {
    id: Number(d.id),
    booking_id: Number(d.booking_id),
    opened_by: Number(d.opened_by),
    dispute_category: d.dispute_category,
    description: safeDecrypt(d.description_enc),
    dispute_status: d.dispute_status,
    booking_status_before: d.booking_status_before,
    admin_id: d.admin_id === null ? null : Number(d.admin_id),
    resolution_note: d.resolution_note,
    opened_at: d.opened_at,
    resolved_at: d.resolved_at,
  };

const sDisputeMedia = (m) => ({
  id: Number(m.id),
  dispute_id: Number(m.dispute_id),
  file_url: `/api/v1/disputes/${m.dispute_id}/media/${m.id}`,
  caption: m.caption,
  created_at: m.created_at,
});

// =====================================================================
// Pemuat relasi (setara eager loading ->with([...]))
// Nama tabel/kolom di bawah adalah konstanta kode, bukan input pengguna.
// =====================================================================
async function rowsIn(table, col, ids, order = 'id ASC', db = pool) {
  const uniq = [...new Set(ids.filter((v) => v !== null && v !== undefined).map(String))];
  if (!uniq.length) return [];
  const { rows } = await db.query(`SELECT * FROM ${table} WHERE ${col} = ANY($1::bigint[]) ORDER BY ${order}`, [uniq]);
  return rows;
}

const indexBy = (rows, key) => new Map(rows.map((r) => [String(r[key]), r]));
const groupBy = (rows, key) => {
  const m = new Map();
  for (const r of rows) {
    const k = String(r[key]);
    if (!m.has(k)) m.set(k, []);
    m.get(k).push(r);
  }
  return m;
};

/** Profil mitra (+ base_area bila diminta) untuk sekumpulan user_id. */
async function loadProviders(ids, withBaseArea, db = pool) {
  const rows = await rowsIn('provider_profiles', 'user_id', ids, 'user_id ASC', db);
  const areas = withBaseArea ? indexBy(await rowsIn('areas', 'id', rows.map((p) => p.base_area_id), 'id ASC', db), 'id') : null;
  const map = new Map();
  for (const p of rows) {
    const out = sProvider(p);
    if (withBaseArea) out.base_area = sArea(areas.get(String(p.base_area_id))) || null;
    map.set(String(p.user_id), out);
  }
  return map;
}

async function loadServices(ids, db = pool) {
  const rows = await rowsIn('services', 'id', ids, 'id ASC', db);
  return new Map(rows.map((s) => [String(s.id), sService(s)]));
}

/** Penawaran beserta item (opsional) per inquiry. */
async function loadOffersByInquiry(inquiryIds, withItems, db = pool) {
  const offers = await rowsIn('offers', 'inquiry_id', inquiryIds, 'id ASC', db);
  const items = withItems ? groupBy(await rowsIn('offer_items', 'offer_id', offers.map((o) => o.id), 'id ASC', db), 'offer_id') : null;
  const map = new Map();
  for (const o of offers) {
    const out = sOffer(o);
    if (withItems) out.items = (items.get(String(o.id)) || []).map(sOfferItem);
    const k = String(o.inquiry_id);
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(out);
  }
  return map;
}

/**
 * Lengkapi daftar booking dengan relasi. `rel` berisi nama relasi:
 * service, provider, provider.base_area, review, items, status_logs, status_logs.actor,
 * media, change_requests (beserta items), dispute (beserta admin).
 */
async function hydrateBookings(rows, rel, db = pool) {
  const ids = rows.map((b) => b.id);
  const want = (r) => rel.includes(r);
  const [services, providers, reviews, items, logs, media, changes, disputes] = await Promise.all([
    want('service') ? loadServices(rows.map((b) => b.service_id), db) : null,
    want('provider') || want('provider.base_area')
      ? loadProviders(rows.map((b) => b.provider_id), want('provider.base_area'), db)
      : null,
    want('review') ? rowsIn('reviews', 'booking_id', ids, 'id ASC', db).then((r) => indexBy(r, 'booking_id')) : null,
    want('items') ? rowsIn('booking_items', 'booking_id', ids, 'id ASC', db).then((r) => groupBy(r, 'booking_id')) : null,
    want('status_logs') || want('status_logs.actor')
      ? rowsIn('booking_status_logs', 'booking_id', ids, 'created_at ASC, id ASC', db)
      : null,
    want('media') ? rowsIn('booking_media', 'booking_id', ids, 'id ASC', db).then((r) => groupBy(r, 'booking_id')) : null,
    // Pengajuan terbaru di urutan pertama (frontend membaca change_requests[0])
    want('change_requests') ? rowsIn('booking_change_requests', 'booking_id', ids, 'id DESC', db) : null,
    want('dispute') ? rowsIn('disputes', 'booking_id', ids, 'id ASC', db) : null,
  ]);

  let actors = null;
  if (logs && want('status_logs.actor')) {
    actors = indexBy(await rowsIn('users', 'id', logs.map((l) => l.actor_id), 'id ASC', db), 'id');
  }
  const logsBy = logs ? groupBy(logs, 'booking_id') : null;

  let changesBy = null;
  if (changes) {
    const cItems = groupBy(await rowsIn('booking_change_request_items', 'change_request_id', changes.map((c) => c.id), 'id ASC', db), 'change_request_id');
    changesBy = groupBy(
      changes.map((c) => ({ ...sChangeRequest(c), items: (cItems.get(String(c.id)) || []).map(sChangeItem) })),
      'booking_id'
    );
  }

  let disputesBy = null;
  if (disputes) {
    const admins = indexBy(await rowsIn('users', 'id', disputes.map((d) => d.admin_id), 'id ASC', db), 'id');
    const dMedia = groupBy(await rowsIn('dispute_media', 'dispute_id', disputes.map((d) => d.id), 'id ASC', db), 'dispute_id');
    disputesBy = new Map(
      disputes.map((d) => [
        String(d.booking_id),
        {
          ...sDispute(d),
          admin: admins.get(String(d.admin_id)) ? { id: Number(d.admin_id), full_name: admins.get(String(d.admin_id)).full_name } : null,
          media: (dMedia.get(String(d.id)) || []).map(sDisputeMedia),
        },
      ])
    );
  }

  return rows.map((b) => {
    const out = sBooking(b);
    const k = String(b.id);
    if (services) out.service = services.get(String(b.service_id)) || null;
    if (providers) out.provider = providers.get(String(b.provider_id)) || null;
    if (items) out.items = (items.get(k) || []).map(sBookingItem);
    if (logsBy) {
      out.status_logs = (logsBy.get(k) || []).map((l) => {
        const s = sStatusLog(l);
        const actor = actors ? actors.get(String(l.actor_id)) : null;
        if (actors) s.actor = actor ? { id: Number(actor.id), full_name: actor.full_name } : null;
        return s;
      });
    }
    if (media) out.media = (media.get(k) || []).map(sMedia);
    if (changesBy) out.change_requests = changesBy.get(k) || [];
    if (reviews) out.review = sReview(reviews.get(k)) || null;
    if (disputesBy) out.dispute = disputesBy.get(k) || null;
    return out;
  });
}

/** Lengkapi daftar inquiry dengan relasi: service, provider, provider.base_area, address, offers, offers.items, booking. */
async function hydrateInquiries(rows, rel, db = pool) {
  const want = (r) => rel.includes(r);
  const ids = rows.map((i) => i.id);
  const [services, providers, offers, bookings, addresses] = await Promise.all([
    want('service') ? loadServices(rows.map((i) => i.service_id), db) : null,
    want('provider') || want('provider.base_area')
      ? loadProviders(rows.map((i) => i.provider_id), want('provider.base_area'), db)
      : null,
    want('offers') || want('offers.items') ? loadOffersByInquiry(ids, want('offers.items'), db) : null,
    want('booking') ? rowsIn('bookings', 'inquiry_id', ids, 'id ASC', db).then((r) => indexBy(r, 'inquiry_id')) : null,
    want('address') ? rowsIn('user_addresses', 'id', rows.map((i) => i.address_id), 'id ASC', db) : null,
  ]);
  // Alamat yang sudah dihapus (soft delete) tidak ikut dimuat, seperti Eloquent SoftDeletes
  const addrMap = addresses ? indexBy(addresses.filter((a) => !a.deleted_at), 'id') : null;

  return rows.map((i) => {
    const out = sInquiry(i);
    if (services) out.service = services.get(String(i.service_id)) || null;
    if (providers) out.provider = providers.get(String(i.provider_id)) || null;
    if (addrMap) out.address = sAddress(addrMap.get(String(i.address_id))) || null;
    if (offers) out.offers = offers.get(String(i.id)) || [];
    if (bookings) {
      const b = bookings.get(String(i.id));
      out.booking = b ? sBooking(b) : null;
    }
    return out;
  });
}

/** Ambil alamat milik pembeli (belum dihapus) beserta area. */
async function findAddress(userId, id, db = pool) {
  const { rows } = await db.query(
    'SELECT * FROM user_addresses WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL',
    [id, userId]
  );
  return rows[0] || null;
}

async function addressWithArea(row, db = pool) {
  const { rows } = await db.query('SELECT * FROM areas WHERE id = $1', [row.area_id]);
  return sAddress(row, rows[0] || null);
}

/** Booking milik pembeli, 404 bila tidak ada / bukan miliknya. */
async function findBuyerBooking(userId, id, db = pool, lock = false) {
  const { rows } = await db.query(
    `SELECT * FROM bookings WHERE id = $1 AND buyer_id = $2${lock ? ' FOR UPDATE' : ''}`,
    [id, userId]
  );
  if (!rows[0]) throw new HttpError(404, 'Pesanan tidak ditemukan.');
  return rows[0];
}

async function notify(db, userId, eventType, title, message, relatedType, relatedId) {
  await db.query(
    `INSERT INTO notifications (user_id, event_type, title, message, related_type, related_id)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [userId, eventType, title, message, relatedType, relatedId]
  );
}

/** Menjalankan fungsi di dalam satu transaksi database. */
async function inTransaction(fn) {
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

// Format angka rupiah seperti number_format($x, 0, ',', '.') di PHP
const rupiah = (v) => Math.round(Number(v) || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');

// =====================================================================
// BUKU ALAMAT
// =====================================================================

// GET /me/addresses — alamat default di urutan pertama
router.get('/me/addresses', requireAuth, wrap(async (req, res) => {
  const { rows } = await query(
    `SELECT * FROM user_addresses WHERE user_id = $1 AND deleted_at IS NULL
      ORDER BY is_default DESC, id ASC`,
    [req.user.id]
  );
  const areas = indexBy(await rowsIn('areas', 'id', rows.map((a) => a.area_id)), 'id');
  ok(res, rows.map((a) => sAddress(a, areas.get(String(a.area_id)) || null)));
}));

async function areaExists(id) {
  if (!isNumeric(id) || !Number.isInteger(Number(id))) return false;
  const { rowCount } = await query('SELECT 1 FROM areas WHERE id = $1', [Number(id)]);
  return rowCount > 0;
}

/** Validasi field alamat. partial = true untuk PATCH (aturan "sometimes"). */
async function validateAddress(body, partial) {
  const errors = {};
  const req = !partial;
  const need = (f) => req || has(body, f);
  if (need('label')) checkString(errors, body, 'label', 'Label alamat', { required: true, max: 80 });
  if (need('recipient_name')) checkString(errors, body, 'recipient_name', 'Nama penerima', { required: true, max: 120 });
  if (need('recipient_phone')) checkString(errors, body, 'recipient_phone', 'Nomor telepon penerima', { required: true, max: 25 });
  if (need('full_address')) checkString(errors, body, 'full_address', 'Alamat lengkap', { required: true });
  if (has(body, 'access_notes')) checkString(errors, body, 'access_notes', 'Catatan akses', { nullable: true });
  if (need('area_id')) {
    if (body.area_id === undefined || body.area_id === null || body.area_id === '') addErr(errors, 'area_id', 'Wilayah wajib dipilih.');
    else if (!(await areaExists(body.area_id))) addErr(errors, 'area_id', 'Wilayah yang dipilih tidak valid.');
  }
  for (const [f, label] of [['latitude', 'Latitude'], ['longitude', 'Longitude']]) {
    if (!need(f)) continue;
    if (body[f] === undefined || body[f] === null || body[f] === '') addErr(errors, f, `${label} wajib diisi.`);
    else if (!isNumeric(body[f])) addErr(errors, f, `${label} harus berupa angka.`);
  }
  if (has(body, 'is_default') && !BOOL_VALUES.includes(body.is_default)) addErr(errors, 'is_default', 'Nilai alamat utama tidak valid.');
  if (Object.keys(errors).length) throw validationError(errors);
}

const trimOrNull = (v) => (v === undefined || v === null || String(v).trim() === '' ? null : String(v).trim());

// POST /me/addresses
router.post('/me/addresses', requireAuth, wrap(async (req, res) => {
  const b = req.body || {};
  await validateAddress(b, false);
  const isDefault = has(b, 'is_default') ? toBool(b.is_default) : false;

  const row = await inTransaction(async (c) => {
    if (isDefault) await c.query('UPDATE user_addresses SET is_default = FALSE, updated_at = NOW() WHERE user_id = $1', [req.user.id]);
    const { rows } = await c.query(
      `INSERT INTO user_addresses
         (user_id, area_id, label, recipient_name_enc, recipient_phone_enc, full_address_enc,
          access_notes_enc, latitude, longitude, is_default)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING *`,
      [
        req.user.id, Number(b.area_id), b.label.trim(),
        encrypt(b.recipient_name.trim()), encrypt(b.recipient_phone.trim()), encrypt(b.full_address.trim()),
        encrypt(trimOrNull(b.access_notes)), Number(b.latitude), Number(b.longitude), isDefault,
      ]
    );
    return rows[0];
  });
  ok(res, await addressWithArea(row), undefined, 201);
}));

// PATCH /me/addresses/:id — hanya field yang dikirim yang diubah
router.patch('/me/addresses/:id', requireAuth, wrap(async (req, res) => {
  const id = idParam(req);
  const existing = await findAddress(req.user.id, id);
  if (!existing) throw new HttpError(404, 'Alamat tidak ditemukan.');
  const b = req.body || {};
  await validateAddress(b, true);

  // Kolom yang boleh diubah -> nilai yang disimpan (dienkripsi untuk kolom sensitif)
  const map = {
    label: () => ['label', b.label.trim()],
    recipient_name: () => ['recipient_name_enc', encrypt(b.recipient_name.trim())],
    recipient_phone: () => ['recipient_phone_enc', encrypt(b.recipient_phone.trim())],
    area_id: () => ['area_id', Number(b.area_id)],
    full_address: () => ['full_address_enc', encrypt(b.full_address.trim())],
    access_notes: () => ['access_notes_enc', encrypt(trimOrNull(b.access_notes))],
    latitude: () => ['latitude', Number(b.latitude)],
    longitude: () => ['longitude', Number(b.longitude)],
    is_default: () => ['is_default', toBool(b.is_default)],
  };
  const sets = [];
  const params = [];
  for (const [field, fn] of Object.entries(map)) {
    if (!has(b, field)) continue;
    const [col, val] = fn();
    params.push(val);
    sets.push(`${col} = $${params.length}`);
  }

  const row = await inTransaction(async (c) => {
    if (has(b, 'is_default') && toBool(b.is_default)) {
      await c.query(
        'UPDATE user_addresses SET is_default = FALSE, updated_at = NOW() WHERE user_id = $1 AND id <> $2',
        [req.user.id, id]
      );
    }
    if (!sets.length) return existing;
    params.push(id, req.user.id);
    const { rows } = await c.query(
      `UPDATE user_addresses SET ${sets.join(', ')}, updated_at = NOW()
        WHERE id = $${params.length - 1} AND user_id = $${params.length} RETURNING *`,
      params
    );
    return rows[0];
  });
  ok(res, await addressWithArea(row));
}));

// DELETE /me/addresses/:id — soft delete, ditolak bila dipakai pesanan aktif
router.delete('/me/addresses/:id', requireAuth, wrap(async (req, res) => {
  const id = idParam(req);
  const existing = await findAddress(req.user.id, id);
  if (!existing) throw new HttpError(404, 'Alamat tidak ditemukan.');

  const { rows } = await query(
    `SELECT COUNT(*)::int AS n FROM bookings
      WHERE address_id = $1 AND booking_status IN ('confirmed', 'on_the_way', 'in_progress')`,
    [id]
  );
  if (rows[0].n > 0) {
    return fail(res, 422, 'Alamat tidak dapat dihapus karena masih digunakan dalam pesanan aktif.');
  }
  await query('UPDATE user_addresses SET deleted_at = NOW(), is_default = FALSE, updated_at = NOW() WHERE id = $1', [id]);
  res.json({ success: true, message: 'Alamat berhasil dihapus.' });
}));

// =====================================================================
// PERMINTAAN LAYANAN (INQUIRY)
// =====================================================================

// GET /inquiries
router.get('/inquiries', requireAuth, wrap(async (req, res) => {
  const { rows } = await query('SELECT * FROM service_inquiries WHERE buyer_id = $1 ORDER BY id DESC', [req.user.id]);
  ok(res, await hydrateInquiries(rows, ['service', 'provider', 'offers', 'booking']));
}));

// POST /inquiries — membuat/memakai percakapan, inquiry, dan pesan pertama (terenkripsi)
router.post('/inquiries', requireAuth, inquiryLimiter, wrap(async (req, res) => {
  const b = req.body || {};
  const errors = {};
  if (b.service_id === undefined || b.service_id === null || b.service_id === '') addErr(errors, 'service_id', 'Layanan wajib dipilih.');
  else if (!isNumeric(b.service_id)) addErr(errors, 'service_id', 'Layanan yang dipilih tidak valid.');
  checkString(errors, b, 'brief', 'Deskripsi kebutuhan', { required: true, min: 10 });
  for (const f of ['desired_start_at', 'desired_end_at']) {
    if (b[f] !== undefined && b[f] !== null && b[f] !== '' && !isDate(b[f])) addErr(errors, f, 'Format tanggal tidak valid.');
  }
  if (b.address_id !== undefined && b.address_id !== null && b.address_id !== '' && !isNumeric(b.address_id)) {
    addErr(errors, 'address_id', 'Alamat yang dipilih tidak valid.');
  }

  let service = null;
  if (!errors.service_id) {
    // Hanya layanan yang tayang di katalog (terbit + mitra disetujui) yang bisa dipesan
    const { rows } = await query(
      `SELECT s.*, pp.is_available FROM services s JOIN provider_profiles pp ON pp.user_id = s.provider_id
        WHERE s.id = $1 AND s.listing_status = 'published' AND pp.onboarding_status = 'approved'`,
      [Number(b.service_id)]
    );
    service = rows[0];
    if (!service) addErr(errors, 'service_id', 'Layanan ini sedang tidak tersedia untuk dipesan.');
    else if (String(service.provider_id) === String(req.user.id)) addErr(errors, 'service_id', 'Anda tidak dapat memesan layanan milik sendiri.');
    else if (!service.is_available) addErr(errors, 'service_id', 'Mitra sedang tidak menerima pesanan baru.');
  }

  // Jadwal yang diinginkan: tidak boleh sudah lewat, dan harus di hari/jam kerja mitra (bukan tanggal libur)
  const startOk = isDate(b.desired_start_at);
  const endOk = isDate(b.desired_end_at);
  if (startOk && Date.parse(b.desired_start_at) < Date.now() - 5 * 60 * 1000) {
    addErr(errors, 'desired_start_at', 'Waktu yang diinginkan sudah lewat.');
  }
  if (startOk && endOk && Date.parse(b.desired_end_at) <= Date.parse(b.desired_start_at)) {
    addErr(errors, 'desired_end_at', 'Waktu selesai harus setelah waktu mulai.');
  }
  if (service && startOk && !errors.desired_start_at && !errors.desired_end_at) {
    const reason = await checkProviderSlot(pool, service.provider_id, b.desired_start_at, endOk ? b.desired_end_at : null, { bookings: false, overlapOnly: true });
    if (reason) addErr(errors, 'desired_start_at', reason);
  }
  // Alamat harus milik pembeli sendiri
  const addressId = b.address_id === undefined || b.address_id === null || b.address_id === '' ? null : Number(b.address_id);
  if (addressId && !errors.address_id && !(await findAddress(req.user.id, addressId))) {
    addErr(errors, 'address_id', 'Alamat yang dipilih tidak valid.');
  }
  if (Object.keys(errors).length) throw validationError(errors);

  const brief = b.brief.trim();
  const dateOrNull = (v) => (v === undefined || v === null || v === '' ? null : v);

  const inquiry = await inTransaction(async (c) => {
    // firstOrCreate percakapan (unik per layanan + pembeli + mitra)
    const conv = await c.query(
      `INSERT INTO conversations (service_id, buyer_id, provider_id, conversation_status, last_message_at)
       VALUES ($1, $2, $3, 'active', NOW())
       ON CONFLICT (service_id, buyer_id, provider_id) DO UPDATE SET last_message_at = NOW()
       RETURNING id`,
      [service.id, req.user.id, service.provider_id]
    );
    const conversationId = conv.rows[0].id;

    const { rows } = await c.query(
      `INSERT INTO service_inquiries
         (service_id, buyer_id, provider_id, conversation_id, address_id, brief_enc,
          desired_start_at, desired_end_at, inquiry_status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'open') RETURNING *`,
      [
        service.id, req.user.id, service.provider_id, conversationId, addressId, encrypt(brief),
        dateOrNull(b.desired_start_at), dateOrNull(b.desired_end_at),
      ]
    );

    await c.query(
      `INSERT INTO messages (conversation_id, sender_id, message_type, body_enc) VALUES ($1, $2, 'text', $3)`,
      [conversationId, req.user.id, encrypt(brief)]
    );
    await c.query('UPDATE conversations SET last_message_at = NOW() WHERE id = $1', [conversationId]);
    await notify(
      c, service.provider_id, 'inquiry.created', 'Permintaan Layanan Baru',
      `${req.user.full_name} mengirim permintaan untuk layanan "${service.title}". Tinjau dan kirim penawaran.`,
      'inquiry', rows[0].id
    );
    return rows[0];
  });

  const [data] = await hydrateInquiries([inquiry], ['service', 'provider']);
  ok(res, data, 'Permintaan layanan terkirim ke mitra.', 201);
}));

// POST /inquiries/:id/close — pelanggan menutup permintaan yang belum menjadi pesanan
router.post('/inquiries/:id/close', requireAuth, wrap(async (req, res) => {
  const id = idParam(req);
  const closed = await inTransaction(async (c) => {
    const { rows } = await c.query('SELECT * FROM service_inquiries WHERE id = $1 AND buyer_id = $2 FOR UPDATE', [id, req.user.id]);
    const inquiry = rows[0];
    if (!inquiry) throw new HttpError(404, 'Permintaan layanan tidak ditemukan.');
    if (!['open', 'quoted'].includes(inquiry.inquiry_status)) {
      throw new HttpError(422, 'Permintaan ini sudah diproses dan tidak dapat ditutup.');
    }
    await c.query(`UPDATE offers SET offer_status = 'declined', responded_at = NOW() WHERE inquiry_id = $1 AND offer_status = 'sent'`, [id]);
    const upd = await c.query(
      `UPDATE service_inquiries SET inquiry_status = 'closed', updated_at = NOW() WHERE id = $1 RETURNING *`,
      [id]
    );
    await notify(
      c, inquiry.provider_id, 'inquiry.closed', 'Permintaan Ditutup Pelanggan',
      `Pelanggan menutup permintaan layanan #${id}. Tidak perlu mengirim penawaran lagi.`, 'inquiry', id
    );
    return upd.rows[0];
  });
  ok(res, sInquiry(closed), 'Permintaan layanan ditutup.');
}));

// GET /inquiries/:id
router.get('/inquiries/:id', requireAuth, wrap(async (req, res) => {
  const id = idParam(req);
  const { rows } = await query('SELECT * FROM service_inquiries WHERE id = $1 AND buyer_id = $2', [id, req.user.id]);
  if (!rows[0]) throw new HttpError(404, 'Permintaan layanan tidak ditemukan.');
  const [data] = await hydrateInquiries(rows, ['service', 'provider.base_area', 'address', 'offers.items', 'booking']);
  ok(res, data);
}));

// =====================================================================
// PENAWARAN (OFFER)
// =====================================================================

/** Penawaran yang ditujukan ke pembeli ini (via inquiry miliknya), 404 bila bukan. */
async function findBuyerOffer(userId, id, db = pool, lock = false) {
  const { rows } = await db.query(
    `SELECT o.* FROM offers o JOIN service_inquiries i ON i.id = o.inquiry_id
      WHERE o.id = $1 AND i.buyer_id = $2${lock ? ' FOR UPDATE OF o' : ''}`,
    [id, userId]
  );
  if (!rows[0]) throw new HttpError(404, 'Penawaran tidak ditemukan.');
  return rows[0];
}

// GET /offers/:id
router.get('/offers/:id', requireAuth, wrap(async (req, res) => {
  const offer = await findBuyerOffer(req.user.id, idParam(req));

  const [inqRes, items, providers, bookingRes] = await Promise.all([
    query('SELECT * FROM service_inquiries WHERE id = $1', [offer.inquiry_id]),
    rowsIn('offer_items', 'offer_id', [offer.id]),
    loadProviders([offer.provider_id], true),
    query('SELECT * FROM bookings WHERE accepted_offer_id = $1', [offer.id]),
  ]);
  const inqRow = inqRes.rows[0];
  const [services, buyerRes] = await Promise.all([
    loadServices([inqRow.service_id]),
    query('SELECT * FROM users WHERE id = $1', [inqRow.buyer_id]),
  ]);

  const data = sOffer(offer);
  data.is_expired = offer.offer_status === 'expired' || (offer.offer_status === 'sent' && new Date(offer.valid_until) < new Date());
  if (data.is_expired) data.offer_status = 'expired';
  data.inquiry = {
    ...sInquiry(inqRow),
    service: services.get(String(inqRow.service_id)) || null,
    buyer: sUser(buyerRes.rows[0], true), // data diri pembeli sendiri
  };
  data.provider = providers.get(String(offer.provider_id)) || null;
  data.items = items.map(sOfferItem);
  data.booking = bookingRes.rows[0] ? sBooking(bookingRes.rows[0]) : null;
  ok(res, data);
}));

// POST /offers/:id/accept — terima penawaran dan terbitkan booking (SPK) dalam SATU transaksi
router.post('/offers/:id/accept', requireAuth, wrap(async (req, res) => {
  const id = idParam(req);
  const buyerId = req.user.id;

  // Penawaran yang masa berlakunya habis ditandai kedaluwarsa (di luar transaksi agar tetap tersimpan) lalu ditolak
  const pre = await findBuyerOffer(buyerId, id);
  if (pre.offer_status === 'sent' && new Date(pre.valid_until) < new Date()) {
    await query(`UPDATE offers SET offer_status = 'expired' WHERE id = $1 AND offer_status = 'sent'`, [id]);
    return fail(res, 422, 'Masa berlaku penawaran ini sudah habis. Minta mitra mengirim penawaran baru.');
  }

  const booking = await inTransaction(async (c) => {
    const offer = await findBuyerOffer(buyerId, id, c, true);
    if (offer.offer_status === 'accepted') throw new HttpError(422, 'Penawaran ini sudah diterima sebelumnya.');
    if (offer.offer_status !== 'sent') throw new HttpError(422, 'Penawaran ini sudah tidak berlaku dan tidak dapat diterima.');
    if (new Date(offer.valid_until) < new Date()) throw new HttpError(422, 'Masa berlaku penawaran ini sudah habis.');

    // Kunci profil mitra: dua pelanggan tidak bisa mengambil slot waktu yang sama secara bersamaan
    await c.query('SELECT 1 FROM provider_profiles WHERE user_id = $1 FOR UPDATE', [offer.provider_id]);
    const clash = await checkProviderSlot(c, offer.provider_id, offer.planned_start_at, offer.planned_end_at, { weekly: false });
    if (clash) throw new HttpError(422, `${clash} Minta mitra mengirim penawaran dengan jadwal baru.`);

    const inquiry = (await c.query('SELECT * FROM service_inquiries WHERE id = $1 FOR UPDATE', [offer.inquiry_id])).rows[0];
    const existing = await c.query('SELECT 1 FROM bookings WHERE inquiry_id = $1', [inquiry.id]);
    if (existing.rowCount) throw new HttpError(422, 'Permintaan ini sudah memiliki pesanan aktif.');

    await c.query(`UPDATE offers SET offer_status = 'accepted', responded_at = NOW() WHERE id = $1`, [offer.id]);
    await c.query(
      `UPDATE offers SET offer_status = 'superseded' WHERE inquiry_id = $1 AND id <> $2 AND offer_status = 'sent'`,
      [inquiry.id, offer.id]
    );
    await c.query(`UPDATE service_inquiries SET inquiry_status = 'accepted', updated_at = NOW() WHERE id = $1`, [inquiry.id]);

    // Alamat tujuan: alamat pembeli (didekripsi lalu dienkripsi ulang sebagai snapshot) atau alamat bengkel mitra
    const address = inquiry.address_id
      ? (await c.query('SELECT * FROM user_addresses WHERE id = $1', [inquiry.address_id])).rows[0] || null
      : null;
    const service = (await c.query('SELECT * FROM services WHERE id = $1', [inquiry.service_id])).rows[0];
    const provider = (await c.query('SELECT * FROM provider_profiles WHERE user_id = $1', [offer.provider_id])).rows[0];

    // Kode booking: SKL-YYYYMM-<id berikutnya, 4 digit>; dikunci agar tidak bentrok saat bersamaan
    await c.query('SELECT pg_advisory_xact_lock(770001)');
    const codeRes = await c.query(
      `SELECT 'SKL-' || to_char(NOW() AT TIME ZONE 'Asia/Jakarta', 'YYYYMM') || '-' ||
              lpad((COALESCE(MAX(id), 0) + 1)::text, 4, '0') AS code FROM bookings`
    );

    const addressSnapshot = address ? safeDecrypt(address.full_address_enc) : provider.workshop_address;
    const { rows } = await c.query(
      `INSERT INTO bookings
         (booking_code, inquiry_id, accepted_offer_id, service_id, buyer_id, provider_id, service_mode_snapshot,
          address_id, scope_snapshot, service_title_snapshot, provider_name_snapshot, address_snapshot_enc,
          destination_latitude, destination_longitude, time_zone, scheduled_start_at, scheduled_end_at,
          agreed_amount, current_amount, payment_arrangement, booking_status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$18,'outside_platform','confirmed')
       RETURNING *`,
      [
        codeRes.rows[0].code, inquiry.id, offer.id, service.id, buyerId, provider.user_id, service.service_mode,
        address ? address.id : null, offer.scope_description, service.title, provider.display_name,
        encrypt(addressSnapshot),
        address ? address.latitude : provider.workshop_latitude,
        address ? address.longitude : provider.workshop_longitude,
        provider.time_zone || 'Asia/Jakarta', offer.planned_start_at, offer.planned_end_at, offer.total_amount,
      ]
    );
    const nb = rows[0];

    // Salin item penawaran menjadi item booking
    await c.query(
      `INSERT INTO booking_items (booking_id, offer_item_id, item_type, label, quantity, unit_price, line_total)
       SELECT $1, id, item_type, label, quantity, unit_price, line_total FROM offer_items WHERE offer_id = $2 ORDER BY id`,
      [nb.id, offer.id]
    );

    await c.query(
      `INSERT INTO booking_status_logs (booking_id, actor_id, from_status, to_status, note)
       VALUES ($1, $2, NULL, 'confirmed', $3)`,
      [nb.id, buyerId, 'Penawaran disetujui pelanggan. Surat Perintah Kerja diterbitkan secara otomatis.']
    );

    await notify(
      c, provider.user_id, 'offer.accepted', 'Penawaran Disetujui',
      `Pelanggan menyetujui penawaran Anda. Pesanan ${nb.booking_code} telah diterbitkan.`, 'booking', nb.id
    );

    const [full] = await hydrateBookings([nb], ['items', 'status_logs'], c);
    return full;
  });

  ok(res, booking, 'Penawaran berhasil disetujui.');
}));

// POST /offers/:id/decline
router.post('/offers/:id/decline', requireAuth, wrap(async (req, res) => {
  const offer = await findBuyerOffer(req.user.id, idParam(req));
  if (offer.offer_status === 'accepted') {
    return fail(res, 422, 'Penawaran yang sudah diterima tidak dapat ditolak.');
  }
  if (offer.offer_status !== 'sent') return fail(res, 422, 'Penawaran ini sudah tidak berlaku.');
  await inTransaction(async (c) => {
    await c.query(`UPDATE offers SET offer_status = 'declined', responded_at = NOW() WHERE id = $1`, [offer.id]);
    await notify(
      c, offer.provider_id, 'offer.declined', 'Penawaran Ditolak',
      `Pelanggan menolak penawaran versi ${offer.version_no} untuk permintaan #${offer.inquiry_id}. Anda dapat mengirim penawaran baru.`,
      'inquiry', offer.inquiry_id
    );
  });
  res.json({ success: true, message: 'Penawaran ditolak.' });
}));

// =====================================================================
// PESANAN (BOOKING)
// =====================================================================

// GET /bookings
router.get('/bookings', requireAuth, wrap(async (req, res) => {
  const { rows } = await query('SELECT * FROM bookings WHERE buyer_id = $1 ORDER BY id DESC', [req.user.id]);
  ok(res, await hydrateBookings(rows, ['service', 'provider.base_area', 'review']));
}));

// GET /bookings/:id
router.get('/bookings/:id', requireAuth, wrap(async (req, res) => {
  const row = await findBuyerBooking(req.user.id, idParam(req));
  const [data] = await hydrateBookings([row], [
    'service', 'provider.base_area', 'items', 'status_logs.actor', 'media', 'change_requests', 'review', 'dispute',
  ]);
  // Alamat tujuan milik pembeli sendiri (didekripsi), termasuk patokan lokasi / catatan akses
  if (row.address_id) {
    const { rows: addr } = await query('SELECT * FROM user_addresses WHERE id = $1 AND user_id = $2', [row.address_id, req.user.id]);
    data.address = addr[0] ? sAddress(addr[0]) : null;
  }
  ok(res, data);
}));

// GET /bookings/:id/media/:mediaId — berkas bukti pengerjaan (privat)
router.get('/bookings/:id/media/:mediaId', requireAuth, wrap(async (req, res) => {
  const bookingId = idParam(req);
  const mediaId = idParam(req, 'mediaId');
  const { rows } = await query('SELECT id, buyer_id, provider_id FROM bookings WHERE id = $1', [bookingId]);
  const booking = rows[0];
  if (!booking) throw new HttpError(404, 'Pesanan tidak ditemukan.');
  const m = await query('SELECT * FROM booking_media WHERE id = $1 AND booking_id = $2', [mediaId, bookingId]);
  const media = m.rows[0];
  if (!media) throw new HttpError(404, 'Berkas tidak ditemukan.');

  // Hanya peserta transaksi (pembeli/mitra) atau administrator
  const uid = String(req.user.id);
  const allowed = String(booking.buyer_id) === uid || String(booking.provider_id) === uid || req.user.roles.includes('admin');
  if (!allowed) {
    return fail(res, 403, 'Akses ditolak. Berkas bukti pengerjaan ini bersifat privat dan hanya dapat dibuka oleh peserta transaksi atau administrator.');
  }

  const p = String(media.file_private_path || '');
  // Data contoh (seed): URL eksternal atau path gambar publik -> redirect
  if (/^https?:\/\//i.test(p)) return res.redirect(p);
  if (p.startsWith('/') && !p.startsWith('//') && !p.includes('..') && !p.includes('\\')) return res.redirect(p);

  // Cegah path traversal: hasil resolve wajib tetap di dalam folder private
  const full = path.resolve(PRIVATE_DIR, p);
  const inPrivate = Boolean(p) && full.startsWith(PRIVATE_DIR + path.sep);
  if (!inPrivate || !(await ensureLocalFile(full)) || !fs.statSync(full).isFile()) {
    return fail(res, 404, 'Berkas bukti fisik tidak ditemukan pada penyimpanan privat.');
  }
  res.set('Cache-Control', 'private, no-store');
  res.sendFile(full);
}));

// POST /bookings/:id/accept-completion — pembeli mengonfirmasi pekerjaan selesai
router.post('/bookings/:id/accept-completion', requireAuth, wrap(async (req, res) => {
  const id = idParam(req);
  const buyerId = req.user.id;

  const updated = await inTransaction(async (c) => {
    const booking = await findBuyerBooking(buyerId, id, c, true);
    if (!['in_progress', 'awaiting_buyer_approval'].includes(booking.booking_status)) {
      throw new HttpError(422, 'Pesanan baru dapat dikonfirmasi selesai setelah pekerjaan dimulai.');
    }
    const { rows } = await c.query(
      `UPDATE bookings SET booking_status = 'completed', completed_at = NOW(), updated_at = NOW() WHERE id = $1 RETURNING *`,
      [booking.id]
    );
    await c.query(
      `INSERT INTO booking_status_logs (booking_id, actor_id, from_status, to_status, note)
       VALUES ($1, $2, $3, 'completed', $4)`,
      [booking.id, buyerId, booking.booking_status, 'Pelanggan telah mengonfirmasi bahwa pekerjaan selesai dengan baik.']
    );
    await notify(
      c, booking.provider_id, 'booking.completed', 'Pekerjaan Dikonfirmasi Selesai',
      `Pelanggan telah mengonfirmasi bahwa pekerjaan pada pesanan ${booking.booking_code} selesai dengan baik.`, 'booking', booking.id
    );
    return rows[0];
  });

  ok(res, sBooking(updated), 'Pekerjaan berhasil dikonfirmasi selesai.');
}));

// POST /bookings/:id/cancel — pembatalan oleh pelanggan, hanya sebelum mitra berangkat / mulai bekerja
router.post('/bookings/:id/cancel', requireAuth, wrap(async (req, res) => {
  const id = idParam(req);
  const buyerId = req.user.id;
  const b = req.body || {};
  const errors = {};
  checkString(errors, b, 'reason', 'Alasan pembatalan', { required: true, min: 10, max: 500 });
  if (Object.keys(errors).length) throw validationError(errors);
  const reason = b.reason.trim();

  const updated = await inTransaction(async (c) => {
    const booking = await findBuyerBooking(buyerId, id, c, true);
    if (booking.booking_status !== 'confirmed') {
      throw new HttpError(422, 'Pesanan hanya dapat dibatalkan sebelum mitra berangkat atau mulai bekerja. Gunakan komplain bila ada masalah.');
    }
    const { rows } = await c.query(
      `UPDATE bookings SET booking_status = 'cancelled', cancelled_at = NOW(), cancellation_reason = $2, updated_at = NOW()
        WHERE id = $1 RETURNING *`,
      [booking.id, reason]
    );
    await c.query(
      `INSERT INTO booking_status_logs (booking_id, actor_id, from_status, to_status, note)
       VALUES ($1, $2, 'confirmed', 'cancelled', $3)`,
      [booking.id, buyerId, `Pesanan dibatalkan oleh pelanggan. Alasan: ${reason}`]
    );
    await notify(
      c, booking.provider_id, 'booking.cancelled', 'Pesanan Dibatalkan Pelanggan',
      `Pelanggan membatalkan pesanan ${booking.booking_code}. Alasan: ${reason}`, 'booking', booking.id
    );
    return rows[0];
  });

  ok(res, sBooking(updated), 'Pesanan berhasil dibatalkan.');
}));

// POST /change-requests/:id/respond — setujui / tolak perubahan biaya dari mitra
router.post('/change-requests/:id/respond', requireAuth, wrap(async (req, res) => {
  const id = idParam(req);
  const buyerId = req.user.id;
  const action = (req.body || {}).action;
  if (!['approve', 'reject'].includes(action)) {
    throw validationError({ action: ['Tindakan harus berupa approve atau reject.'] });
  }

  await inTransaction(async (c) => {
    const { rows } = await c.query(
      `SELECT cr.* FROM booking_change_requests cr JOIN bookings b ON b.id = cr.booking_id
        WHERE cr.id = $1 AND b.buyer_id = $2 FOR UPDATE OF cr`,
      [id, buyerId]
    );
    const cr = rows[0];
    if (!cr) throw new HttpError(404, 'Pengajuan perubahan biaya tidak ditemukan.');
    if (cr.change_status !== 'pending') throw new HttpError(422, 'Pengajuan sudah diproses sebelumnya.');

    const isApproved = action === 'approve';
    await c.query(
      'UPDATE booking_change_requests SET change_status = $1, responded_at = NOW(), responded_by = $2 WHERE id = $3',
      [isApproved ? 'approved' : 'rejected', buyerId, cr.id]
    );

    if (isApproved) {
      const booking = await findBuyerBooking(buyerId, cr.booking_id, c, true);
      const extra = Number(cr.extra_total);
      const current = Number(booking.current_amount);
      const newAmount = cr.change_type === 'addition' ? current + extra : Math.max(0, current - extra);

      await c.query('UPDATE bookings SET current_amount = $1, updated_at = NOW() WHERE id = $2', [newAmount, booking.id]);
      await c.query(
        `INSERT INTO booking_status_logs (booking_id, actor_id, from_status, to_status, note) VALUES ($1, $2, $3, $3, $4)`,
        [
          booking.id, buyerId, booking.booking_status,
          `Pelanggan menyetujui perubahan biaya sebesar Rp ${rupiah(extra)}. Total baru: Rp ${rupiah(newAmount)}`,
        ]
      );
    }
  });

  res.json({ success: true, message: action === 'approve' ? 'Perubahan biaya disetujui.' : 'Perubahan biaya ditolak.' });
}));

// POST /bookings/:id/reviews — ulasan hanya untuk pesanan selesai, satu kali per pesanan
router.post('/bookings/:id/reviews', requireAuth, wrap(async (req, res) => {
  const booking = await findBuyerBooking(req.user.id, idParam(req));
  if (booking.booking_status !== 'completed') {
    return fail(res, 422, 'Ulasan hanya dapat diberikan untuk pesanan yang telah selesai.');
  }
  const exists = await query('SELECT 1 FROM reviews WHERE booking_id = $1', [booking.id]);
  if (exists.rowCount) return fail(res, 422, 'Ulasan untuk pesanan ini sudah pernah dikirimkan.');

  const b = req.body || {};
  const errors = {};
  const rating = Number(b.rating);
  if (b.rating === undefined || b.rating === null || b.rating === '') addErr(errors, 'rating', 'Penilaian wajib diisi.');
  else if (!isNumeric(b.rating) || !Number.isInteger(rating)) addErr(errors, 'rating', 'Penilaian harus berupa bilangan bulat.');
  else if (rating < 1 || rating > 5) addErr(errors, 'rating', 'Penilaian harus antara 1 sampai 5.');
  checkString(errors, b, 'comment', 'Komentar', { nullable: true, max: 1000 });
  if (Object.keys(errors).length) throw validationError(errors);

  const review = await inTransaction(async (c) => {
    const { rows } = await c.query(
      `INSERT INTO reviews (booking_id, service_id, buyer_id, provider_id, rating, comment, review_status)
       VALUES ($1, $2, $3, $4, $5, $6, 'published') RETURNING *`,
      [booking.id, booking.service_id, req.user.id, booking.provider_id, rating, trimOrNull(b.comment)]
    );
    await notify(
      c, booking.provider_id, 'review.created', 'Ulasan Baru Diterima',
      `Pelanggan memberikan penilaian ${rating} bintang untuk pesanan #${booking.id}`, 'booking', booking.id
    );
    return rows[0];
  });

  ok(res, sReview(review), 'Ulasan berhasil disimpan.', 201);
}));

const DISPUTE_CATEGORIES = ['poor_quality', 'technician_absent', 'extra_charge_dispute', 'additional_damage', 'other'];

// POST /bookings/:id/disputes — komplain resmi; deskripsi disimpan terenkripsi.
// Menerima JSON, atau multipart dengan field "files" (maks. 4 foto bukti, disimpan privat).
router.post('/bookings/:id/disputes', requireAuth, uploadLimiter, disputeUpload, wrap(async (req, res) => {
  const files = req.files || [];
  try {
    const buyerId = req.user.id;
    const booking = await findBuyerBooking(buyerId, idParam(req));
    if (['cancelled', 'disputed'].includes(booking.booking_status)) {
      throw new HttpError(422, 'Pesanan ini tidak dapat diajukan komplain.');
    }
    const exists = await query('SELECT 1 FROM disputes WHERE booking_id = $1', [booking.id]);
    if (exists.rowCount) throw new HttpError(422, 'Komplain untuk pesanan ini sudah pernah diajukan.');

    const b = req.body || {};
    const errors = {};
    if (!b.dispute_category) addErr(errors, 'dispute_category', 'Kategori komplain wajib dipilih.');
    else if (!DISPUTE_CATEGORIES.includes(b.dispute_category)) addErr(errors, 'dispute_category', 'Kategori komplain tidak valid.');
    checkString(errors, b, 'description', 'Kronologi komplain', { required: true, min: 15, max: 3000 });
    if (Object.keys(errors).length) throw validationError(errors);

    const dispute = await inTransaction(async (c) => {
      const locked = await findBuyerBooking(buyerId, booking.id, c, true);
      const prevStatus = locked.booking_status;
      if (['cancelled', 'disputed'].includes(prevStatus)) throw new HttpError(422, 'Pesanan ini tidak dapat diajukan komplain.');

      const { rows } = await c.query(
        `INSERT INTO disputes (booking_id, opened_by, dispute_category, description_enc, dispute_status, booking_status_before)
         VALUES ($1, $2, $3, $4, 'open', $5) RETURNING *`,
        [locked.id, buyerId, b.dispute_category, encrypt(b.description.trim()), prevStatus]
      );
      for (const f of files) {
        await c.query(
          'INSERT INTO dispute_media (dispute_id, uploaded_by, file_private_path) VALUES ($1, $2, $3)',
          [rows[0].id, buyerId, `dispute-media/${f.filename}`]
        );
      }
      await c.query(`UPDATE bookings SET booking_status = 'disputed', updated_at = NOW() WHERE id = $1`, [locked.id]);
      await c.query(
        `INSERT INTO booking_status_logs (booking_id, actor_id, from_status, to_status, note) VALUES ($1, $2, $3, 'disputed', $4)`,
        [locked.id, buyerId, prevStatus, 'Pelanggan mengajukan komplain resmi. Kasus diteruskan ke administrator.']
      );
      await notify(
        c, locked.provider_id, 'dispute.created', 'Komplain Pesanan Masuk',
        `Pelanggan mengajukan komplain resmi untuk pesanan ${locked.booking_code}. Kasus diteruskan ke administrator platform.`,
        'booking', locked.id
      );
      // Notifikasi ke seluruh administrator
      await c.query(
        `INSERT INTO notifications (user_id, event_type, title, message, related_type, related_id)
         SELECT ur.user_id, 'dispute.created', 'Tiket Sengketa Baru Masuk', $1, 'dispute', $2
           FROM user_roles ur JOIN roles r ON r.id = ur.role_id
           JOIN users u ON u.id = ur.user_id AND u.deleted_at IS NULL
          WHERE r.code = 'admin'`,
        [`Sengketa baru diajukan untuk pesanan ${locked.booking_code}`, rows[0].id]
      );
      return rows[0];
    });

    const media = await rowsIn('dispute_media', 'dispute_id', [dispute.id]);
    ok(res, { ...sDispute(dispute), media: media.map(sDisputeMedia) }, 'Komplain resmi berhasil diajukan dan diteruskan ke administrator.', 201);
  } catch (err) {
    files.forEach((f) => removeFile(f.path)); // jangan tinggalkan file yatim bila validasi/insert gagal
    throw err;
  }
}));

// GET /disputes/:id/media/:mediaId — foto bukti komplain (privat): pembeli, mitra pada pesanan itu, atau admin
router.get('/disputes/:id/media/:mediaId', requireAuth, wrap(async (req, res) => {
  const { rows } = await query(
    `SELECT m.file_private_path, b.buyer_id, b.provider_id
       FROM dispute_media m JOIN disputes d ON d.id = m.dispute_id JOIN bookings b ON b.id = d.booking_id
      WHERE m.id = $1 AND m.dispute_id = $2`,
    [idParam(req, 'mediaId'), idParam(req)]
  );
  const m = rows[0];
  const uid = String(req.user.id);
  const allowed = m && (String(m.buyer_id) === uid || String(m.provider_id) === uid || req.user.roles.includes('admin'));
  if (!allowed) throw new HttpError(404, 'Berkas tidak ditemukan.');

  const full = path.resolve(PRIVATE_DIR, String(m.file_private_path));
  if (!full.startsWith(DISPUTE_MEDIA_DIR + path.sep) || !(await ensureLocalFile(full))) {
    throw new HttpError(404, 'Berkas tidak ditemukan.');
  }
  res.set('Cache-Control', 'private, no-store');
  res.sendFile(full);
}));

export default router;
