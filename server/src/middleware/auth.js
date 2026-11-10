// Autentikasi berbasis sesi:
// - Saat login, server membuat baris di tabel `sessions` dan mengirim JWT (berisi id sesi) lewat cookie httpOnly.
// - Setiap request, JWT diverifikasi DAN sesi dicek di database (belum dicabut, belum kedaluwarsa).
// - Saat logout, sesi dicabut (revoked_at diisi) sehingga token lama tidak bisa dipakai lagi.
import jwt from 'jsonwebtoken';
import { query } from '../db.js';
import { fail } from '../utils/http.js';

export const COOKIE_NAME = 'skilloka_token';

async function resolveUser(req) {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token) return null;
  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return null;
  }
  const { rows } = await query(
    `SELECT u.id, u.full_name, u.email, u.account_status,
            COALESCE(array_agg(r.code) FILTER (WHERE r.code IS NOT NULL), '{}') AS roles
       FROM sessions s
       JOIN users u ON u.id = s.user_id AND u.deleted_at IS NULL
       LEFT JOIN user_roles ur ON ur.user_id = u.id
       LEFT JOIN roles r ON r.id = ur.role_id
      WHERE s.id = $1 AND s.revoked_at IS NULL AND s.expires_at > NOW()
      GROUP BY u.id`,
    [payload.sid]
  );
  if (!rows[0] || rows[0].account_status !== 'active') return null;
  const user = rows[0];
  user.primary_role = user.roles.includes('admin') ? 'admin' : user.roles.includes('provider') ? 'provider' : 'buyer';
  req.sessionId = payload.sid;
  return user;
}

/** Wajib login. Mengisi req.user = { id, full_name, email, roles[], primary_role }. */
export async function requireAuth(req, res, next) {
  try {
    const user = await resolveUser(req);
    if (!user) return fail(res, 401, 'Silakan masuk ke akun Anda terlebih dahulu.');
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

/** Login opsional (untuk endpoint publik yang tampil berbeda bila pengguna login). */
export async function optionalAuth(req, res, next) {
  try {
    req.user = await resolveUser(req);
    next();
  } catch (err) {
    next(err);
  }
}

/** Batasi berdasarkan peran, contoh: requireRole('provider'), requireRole('admin'). Dipakai SETELAH requireAuth. */
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.some((r) => req.user.roles.includes(r))) {
      return fail(res, 403, 'Anda tidak memiliki akses ke fitur ini.');
    }
    next();
  };
}
