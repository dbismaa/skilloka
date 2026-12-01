// REST API pengaturan akun: profil, foto, nomor HP, kata sandi, sesi login, peningkatan menjadi mitra,
// serta aliran peristiwa waktu nyata (SSE).
import { Router } from 'express';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import { query, pool } from '../db.js';
import { STORAGE_DIR } from '../storage.js';
import { encrypt, blindIndex, normalizePhone } from '../utils/crypto.js';
import { requireAuth } from '../middleware/auth.js';
import { sensitiveLimiter, uploadLimiter } from '../middleware/security.js';
import { imageUpload, removeFile } from '../utils/upload.js';
import { ok, fail, wrap, HttpError } from '../utils/http.js';
import { formatUserResponse } from './auth.js';
import { eventStream, closeStreams } from '../realtime.js';

const router = Router();
const AVATAR_DIR = path.join(STORAGE_DIR, 'public', 'avatars'); // disajikan via /uploads/avatars
const avatarUpload = imageUpload(AVATAR_DIR);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const invalid = (errors) => new HttpError(422, Object.values(errors)[0][0], errors);
const avatarFile = (photoPath) =>
  photoPath && photoPath.startsWith('/uploads/avatars/') ? path.join(AVATAR_DIR, path.basename(photoPath)) : null;

async function passwordMatches(userId, password) {
  const { rows } = await query('SELECT password FROM users WHERE id = $1', [userId]);
  return Boolean(rows[0]) && typeof password === 'string' && (await bcrypt.compare(password, rows[0].password));
}

// GET /events — aliran notifikasi & pesan baru (Server-Sent Events)
router.get('/events', requireAuth, eventStream);

// PATCH /me/profile — ubah nama lengkap dan/atau email
router.patch('/me/profile', requireAuth, wrap(async (req, res) => {
  const b = req.body || {};
  const errors = {};
  const sets = [];
  const params = [req.user.id];

  if (b.full_name !== undefined) {
    const name = typeof b.full_name === 'string' ? b.full_name.trim() : '';
    if (!name) errors.full_name = ['Nama lengkap wajib diisi.'];
    else if (name.length > 120) errors.full_name = ['Nama lengkap maksimal 120 karakter.'];
    else {
      params.push(name);
      sets.push(`full_name = $${params.length}`);
    }
  }
  if (b.email !== undefined) {
    const email = b.email === null ? '' : typeof b.email === 'string' ? b.email.trim().toLowerCase() : null;
    if (email === null || (email && (!EMAIL_RE.test(email) || email.length > 190))) {
      errors.email = ['Format email tidak valid (maks. 190 karakter).'];
    } else if (email) {
      const dup = await query('SELECT 1 FROM users WHERE lower(email) = $1 AND id <> $2', [email, req.user.id]);
      if (dup.rowCount) errors.email = ['Email sudah dipakai akun lain.'];
    }
    if (!errors.email) {
      params.push(email || null);
      sets.push(`email = $${params.length}`);
    }
  }
  if (Object.keys(errors).length) throw invalid(errors);

  if (sets.length) {
    try {
      await query(`UPDATE users SET ${sets.join(', ')}, updated_at = NOW() WHERE id = $1`, params);
    } catch (err) {
      if (err.code === '23505') throw invalid({ email: ['Email sudah dipakai akun lain.'] });
      throw err;
    }
  }
  ok(res, await formatUserResponse(req.user.id), 'Profil berhasil diperbarui.');
}));

// POST /me/photo — unggah foto profil (multipart, field "file")
router.post('/me/photo', requireAuth, uploadLimiter, avatarUpload, wrap(async (req, res) => {
  if (!req.file) throw invalid({ file: ['Berkas foto wajib dilampirkan.'] });
  try {
    const { rows } = await query('SELECT photo_path FROM users WHERE id = $1', [req.user.id]);
    await query('UPDATE users SET photo_path = $2, updated_at = NOW() WHERE id = $1', [req.user.id, `/uploads/avatars/${req.file.filename}`]);
    removeFile(avatarFile(rows[0]?.photo_path));
  } catch (err) {
    removeFile(req.file.path);
    throw err;
  }
  ok(res, await formatUserResponse(req.user.id), 'Foto profil berhasil diperbarui.');
}));

// DELETE /me/photo — hapus foto profil
router.delete('/me/photo', requireAuth, wrap(async (req, res) => {
  const { rows } = await query('SELECT photo_path FROM users WHERE id = $1', [req.user.id]);
  await query('UPDATE users SET photo_path = NULL, updated_at = NOW() WHERE id = $1', [req.user.id]);
  removeFile(avatarFile(rows[0]?.photo_path));
  ok(res, await formatUserResponse(req.user.id), 'Foto profil dihapus.');
}));

// POST /me/phone — ganti nomor HP (wajib kata sandi saat ini); phone_enc & blind index diperbarui bersamaan
router.post('/me/phone', requireAuth, sensitiveLimiter, wrap(async (req, res) => {
  const { phone: rawPhone, current_password: currentPassword } = req.body || {};
  const errors = {};
  const phone = typeof rawPhone === 'string' ? normalizePhone(rawPhone.trim()) : '';
  if (!phone) errors.phone = ['Nomor telepon wajib diisi.'];
  else if (!/^\+?[0-9]{8,20}$/.test(phone)) errors.phone = ['Format nomor telepon tidak valid.'];
  if (!currentPassword) errors.current_password = ['Kata sandi saat ini wajib diisi.'];
  if (Object.keys(errors).length) throw invalid(errors);

  if (!(await passwordMatches(req.user.id, currentPassword))) throw invalid({ current_password: ['Kata sandi saat ini tidak sesuai.'] });

  const hash = blindIndex(phone);
  const dup = await query('SELECT 1 FROM users WHERE phone_hash = $1 AND id <> $2', [hash, req.user.id]);
  if (dup.rowCount) throw invalid({ phone: ['Nomor telepon sudah dipakai akun lain.'] });

  try {
    // Nomor baru belum diverifikasi, sehingga tanda verifikasi dicabut
    await query(
      `UPDATE users SET phone_enc = $2, phone_hash = $3,
              phone_verified_at = CASE WHEN phone_hash = $3 THEN phone_verified_at ELSE NULL END, updated_at = NOW()
        WHERE id = $1`,
      [req.user.id, encrypt(phone), hash]
    );
  } catch (err) {
    if (err.code === '23505') throw invalid({ phone: ['Nomor telepon sudah dipakai akun lain.'] });
    throw err;
  }
  ok(res, await formatUserResponse(req.user.id), 'Nomor telepon berhasil diperbarui.');
}));

// POST /me/password — ganti kata sandi; sesi di perangkat lain dicabut
router.post('/me/password', requireAuth, sensitiveLimiter, wrap(async (req, res) => {
  const { current_password: currentPassword, new_password: newPassword } = req.body || {};
  const errors = {};
  if (!currentPassword) errors.current_password = ['Kata sandi saat ini wajib diisi.'];
  if (typeof newPassword !== 'string' || newPassword.length < 8) errors.new_password = ['Kata sandi baru minimal 8 karakter.'];
  else if (newPassword.length > 200) errors.new_password = ['Kata sandi baru terlalu panjang.'];
  else if (newPassword === currentPassword) errors.new_password = ['Kata sandi baru harus berbeda dari yang lama.'];
  if (Object.keys(errors).length) throw invalid(errors);

  if (!(await passwordMatches(req.user.id, currentPassword))) throw invalid({ current_password: ['Kata sandi saat ini tidak sesuai.'] });

  await query('UPDATE users SET password = $2, updated_at = NOW() WHERE id = $1', [req.user.id, await bcrypt.hash(newPassword, 10)]);
  const { rows } = await query(
    'UPDATE sessions SET revoked_at = NOW() WHERE user_id = $1 AND id <> $2 AND revoked_at IS NULL RETURNING id',
    [req.user.id, req.sessionId]
  );
  closeStreams(req.user.id, rows.map((r) => r.id));
  ok(res, { revoked_sessions: rows.length }, 'Kata sandi berhasil diganti. Sesi di perangkat lain telah dikeluarkan.');
}));

// GET /me/sessions — sesi login yang masih aktif
router.get('/me/sessions', requireAuth, wrap(async (req, res) => {
  const { rows } = await query(
    `SELECT id, ip_address, user_agent, created_at, expires_at FROM sessions
      WHERE user_id = $1 AND revoked_at IS NULL AND expires_at > NOW() ORDER BY created_at DESC`,
    [req.user.id]
  );
  ok(res, rows.map((s) => ({ ...s, is_current: s.id === req.sessionId })));
}));

// POST /me/sessions/revoke-others — keluar dari semua perangkat lain
router.post('/me/sessions/revoke-others', requireAuth, wrap(async (req, res) => {
  const { rows } = await query(
    'UPDATE sessions SET revoked_at = NOW() WHERE user_id = $1 AND id <> $2 AND revoked_at IS NULL RETURNING id',
    [req.user.id, req.sessionId]
  );
  closeStreams(req.user.id, rows.map((r) => r.id));
  ok(res, { revoked_sessions: rows.length }, 'Berhasil keluar dari semua perangkat lain.');
}));

// DELETE /me/sessions/:id — keluarkan satu sesi (bukan sesi yang sedang dipakai)
router.delete('/me/sessions/:id', requireAuth, wrap(async (req, res) => {
  const id = String(req.params.id);
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new HttpError(404, 'Sesi tidak ditemukan.');
  if (id === req.sessionId) return fail(res, 422, 'Gunakan tombol Keluar untuk mengakhiri sesi yang sedang dipakai.');
  const { rowCount } = await query(
    'UPDATE sessions SET revoked_at = NOW() WHERE id = $1 AND user_id = $2 AND revoked_at IS NULL',
    [id, req.user.id]
  );
  if (!rowCount) throw new HttpError(404, 'Sesi tidak ditemukan.');
  closeStreams(req.user.id, [id]);
  ok(res, null, 'Sesi berhasil dikeluarkan.');
}));

// POST /me/become-provider — akun pembeli mendaftar juga sebagai mitra (profil dibuat sebagai draf)
router.post('/me/become-provider', requireAuth, wrap(async (req, res) => {
  if (req.user.roles.includes('provider')) return fail(res, 422, 'Akun Anda sudah terdaftar sebagai mitra.');
  if (req.user.roles.includes('admin')) return fail(res, 422, 'Akun administrator tidak dapat menjadi mitra.');

  const b = req.body || {};
  const errors = {};
  const displayName = typeof b.display_name === 'string' ? b.display_name.trim() : '';
  if (!displayName) errors.display_name = ['Nama usaha / tampilan wajib diisi.'];
  else if (displayName.length > 130) errors.display_name = ['Nama usaha maksimal 130 karakter.'];
  const areaId = Number(b.base_area_id);
  const area = Number.isInteger(areaId)
    ? (await query(`SELECT id, center_latitude, center_longitude FROM areas WHERE id = $1 AND area_type = 'district'`, [areaId])).rows[0]
    : null;
  if (!area) errors.base_area_id = ['Kecamatan domisili usaha wajib dipilih.'];
  if (Object.keys(errors).length) throw invalid(errors);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      `INSERT INTO provider_profiles (user_id, display_name, base_area_id, approximate_latitude, approximate_longitude,
                                      onboarding_status, is_available)
       VALUES ($1, $2, $3, $4, $5, 'draft', TRUE) ON CONFLICT (user_id) DO NOTHING`,
      [req.user.id, displayName, area.id, area.center_latitude, area.center_longitude]
    );
    await client.query('INSERT INTO provider_service_areas (provider_id, area_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [req.user.id, area.id]);
    await client.query(
      `INSERT INTO user_roles (user_id, role_id) SELECT $1, id FROM roles WHERE code = 'provider' ON CONFLICT DO NOTHING`,
      [req.user.id]
    );
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
  ok(res, await formatUserResponse(req.user.id), 'Akun mitra berhasil dibuat. Lengkapi profil lalu ajukan verifikasi.', 201);
}));

export default router;
