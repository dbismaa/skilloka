// REST API autentikasi: data pengguna aktif, masuk, daftar, keluar (+ akun demo khusus mode pengembangan).
// Sesi: baris di tabel `sessions` + JWT (berisi id sesi) di cookie httpOnly. Logout mencabut sesi di database.
import { Router } from 'express';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import { query, pool } from '../db.js';
import { encrypt, safeDecrypt, blindIndex, normalizePhone } from '../utils/crypto.js';
import { requireAuth, COOKIE_NAME } from '../middleware/auth.js';
import { ok, fail, wrap } from '../utils/http.js';
import { closeStreams } from '../realtime.js';

const router = Router();
const SESSION_HOURS = 8;
// Akun demo hanya aktif bila ENABLE_DEMO_AUTH=true (mode pengembangan). Di produksi kedua endpoint demo menjawab 404.
const DEMO_ENABLED = () => process.env.ENABLE_DEMO_AUTH === 'true';
const DEMO_USER_IDS = [1, 2, 3, 4, 7];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Hash palsu: tetap menjalankan bcrypt saat akun tidak ditemukan agar waktu respons tidak membocorkan akun terdaftar
const DUMMY_HASH = bcrypt.hashSync('skilloka-dummy-password', 10);

export const cookieOptions = () => ({
  httpOnly: true, // tidak bisa dibaca JavaScript di browser (melindungi dari XSS)
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  path: '/',
});

// Batasi percobaan login/daftar untuk mencegah brute force
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skipSuccessfulRequests: true, // hanya percobaan gagal yang dihitung
  message: { success: false, message: 'Terlalu banyak percobaan masuk. Coba lagi dalam 15 menit.' },
});

/** Membuat sesi baru di database lalu mengirim JWT lewat cookie httpOnly. */
export async function startSession(req, res, userId) {
  const sessionId = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + SESSION_HOURS * 60 * 60 * 1000);

  await query(
    'INSERT INTO sessions (id, user_id, ip_address, user_agent, expires_at) VALUES ($1, $2, $3, $4, $5)',
    [sessionId, userId, (req.ip || '').slice(0, 45) || null, req.get('user-agent') || null, expiresAt]
  );

  const token = jwt.sign({ sid: sessionId, uid: userId }, process.env.JWT_SECRET, { expiresIn: `${SESSION_HOURS}h` });
  res.cookie(COOKIE_NAME, token, { ...cookieOptions(), maxAge: SESSION_HOURS * 60 * 60 * 1000 });
}

/**
 * Mengambil pengguna + relasi (peran, profil mitra, alamat utama) lalu memformat
 * persis seperti formatUserResponse() di PHP. Nomor HP & alamat didekripsi di sini.
 */
export async function loadFormattedUsers(ids) {
  const { rows } = await query(
    `SELECT u.id, u.full_name, u.phone_enc, u.email, u.photo_path, u.account_status, u.phone_verified_at,
            COALESCE((SELECT array_agg(r.code ORDER BY r.id)
                        FROM user_roles ur JOIN roles r ON r.id = ur.role_id
                       WHERE ur.user_id = u.id), '{}') AS roles,
            pp.user_id AS pp_user_id, pp.display_name, pp.bio, pp.onboarding_status, pp.is_available,
            ba.name AS base_area_name,
            ad.id AS address_id, ad.label AS address_label, ad.full_address_enc, aa.name AS address_area_name
       FROM users u
       LEFT JOIN provider_profiles pp ON pp.user_id = u.id
       LEFT JOIN areas ba ON ba.id = pp.base_area_id
       LEFT JOIN LATERAL (
              SELECT a.id, a.label, a.full_address_enc, a.area_id
                FROM user_addresses a
               WHERE a.user_id = u.id AND a.deleted_at IS NULL
               ORDER BY a.is_default DESC, a.id
               LIMIT 1) ad ON TRUE
       LEFT JOIN areas aa ON aa.id = ad.area_id
      WHERE u.id = ANY($1::bigint[]) AND u.deleted_at IS NULL
      ORDER BY u.id`,
    [ids]
  );

  return rows.map((u) => {
    const roles = u.roles;
    return {
      id: Number(u.id),
      full_name: u.full_name,
      phone: safeDecrypt(u.phone_enc),
      email: u.email,
      photo_path: u.photo_path,
      account_status: u.account_status,
      phone_verified: u.phone_verified_at !== null,
      roles,
      primary_role: roles.includes('admin') ? 'admin' : roles.includes('provider') ? 'provider' : 'buyer',
      provider_profile: u.pp_user_id
        ? {
            display_name: u.display_name,
            bio: u.bio,
            onboarding_status: u.onboarding_status,
            is_available: Boolean(u.is_available),
            base_area_name: u.base_area_name ?? null,
          }
        : null,
      primary_address: u.address_id
        ? {
            id: Number(u.address_id),
            label: u.address_label,
            full_address: safeDecrypt(u.full_address_enc),
            area_name: u.address_area_name ?? null,
          }
        : null,
    };
  });
}

export async function formatUserResponse(userId) {
  return (await loadFormattedUsers([userId]))[0] || null;
}

/** Menyamarkan nomor HP untuk endpoint publik, mis. 081234567890 -> 0812****7890 */
const maskPhone = (p) => (p && p.length > 8 ? `${p.slice(0, 4)}${'*'.repeat(p.length - 8)}${p.slice(-4)}` : p);

// GET /auth/demo-users — daftar akun demo (hanya mode pengembangan)
router.get(
  '/auth/demo-users',
  wrap(async (req, res) => {
    if (!DEMO_ENABLED()) return fail(res, 404, 'Endpoint tidak ditemukan.');
    const users = await loadFormattedUsers(DEMO_USER_IDS);
    ok(
      res,
      users.map(({ email, primary_address, ...u }) => ({ ...u, phone: maskPhone(u.phone) }))
    );
  })
);

// POST /auth/demo-login — masuk 1-klik sebagai akun demo (hanya mode pengembangan).
// Sandi demo tidak pernah dikirim ke / disimpan di kode frontend.
router.post(
  '/auth/demo-login',
  authLimiter,
  wrap(async (req, res) => {
    if (!DEMO_ENABLED()) return fail(res, 404, 'Endpoint tidak ditemukan.');
    const userId = Number(req.body?.user_id);
    if (!DEMO_USER_IDS.includes(userId)) return fail(res, 422, 'Akun demo tidak dikenal.');
    const { rows } = await query(`SELECT id FROM users WHERE id = $1 AND deleted_at IS NULL AND account_status = 'active'`, [userId]);
    if (!rows[0]) return fail(res, 422, 'Akun demo tidak tersedia.');
    await query('UPDATE users SET last_login_at = NOW(), updated_at = NOW() WHERE id = $1', [userId]);
    await startSession(req, res, userId);
    ok(res, await formatUserResponse(userId), 'Berhasil masuk ke akun.');
  })
);

// GET /auth/me — pengguna yang sedang login (401 bila belum login)
router.get(
  '/auth/me',
  requireAuth,
  wrap(async (req, res) => {
    ok(res, await formatUserResponse(req.user.id));
  })
);

// POST /auth/login — field `login` berisi nomor HP atau email
router.post(
  '/auth/login',
  authLimiter,
  wrap(async (req, res) => {
    const login = typeof req.body?.login === 'string' ? req.body.login.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    const errors = {};
    if (!login) errors.login = ['Nomor telepon atau email wajib diisi.'];
    if (!password) errors.password = ['Kata sandi wajib diisi.'];
    if (Object.keys(errors).length) return fail(res, 422, 'Data yang dikirim tidak valid.', errors);

    // Nomor HP dicari lewat blind index (kolom phone terenkripsi), email dicari langsung
    const { rows } = await query(
      `SELECT id, password, account_status FROM users
        WHERE deleted_at IS NULL AND (phone_hash = $1 OR lower(email) = lower($2))
        ORDER BY id LIMIT 1`,
      [blindIndex(normalizePhone(login)), login]
    );
    const user = rows[0];
    const valid = await bcrypt.compare(password, user ? user.password : DUMMY_HASH);

    if (!user || !valid) {
      return fail(res, 422, 'Nomor telepon/email atau kata sandi tidak sesuai.');
    }
    if (user.account_status !== 'active') {
      return fail(res, 403, 'Akun Anda sedang tidak aktif. Silakan hubungi admin SKILLOKA.');
    }

    await query('UPDATE users SET last_login_at = NOW(), updated_at = NOW() WHERE id = $1', [user.id]);
    await startSession(req, res, user.id);

    ok(res, await formatUserResponse(user.id), 'Berhasil masuk ke akun.');
  })
);

// POST /auth/register — daftar sebagai pembeli atau mitra, lalu langsung login
router.post(
  '/auth/register',
  authLimiter,
  wrap(async (req, res) => {
    const b = req.body || {};
    const str = (v) => (typeof v === 'string' ? v.trim() : v === undefined || v === null ? '' : null);
    const fullName = str(b.full_name);
    const phoneRaw = str(b.phone);
    const email = str(b.email);
    const password = typeof b.password === 'string' ? b.password : '';
    const role = b.role;
    const workshopAddress = str(b.workshop_address);
    const baseAreaId = b.base_area_id === undefined || b.base_area_id === null || b.base_area_id === '' ? null : Number(b.base_area_id);

    const errors = {};
    if (!fullName) errors.full_name = ['Nama lengkap wajib diisi.'];
    else if (fullName.length > 120) errors.full_name = ['Nama lengkap maksimal 120 karakter.'];

    const phone = phoneRaw ? normalizePhone(phoneRaw) : '';
    if (!phoneRaw) errors.phone = ['Nomor telepon wajib diisi.'];
    else if (phoneRaw.length > 25) errors.phone = ['Nomor telepon maksimal 25 karakter.'];
    else if (!/^\+?[0-9]{8,20}$/.test(phone)) errors.phone = ['Format nomor telepon tidak valid.'];

    if (email === null || (email && (!EMAIL_RE.test(email) || email.length > 190))) {
      errors.email = ['Format email tidak valid (maks. 190 karakter).'];
    }
    if (password.length < 8) errors.password = ['Kata sandi minimal 8 karakter.'];
    if (!['buyer', 'provider'].includes(role)) errors.role = ['Peran harus buyer atau provider.'];
    if (workshopAddress === null) errors.workshop_address = ['Alamat harus berupa teks.'];
    if (baseAreaId !== null && !Number.isInteger(baseAreaId)) errors.base_area_id = ['Wilayah yang dipilih tidak valid.'];

    // Cek keunikan nomor HP (lewat blind index) dan email
    if (!errors.phone) {
      const dup = await query('SELECT 1 FROM users WHERE phone_hash = $1', [blindIndex(phone)]);
      if (dup.rowCount) errors.phone = ['Nomor telepon sudah terdaftar.'];
    }
    if (email && !errors.email) {
      const dup = await query('SELECT 1 FROM users WHERE lower(email) = lower($1)', [email]);
      if (dup.rowCount) errors.email = ['Email sudah terdaftar.'];
    }
    if (baseAreaId !== null && !errors.base_area_id) {
      const area = await query('SELECT 1 FROM areas WHERE id = $1', [baseAreaId]);
      if (!area.rowCount) errors.base_area_id = ['Wilayah yang dipilih tidak valid.'];
    }
    if (Object.keys(errors).length) return fail(res, 422, 'Data yang dikirim tidak valid.', errors);

    const passwordHash = await bcrypt.hash(password, 10);
    const client = await pool.connect();
    let userId;
    try {
      await client.query('BEGIN');

      const inserted = await client.query(
        `INSERT INTO users (full_name, phone_enc, phone_hash, email, password, account_status, phone_verified_at)
         VALUES ($1, $2, $3, $4, $5, 'active', NOW()) RETURNING id`,
        [fullName, encrypt(phone), blindIndex(phone), email ? email.toLowerCase() : null, passwordHash]
      );
      userId = inserted.rows[0].id;

      await client.query(
        `INSERT INTO user_roles (user_id, role_id) SELECT $1, id FROM roles WHERE code = $2`,
        [userId, role]
      );

      // Wilayah pilihan pengguna (atau kecamatan pertama bila tidak memilih); titik tengahnya dipakai sebagai lokasi awal
      const area = (
        await client.query(
          `SELECT id, center_latitude, center_longitude FROM areas
            WHERE ($1::bigint IS NOT NULL AND id = $1::bigint) OR ($1::bigint IS NULL AND area_type = 'district')
            ORDER BY id LIMIT 1`,
          [baseAreaId]
        )
      ).rows[0];
      if (!area) throw Object.assign(new Error('Data wilayah belum tersedia.'), { status: 422 });

      if (role === 'provider') {
        // Profil mitra dibuat sebagai draf: baru tampil di katalog setelah diajukan dan disetujui admin
        await client.query(
          `INSERT INTO provider_profiles (user_id, display_name, base_area_id, workshop_address,
                                          approximate_latitude, approximate_longitude, onboarding_status, is_available)
           VALUES ($1, $2, $3, $4, $5, $6, 'draft', TRUE)`,
          [userId, fullName, area.id, workshopAddress || null, area.center_latitude, area.center_longitude]
        );
        await client.query('INSERT INTO provider_service_areas (provider_id, area_id) VALUES ($1, $2)', [userId, area.id]);
      } else if (workshopAddress) {
        // Alamat pertama pembeli (bila diisi saat daftar): nama, nomor HP & alamat disimpan terenkripsi
        await client.query(
          `INSERT INTO user_addresses (user_id, area_id, label, recipient_name_enc, recipient_phone_enc, full_address_enc,
                                       latitude, longitude, is_default)
           VALUES ($1, $2, 'Alamat Utama', $3, $4, $5, $6, $7, TRUE)`,
          [userId, area.id, encrypt(fullName), encrypt(phone), encrypt(workshopAddress), area.center_latitude, area.center_longitude]
        );
      }

      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      // Pendaftaran bersamaan dengan nomor/email yang sama
      if (err.code === '23505') {
        return fail(res, 422, 'Data yang dikirim tidak valid.', { phone: ['Nomor telepon atau email sudah terdaftar.'] });
      }
      throw err;
    } finally {
      client.release();
    }

    await query('UPDATE users SET last_login_at = NOW() WHERE id = $1', [userId]);
    await startSession(req, res, userId);
    ok(res, await formatUserResponse(userId), 'Pendaftaran akun berhasil.', 201);
  })
);

// POST /auth/logout — mencabut sesi saat ini sehingga token lama tidak berlaku lagi
router.post(
  '/auth/logout',
  requireAuth,
  wrap(async (req, res) => {
    await query('UPDATE sessions SET revoked_at = NOW() WHERE id = $1 AND revoked_at IS NULL', [req.sessionId]);
    closeStreams(req.user.id, [req.sessionId]);
    res.clearCookie(COOKIE_NAME, cookieOptions());
    ok(res, null, 'Berhasil keluar sesi.');
  })
);

export default router;
