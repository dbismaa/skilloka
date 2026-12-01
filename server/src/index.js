// Titik masuk server REST API SKILLOKA (Node.js + Express + PostgreSQL)
import 'dotenv/config';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { waitForDatabase } from './db.js';
import { migrate } from './migrate.js';
import { fail } from './utils/http.js';
import authRoutes from './routes/auth.js';
import catalogRoutes from './routes/catalog.js';
import notificationRoutes from './routes/notifications.js';
import osmRoutes from './routes/osm.js';
import chatRoutes from './routes/chat.js';
import buyerRoutes from './routes/buyer.js';
import providerRoutes from './routes/provider.js';
import adminRoutes from './routes/admin.js';
import accountRoutes from './routes/account.js';
import { originCheck } from './middleware/security.js';
import { startRealtime } from './realtime.js';
import { scheduleMaintenance, maintenanceOnRequest } from './maintenance.js';
import { STORAGE_DIR, ensureLocalFile } from './storage.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Gagal cepat: server tidak boleh melayani request dengan rahasia bawaan / kunci enkripsi yang salah
function assertSecrets() {
  const problems = [];
  const jwt = process.env.JWT_SECRET || '';
  if (jwt.length < 32 || jwt === 'ganti-dengan-rahasia-jwt-yang-panjang') {
    problems.push('JWT_SECRET belum diisi dengan string acak minimal 32 karakter.');
  }
  if (!/^[0-9a-fA-F]{64}$/.test(process.env.ENCRYPTION_KEY || '')) {
    problems.push('ENCRYPTION_KEY harus 64 karakter heksadesimal (32 byte).');
  }
  if (!process.env.DATABASE_URL) problems.push('DATABASE_URL belum diisi.');
  if (problems.length) throw new Error(`Konfigurasi server/.env tidak aman: ${problems.join(' ')}`);
}
assertSecrets();

// Di Vercel aplikasi berjalan sebagai fungsi serverless: tidak ada app.listen, Vercel yang memanggil `app`
const IS_SERVERLESS = Boolean(process.env.VERCEL);
fs.mkdirSync(path.join(STORAGE_DIR, 'public'), { recursive: true });
fs.mkdirSync(path.join(STORAGE_DIR, 'private'), { recursive: true });

// Hasil build React (npm run build). Bila ada, server ini sekaligus menyajikan frontend,
// sehingga saat di-hosting cukup satu alamat untuk halaman web dan REST API.
const CLIENT_DIST = path.join(__dirname, '..', '..', 'client', 'dist');
const HAS_CLIENT = fs.existsSync(path.join(CLIENT_DIST, 'index.html'));

export const app = express();
const PORT = Number(process.env.PORT) || 5000;

// Di hosting, aplikasi berada di belakang proxy HTTPS: percayai header proxy agar
// alamat IP (rate limit) dan protokol https terbaca benar.
if (process.env.NODE_ENV === 'production' || IS_SERVERLESS) app.set('trust proxy', 1);

// Serverless: basis data disiapkan sekali per instans; setiap request menunggu sampai siap
let ready = null;
if (IS_SERVERLESS) {
  app.use((req, res, next) => {
    ready ??= waitForDatabase(5, 500).then(migrate);
    ready.then(() => next()).catch((err) => {
      ready = null; // coba lagi pada request berikutnya
      next(err);
    });
  });
}

// Header keamanan HTTP. CSP hanya mengizinkan sumber yang memang dipakai halaman:
// font (fonts.bunny.net), Leaflet (unpkg.com), dan ubin peta OpenStreetMap.
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'same-site' },
    // OpenStreetMap menolak permintaan ubin peta tanpa header Referer, jadi asal situs tetap dikirim
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", 'https://unpkg.com'],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.bunny.net', 'https://unpkg.com'],
        fontSrc: ["'self'", 'data:', 'https://fonts.bunny.net'],
        imgSrc: ["'self'", 'data:', 'blob:', 'https://*.openstreetmap.org', 'https://unpkg.com'],
        connectSrc: ["'self'"],
      },
    },
  })
);
app.use(cors({ origin: (process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(',').map((o) => o.trim()), credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());
app.use('/api', originCheck);
if (IS_SERVERLESS) app.use('/api', maintenanceOnRequest);

// File unggahan publik (foto layanan, portofolio, foto profil). File privat (bukti kerja, dokumen verifikasi,
// lampiran chat) TIDAK disajikan di sini. Bila file tidak ada di folder, dipulihkan dulu dari basis data.
const PUBLIC_DIR = path.join(STORAGE_DIR, 'public');
app.use('/uploads', (req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();
  let rel;
  try {
    rel = decodeURIComponent(req.path);
  } catch {
    return next();
  }
  const abs = path.resolve(PUBLIC_DIR, '.' + rel);
  if (!abs.startsWith(PUBLIC_DIR + path.sep)) return next(); // cegah path traversal
  ensureLocalFile(abs).then(() => next(), next);
});
app.use('/uploads', express.static(PUBLIC_DIR, { maxAge: '1d' }));

app.get('/api/health', (req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));

const v1 = express.Router();
v1.use(authRoutes);
v1.use(catalogRoutes);
v1.use(notificationRoutes);
v1.use(osmRoutes);
v1.use(chatRoutes);
v1.use(buyerRoutes);
v1.use(providerRoutes);
v1.use(adminRoutes);
v1.use(accountRoutes);
app.use('/api/v1', v1);

app.use('/api', (req, res) => fail(res, 404, 'Endpoint tidak ditemukan.'));

// Frontend React: file statis + index.html untuk semua alamat halaman (routing di sisi browser)
if (HAS_CLIENT) {
  app.use(express.static(CLIENT_DIST, { index: false, maxAge: '1h' }));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/uploads/')) return next();
    res.set('Cache-Control', 'no-cache');
    res.sendFile(path.join(CLIENT_DIST, 'index.html'));
  });
}

// Penanganan error terpusat: detail error hanya dicatat di server, tidak dikirim ke klien
app.use((err, req, res, next) => {
  if (err.status && err.status < 500) return fail(res, err.status, err.message, err.errors);
  if (err.type === 'entity.parse.failed') return fail(res, 400, 'Format JSON tidak valid.');
  if (err.code === 'LIMIT_FILE_SIZE') return fail(res, 422, 'Ukuran file terlalu besar (maks. 5 MB).');
  console.error('[error]', err);
  return fail(res, 500, 'Terjadi kesalahan pada server.');
});

async function start() {
  await waitForDatabase();
  await migrate();
  startRealtime();
  scheduleMaintenance();
  app.listen(PORT, () => console.log(`[api] SKILLOKA REST API berjalan di http://localhost:${PORT}`));
}

if (!IS_SERVERLESS) {
  start().catch((err) => {
    console.error('[api] Gagal menyalakan server:', err.message);
    process.exit(1);
  });
}
