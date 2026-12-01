// REST API panel administrator.
// - Semua endpoint wajib login sebagai admin; id admin diambil dari sesi (req.user.id).
// - Data terenkripsi didekripsi untuk admin: users.phone, bookings.address_snapshot, disputes.description.
import { Router } from 'express';
import path from 'node:path';
import { STORAGE_DIR, ensureLocalFile } from '../storage.js';
import { query, pool } from '../db.js';
import { safeDecrypt } from '../utils/crypto.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { ok, fail, wrap, idParam, HttpError } from '../utils/http.js';

const router = Router();
// Middleware dipasang PER ROUTE (router lain berbagi prefix /api/v1)
const adminOnly = [requireAuth, requireRole('admin')];
const PRIVATE_DIR = path.resolve(STORAGE_DIR, 'private');
const VERIFICATION_DIR = path.join(PRIVATE_DIR, 'verifications');

// ---------------------------------------------------------------------
// Helper serialisasi
// ---------------------------------------------------------------------

/** BIGINT dari pg berupa string -> ubah kolom id / *_id / *_by menjadi number (seperti Eloquent). */
function ints(row) {
  if (!row) return row;
  const out = {};
  for (const [k, v] of Object.entries(row)) {
    out[k] = typeof v === 'string' && /^\d+$/.test(v) && (k === 'id' || k.endsWith('_id') || k.endsWith('_by')) ? Number(v) : v;
  }
  return out;
}

/** Ganti kolom terenkripsi `<nama>_enc` dengan `<nama>` berisi nilai terdekripsi (urutan key dipertahankan). */
function decryptKey(row, name) {
  const out = {};
  for (const [k, v] of Object.entries(row)) {
    if (k === `${name}_enc`) out[name] = safeDecrypt(v);
    else out[k] = v;
  }
  return out;
}

/** Model User: sembunyikan password & blind index, tampilkan phone terdekripsi. */
function userJson(u) {
  if (!u) return null;
  const { password, phone_hash, ...rest } = ints(u);
  return decryptKey(rest, 'phone');
}

const bookingJson = (b) => decryptKey(ints(b), 'address_snapshot');
const disputeJson = (d) => decryptKey(ints(d), 'description');
const mediaJson = ({ file_private_path, ...m }) => ({ ...ints(m), file_url: `/api/v1/bookings/${m.booking_id}/media/${m.id}` });
const disputeMediaJson = ({ file_private_path, ...m }) => ({ ...ints(m), file_url: `/api/v1/disputes/${m.dispute_id}/media/${m.id}` });
const verificationJson = ({ evidence_private_path, ...v }) => ({
  ...ints(v),
  file_url: evidence_private_path ? `/api/v1/admin/verifications/${v.id}/file` : null,
});

/** Muat baris tabel berdasarkan daftar id -> Map(id string -> row). Nama tabel/kolom konstanta internal. */
async function loadMap(table, col, ids) {
  const uniq = [...new Set(ids.filter((x) => x !== null && x !== undefined).map(String))];
  if (!uniq.length) return new Map();
  const { rows } = await query(`SELECT * FROM ${table} WHERE ${col} = ANY($1::bigint[])`, [uniq]);
  return new Map(rows.map((r) => [String(r[col]), r]));
}

/** Seperti loadMap tetapi untuk relasi hasMany -> Map(id -> row[]). */
async function loadGroups(table, col, ids, order = 'id') {
  const uniq = [...new Set(ids.filter((x) => x != null).map(String))];
  const groups = new Map(uniq.map((id) => [id, []]));
  if (!uniq.length) return groups;
  const { rows } = await query(`SELECT * FROM ${table} WHERE ${col} = ANY($1::bigint[]) ORDER BY ${order}`, [uniq]);
  for (const r of rows) groups.get(String(r[col]))?.push(r);
  return groups;
}

const pick = (map, id) => (id == null ? null : map.get(String(id)) ?? null);

async function loadUsers(ids) {
  const map = await loadMap('users', 'id', ids);
  return new Map([...map].map(([k, v]) => [k, userJson(v)]));
}

async function loadAreas(ids) {
  const map = await loadMap('areas', 'id', ids);
  return new Map([...map].map(([k, v]) => [k, ints(v)]));
}

/** ProviderProfile + relasi opsional: user, base_area, service_areas. */
async function attachProviders(rows, rel = {}) {
  const list = rows.map(ints);
  const [users, areas] = await Promise.all([
    rel.user ? loadUsers(list.map((p) => p.user_id)) : null,
    rel.baseArea ? loadAreas(list.map((p) => p.base_area_id)) : null,
  ]);
  let serviceAreas = null;
  if (rel.serviceAreas && list.length) {
    const { rows: sa } = await query(
      `SELECT a.*, psa.provider_id AS pivot_provider_id, psa.area_id AS pivot_area_id
         FROM provider_service_areas psa JOIN areas a ON a.id = psa.area_id
        WHERE psa.provider_id = ANY($1::bigint[]) ORDER BY a.id`,
      [list.map((p) => String(p.user_id))]
    );
    serviceAreas = new Map(list.map((p) => [String(p.user_id), []]));
    for (const { pivot_provider_id, pivot_area_id, ...area } of sa) {
      serviceAreas.get(String(pivot_provider_id))?.push({
        ...ints(area),
        pivot: { provider_id: Number(pivot_provider_id), area_id: Number(pivot_area_id) },
      });
    }
  }
  const verifications = rel.verifications ? await loadGroups('provider_verifications', 'provider_id', list.map((p) => p.user_id)) : null;
  return list.map((p) => ({
    ...p,
    ...(users && { user: pick(users, p.user_id) }),
    ...(areas && { base_area: pick(areas, p.base_area_id) }),
    ...(serviceAreas && { service_areas: serviceAreas.get(String(p.user_id)) ?? [] }),
    ...(verifications && { verifications: (verifications.get(String(p.user_id)) ?? []).map(verificationJson) }),
  }));
}

/** Muat provider_profiles berdasarkan user_id -> Map. */
async function loadProviders(ids, rel) {
  const map = await loadMap('provider_profiles', 'user_id', ids);
  const list = await attachProviders([...map.values()], rel);
  return new Map(list.map((p) => [String(p.user_id), p]));
}

/** Booking + relasi opsional: service, buyer, provider(.base_area), review, media. */
async function attachBookings(rows, rel = {}) {
  const list = rows.map(bookingJson);
  const ids = list.map((b) => b.id);
  const [services, buyers, providers, reviews, media] = await Promise.all([
    rel.service ? loadMap('services', 'id', list.map((b) => b.service_id)) : null,
    rel.buyer ? loadUsers(list.map((b) => b.buyer_id)) : null,
    rel.provider ? loadProviders(list.map((b) => b.provider_id), { baseArea: rel.providerBaseArea }) : null,
    rel.review ? loadMap('reviews', 'booking_id', ids) : null,
    rel.media ? loadGroups('booking_media', 'booking_id', ids) : null,
  ]);
  return list.map((b) => ({
    ...b,
    ...(services && { service: ints(pick(services, b.service_id)) }),
    ...(buyers && { buyer: pick(buyers, b.buyer_id) }),
    ...(providers && { provider: pick(providers, b.provider_id) }),
    ...(reviews && { review: ints(pick(reviews, b.id)) }),
    ...(media && { media: (media.get(String(b.id)) ?? []).map(mediaJson) }),
  }));
}

/** Dispute + booking(service, buyer, provider, media?) + opener + admin. */
async function attachDisputes(rows, { bookingMedia = false } = {}) {
  const list = rows.map(disputeJson);
  const bookingMap = await loadMap('bookings', 'id', list.map((d) => d.booking_id));
  const [bookings, users] = await Promise.all([
    attachBookings([...bookingMap.values()], { service: true, buyer: true, provider: true, media: bookingMedia }),
    loadUsers(list.flatMap((d) => [d.opened_by, d.admin_id])),
  ]);
  const byId = new Map(bookings.map((b) => [String(b.id), b]));
  const evidence = await loadGroups('dispute_media', 'dispute_id', list.map((d) => d.id));
  return list.map((d) => ({
    ...d,
    media: (evidence.get(String(d.id)) ?? []).map(disputeMediaJson),
    booking: pick(byId, d.booking_id),
    opener: pick(users, d.opened_by),
    admin: pick(users, d.admin_id),
  }));
}

async function attachAuditLogs(rows) {
  const list = rows.map(ints);
  const admins = await loadUsers(list.map((l) => l.admin_id));
  return list.map((l) => ({ ...l, admin: pick(admins, l.admin_id) }));
}

/**
 * Meniru LengthAwarePaginator Laravel (->paginate(n)).
 * `table` & `orderBy` konstanta internal; filter selalu lewat parameter.
 */
async function paginate(req, { table, where = '', params = [], orderBy, perPage }) {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const [{ rows: [{ total }] }, { rows }] = await Promise.all([
    query(`SELECT COUNT(*)::int AS total FROM ${table} ${where}`, params),
    query(
      `SELECT * FROM ${table} ${where} ORDER BY ${orderBy} LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, perPage, (page - 1) * perPage]
    ),
  ]);
  const lastPage = Math.max(1, Math.ceil(total / perPage));
  const path = `${req.protocol}://${req.get('host')}${req.baseUrl}${req.path}`;
  const url = (p) => (p >= 1 && p <= lastPage ? `${path}?page=${p}` : null);
  const from = total ? (page - 1) * perPage + 1 : null;

  return {
    rows,
    meta: (data) => ({
      current_page: page,
      data,
      first_page_url: url(1),
      from,
      last_page: lastPage,
      last_page_url: url(lastPage),
      links: [
        { url: url(page - 1), label: '&laquo; Previous', active: false },
        ...pageWindow(page, lastPage).map((p) =>
          p === '...' ? { url: null, label: '...', active: false } : { url: url(p), label: String(p), active: p === page }
        ),
        { url: url(page + 1), label: 'Next &raquo;', active: false },
      ],
      next_page_url: page < lastPage ? url(page + 1) : null,
      path,
      per_page: perPage,
      prev_page_url: page > 1 ? url(page - 1) : null,
      to: total ? from + rows.length - 1 : null,
      total,
    }),
  };
}

/** Jendela nomor halaman seperti UrlWindow Laravel (onEachSide = 3). */
function pageWindow(current, last, side = 3) {
  const range = (a, b) => Array.from({ length: Math.max(0, b - a + 1) }, (_, i) => a + i);
  if (last < side * 2 + 8) return range(1, last);
  const win = side + 4;
  if (current <= win) return [...range(1, win + side), '...', last - 1, last];
  if (current > last - win) return [1, 2, '...', ...range(last - (win + side - 1), last)];
  return [1, 2, '...', ...range(current - side, current + side), '...', last - 1, last];
}

/** Filter ?status=... (diabaikan bila kosong / 'all'). Nama kolom konstanta internal. */
function statusFilter(req, column) {
  const status = req.query.status;
  if (typeof status === 'string' && status !== '' && status !== 'all') {
    return { where: `WHERE ${column} = $1`, params: [status] };
  }
  return { where: '', params: [] };
}

/** Catat jejak audit admin (before/after disimpan sebagai JSONB). */
const writeAudit = (client, req, { action, entityType, entityId, before, after }) =>
  client.query(
    `INSERT INTO admin_audit_logs (admin_id, action, entity_type, entity_id, before_data, after_data, ip_address)
     VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7)`,
    [req.user.id, action, entityType, entityId, JSON.stringify(before), JSON.stringify(after), req.ip ?? null]
  );

/** Jalankan fungsi di dalam transaksi. */
async function tx(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

const isStr = (v) => typeof v === 'string';
// Antrean admin hanya berisi mitra yang SUDAH mengajukan verifikasi (draf belum perlu ditinjau)
const PENDING_ONBOARDING = ['submitted', 'pending'];

const notifyUser = (client, userId, eventType, title, message, relatedType, relatedId) =>
  client.query(
    `INSERT INTO notifications (user_id, event_type, title, message, related_type, related_id)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [userId, eventType, title, message, relatedType, relatedId]
  );

// ---------------------------------------------------------------------
// Endpoint
// ---------------------------------------------------------------------

// GET /admin/dashboard — ringkasan metrik + antrean onboarding, pesanan terbaru, sengketa, audit log
router.get('/admin/dashboard', ...adminOnly, wrap(async (req, res) => {
  const [metrics, pending, bookings, logs, disputes] = await Promise.all([
    query(
      `SELECT (SELECT COUNT(*)::int FROM provider_profiles) AS total_providers,
              (SELECT COUNT(*)::int FROM provider_profiles WHERE onboarding_status = ANY($1)) AS pending_onboarding,
              (SELECT COUNT(*)::int FROM services) AS total_services,
              (SELECT COUNT(*)::int FROM bookings) AS total_bookings,
              (SELECT COUNT(*)::int FROM disputes WHERE dispute_status IN ('open','in_review')) AS active_disputes,
              (SELECT COUNT(*)::int FROM service_reports WHERE report_status = 'open') AS open_reports,
              (SELECT COALESCE(SUM(current_amount), 0) FROM bookings WHERE booking_status = 'completed') AS total_gmv`,
      [PENDING_ONBOARDING]
    ),
    query('SELECT * FROM provider_profiles WHERE onboarding_status = ANY($1) ORDER BY submitted_at ASC NULLS LAST LIMIT 20', [PENDING_ONBOARDING]),
    query('SELECT * FROM bookings ORDER BY id DESC LIMIT 6'),
    query('SELECT * FROM admin_audit_logs ORDER BY id DESC LIMIT 8'),
    query('SELECT * FROM disputes ORDER BY id DESC LIMIT 10'),
  ]);

  const m = metrics.rows[0];
  const [pendingProviders, recentBookings, auditLogs, disputeList] = await Promise.all([
    attachProviders(pending.rows, { user: true, baseArea: true, serviceAreas: true, verifications: true }),
    attachBookings(bookings.rows, { service: true, buyer: true, provider: true, providerBaseArea: true }),
    attachAuditLogs(logs.rows),
    attachDisputes(disputes.rows),
  ]);

  return ok(res, {
    metrics: {
      total_providers: m.total_providers,
      pending_onboarding: m.pending_onboarding,
      total_services: m.total_services,
      total_bookings: m.total_bookings,
      active_disputes: m.active_disputes,
      open_reports: m.open_reports,
      total_gmv: Number(m.total_gmv),
    },
    pending_providers: pendingProviders,
    recent_bookings: recentBookings,
    disputes: disputeList,
    audit_logs: auditLogs,
  });
}));

// GET /admin/providers?status= — daftar mitra (paginasi 15)
router.get('/admin/providers', ...adminOnly, wrap(async (req, res) => {
  const page = await paginate(req, {
    table: 'provider_profiles', ...statusFilter(req, 'onboarding_status'), orderBy: 'created_at DESC', perPage: 15,
  });
  const data = await attachProviders(page.rows, { user: true, baseArea: true, serviceAreas: true, verifications: true });
  return ok(res, page.meta(data));
}));

// GET /admin/verifications/:id/file — dokumen verifikasi mitra (privat, hanya admin)
router.get('/admin/verifications/:id/file', ...adminOnly, wrap(async (req, res) => {
  const { rows } = await query('SELECT evidence_private_path FROM provider_verifications WHERE id = $1', [idParam(req)]);
  const abs = rows[0]?.evidence_private_path ? path.resolve(PRIVATE_DIR, rows[0].evidence_private_path) : null;
  if (!abs || !abs.startsWith(VERIFICATION_DIR + path.sep) || !(await ensureLocalFile(abs))) throw new HttpError(404, 'Berkas tidak ditemukan.');
  res.set('Cache-Control', 'private, no-store');
  return res.sendFile(abs);
}));

// POST /admin/providers/:id/approve — setujui onboarding mitra (id = user_id mitra)
router.post('/admin/providers/:id/approve', ...adminOnly, wrap(async (req, res) => {
  const id = idParam(req);
  const provider = await tx(async (c) => {
    const { rows: [before] } = await c.query('SELECT * FROM provider_profiles WHERE user_id = $1 FOR UPDATE', [id]);
    if (!before) throw new HttpError(404, 'Data mitra tidak ditemukan.');
    if (before.onboarding_status === 'approved') throw new HttpError(422, 'Mitra ini sudah disetujui.');
    if (before.onboarding_status === 'draft') throw new HttpError(422, 'Mitra belum mengajukan verifikasi.');
    const { rows: [after] } = await c.query(
      `UPDATE provider_profiles
          SET onboarding_status = 'approved', is_available = TRUE, approved_at = NOW(), approved_by = $2,
              rejection_reason = NULL, updated_at = NOW()
        WHERE user_id = $1 RETURNING *`,
      [id, req.user.id]
    );
    // Dokumen yang diajukan ikut dinyatakan lolos pemeriksaan
    await c.query(
      `UPDATE provider_verifications SET verification_status = 'approved', reviewed_at = NOW(), reviewed_by = $2
        WHERE provider_id = $1 AND verification_status = 'pending'`,
      [id, req.user.id]
    );
    await notifyUser(c, id, 'provider.approved', 'Profil Mitra Disetujui',
      'Selamat! Profil Anda lolos verifikasi. Layanan yang Anda terbitkan kini tampil di katalog.', 'provider_profile', id);
    await writeAudit(c, req, {
      action: 'approve_provider_onboarding', entityType: 'provider_profile', entityId: id,
      before: ints(before), after: ints(after),
    });
    return ints(after);
  });
  return ok(res, provider, 'Mitra penyedia jasa berhasil diverifikasi dan disetujui.');
}));

// POST /admin/providers/:id/reject — tolak onboarding mitra dengan alasan
router.post('/admin/providers/:id/reject', ...adminOnly, wrap(async (req, res) => {
  const id = idParam(req);
  const { reason } = req.body ?? {};
  // Validasi setara: reason required|string|max:500 (findOrFail dijalankan lebih dulu seperti PHP)
  const exists = await query('SELECT 1 FROM provider_profiles WHERE user_id = $1', [id]);
  if (!exists.rowCount) throw new HttpError(404, 'Data mitra tidak ditemukan.');
  if (!isStr(reason) || reason.trim() === '') return fail(res, 422, 'Alasan penolakan wajib diisi.', { reason: ['Alasan penolakan wajib diisi.'] });
  if (reason.length > 500) return fail(res, 422, 'Alasan penolakan maksimal 500 karakter.', { reason: ['Alasan penolakan maksimal 500 karakter.'] });

  const provider = await tx(async (c) => {
    const { rows: [before] } = await c.query('SELECT * FROM provider_profiles WHERE user_id = $1 FOR UPDATE', [id]);
    const { rows: [after] } = await c.query(
      `UPDATE provider_profiles SET onboarding_status = 'rejected', rejection_reason = $2, updated_at = NOW()
        WHERE user_id = $1 RETURNING *`,
      [id, reason.trim()]
    );
    await c.query(
      `UPDATE provider_verifications SET verification_status = 'rejected', reviewed_at = NOW(), reviewed_by = $2, reviewer_notes = $3
        WHERE provider_id = $1 AND verification_status = 'pending'`,
      [id, req.user.id, reason.trim()]
    );
    await notifyUser(c, id, 'provider.rejected', 'Pengajuan Mitra Perlu Diperbaiki',
      `Pengajuan verifikasi Anda belum dapat disetujui. Catatan admin: ${reason.trim()}`, 'provider_profile', id);
    await writeAudit(c, req, {
      action: 'reject_provider_onboarding', entityType: 'provider_profile', entityId: id,
      before: ints(before), after: { ...ints(after), reject_reason: reason },
    });
    return ints(after);
  });
  return ok(res, provider, 'Pengajuan onboarding mitra ditolak dengan catatan evaluasi.');
}));

// GET /admin/services?status= — daftar layanan (paginasi 15) + provider.base_area + category
router.get('/admin/services', ...adminOnly, wrap(async (req, res) => {
  const page = await paginate(req, {
    table: 'services', ...statusFilter(req, 'listing_status'), orderBy: 'id DESC', perPage: 15,
  });
  const list = page.rows.map(ints);
  const [providers, categories] = await Promise.all([
    loadProviders(list.map((s) => s.provider_id), { baseArea: true }),
    loadMap('service_categories', 'id', list.map((s) => s.category_id)),
  ]);
  const reports = list.length
    ? (await query(
        `SELECT service_id, COUNT(*)::int AS n FROM service_reports
          WHERE report_status = 'open' AND service_id = ANY($1::bigint[]) GROUP BY service_id`,
        [list.map((s) => s.id)]
      )).rows
    : [];
  const openReports = new Map(reports.map((r) => [String(r.service_id), r.n]));
  const data = list.map((s) => ({
    ...s,
    open_reports: openReports.get(String(s.id)) ?? 0,
    provider: pick(providers, s.provider_id),
    category: ints(pick(categories, s.category_id)),
  }));
  return ok(res, page.meta(data));
}));

// POST /admin/services/:id/moderate — ubah status listing layanan
router.post('/admin/services/:id/moderate', ...adminOnly, wrap(async (req, res) => {
  const id = idParam(req);
  const { status, note } = req.body ?? {};
  const exists = await query('SELECT 1 FROM services WHERE id = $1', [id]);
  if (!exists.rowCount) throw new HttpError(404, 'Layanan tidak ditemukan.');

  // Validasi setara: status required|in:published,suspended,draft ; note nullable|string|max:500
  const errors = {};
  if (!['published', 'suspended', 'draft'].includes(status)) errors.status = ['Status moderasi tidak valid.'];
  if (note !== undefined && note !== null && (!isStr(note) || note.length > 500)) {
    errors.note = ['Catatan moderasi harus berupa teks maksimal 500 karakter.'];
  }
  if (Object.keys(errors).length) return fail(res, 422, 'Data yang dikirim tidak valid.', errors);

  const service = await tx(async (c) => {
    const { rows: [before] } = await c.query('SELECT * FROM services WHERE id = $1 FOR UPDATE', [id]);
    const { rows: [after] } = await c.query(
      `UPDATE services
          SET listing_status = $2::varchar,
              published_at = CASE WHEN $2::varchar = 'published' THEN COALESCE(published_at, NOW()) ELSE NULL END,
              updated_at = NOW()
        WHERE id = $1 RETURNING *`,
      [id, status]
    );
    await writeAudit(c, req, {
      action: 'moderate_service_listing', entityType: 'service', entityId: id,
      before: ints(before), after: { ...ints(after), moderator_note: note ?? null },
    });
    if (before.listing_status !== after.listing_status) {
      const label = { published: 'diterbitkan kembali', suspended: 'ditangguhkan', draft: 'dikembalikan menjadi draf' }[status];
      await notifyUser(c, after.provider_id, 'service.moderated', 'Status Layanan Diubah Admin',
        `Layanan "${after.title}" ${label} oleh tim moderasi.${note ? ` Catatan: ${note}` : ''}`, 'service', id);
    }
    return ints(after);
  });
  return ok(res, service, 'Status moderasi layanan berhasil diubah.');
}));

// GET /admin/service-reports?status= — laporan layanan dari pengguna (paginasi 15)
router.get('/admin/service-reports', ...adminOnly, wrap(async (req, res) => {
  const page = await paginate(req, {
    table: 'service_reports', ...statusFilter(req, 'report_status'), orderBy: 'id DESC', perPage: 15,
  });
  const list = page.rows.map(ints);
  const [services, users] = await Promise.all([
    loadMap('services', 'id', list.map((r) => r.service_id)),
    loadUsers(list.flatMap((r) => [r.reporter_id, r.moderator_id])),
  ]);
  const providers = await loadProviders([...services.values()].map((s) => s.provider_id), {});
  const brief = (u) => (u ? { id: u.id, full_name: u.full_name } : null);
  const data = list.map((r) => {
    const s = ints(pick(services, r.service_id));
    return {
      ...r,
      service: s && { id: s.id, title: s.title, listing_status: s.listing_status, provider_id: s.provider_id,
        provider_name: pick(providers, s.provider_id)?.display_name ?? null },
      reporter: brief(pick(users, r.reporter_id)),
      moderator: brief(pick(users, r.moderator_id)),
    };
  });
  return ok(res, page.meta(data));
}));

// POST /admin/service-reports/:id/resolve — tutup laporan (resolved = ditindak, dismissed = tidak terbukti)
router.post('/admin/service-reports/:id/resolve', ...adminOnly, wrap(async (req, res) => {
  const id = idParam(req);
  const { status, note } = req.body ?? {};
  const errors = {};
  if (!['resolved', 'dismissed'].includes(status)) errors.status = ['Keputusan laporan tidak valid.'];
  if (!isStr(note) || note.trim().length < 5) errors.note = ['Catatan tindak lanjut wajib diisi (minimal 5 karakter).'];
  else if (note.length > 500) errors.note = ['Catatan maksimal 500 karakter.'];
  if (Object.keys(errors).length) return fail(res, 422, Object.values(errors)[0][0], errors);

  const report = await tx(async (c) => {
    const { rows: [before] } = await c.query('SELECT * FROM service_reports WHERE id = $1 FOR UPDATE', [id]);
    if (!before) throw new HttpError(404, 'Laporan tidak ditemukan.');
    if (before.report_status !== 'open') throw new HttpError(422, 'Laporan ini sudah ditutup.');
    const { rows: [after] } = await c.query(
      `UPDATE service_reports SET report_status = $2, moderator_id = $3, resolution_note = $4, resolved_at = NOW()
        WHERE id = $1 RETURNING *`,
      [id, status, req.user.id, note.trim()]
    );
    await writeAudit(c, req, { action: 'resolve_service_report', entityType: 'service_report', entityId: id, before: ints(before), after: ints(after) });
    await notifyUser(c, after.reporter_id, 'service.report_resolved', 'Laporan Anda Telah Ditinjau',
      status === 'resolved' ? 'Terima kasih. Laporan Anda terbukti dan sudah ditindaklanjuti tim moderasi.'
        : 'Terima kasih. Setelah ditinjau, layanan yang dilaporkan tidak melanggar ketentuan.', 'service_public', after.service_id);
    return ints(after);
  });
  return ok(res, report, 'Laporan layanan ditutup.');
}));

// GET /admin/bookings?status= — daftar pesanan (paginasi 15)
router.get('/admin/bookings', ...adminOnly, wrap(async (req, res) => {
  const page = await paginate(req, {
    table: 'bookings', ...statusFilter(req, 'booking_status'), orderBy: 'id DESC', perPage: 15,
  });
  const data = await attachBookings(page.rows, {
    service: true, buyer: true, provider: true, providerBaseArea: true, review: true, media: true,
  });
  return ok(res, page.meta(data));
}));

// GET /admin/disputes?status= — daftar sengketa (paginasi 15), deskripsi didekripsi
router.get('/admin/disputes', ...adminOnly, wrap(async (req, res) => {
  const page = await paginate(req, {
    table: 'disputes', ...statusFilter(req, 'dispute_status'), orderBy: 'opened_at DESC, id DESC', perPage: 15,
  });
  const data = await attachDisputes(page.rows, { bookingMedia: true });
  return ok(res, page.meta(data));
}));

// POST /admin/disputes/:id/resolve — terbitkan putusan sengketa.
// booking_resolution_status menentukan kelanjutan pesanan agar tidak menggantung di status "disputed":
//   completed = pekerjaan dianggap selesai, cancelled = pesanan dibatalkan, in_progress = mitra wajib melanjutkan/memperbaiki.
const BOOKING_RESOLUTIONS = {
  completed: 'Pesanan dinyatakan selesai',
  cancelled: 'Pesanan dibatalkan',
  in_progress: 'Pekerjaan dilanjutkan / diperbaiki oleh mitra',
};

router.post('/admin/disputes/:id/resolve', ...adminOnly, wrap(async (req, res) => {
  const id = idParam(req);
  const { status, resolution_note, booking_resolution_status: bookingStatus } = req.body ?? {};
  const exists = await query('SELECT 1 FROM disputes WHERE id = $1', [id]);
  if (!exists.rowCount) throw new HttpError(404, 'Sengketa tidak ditemukan.');

  const errors = {};
  if (!['resolved', 'rejected'].includes(status)) errors.status = ['Keputusan sengketa tidak valid.'];
  if (!isStr(resolution_note) || resolution_note.trim() === '') errors.resolution_note = ['Catatan putusan wajib diisi.'];
  else if (resolution_note.trim().length < 10) errors.resolution_note = ['Catatan putusan minimal 10 karakter.'];
  else if (resolution_note.length > 2000) errors.resolution_note = ['Catatan putusan maksimal 2000 karakter.'];
  if (!Object.keys(BOOKING_RESOLUTIONS).includes(bookingStatus)) {
    errors.booking_resolution_status = ['Tentukan kelanjutan pesanan: selesai, dibatalkan, atau dilanjutkan.'];
  }
  if (Object.keys(errors).length) {
    return fail(res, 422, Object.values(errors)[0][0], errors);
  }
  const noteText = resolution_note.trim();

  const result = await tx(async (c) => {
    const { rows: [before] } = await c.query('SELECT * FROM disputes WHERE id = $1 FOR UPDATE', [id]);
    if (!['open', 'in_review'].includes(before.dispute_status)) throw new HttpError(422, 'Sengketa ini sudah diputus sebelumnya.');
    const { rows: [after] } = await c.query(
      `UPDATE disputes SET dispute_status = $2, admin_id = $3, resolution_note = $4, resolved_at = NOW()
        WHERE id = $1 RETURNING *`,
      [id, status, req.user.id, noteText]
    );

    // Pesanan keluar dari status "disputed" sesuai putusan
    const { rows: [current] } = await c.query('SELECT * FROM bookings WHERE id = $1 FOR UPDATE', [after.booking_id]);
    let booking = current;
    if (current && current.booking_status === 'disputed') {
      ({ rows: [booking] } = await c.query(
        `UPDATE bookings SET booking_status = $2::varchar,
                completed_at = CASE WHEN $2::varchar = 'completed' THEN COALESCE(completed_at, NOW()) ELSE completed_at END,
                cancelled_at = CASE WHEN $2::varchar = 'cancelled' THEN NOW() ELSE cancelled_at END,
                cancellation_reason = CASE WHEN $2::varchar = 'cancelled' THEN $3 ELSE cancellation_reason END,
                updated_at = NOW()
          WHERE id = $1 RETURNING *`,
        [current.id, bookingStatus, `Dibatalkan melalui putusan sengketa: ${noteText}`]
      ));
      await c.query(
        `INSERT INTO booking_status_logs (booking_id, actor_id, from_status, to_status, note)
         VALUES ($1, $2, 'disputed', $3, $4)`,
        [current.id, req.user.id, bookingStatus, `Putusan administrator: ${BOOKING_RESOLUTIONS[bookingStatus]}. ${noteText}`]
      );
    }

    const message = `Putusan sengketa pesanan ${booking?.booking_code ?? `#${after.booking_id}`}: ${BOOKING_RESOLUTIONS[bookingStatus]}. Catatan admin: ${noteText}`;
    await notifyUser(c, after.opened_by, 'dispute.resolved', 'Putusan Sengketa Diterbitkan', message, 'booking', after.booking_id);
    if (booking?.provider_id) {
      await notifyUser(c, booking.provider_id, 'dispute.resolved', 'Putusan Sengketa Diterbitkan', message, 'booking', after.booking_id);
    }

    // Jejak audit: kolom terenkripsi (deskripsi) TIDAK disalin ke JSONB agar tidak tersimpan sebagai teks biasa
    const strip = ({ description_enc, ...rest }) => ints(rest);
    await writeAudit(c, req, {
      action: 'resolve_dispute', entityType: 'dispute', entityId: id,
      before: strip(before), after: { ...strip(after), booking_resolution_status: bookingStatus },
    });
    return { dispute: after, booking };
  });

  return ok(
    res,
    { ...disputeJson(result.dispute), booking: result.booking ? bookingJson(result.booking) : null },
    'Sengketa berhasil diselesaikan oleh administrator.'
  );
}));

// GET /admin/audit-logs — jejak audit admin (paginasi 20)
router.get('/admin/audit-logs', ...adminOnly, wrap(async (req, res) => {
  const page = await paginate(req, { table: 'admin_audit_logs', orderBy: 'id DESC', perPage: 20 });
  return ok(res, page.meta(await attachAuditLogs(page.rows)));
}));

export default router;
