# SKILLOKA

Marketplace jasa lokal: pelanggan mencari penyedia jasa di sekitarnya (di daftar maupun di peta), mengajukan permintaan, menerima penawaran dengan rincian biaya, lalu memantau pesanan sampai selesai. Mitra penyedia jasa bekerja dengan datang ke lokasi (onsite), di kios/bengkel (workshop), atau jarak jauh (remote).

Dibangun dengan **Node.js (Express)**, **React JS (Vite + Tailwind CSS)**, dan **PostgreSQL**. Peta memakai Leaflet dan OpenStreetMap.

## Fitur

**Pelanggan**
- Katalog jasa dengan filter kota, kecamatan, kategori, cara layanan, dan rentang harga; urutan terbaru, terdekat, harga, atau rating; paginasi; alamat halaman bisa dibagikan.
- Peta "Lihat Sekitar": sebaran layanan, posisi pengguna, lingkaran jangkauan mitra, dan "cari di area peta ini".
- Detail layanan dengan galeri foto, profil publik mitra beserta portofolio, simpan layanan (favorit), dan lapor layanan.
- Permintaan layanan dengan pengecekan hari buka dan tanggal libur mitra; halaman "Permintaan Saya".
- Penawaran resmi dengan rincian biaya dan masa berlaku.
- Pesanan: riwayat status, pembatalan sebelum mitra berangkat, persetujuan perubahan biaya, konfirmasi selesai, ulasan, dan komplain dengan foto bukti.
- Chat dengan mitra (teks dan foto) serta notifikasi waktu nyata.
- Buku alamat dengan titik lokasi di peta; pengaturan akun (profil, foto, nomor HP, kata sandi, sesi login).

**Mitra**
- Profil kios, unggah dokumen verifikasi, dan pengajuan verifikasi ke admin.
- Menanggapi permintaan dan menyusun penawaran (ditolak bila bentrok dengan pesanan lain atau tanggal libur).
- Alur pesanan: berangkat, mulai kerja, ajukan selesai, atau batalkan dengan alasan.
- Perubahan biaya (tambahan atau potongan, beberapa item) dan foto bukti kerja (berkas privat).
- Layanan dengan galeri foto, portofolio, jadwal mingguan, hari libur, dan wilayah layanan.

**Admin**
- Antrean verifikasi mitra (setujui/tolak dengan alasan, lihat dokumen), moderasi layanan, laporan layanan, pesanan, sengketa (putusan menentukan kelanjutan pesanan), dan log audit.

**Keamanan**
- **Sesi**: JWT di cookie httpOnly, sesi dicatat di tabel `sessions` dan dicabut di server saat logout atau ganti kata sandi.
- **Pembatasan akses**: setiap endpoint dicek perannya, dan pengguna hanya bisa mengakses data miliknya sendiri.
- **Privasi kontak**: nomor HP dan alamat lengkap pelanggan baru dibuka kepada mitra setelah pesanan terbit.
- **Enkripsi AES-256-GCM** untuk nomor HP, buku alamat, isi chat, deskripsi permintaan, alamat tujuan pesanan, dan kronologi sengketa; **blind index HMAC-SHA256** agar login dengan nomor HP tetap bisa.
- **Kata sandi** di-hash dengan bcrypt.
- **Proteksi lain**: query berparameter, Helmet dengan CSP `script-src 'self'`, pemeriksaan Origin untuk request yang mengubah data, rate limit (login, peta, permintaan, chat, unggahan), validasi isi file unggahan, dan berkas privat yang hanya bisa dibuka pihak terkait.
- Server menolak menyala bila `JWT_SECRET` masih bawaan/pendek atau `ENCRYPTION_KEY` tidak valid.

## Struktur folder

```
server/                    REST API Node.js + Express
  src/index.js             titik masuk; semua route di /api/v1
  src/schema.sql           skema PostgreSQL (kolom *_enc = terenkripsi)
  src/seed.js              data contoh
  src/utils/crypto.js      encrypt(), decrypt(), blindIndex() — AES-256-GCM & HMAC
  src/middleware/auth.js   requireAuth / requireRole (sesi + JWT)
  src/utils/schedule.js    aturan jadwal mitra (jam buka, libur, bentrok pesanan)
  src/utils/upload.js      unggah gambar (cek tipe + isi file)
  src/middleware/security.js  pemeriksaan Origin dan rate limit
  src/realtime.js          notifikasi & chat waktu nyata (SSE + LISTEN/NOTIFY)
  src/maintenance.js       pekerjaan berkala (sesi lama, penawaran kedaluwarsa, selesai otomatis)
  src/routes/              auth, account, catalog, buyer, provider, chat, admin, notifications, osm
  scripts/api-test.js      pengujian otomatis REST API
  storage/                 file unggahan (public = foto layanan/portofolio/profil, private = bukti & dokumen)
client/                    Frontend React JS
  src/api/                 penghubung React ↔ REST API
  src/context/AuthContext.jsx  status login dari GET /api/v1/auth/me
  src/routes/AppRouter.jsx daftar rute (halaman dimuat saat dibuka)
  src/pages/               halaman publik, pelanggan, mitra, admin, akun
  public/images/services/  foto layanan & portofolio
```

## Menjalankan aplikasi

Kebutuhan: Node.js 18 atau lebih baru, serta PostgreSQL 14 atau lebih baru.

1. Buat database UTF8:
   ```sql
   CREATE DATABASE skilloka WITH ENCODING 'UTF8' TEMPLATE template0;
   ```
2. Siapkan aplikasi:
   ```bash
   npm run install:all
   cp server/.env.example server/.env   # isi DATABASE_URL, JWT_SECRET, ENCRYPTION_KEY
   npm run dev                          # REST API (port 5000) + React (port 5173)
   ```
3. Buka http://localhost:5173. Tabel dan data contoh dibuat otomatis saat server pertama kali jalan.

Untuk membuat `ENCRYPTION_KEY`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Untuk mengembalikan database ke data awal, jalankan `npm run db:reset`. Pengujian otomatis REST API (alur pesanan, otorisasi lintas pengguna, jadwal, sengketa) dijalankan dengan `npm --prefix server test` saat server menyala; data ujinya dihapus kembali setelah selesai. Kalau belum memasang PostgreSQL, gunakan `npm run dev:embedded-db` (PostgreSQL portabel di port 5433).

### Menjalankan secara online (hosting)

Server Node.js ikut menyajikan hasil build React, jadi cukup satu layanan web dan satu basis data PostgreSQL. Contoh dengan Render + Neon:

1. Buat basis data PostgreSQL (mis. di Neon) dan salin string koneksinya (`...?sslmode=require`).
2. Di Render, buat Web Service dari repo ini (berkas `render.yaml` sudah menyiapkan perintahnya):
   - Build: `npm run build:deploy`
   - Start: `npm start`
3. Isi environment variable: `NODE_ENV=production`, `DATABASE_URL`, `JWT_SECRET`, dan `ENCRYPTION_KEY` (64 karakter heksadesimal, jangan diganti setelah ada data).

Tabel dan data contoh dibuat otomatis saat server pertama kali menyala.

Alternatif tanpa kartu kredit: **Vercel + Neon**. Impor repo ini di Vercel (berkas `vercel.json` sudah mengatur build React dan menjalankan REST API sebagai fungsi serverless lewat `api/index.mjs`), lalu isi `DATABASE_URL`, `JWT_SECRET`, dan `ENCRYPTION_KEY`. File unggahan (portofolio, bukti kerja) disalin ke tabel `stored_files` di PostgreSQL, sehingga tetap ada walau folder hosting dikosongkan.

Catatan hosting:
- Notifikasi waktu nyata (SSE) hanya aktif di server yang terus menyala (mis. Render). Di Vercel (serverless) aplikasi otomatis memakai polling.
- Verifikasi nomor HP/email lewat OTP dan fitur lupa kata sandi belum tersedia karena memerlukan layanan pengirim SMS/email.

### Akun contoh

Data contoh berisi akun berikut. Kata sandinya diambil dari `SEED_PASSWORD` saat data contoh dibuat (bawaan `password123`). **Untuk hosting publik, isi `SEED_PASSWORD` dengan nilai rahasia sebelum server pertama kali menyala, atau ganti kata sandi akun-akun ini (terutama admin) di halaman Akun.** Login bisa dengan email atau nomor HP.

Tombol masuk 1-klik untuk akun contoh hanya muncul bila `ENABLE_DEMO_AUTH=true` (untuk pengembangan lokal; jangan diaktifkan di hosting).

| Peran     | Nama                   | Email                      |
|-----------|------------------------|----------------------------|
| Pelanggan | Ahmad Fauzi            | ahmad.fauzi@example.com    |
| Mitra     | Joko Prasetyo          | joko.prasetyo@example.com  |
| Mitra     | Siti Aminah            | siti.aminah@example.com    |
| Mitra     | Bambang Hermawan       | bambang.ac@example.com     |
| Admin     | Administrator Skilloka | admin@skilloka.test        |

## Ringkasan REST API (`/api/v1`)

| Kelompok   | Endpoint utama |
|------------|----------------|
| Auth       | `POST /auth/login`, `POST /auth/register`, `POST /auth/logout`, `GET /auth/me` |
| Akun       | `PATCH /me/profile`, `/me/photo`, `/me/phone`, `/me/password`, `/me/sessions` (+ `revoke-others`), `/me/become-provider`, `GET /events` (SSE) |
| Katalog    | `GET /home`, `/categories`, `/areas`, `/services` (filter, urutan, radius, area peta), `/services/:id`, `/providers/:id`, `/me/favorites`, `/services/:id/favorite`, `/services/:id/report` |
| Pelanggan  | `/me/addresses`, `/inquiries` (+ `close`), `/offers/:id` (+ `accept`/`decline`), `/bookings`, `/bookings/:id` (+ `cancel`, `accept-completion`, `reviews`, `disputes`, `media/:mediaId`), `/change-requests/:id/respond`, `/disputes/:id/media/:mediaId` |
| Mitra      | `/provider/profile`, `/provider/verifications`, `/provider/submit-onboarding`, `/provider/availability`, `/provider/service-areas`, `/provider/weekly-schedules`, `/provider/unavailabilities`, `/provider/inquiries` (+ `offers`), `/provider/bookings` (+ `status`, `change-requests`, `media`), `/provider/services` (+ `media`), `/provider/portfolios` |
| Chat       | `/conversations`, `/conversations/:id`, `/conversations/:id/messages` (teks atau foto), `/conversations/:id/read` |
| Notifikasi | `/notifications` (dengan tautan halaman tujuan), `/notifications/:id/read`, `/notifications/read-all` |
| Peta       | `/osm/reverse`, `/osm/search` (proxy Nominatim) |
| Admin      | `/admin/dashboard`, `/admin/providers` (+ `approve`/`reject`), `/admin/verifications/:id/file`, `/admin/services` (+ `moderate`), `/admin/service-reports` (+ `resolve`), `/admin/bookings`, `/admin/disputes` (+ `resolve`), `/admin/audit-logs` |

Format respons: `{ "success": true, "message": "...", "data": ... }`. Bila gagal: `{ "success": false, "message": "...", "errors": { "field": ["..."] } }`.
