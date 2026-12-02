# SKILLOKA — Dokumentasi Produk & Arsitektur Menyeluruh

> **Dokumen ini disusun berdasarkan pembacaan menyeluruh kode sumber aktual (`server/`, `client/`, `api/`, dan konfigurasi deploy) pada repositori SKILLOKA.**

---

## 1. Ringkasan Produk & Proposisi Nilai

**SKILLOKA** adalah platform direktori dan pemesanan jasa lokal (proyek fullstack dengan area pilot **Kota Bogor**, serta data wilayah referensi Kota Malang di seed) yang menghubungkan **Pelanggan (Pencari Jasa)** dengan **Mitra (Penyedia Jasa Lokal)** seperti teknisi elektronik, servis AC, tukang bangunan, penjahit, dan jasa kebersihan.

### Prinsip Desain Utama
1. **Tiga Mode Pelaksanaan Layanan (`service_mode`)**:
   - `onsite`: Mitra datang langsung ke alamat pelanggan.
   - `workshop`: Pelanggan mendatangi kios/bengkel resmi mitra.
   - `remote`: Layanan konsultasi atau pengerjaan jarak jauh.
2. **Transparansi Biaya Tertulis (SPK / Penawaran Resmi)**:
   - Harga di katalog bersifat acuan (`starting_from`, `fixed`, atau `quote_only`).
   - Kesepakatan kerja diformalkan melalui **Penawaran Resmi (`offers`)** dengan rincian komponen (`service`/`labor`, `transport`, `material`, `other`), lingkup kerja, masa berlaku, dan jadwal pasti.
   - Perubahan biaya di lapangan wajib diajukan melalui mekanisme **Change Request** dan **tidak mengubah total tagihan** sebelum disetujui pelanggan secara tertulis.
3. **Privasi Lokasi Sebelum Kesepakatan**:
   - Di katalog publik, layanan `onsite` hanya menampilkan koordinat perkiraan (`approximate_latitude`, `approximate_longitude`) dan radius jangkauan, bukan alamat rumah/pribadi mitra.
   - Alamat lengkap & catatan akses pelanggan terenkripsi dan baru dibuka kepada mitra pada konteks pesanan (`bookings`) yang telah terkonfirmasi.
4. **Pembayaran di Luar Platform (MVP)**:
   - `payment_arrangement` bernilai `'outside_platform'`. Platform memfasilitasi penemuan jasa, komunikasi, SPK, dokumentasi bukti kerja, dan mediasi sengketa tanpa dompet digital/pembayaran online internal.
5. **Keamanan Data Berlapis**:
   - Data sensitif (nomor HP, alamat, catatan akses, isi pesan chat, deskripsi kebutuhan inquiry, snapshot alamat booking, kronologi sengketa) dienkripsi **AES-256-GCM** di server sebelum disimpan ke PostgreSQL.
   - Autentikasi berbasis **sesi database + JWT dalam cookie `httpOnly`**.

---

## 2. Arsitektur Sistem & Tech Stack

### Struktur Repositori
```text
skilloka/
├── api/index.mjs                # Entrypoint serverless Vercel (export Express app)
├── client/                      # Frontend SPA React 19 + Vite 6 + Tailwind CSS v4
│   ├── public/images/services/  # Aset foto layanan & portofolio bawaan
│   └── src/
│       ├── api/                 # Adapter REST API (http.js, catalog.js, buyer.js, provider.js, chat.js)
│       ├── components/          # Komponen UI, Auth, Chat, Map (Leaflet/OSM), Transaksi, Booking
│       ├── context/             # AuthContext (session-based via /auth/me) & ToastContext
│       ├── messages/index.js    # Formatter WIB/Rupiah, terjemahan status, copywriting UI
│       ├── pages/               # Halaman publik, buyer, provider, admin, security
│       └── routes/AppRouter.jsx # Custom History API SPA router + AccessGate
├── server/                      # Backend REST API Node.js + Express + PostgreSQL
│   ├── scripts/
│   │   ├── db-dev.js            # Embedded PostgreSQL portabel di port 5433 (server/.pgdata)
│   │   ├── reset.js             # Drop & re-migrate + seed ulang database
│   │   └── blackbox-test.js     # Suite uji black-box REST API & enkripsi
│   ├── src/
│   │   ├── index.js             # Setup Express, Helmet CSP, CORS, /uploads, /api/v1, static client/dist
│   │   ├── db.js                # pg.Pool (max 10 lokal, max 3 di Vercel) + waitForDatabase()
│   │   ├── migrate.js           # Eksekusi schema.sql + auto-seed jika tabel users kosong
│   │   ├── schema.sql           # Skema PostgreSQL (24 tabel)
│   │   ├── seed.js              # Data demo awal (wilayah, kategori, 7 user, 5 mitra, 6 jasa, booking, ulasan, portofolio)
│   │   ├── storage.js           # Hybrid file storage (disk + tabel stored_files BYTEA)
│   │   ├── middleware/auth.js   # Verifikasi JWT + cek tabel sessions + requireRole()
│   │   ├── routes/              # auth, catalog, buyer, provider, chat, admin, notifications, osm, security
│   │   └── utils/               # crypto.js (AES-256-GCM, HMAC blind index) & http.js (ok, fail, HttpError)
│   └── storage/                 # Direktori runtime upload (public/portfolios, private/booking-media)
├── render.yaml                  # Konfigurasi deploy monolitik ke Render (build client + start server)
└── vercel.json                  # Konfigurasi deploy serverless Vercel (static client/dist + api/index.mjs)
```

### Tech Stack
- **Backend**: Node.js (ESM, disarankan >= 18; `render.yaml` memakai Node 22), Express 4, `pg` (PostgreSQL), `bcryptjs`, `jsonwebtoken`, `cookie-parser`, `cors`, `helmet`, `express-rate-limit`, `multer`.
- **Database**: PostgreSQL (port 5432 eksternal, atau `embedded-postgres` di port 5433 untuk dev lokal via `npm run dev:embedded-db`).
- **Frontend**: React 19, Vite 6 (proxy `/api` dan `/uploads` ke `http://localhost:5000`), Tailwind CSS v4 (`@tailwindcss/vite`, tema kustom warna kertas/terakota: `paper`, `surface`, `ink`, `brick`, `leaf`, `turmeric`, `rust-red`), Leaflet 1.9.4 (via CDN `unpkg.com` di `client/index.html`) + OpenStreetMap tiles & proxy Nominatim.
- **Konvensi Respons API**:
  - Sukses: `{ "success": true, "message"?: "...", "data": ... }` (khusus `/notifications` dan `PATCH /provider/availability` menyertakan field tambahan di top-level: `unread_count` / `is_available`).
  - Gagal: `{ "success": false, "message": "...", "errors"?: { "field": ["..."] } }`.

### Penyimpanan Berkas Hybrid (`server/src/storage.js`)
Karena hosting serverless (Vercel) memiliki filesystem sementara (*ephemeral*) dan read-only di luar `/tmp`, SKILLOKA menyimpan setiap file unggahan di dua tempat:
1. Disk lokal (`STORAGE_DIR`: `server/storage/` atau `/tmp/skilloka-storage` di Vercel).
2. Tabel PostgreSQL `stored_files (file_key, mime_type, data BYTEA)`.
Saat file diminta (baik via `/uploads/*` untuk portofolio publik maupun `/api/v1/bookings/:id/media/:mediaId` & `/api/v1/provider/bookings/:id/media/:mediaId/file` untuk bukti kerja privat), `ensureLocalFile()` memulihkan file dari `stored_files` ke disk jika belum ada secara lokal.

---

## 3. Aktor, Peran, & Hak Akses

Terdapat 3 peran di tabel `roles` (`user_roles` mendukung multi-role, dengan `primary_role` berprioritas `admin > provider > buyer`):

| Peran (`code`) | Deskripsi | Akses & Kemampuan Utama |
|---|---|---|
| **Pelanggan (`buyer`)** | Pencari jasa | Eksplorasi katalog publik, kelola buku alamat + pin peta OSM, kirim *direct inquiry*, chat dua arah dengan mitra, tinjau/terima/tolak penawaran, pantau progres pesanan (SPK), setujui/tolak *change request*, konfirmasi penyelesaian kerja, beri ulasan (1x per booking), ajukan komplain/sengketa. |
| **Mitra (`provider`)** | Penyedia jasa / Kios | Dasbor ringkasan metrik kios & omset, toggle buka/tutup penerimaan pesanan (`is_available`), kelola layanan & portofolio (unggah foto publik), atur jadwal mingguan & tanggal cuti, atur radius & kecamatan layanan, balas chat, kirim penawaran resmi (berversi), ubah status pengerjaan pesanan, unggah foto bukti kerja privat (`before`/`after`/`evidence`/`change_request`), ajukan *change request*. |
| **Administrator (`admin`)** | Pengelola & moderator platform | Lihat metrik platform & GMV, tinjau & setujui/tolak onboarding mitra, moderasi listing layanan (`published`/`suspended`/`draft`), pantau seluruh pesanan & foto bukti kerja, mediasi & putuskan sengketa (`resolved`/`rejected`), serta lihat jejak audit admin (`admin_audit_logs`). |

**Penegakan Otorisasi**:
- Di frontend, `AccessGate.jsx` membatasi akses halaman berdasarkan `user` dan `roles`.
- Di backend, `requireAuth` memverifikasi token + sesi aktif; `requireRole('provider')` dan `requireRole('admin')` memblokir akses peran yang tidak berhak (`403`); setiap query resource memeriksa kepemilikan (`buyer_id = req.user.id`, `provider_id = req.user.id`, atau peserta `conversations`), mengembalikan `404` jika bukan miliknya.

---

## 4. Alur Bisnis & State Machine Inti

### A. Penemuan Jasa & Pencarian Geospasial
1. Katalog publik (`GET /api/v1/services`) hanya menampilkan layanan dengan `services.listing_status = 'published'` milik mitra dengan `provider_profiles.onboarding_status = 'approved'`.
2. Mendukung filter: kata kunci (`q` pada judul/deskripsi), kategori (`category_id`), mode (`onsite`/`workshop`/`remote`), kecamatan cakupan (`area_id` terhadap `provider_service_areas`), rentang harga (`min_price`, `max_price`), serta filter sisi klien untuk mitra yang sedang siap menerima order (`is_available`).
3. **Pencarian Terdekat (`sort=nearest` + `lat`, `lng`)**: Server menghitung jarak garis lurus menggunakan rumus **Haversine** (km, dibulatkan 1 desimal). Untuk mode `workshop` dipakai titik kios (`workshop_latitude/longitude`), sedangkan mode lain memakai titik perkiraan (`approximate_latitude/longitude`).
4. **Halaman Detail Layanan (`/jasa/:id`)**:
   - Mode `onsite`: menampilkan `ServiceCoverageMap` (lingkaran radius + daftar kecamatan terlayani).
   - Mode `workshop`: menampilkan `WorkshopLocationMap` (pin lokasi kios + alamat + tautan Google Maps).
   - Mode `remote`: keterangan layanan daring tanpa kunjungan fisik.

### B. Buku Alamat & Peta OpenStreetMap
- Pelanggan mengelola alamat di `/alamat` (`GET/POST/PATCH/DELETE /api/v1/me/addresses`).
- `OsmMapPicker` terhubung ke backend proxy Nominatim (`GET /api/v1/osm/search?q=` dan `GET /api/v1/osm/reverse?lat=&lon=`) yang dilengkapi cache in-memory 1 jam (maks. 500 entri) dan fallback ke kecamatan terdekat di tabel `areas` jika Nominatim gagal/timeout.
- Alamat mendukung soft-delete (`deleted_at`), dan ditolak (`422`) jika masih digunakan pada pesanan berstatus `confirmed`, `on_the_way`, atau `in_progress`.

### C. Alur Inquiry → Penawaran → Pemesanan (SPK)
```text
[Pelanggan: Direct Inquiry] ──▶ service_inquiries (status: 'open')
         │                      + auto firstOrCreate conversation
         │                      + auto insert pesan pertama terenkripsi
         ▼
[Mitra: Buat Penawaran] ──────▶ offers (status: 'sent', version_no: 1..N)
         │                      + offer_items (service/transport/material/other)
         │                      + service_inquiries.inquiry_status = 'quoted'
         │                      + notifikasi 'offer.sent' ke buyer
         ▼
[Pelanggan: Tinjau Penawaran]
   ├── Tolak ─────────────────▶ offers.offer_status = 'declined'
   │                            (mitra dapat mengirim versi revisi baru)
   └── Setujui (Transaksi Atomik)
         ├─ offers.offer_status = 'accepted' (penawaran 'sent' lain di inquiry jadi 'superseded')
         ├─ service_inquiries.inquiry_status = 'accepted'
         ├─ Generate booking_code 'SKL-YYYYMM-XXXX' (dengan pg_advisory_xact_lock)
         ├─ Insert bookings (status: 'confirmed', snapshot layanan/mitra/alamat terenkripsi/jadwal/total)
         ├─ Salin offer_items -> booking_items
         ├─ Insert booking_status_logs (NULL -> 'confirmed')
         └─ Notifikasi 'offer.accepted' ke mitra
```

### D. Siklus Hidup Pesanan (`bookings.booking_status`) & Perubahan Biaya
Transisi status yang diizinkan di server:
- **Oleh Mitra** (`POST /api/v1/provider/bookings/:id/status`):
  - `confirmed` → `on_the_way` / `in_progress` / `cancelled`
  - `on_the_way` → `in_progress` / `cancelled`
  - `in_progress` → `completed` / `cancelled`
  - `awaiting_buyer_approval` → `in_progress` / `completed`
  *(Catatan: UI `ProviderBookingDetailPage` saat ini menyediakan tombol `confirmed -> in_progress` dan `in_progress -> completed`).*
- **Oleh Pelanggan**:
  - `POST /api/v1/bookings/:id/accept-completion`: mengubah status (selama bukan `completed`/`cancelled`/`disputed`) menjadi `completed`.
  - `POST /api/v1/bookings/:id/disputes`: mengubah status (selama bukan `cancelled`/`disputed`) menjadi `disputed` dan menyimpan `booking_status_before`.

**Perubahan Biaya (*Change Request*)**:
- Mitra dapat mengajukan penambahan (`addition`) atau pengurangan (`reduction`) biaya di `POST /api/v1/provider/bookings/:id/change-requests` (hanya boleh ada 1 `pending` per booking).
- Pelanggan merespons di `POST /api/v1/change-requests/:id/respond` (`approve` / `reject`).
- Jika `approve`, `bookings.current_amount` diperbarui (`current + extra_total` atau `max(0, current - extra_total)`) dan dicatat ke `booking_status_logs`.

**Bukti Pengerjaan Privat (`booking_media`)**:
- Mitra mengunggah file fisik (JPEG/PNG/WEBP maks. 5 MB, divalidasi *magic bytes*) ke folder `private/booking-media/` (dan disalin ke `stored_files`) atau `demo_url` dengan peran `before`, `after`, `evidence`, atau `change_request`.
- File privat tidak disajikan lewat static `/uploads`, melainkan melalui endpoint berotorisasi (`GET /api/v1/bookings/:id/media/:mediaId` dan `GET /api/v1/provider/bookings/:id/media/:mediaId/file`) dengan pengecekan peserta transaksi (`buyer_id`, `provider_id`) atau `admin`.

### E. Komunikasi, Notifikasi, Ulasan, & Mediasi Sengketa
- **Chat (`/pesan`, `/mitra/pesan`)**: 1 percakapan unik per `(service_id, buyer_id, provider_id)`. Mendukung `read_at` dan polling otomatis di UI setiap 3 detik saat tab aktif.
- **Notifikasi**: Disimpan di tabel `notifications`, dipolling Navbar setiap 10 detik, dan dapat ditandai dibaca satuan atau sekaligus.
- **Ulasan (`reviews`)**: 1 ulasan per booking, hanya diizinkan saat `booking_status = 'completed'`, rating 1–5.
- **Sengketa (`disputes`)**: 1 sengketa per booking, kategori `poor_quality`, `technician_absent`, `extra_charge_dispute`, `additional_damage`, `other`. Admin memeriksa kronologi (terdekripsi) + foto bukti kerja lalu memutus `resolved` atau `rejected` disertai `resolution_note` (min. 10 karakter), mengirim notifikasi ke pelapor & mitra, dan mencatat audit log.

---

## 5. Model Data & Skema PostgreSQL (`server/src/schema.sql`)

Total terdapat **24 tabel** yang terbagi dalam 5 kelompok:

1. **Identitas & Autentikasi**:
   - `users`, `roles`, `user_roles`, `sessions` (UUID, `expires_at`, `revoked_at`).
2. **Wilayah & Alamat**:
   - `areas` (`province` → `city` → `district` → `village`), `user_addresses` (soft delete).
3. **Profil & Operasional Mitra**:
   - `provider_profiles` (PK `user_id`), `provider_service_areas`, `provider_verifications`, `provider_weekly_schedules` (`weekday` 1..7), `provider_unavailabilities`.
4. **Katalog & Portofolio**:
   - `service_categories`, `services`, `service_media`, `provider_portfolios`.
5. **Transaksi, Komunikasi, & Tata Kelola**:
   - `conversations`, `messages`, `service_inquiries`, `offers`, `offer_items`, `bookings`, `booking_items`, `booking_status_logs`, `booking_media`, `booking_change_requests`, `booking_change_request_items`, `reviews`, `disputes`, `dispute_media`, `service_reports`, `notifications`, `favorite_services`, `admin_audit_logs`, `stored_files`.

### Peta Kolom Terenkripsi & Blind Index
| Tabel | Kolom | Mekanisme | Keterangan |
|---|---|---|---|
| `users` | `password` | `bcrypt` (cost 10) | Hash satu arah |
| `users` | `phone_enc` | AES-256-GCM | Nomor HP akun |
| `users` | `phone_hash` | HMAC-SHA256 | Blind index pencarian/login via nomor HP |
| `user_addresses` | `recipient_name_enc`, `recipient_phone_enc`, `full_address_enc`, `access_notes_enc` | AES-256-GCM | Identitas penerima, alamat, & patokan lokasi |
| `messages` | `body_enc` | AES-256-GCM | Isi pesan chat |
| `service_inquiries` | `brief_enc` | AES-256-GCM | Deskripsi kebutuhan/kerusakan pelanggan |
| `bookings` | `address_snapshot_enc` | AES-256-GCM | Salinan alamat tujuan saat pesanan dibuat |
| `disputes` | `description_enc` | AES-256-GCM | Kronologi sengketa (tidak disalin ke `admin_audit_logs` JSONB) |

---

## 6. Arsitektur Keamanan & Bukti Implementasi

1. **Enkripsi AES-256-GCM (`server/src/utils/crypto.js`)**:
   - Kunci 32 byte dari `ENCRYPTION_KEY` (64 hex chars).
   - Format ciphertext: `<iv_base64>:<authTag_base64>:<ciphertext_base64>`.
   - Setiap enkripsi memakai IV acak 12 byte (96-bit) sehingga plaintext yang sama menghasilkan ciphertext berbeda.
   - `authTag` menjamin integritas: manipulasi ciphertext di DB akan ditolak saat dekripsi (`safeDecrypt` mengembalikan `null`).
2. **Blind Index (`blindIndex`)**:
   - `normalizePhone()` menormalkan `+62`/`62` menjadi `0...` dan membuang karakter non-angka.
   - `HMAC-SHA256` dengan prefix `skilloka:` menghasilkan hash deterministik 64 hex untuk lookup login & cek duplikat nomor HP tanpa menyimpan plaintext.
3. **Autentikasi Sesi & Proteksi Brute Force**:
   - Login/register dilindungi `express-rate-limit` (10 percobaan gagal per 15 menit per IP).
   - Login membandingkan password dengan `DUMMY_HASH` bila user tidak ditemukan untuk mencegah *user enumeration* via timing attack.
   - JWT masa berlaku 8 jam disimpan di cookie `skilloka_token` (`httpOnly: true`, `sameSite: 'lax'`, `secure` di production).
   - Setiap request memeriksa JWT **dan** validitas baris di tabel `sessions` (`revoked_at IS NULL AND expires_at > NOW()`). Logout mencabut baris sesi di DB.
   - Akun demo di UI tetap melakukan login nyata via `POST /api/v1/auth/login` menggunakan `login_hint` dan kata sandi demo (`password123`); nomor HP pada `GET /auth/demo-users` disamarkan (`maskPhone`).
4. **Hardening HTTP & Upload**:
   - `helmet` dengan CSP ketat (hanya mengizinkan `'self'`, `fonts.bunny.net`, `unpkg.com`, `*.openstreetmap.org`).
   - Seluruh query PostgreSQL berparameter (`$1, $2, ...`) untuk mencegah SQL Injection.
   - Upload gambar dibatasi 5 MB, MIME `image/jpeg|png|webp`, nama file UUID acak, verifikasi **magic bytes** file aktual, dan proteksi *path traversal*.
5. **Halaman Keamanan (`/keamanan`)**:
   - Menampilkan perbandingan real-time nilai tersimpan di PostgreSQL (`*_enc`, `phone_hash`, `users.password`) vs hasil dekripsi untuk data milik pengguna yang sedang login, plus *playground* uji enkripsi-dekripsi interaktif (`POST /api/v1/security/playground`).

---

## 7. Peta Endpoint REST API & Route Frontend

### REST API (`/api/v1`)
| Grup | Method & Path | Akses | Fungsi |
|---|---|---|---|
| **Health** | `GET /api/health` | Publik | Healthcheck server |
| **Auth** | `GET /auth/demo-users`, `POST /auth/login`, `POST /auth/register`, `POST /auth/logout`, `GET /auth/me` | Publik / Auth | Autentikasi sesi & profil user aktif |
| **Katalog** | `GET /home`, `GET /categories`, `GET /areas`, `GET /services`, `GET /services/:id`, `GET /providers/:id` | Publik (`optionalAuth`) | Katalog, filter, jarak Haversine, preview pemilik/admin |
| **Pelanggan** | `GET/POST /me/addresses`, `PATCH/DELETE /me/addresses/:id` | Auth | Buku alamat terenkripsi |
| | `GET/POST /inquiries`, `GET /inquiries/:id` | Auth | Permintaan layanan langsung |
| | `GET /offers/:id`, `POST /offers/:id/accept`, `POST /offers/:id/decline` | Auth | Tinjau, setujui (buat SPK), tolak penawaran |
| | `GET /bookings`, `GET /bookings/:id`, `GET /bookings/:id/media/:mediaId`, `POST /bookings/:id/accept-completion`, `POST /change-requests/:id/respond`, `POST /bookings/:id/reviews`, `POST /bookings/:id/disputes` | Auth | Siklus pesanan sisi pelanggan & akses media privat |
| **Mitra** | `GET/PATCH /provider/profile`, `PATCH /provider/availability`, `PUT /provider/service-areas`, `PUT /provider/weekly-schedules`, `POST/DELETE /provider/unavailabilities` | `provider` | Profil, status kios, wilayah, jadwal & cuti |
| | `GET /provider/inquiries`, `GET /provider/inquiries/:id`, `POST /provider/inquiries/:id/offers` | `provider` | Antrean inquiry & penerbitan penawaran berversi |
| | `GET /provider/bookings`, `GET /provider/bookings/:id`, `POST /provider/bookings/:id/status`, `POST /provider/bookings/:id/change-requests`, `POST /provider/bookings/:id/media`, `GET /provider/bookings/:id/media/:mediaId/file` | `provider` | Eksekusi SPK, status, change request, bukti kerja privat |
| | `GET/POST /provider/services`, `PUT/DELETE /provider/services/:id`, `GET/POST /provider/portfolios`, `PUT/DELETE /provider/portfolios/:id` | `provider` | Manajemen katalog layanan & portofolio |
| **Chat** | `GET/POST /conversations`, `GET /conversations/:id`, `POST /conversations/:id/messages`, `PATCH /conversations/:id/read` | Auth | Percakapan dua arah terenkripsi |
| **Notifikasi** | `GET /notifications`, `PATCH /notifications/:id/read`, `POST /notifications/read-all` | Auth | Polling & status baca notifikasi |
| **Peta (OSM)** | `GET /osm/reverse`, `GET /osm/search` | Publik | Proxy Nominatim + cache + fallback area |
| **Admin** | `GET /admin/dashboard`, `GET /admin/providers`, `POST /admin/providers/:id/approve`, `POST /admin/providers/:id/reject`, `GET /admin/services`, `POST /admin/services/:id/moderate`, `GET /admin/bookings`, `GET /admin/disputes`, `POST /admin/disputes/:id/resolve`, `GET /admin/audit-logs` | `admin` | Pusat kendali, onboarding, moderasi, mediasi, audit log |
| **Keamanan** | `GET /security/encrypted-data`, `POST /security/playground` | Auth | Bukti enkripsi DB vs dekripsi & uji enkripsi |

### Route Halaman Frontend (`client/src/routes/AppRouter.jsx`)
- **Publik**: `/`, `/jasa`, `/jasa/:id`, `/cara-kerja`
- **Semua Akun Login**: `/keamanan`, `/pesan`, `/pesan/:id`
- **Khusus `buyer`**: `/jasa/:id/tanya`, `/penawaran/:id`, `/pesanan`, `/pesanan/:id`, `/alamat`
- **Khusus `provider`**: `/mitra`, `/mitra/ringkasan`, `/mitra/pesan`, `/mitra/pesan/:id`, `/mitra/permintaan-langsung`, `/mitra/permintaan-langsung/:id/buat-penawaran`, `/mitra/pesanan`, `/mitra/pesanan/:id`, `/mitra/jadwal`, `/mitra/wilayah-layanan`, `/mitra/layanan`, `/mitra/portofolio`
- **Khusus `admin`**: `/admin`, `/admin/dashboard`

---

## 8. Operasional, Environment, Seed Data, & Pengujian

### Environment Variables (`server/.env`)
- `PORT` (default `5000`)
- `DATABASE_URL` (mis. `postgres://postgres:skilloka@localhost:5433/skilloka` untuk embedded DB atau URL Neon/PostgreSQL eksternal)
- `JWT_SECRET`
- `ENCRYPTION_KEY` (wajib 64 karakter hex; jangan diubah setelah data terenkripsi tersimpan)
- `CLIENT_ORIGIN` (default `http://localhost:5173`)

### Perintah NPM Utama (Root `package.json`)
- `npm run install:all` — install dependency root, `server`, dan `client`.
- `npm run dev` — jalankan REST API (`node --watch`) + Vite dev server bersamaan.
- `npm run dev:embedded-db` — jalankan embedded PostgreSQL (port 5433) + API + Vite bersamaan.
- `npm run db:reset` — drop schema public lalu migrate + seed ulang.
- `npm run build` / `npm start` — build `client/dist` lalu jalankan Express yang menyajikan API sekaligus frontend.

### Data Seed Awal (`server/src/seed.js`)
- **Wilayah**: Jawa Timur (Kota Malang: 5 kecamatan) & Jawa Barat (Kota Bogor: 6 kecamatan — Bogor Tengah, Timur, Selatan, Utara, Barat, Tanah Sareal).
- **Kategori**: Elektronik Rumah Tangga, Jahit dan Permak, Kebersihan Rumah, Perbaikan Rumah (`elevated` risk), Jasa Digital.
- **Akun Demo** (kata sandi semua akun: `password123`):
  - `ahmad.fauzi@example.com` (Buyer)
  - `joko.prasetyo@example.com`, `siti.aminah@example.com`, `bambang.ac@example.com`, `dewi.clean@example.com`, `wardi.tukang@example.com` (Provider; 3 pertama muncul di daftar quick-switch demo)
  - `admin@skilloka.test` (Admin)
- **Transaksi Awal**: 6 layanan aktif, 1 alamat buyer terenkripsi, 2 percakapan, 2 inquiry, 2 penawaran, 2 booking (`SKL-202611-0001` berstatus `confirmed`, `SKL-202611-0002` berstatus `completed` + 1 ulasan bintang 5), 6 portofolio, dan 4 notifikasi awal.

### Pengujian Black-Box (`server/scripts/blackbox-test.js`)
Menjalankan 16 kasus uji otomatis terhadap server yang menyala dan menulis hasil ke `docs/blackbox-results.json`:
- **AUTH-01 s.d. AUTH-07**: Registrasi + verifikasi ciphertext di DB, duplikat email, cookie `httpOnly`, salah sandi, akses tanpa login (`401`), pencabutan sesi setelah logout, dan pembatasan peran (`403`).
- **API-01 s.d. API-07**: Kategori, filter layanan, hasil kosong, detail layanan, 404 resource, 401 endpoint privat, dan konsistensi JSON 404.
- **ENC-01 s.d. ENC-06**: Format 3 bagian `iv:authTag:ciphertext`, IV acak berbeda tiap enkripsi, hash bcrypt, dekripsi di `/auth/me`, penolakan `authTag` saat ciphertext dimanipulasi di DB, dan `/security/encrypted-data`.
- **IDX-01 s.d. IDX-02**: Login via nomor HP terenkripsi melalui blind index `phone_hash` 64 hex.

---

## 9. Catatan Inkonsistensi & Kesenjangan Teknis yang Terobservasi di Kode

Bagian ini mencatat detail teknis aktual di codebase saat ini yang perlu diperhatikan saat pengembangan lanjutan atau perbaikan bug:

1. **Ketidaksesuaian Link Navigasi di Frontend**:
   - `client/src/components/chat/ChatPage.jsx` (baris 340, 353, 365) menavigasi ke `/layanan/${id}` dan `/mitra/penawaran`, serta `client/src/pages/provider/ProviderServicesPage.jsx` (baris 240) menavigasi ke `/layanan/${svc.id}`. Padahal `AppRouter.jsx` menggunakan `/jasa/:id` dan `/mitra/permintaan-langsung`, sehingga tautan tersebut jatuh ke fallback `HomePage`.
   - `client/src/pages/buyer/OfferDetailPage.jsx` (baris 176) tombol **"Lihat Pesanan"** saat `isAccepted` masih hardcoded ke `/pesanan/701` alih-alih `/pesanan/${offer.booking_id}`.
2. **Inkonsistensi Status Pesanan `awaiting_*_approval`**:
   - Backend `server/src/routes/provider.js` dan `client/src/pages/buyer/BookingDetailPage.jsx` memakai `awaiting_buyer_approval`.
   - `client/src/messages/index.js` dan `client/src/components/transaction/BookingTimeline.jsx` memakai `awaiting_customer_approval`.
   - `ProviderBookingDetailPage.jsx` hanya menyediakan tombol transisi `confirmed -> in_progress -> completed` (tidak mentransisikan ke `awaiting_buyer_approval`).
3. **Label Badge di Detail Layanan**:
   - `server/src/routes/catalog.js` mengisi `BADGES = ['Kontak Terverifikasi', 'Keahlian Terdaftar', 'Bergaransi Personal']`, sedangkan `client/src/api/catalog.js` mengecek `badges.includes('Identitas Diperiksa')` untuk flag `identity_verified`.
4. **Alur Registrasi Mitra Baru vs Katalog Publik**:
   - `POST /api/v1/auth/register` untuk `role = 'provider'` mengisi `onboarding_status = 'draft'` (dengan `is_available = TRUE`). Selama admin belum menyetujuinya via `POST /api/v1/admin/providers/:id/approve` (`onboarding_status = 'approved'`), layanan yang dibuat mitra tersebut tidak akan tampil di katalog publik (`PUBLIC_SERVICE`).
5. **Fitur Backend yang Belum Tersedia Penuh di UI**:
   - `server/src/routes/admin.js` sudah menyediakan endpoint reject mitra, moderasi layanan, daftar terpaginasi `/admin/providers`, `/admin/services`, `/admin/bookings`, dan `/admin/audit-logs`, namun `AdminDashboardPage.jsx` baru menggunakan `/admin/dashboard`, `approve` mitra, dan `resolve` sengketa (serta masih mengirim header legacy `'X-Admin-Id': '7'` di samping cookie sesi).
   - `POST /api/v1/inquiries` (di `buyer.js`) membuat inquiry + pesan pertama di chat tanpa menyisipkan baris baru ke tabel `notifications` (berbeda dengan `POST /conversations` yang menyisipkan notifikasi `message.created`).
   - Daftar `buyer.js` untuk `booking.access_notes` di `BookingDetailPage.jsx` (baris 573): `fetchBookingDetail` di `client/src/api/buyer.js` tidak memetakan `b.address?.access_notes` ke properti `access_notes` top-level (meski backend `GET /bookings/:id` sudah mengirim `data.address.access_notes`).
