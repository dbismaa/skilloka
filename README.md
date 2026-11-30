# SKILLOKA

Direktori dan pemesanan jasa lokal (Kota Bogor) yang transparan dan aman. SKILLOKA menghubungkan pencari jasa (pelanggan) dengan mitra penyedia jasa lokal yang bekerja secara onsite, di kios/workshop, atau jarak jauh.

Proyek UTS Pemrograman Fullstack, dibangun dengan **Node.js (Express)**, **React JS (Vite + Tailwind CSS)**, dan **PostgreSQL**. Peta memakai Leaflet dan OpenStreetMap.

## Fitur

**Pelanggan**
- Katalog jasa dengan filter kecamatan, kategori, mode layanan, dan harga.
- Detail layanan, profil mitra, peta jangkauan, dan ulasan.
- Pertanyaan langsung (*direct inquiry*) ke mitra.
- Penawaran resmi dengan rincian biaya (SPK).
- Pelacakan pesanan beserta riwayat status.
- Persetujuan perubahan biaya, ulasan, dan pengajuan sengketa.
- Chat dengan mitra.
- Buku alamat dengan titik lokasi di peta.

**Mitra**
- Ringkasan kios dan tombol buka/tutup penerimaan pesanan.
- Menanggapi permintaan dan menyusun penawaran.
- Mengelola status pesanan.
- Mengajukan perubahan biaya.
- Mengunggah foto bukti kerja (berkas privat).
- Mengelola layanan, portofolio (unggah foto), jadwal mingguan dan hari libur, serta wilayah layanan.

**Admin**
- Pusat kendali: verifikasi mitra, moderasi layanan, pemantauan pesanan, penyelesaian sengketa, dan log audit.

**Keamanan (syarat UTS)**
- **Login/logout berbasis sesi**: JWT disimpan di cookie httpOnly, sesi dicatat di tabel `sessions`, dan dicabut di server saat logout.
- **Pembatasan akses**: setiap endpoint dicek perannya (pelanggan, mitra, admin), dan pengguna hanya bisa mengakses data miliknya sendiri.
- **Enkripsi AES-256-GCM** untuk data sensitif sebelum disimpan ke PostgreSQL, lalu didekripsi saat ditampilkan:
  - nomor HP pengguna;
  - nama, nomor HP, alamat, dan catatan akses pada buku alamat;
  - isi pesan chat;
  - deskripsi kebutuhan pada permintaan;
  - alamat tujuan pesanan;
  - kronologi sengketa.
- **Blind index HMAC-SHA256** agar pengguna tetap bisa login dengan nomor HP yang tersimpan terenkripsi.
- **Kata sandi**: di-hash dengan bcrypt.
- **Proteksi lain**: query berparameter, Helmet, rate limit login, validasi isi file unggahan, dan berkas bukti kerja privat yang hanya bisa diunduh pihak terkait.
- **Halaman Keamanan** (`/keamanan`): membandingkan isi kolom terenkripsi di database dengan hasil dekripsinya, dilengkapi alat uji enkripsi.

## Struktur folder

```
server/                    REST API Node.js + Express
  src/index.js             titik masuk; semua route di /api/v1
  src/schema.sql           skema PostgreSQL (kolom *_enc = terenkripsi)
  src/seed.js              data contoh
  src/utils/crypto.js      encrypt(), decrypt(), blindIndex() — AES-256-GCM & HMAC
  src/middleware/auth.js   requireAuth / requireRole (sesi + JWT)
  src/routes/              auth, catalog, buyer, provider, chat, admin, notifications, osm, security
  storage/                 file unggahan (public = portofolio, private = bukti kerja)
client/                    Frontend React JS
  src/api/                 penghubung React ↔ REST API (http.js, catalog.js, buyer.js, provider.js, chat.js)
  src/context/AuthContext.jsx  status login dari GET /api/v1/auth/me
  src/pages/               halaman publik, pelanggan, mitra, admin, keamanan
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

Untuk mengembalikan database ke data awal, jalankan `npm run db:reset`. Kalau belum memasang PostgreSQL, gunakan `npm run dev:embedded-db` (PostgreSQL portabel di port 5433).

### Menjalankan secara online (hosting)

Server Node.js ikut menyajikan hasil build React, jadi cukup satu layanan web dan satu basis data PostgreSQL. Contoh dengan Render + Neon:

1. Buat basis data PostgreSQL (mis. di Neon) dan salin string koneksinya (`...?sslmode=require`).
2. Di Render, buat Web Service dari repo ini (berkas `render.yaml` sudah menyiapkan perintahnya):
   - Build: `npm run build:deploy`
   - Start: `npm start`
3. Isi environment variable: `NODE_ENV=production`, `DATABASE_URL`, `JWT_SECRET`, dan `ENCRYPTION_KEY` (64 karakter heksadesimal, jangan diganti setelah ada data).

Tabel dan data contoh dibuat otomatis saat server pertama kali menyala.

Alternatif tanpa kartu kredit: **Vercel + Neon**. Impor repo ini di Vercel (berkas `vercel.json` sudah mengatur build React dan menjalankan REST API sebagai fungsi serverless lewat `api/index.mjs`), lalu isi `DATABASE_URL`, `JWT_SECRET`, dan `ENCRYPTION_KEY`. File unggahan (portofolio, bukti kerja) disalin ke tabel `stored_files` di PostgreSQL, sehingga tetap ada walau folder hosting dikosongkan.

### Akun demo

Kata sandi semua akun demo: `password123`. Login bisa dengan email atau nomor HP.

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
| Auth       | `POST /auth/login`, `POST /auth/register`, `POST /auth/logout`, `GET /auth/me`, `GET /auth/demo-users` |
| Katalog    | `GET /home`, `/categories`, `/areas`, `/services`, `/services/:id`, `/providers/:id` |
| Pelanggan  | `/me/addresses`, `/inquiries`, `/offers/:id` (+ `accept`/`decline`), `/bookings`, `/bookings/:id` (+ `accept-completion`, `reviews`, `disputes`, `media/:mediaId`), `/change-requests/:id/respond` |
| Mitra      | `/provider/profile`, `/provider/availability`, `/provider/service-areas`, `/provider/weekly-schedules`, `/provider/unavailabilities`, `/provider/inquiries` (+ `offers`), `/provider/bookings` (+ `status`, `change-requests`, `media`), `/provider/services`, `/provider/portfolios` |
| Chat       | `/conversations`, `/conversations/:id`, `/conversations/:id/messages`, `/conversations/:id/read` |
| Notifikasi | `/notifications`, `/notifications/:id/read`, `/notifications/read-all` |
| Peta       | `/osm/reverse`, `/osm/search` (proxy Nominatim) |
| Admin      | `/admin/dashboard`, `/admin/providers` (+ `approve`/`reject`), `/admin/services` (+ `moderate`), `/admin/bookings`, `/admin/disputes` (+ `resolve`), `/admin/audit-logs` |
| Keamanan   | `GET /security/encrypted-data`, `POST /security/playground` |

Format respons: `{ "success": true, "message": "...", "data": ... }`. Bila gagal: `{ "success": false, "message": "...", "errors": { "field": ["..."] } }`.
