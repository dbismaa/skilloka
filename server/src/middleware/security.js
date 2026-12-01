// Pertahanan tambahan untuk request yang mengubah data: pemeriksaan asal (Origin) dan pembatasan laju.
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import { fail } from '../utils/http.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

const allowedOrigins = () =>
  (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean);

function originOf(value) {
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

/**
 * Menolak request mutasi (POST/PUT/PATCH/DELETE) yang datang dari situs lain.
 * Cookie sesi sudah sameSite=lax; pemeriksaan ini adalah lapisan kedua terhadap CSRF.
 * Request tanpa header Origin maupun Referer (mis. dari skrip uji / aplikasi non-browser) tetap diterima,
 * karena serangan CSRF selalu berasal dari browser yang mengirim salah satu header tersebut.
 */
export function originCheck(req, res, next) {
  if (SAFE_METHODS.has(req.method)) return next();
  const source = req.get('origin') ? originOf(req.get('origin')) : req.get('referer') ? originOf(req.get('referer')) : undefined;
  if (source === undefined) return next();
  const self = `${req.protocol}://${req.get('host')}`;
  if (source && (source === self || allowedOrigins().includes(source))) return next();
  return fail(res, 403, 'Permintaan ditolak karena berasal dari situs yang tidak dikenal.');
}

const limiter = (windowMs, limit, message) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    // Pengguna login dibatasi per akun; pengunjung dibatasi per alamat IP
    keyGenerator: (req) => (req.user ? `u:${req.user.id}` : ipKeyGenerator(req.ip)),
    message: { success: false, message },
  });

// Reverse geocoding diteruskan ke Nominatim yang kuotanya terbatas
export const osmLimiter = limiter(60 * 1000, 30, 'Terlalu banyak permintaan peta. Coba lagi sebentar lagi.');
export const inquiryLimiter = limiter(60 * 60 * 1000, 20, 'Terlalu banyak permintaan layanan dalam satu jam. Coba lagi nanti.');
export const messageLimiter = limiter(60 * 1000, 40, 'Anda mengirim pesan terlalu cepat. Tunggu sebentar.');
export const uploadLimiter = limiter(10 * 60 * 1000, 40, 'Terlalu banyak unggahan berkas. Coba lagi beberapa menit lagi.');
export const reportLimiter = limiter(60 * 60 * 1000, 10, 'Terlalu banyak laporan dalam satu jam. Coba lagi nanti.');
export const sensitiveLimiter = limiter(15 * 60 * 1000, 10, 'Terlalu banyak percobaan. Coba lagi dalam 15 menit.');
