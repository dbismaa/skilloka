# SKILLOKA — Ultimate Product & Engineering Roadmap

Dokumen ini adalah peta jalan menyeluruh untuk mengubah **SKILLOKA** dari prototipe tugas kuliah (UTS) menjadi produk marketplace jasa lokal yang siap dipakai pengguna nyata, bersih dari artefak tugas/demo, aman secara arsitektur, dan lengkap alur bisnisnya.

> **Cara pakai dengan Claude / AI Agent:** Jalankan bertahap per **Fase (Phase 0 → Phase 5)**. Setiap item sudah menyertakan **masalah saat ini, alasan teknis/produk, file terkait, dan kriteria selesai (Definition of Done)**.

---

## Ringkasan Eksekutif: Apa yang Salah & Apa yang Kurang

1. **Artefak Tugas Kuliah (UTS) Masih Nempel di Produk**:
   - Halaman `/keamanan` (`SecurityPage.jsx`) dan endpoint `/api/v1/security/*` memamerkan isi kolom database (`users.phone_enc`, `users.phone_hash`, hash `bcrypt` di `users.password`) beserta playground enkripsi. Ini **anti-pattern** di produk nyata.
   - Login 1-klik akun demo (`GET /auth/demo-users`, `DEMO_PASSWORD = 'password123'` di client bundle), preset foto bukti kerja palsu (`demoPresets`), dan kolom `phone_verified_at = NOW()` otomatis saat daftar.
2. **Fitur Eksplorasi Peta ("Lihat Sekitar") & Pencarian Katalog Belum Utuh**:
   - Halaman `/jasa` dan `/` **tidak punya tampilan peta interaktif** untuk melihat titik penyedia jasa/kios dan radius jangkauan di sekitar lokasi pengguna.
   - Backend `GET /api/v1/services` sudah mendukung filter harga (`min_price`, `max_price`), sorting (`lowest_price`, `highest_price`, `rating`, `nearest`), dan paginasi, tetapi frontend belum memakainya.
   - Dropdown kecamatan mencampur Kota Malang dan Kota Bogor tanpa pengelompokan kota.
3. **Alur Transaksi & State Machine Putus di Beberapa Titik**:
   - Portofolio mitra bisa dibuat (`ProviderPortfoliosPage`), tapi **tidak ada halaman profil publik mitra** dan `GET /providers/:id` lupa mengembalikan portofolio—karya mitra tidak pernah bisa dilihat pelanggan.
   - Mitra tidak bisa mengunggah foto layanan saat tambah/edit jasa (`service_media` kosong).
   - Status `awaiting_buyer_approval` vs `awaiting_customer_approval` bentrok, dan UI mitra langsung loncat `in_progress -> completed` tanpa melewati konfirmasi pembeli atau `on_the_way`.
   - Tidak ada tombol batalkan pesanan untuk pembeli, tidak ada validasi `valid_until` penawaran, dan tidak ada validasi bentrok jadwal/cuti saat inquiry/offer meski UI menjanjikannya.
   - Pembeli tidak punya halaman daftar *Direct Inquiry* dan riwayat penawaran masuk.
4. **Panel Admin & Tata Kelola Belum Lengkap**:
   - Endpoint backend untuk tolak mitra, moderasi layanan, daftar pesanan terpaginasi, dan log audit sudah ada, tapi UI `AdminDashboardPage` belum mengeksposnya.
5. **Kesiapan Produksi (Auth, Realtime, Upload, Performa)**:
   - Belum ada edit profil, ganti password, lupa password, verifikasi nomor HP/email sungguhan, upload lampiran chat/dispute, notifikasi SSE/WebSocket, dan code-splitting Vite (`527 kB` single bundle).

---

## Phase 0 — Buang yang Salah & Bersihkan Artefak UTS (Cleanup & De-Scoping)

### 0.1. Hapus Halaman & Endpoint `/keamanan` (`SecurityPage` & `security.js`)
- **Kenapa harus dibuang**:
  - Halaman `/keamanan` dan `GET /api/v1/security/encrypted-data` dibuat khusus sebagai "bukti UTS" untuk memperlihatkan perbandingan ciphertext PostgreSQL vs plaintext.
  - Di produk nyata, mengekspos **nama tabel & kolom internal** (`users.phone_enc`, `user_addresses.*`), **hash bcrypt `users.password`**, **blind index `users.phone_hash`**, dan endpoint enkripsi publik (`POST /security/playground`) justru memperluas permukaan serangan (*information disclosure*), membingungkan pengguna awam, dan tidak punya nilai bisnis.
  - **Penting**: Mekanisme enkripsi AES-256-GCM (`server/src/utils/crypto.js`), blind index HMAC-SHA256, dan bcrypt **TETAP DIPERTAHANKAN** di backend—yang dibuang hanya UI & endpoint pamerannya.
- **File target**:
  - Hapus `client/src/pages/SecurityPage.jsx`
  - Hapus `server/src/routes/security.js`
  - Edit `server/src/index.js` (hapus import & `v1.use(securityRoutes)`)
  - Edit `client/src/routes/AppRouter.jsx` (hapus route `/keamanan`)
  - Edit `client/src/components/layout/Navbar.jsx` (hapus `securityItem` dari `navItems`)
- **Kriteria selesai**: Route `/keamanan` dan `/api/v1/security/*` tidak ada; menu navbar lebih ringkas (`Beranda`, `Cari Jasa`, `Pesan`, `Pesanan`, `Alamat`).

### 0.2. Isolasi / Buang Fitur Demo dari Build Produksi
- **Kenapa harus dibuang/diisolasi**:
  - `AuthContext.jsx` menyimpan `DEMO_PASSWORD = 'password123'` di kode frontend dan `AuthModal.jsx` menampilkan tab "Akun Uji Cepat (1-Klik)".
  - `GET /api/v1/auth/demo-users` membocorkan daftar email user ID `[1, 2, 3, 4, 7]` ke publik.
  - `ProviderBookingDetailPage.jsx` punya `demoPresets` yang memungkinkan teknisi melampirkan foto stok `/images/services/...` sebagai bukti kerja lapangan (`demo_url` di `POST /provider/bookings/:id/media`), padahal ini celah kecurangan bukti kerja.
- **Tindakan**:
  - Di `server/src/routes/auth.js`: nonaktifkan `/auth/demo-users` jika `process.env.ENABLE_DEMO_AUTH !== 'true'` (return `404`).
  - Di `client/src/components/auth/AuthModal.jsx` & `AuthContext.jsx`: jadikan tab Login & Daftar sebagai default; tampilkan tab demo hanya jika `/api/v1/auth/demo-users` mengembalikan data (dan hapus konstanta `DEMO_PASSWORD` di produksi).
  - Di `server/src/routes/provider.js` (`POST /provider/bookings/:id/media`) & `ProviderBookingDetailPage.jsx`: hapus `demo_url` / `demoPresets`, wajibkan unggah berkas gambar asli (`req.file`).
  - Hapus `client/public/images/services/*` dari bukti demo booking jika tidak dipakai seed katalog, atau pertahankan hanya untuk seed katalog.

### 0.3. Perbaiki Inkonsistensi Nama Status & Field di Seluruh Codebase
- **Masalah**:
  - Backend `server/src/routes/provider.js` dan `BookingDetailPage.jsx` memakai `awaiting_buyer_approval`, sedangkan `client/src/messages/index.js`, `StatusPill.jsx`, dan `BookingTimeline.jsx` memakai `awaiting_customer_approval`.
  - `client/src/api/catalog.js` mengecek `badges.includes('Identitas Diperiksa')`, sedangkan `server/src/routes/catalog.js` mengirim `BADGES = ['Kontak Terverifikasi', 'Keahlian Terdaftar', 'Bergaransi Personal']` secara hardcoded untuk semua mitra tanpa mengecek tabel `provider_verifications`!
  - `client/src/pages/buyer/BookingDetailPage.jsx` membaca `booking.access_notes` di baris 573, tapi `client/src/api/buyer.js` (`fetchBookingDetail`) tidak memetakan `b.address?.access_notes` ke `access_notes`.
- **Tindakan**:
  - Standarkan 1 nama status: **`awaiting_buyer_approval`** di backend, `messages/index.js`, `StatusPill.jsx`, dan `BookingTimeline.jsx`.
  - Turunkan badge mitra di `catalog.js` secara nyata dari `users.phone_verified_at` dan `provider_verifications` (`verification_status = 'approved'`), bukan array konstanta `BADGES`.
  - Petakan `access_notes: b.address?.access_notes || null` di `fetchBookingDetail` (`client/src/api/buyer.js`).

---

## Phase 1 — Fitur Peta "Lihat Sekitar" & Eksplorasi Katalog yang Utuh

### 1.1. Peta Interaktif "Lihat Sekitar" di Katalog (`/jasa`)
- **Kenapa kurang**:
  - Saat ini pengguna hanya melihat daftar kartu statis. Padahal untuk jasa lokal (tukang, servis panggilan, bengkel/kios), pengguna ingin **melihat sebaran penyedia jasa di peta sekitar posisinya**, mengecek siapa yang paling dekat, dan melihat lingkaran cakupan layanan langsung di peta.
- **Spesifikasi implementasi**:
  1. **Backend (`server/src/routes/catalog.js`)**:
     - Pastikan `GET /api/v1/services` (atau field `provider` di `formatServiceCard`) mengembalikan koordinat aman untuk peta:
       - Mode `workshop`: `workshop_latitude`, `workshop_longitude`, `workshop_address`.
       - Mode `onsite`: `approximate_latitude`, `approximate_longitude`, `service_radius_km` (jangan pernah kembalikan alamat pribadi mitra untuk onsite).
     - Tambahkan parameter query opsional `radius_km` dan `bounds` (`min_lat,max_lat,min_lng,max_lng`) agar pengguna bisa memfilter "Cari di area peta ini".
  2. **Frontend (`client/src/components/map/NearbyServicesMap.jsx` + `CatalogPage.jsx`)**:
     - Tambahkan toggle tampilan di `/jasa`: **Daftar** | **Peta** | **Split (Desktop)**.
     - Tampilkan pin lokasi pengguna (saat GPS diaktifkan atau titik pusat kecamatan terpilih), pin setiap layanan/mitra (warna/ikon berbeda untuk `onsite` vs `workshop`), serta lingkaran radius `service_radius_km` saat pin `onsite` diklik/dipilih.
     - Popup / bottom card ringkas saat pin diklik (judul jasa, nama mitra, mode, estimasi jarak `distance_km`, harga mulai dari, tombol "Lihat Detail").
     - Tombol **"Cari di area peta ini"** saat pengguna menggeser/zoom peta.
     - Ganti Leaflet CDN di `client/index.html` menjadi package npm `leaflet` yang dibundel Vite agar tidak bergantung pada `unpkg.com` dan memperketat CSP `script-src 'self'`.

### 1.2. Lengkapi Filter, Sorting, Paginasi, & Pemisahan Kota/Kecamatan
- **Kenapa kurang**:
  - Backend `GET /api/v1/services` sudah punya `min_price`, `max_price`, `sort` (`lowest_price`, `highest_price`, `rating`, `nearest`), dan `page` (12 item/halaman), tapi UI `CatalogPage.jsx` tidak memilikinya.
  - `GET /api/v1/areas?area_type=district` mengembalikan kecamatan Kota Malang (id 101–105) dan Kota Bogor (id 201–206) sekaligus tanpa pemisah kota.
- **Tindakan**:
  - Di `CatalogPage.jsx` & `client/src/api/catalog.js`: tambahkan filter rentang harga (`min_price`, `max_price`), dropdown urutkan (`Terbaru`, `Terdekat`, `Harga Terendah`, `Harga Tertinggi`, `Rating Tertinggi`), dan kontrol paginasi halaman (`page`, `last_page`, `total`).
  - Sinkronkan seluruh state filter `CatalogPage` dengan URL query string (`window.history.replaceState` / `navigate`) agar link pencarian bisa di-bookmark atau di-share.
  - Kelompokkan dropdown kecamatan berdasarkan `city` (`parent_id`), atau sediakan pemilih kota (`Kota Bogor`, `Kota Malang`) sebelum memilih kecamatan.

### 1.3. Halaman Profil Publik Mitra & Portofolio (`/penyedia/:id`)
- **Kenapa kurang**:
  - Mitra sudah bisa membuat portofolio di `ProviderPortfoliosPage.jsx`, dan `messages.detail.viewFullProfile` sudah ada, tapi halaman profil publik mitra belum pernah dibuat, dan `GET /api/v1/providers/:id` belum memuat `provider_portfolios` (`is_published = TRUE`).
- **Tindakan**:
  - Update `GET /api/v1/providers/:id` di `server/src/routes/catalog.js` agar ikut mengembalikan `portfolios` (yang `is_published = TRUE`) dan foto utama tiap `services` (`image_url`).
  - Buat `client/src/pages/public/ProviderProfilePage.jsx` dan daftarkan route `/penyedia/:id` di `AppRouter.jsx`.
  - Tampilkan biodata mitra, status ketersediaan, badge verifikasi nyata, jam operasional mingguan, peta jangkauan & wilayah kecamatan, daftar layanan aktif, galeri portofolio karya nyata, dan ulasan pelanggan.
  - Sambungkan tombol "Lihat Profil Lengkap" dari `ServiceDetailPage.jsx` ke `/penyedia/:providerId`.

### 1.4. Layanan Favorit / Simpan Jasa
- **Kenapa kurang**:
  - Tabel `favorite_services (user_id, service_id)` **sudah ada di `schema.sql`**, tetapi tidak ada satupun endpoint atau UI yang memakainya.
- **Tindakan**:
  - Tambahkan `GET /api/v1/me/favorites`, `POST /api/v1/services/:id/favorite`, `DELETE /api/v1/services/:id/favorite`.
  - Tambahkan tombol simpan (bookmark/heart) di `ServiceCard.jsx` & `ServiceDetailPage.jsx` serta tab/halaman Favorit untuk pelanggan.

---

## Phase 2 — Perbaiki Alur Transaksi, Privasi, & Jadwal (Core Marketplace Integrity)

### 2.1. Halaman "Permintaan Saya" (Inquiry) untuk Pelanggan
- **Masalah**:
  - Pelanggan mengirim `DirectInquiryPage` lalu tidak punya halaman untuk memantau status inquiry-nya (`open`, `quoted`, `accepted`, `declined`), melihat penawaran versi terbaru, atau menindaklanjuti inquiry yang belum dibalas.
- **Tindakan**:
  - Buat komponen/tab di `BuyerBookingsPage.jsx` (atau halaman `/permintaan`) yang memuat `GET /api/v1/inquiries`, menampilkan status tiap inquiry, tombol "Lihat Penawaran" (`/penawaran/:offerId`), dan tombol "Buka Chat" (`/pesan/:conversationId`).
  - Tambahkan endpoint `POST /api/v1/inquiries/:id/close` agar pelanggan bisa menutup/membatalkan inquiry yang belum menjadi booking.
  - Pastikan `POST /api/v1/inquiries` di `buyer.js` juga membuat notifikasi `inquiry.created` untuk mitra!

### 2.2. Perketat Siklus Hidup Penawaran & Pemesanan (Booking State Machine)
- **Masalah**:
  1. `POST /api/v1/offers/:id/accept` **tidak mengecek masa berlaku penawaran** (`valid_until < NOW()`).
  2. Mitra tidak bisa memicu status `on_the_way` ("Dalam Perjalanan") atau `awaiting_buyer_approval` ("Menunggu Konfirmasi Pelanggan") atau `cancelled` dari UI `ProviderBookingDetailPage.jsx`.
  3. Pelanggan **tidak bisa membatalkan pesanan** (`confirmed`) jika ada perubahan rencana sebelum teknisi berangkat.
  4. `bookings.booking_status` dan `disputes`: saat admin memutus sengketa (`POST /admin/disputes/:id/resolve`), status `bookings` tetap stuck di `disputed` selamanya! Tidak ada opsi resolusi (mis. kembalikan ke `in_progress`, tandai `completed`, atau `cancelled`).
- **Tindakan**:
  - **Validasi expiry offer**: Di `POST /offers/:id/accept`, tolak dengan `422` dan tandai `offer_status = 'expired'` jika `offer.valid_until < NOW()`.
  - **Lengkapi aksi status di `ProviderBookingDetailPage.jsx`**:
    - `confirmed` → tombol **"Berangkat ke Lokasi"** (`on_the_way`, untuk mode `onsite`) atau **"Mulai Kerjakan"** (`in_progress`), plus **"Batalkan Pesanan"** (dengan alasan wajib).
    - `on_the_way` → **"Tiba & Mulai Kerja"** (`in_progress`).
    - `in_progress` → **"Ajukan Penyelesaian"** (`awaiting_buyer_approval`, idealnya setelah upload foto `after` untuk `onsite`/`workshop`), sehingga banner konfirmasi penyelesaian di `BookingDetailPage.jsx` (`isAwaitingApproval`) benar-benar berfungsi! Tambahkan auto-complete terjadwal (mis. 3x24 jam jika buyer diam, atau catatan manual) bila diperlukan.
  - **Pembatalan oleh pembeli**: Tambahkan `POST /api/v1/bookings/:id/cancel` di `buyer.js` (hanya diizinkan saat status `confirmed` dan wajib isi alasan; catat ke `booking_status_logs` dan kirim notifikasi ke mitra).
  - **Resolusi sengketa mengubah status booking**: Di `POST /admin/disputes/:id/resolve`, tambahkan field `booking_resolution_status` (`completed` | `cancelled` | `in_progress`) agar booking tidak menggantung di status `disputed` setelah admin memutus.

### 2.3. Penegakan Jadwal Mingguan, Cuti Mitra, & Anti-Bentrok Booking
- **Masalah**:
  - UI `ProviderSchedulePage.jsx` mengklaim: *"Sistem secara otomatis menolak dan memperingatkan pelanggan jika memilih tanggal cuti Anda"*, tetapi backend tidak melakukan validasi jadwal maupun bentrok waktu sama sekali!
- **Tindakan**:
  - Buat helper validasi jadwal di backend (dipakai di `POST /inquiries`, `POST /provider/inquiries/:id/offers`, dan `POST /offers/:id/accept`):
    1. Cek apakah rentang waktu berada di jam operasional `provider_weekly_schedules` yang aktif (`is_active = TRUE`) pada `weekday` terkait (zona `Asia/Jakarta`).
    2. Cek apakah tanggal/jam tumpang tindih dengan `provider_unavailabilities`.
    3. Cek apakah mitra sudah punya booking aktif (`confirmed`, `on_the_way`, `in_progress`) yang waktunya tumpang tindih (`scheduled_start_at < newEnd AND scheduled_end_at > newStart`).
  - Tampilkan indikator hari buka/tutup dan tanggal libur mitra di `DirectInquiryPage.jsx` sebelum pelanggan memilih tanggal!

### 2.4. Tutup Kebocoran Privasi Kontak Sebelum Booking Confirmed
- **Masalah**:
  - `server/src/routes/provider.js` (`hydrateInquiries`) memuat `buyer` menggunakan `USER_COLS` yang mengirim `phone` ke mitra saat status masih `inquiry` (`open`/`quoted`), padahal aturan privasi SKILLOKA menyatakan kontak & alamat detail baru dibuka setelah booking `confirmed`.
- **Tindakan**:
  - Jangan kirim `buyer.phone` di `GET /provider/inquiries` dan `GET /provider/inquiries/:id` (kirim hanya nama depan/inisial atau nama lengkap + kecamatan saja). Baru kirim `buyer.phone` dan alamat lengkap di `GET /provider/bookings/:id` untuk status `confirmed` ke atas.
  - Begitu pula di `GET /conversations/:id`, samarkan atau sembunyikan `phone` pihak lawan sampai ada booking aktif antara keduanya.

### 2.5. Lengkapi Change Request, Upload Foto Layanan, & Bukti Sengketa
- **Change Request**:
  - Di `ProviderBookingDetailPage.jsx`, dukung pengajuan **multi-item** dan tipe `reduction` (potongan harga) di samping `addition` (biaya tambahan), sesuai kemampuan backend.
  - Di `BookingDetailPage.jsx`, tampilkan seluruh riwayat `change_requests` (bukan hanya `change_requests[0]`).
- **Foto Layanan (`service_media`)**:
  - Tambahkan endpoint upload foto layanan `POST /api/v1/provider/services/:id/media` & `DELETE /api/v1/provider/services/:id/media/:mediaId` (disimpan di `public/services/` + `stored_files`) dan UI unggah galeri foto di `ProviderServicesPage.jsx`.
  - Tampilkan galeri multi-foto (carousel/thumbnail) di `ServiceDetailPage.jsx`.
- **Bukti Sengketa (`dispute_media`)**:
  - Manfaatkan tabel `dispute_media` di `schema.sql`: tambahkan upload bukti foto privat saat buyer membuka dispute (`POST /api/v1/bookings/:id/disputes` atau `POST /api/v1/disputes/:id/media`) dan tampilkan di `AdminDashboardPage.jsx` saat mediasi.
- **Pelaporan Layanan (`service_reports`)**:
  - Tabel `service_reports` sudah ada di `schema.sql`! Tambahkan tombol "Laporkan layanan ini" di `ServiceDetailPage.jsx` → `POST /api/v1/services/:id/report`, lalu tampilkan di panel moderasi admin.

---

## Phase 3 — Onboarding Mitra, Panel Admin Utuh, & Deep-Link Notifikasi

### 3.1. Alur Onboarding & Verifikasi Mitra yang Nyata
- **Masalah**:
  - User yang mendaftar sebagai `provider` langsung masuk ke `/mitra` dengan status `onboarding_status = 'draft'`. Layanan yang mereka buat **tidak akan pernah muncul di katalog publik** (karena `catalog.js` mensyaratkan `onboarding_status = 'approved'`), namun tidak ada halaman pengajuan verifikasi, tidak ada status banner di dashboard mitra, dan tidak ada upload dokumen verifikasi (`provider_verifications`).
- **Tindakan**:
  - Tambahkan halaman/seksi **"Verifikasi & Profil Kios"** di `/mitra/profil`:
    - Edit `display_name`, `bio`, `experience_years`, `base_area_id`, `workshop_address` + pin lokasi di `OsmMapPicker` (untuk `workshop` maupun titik perkiraan `onsite`!).
    - Upload dokumen verifikasi privat (`provider_verifications`: KTP / sertifikat keahlian / foto kios) ke `private/verifications/` + `stored_files`.
    - Tombol **"Ajukan Verifikasi"** (`POST /api/v1/provider/submit-onboarding`) yang mengubah `onboarding_status` dari `draft`/`rejected` menjadi `pending` dan mengirim notifikasi ke admin.
  - Tampilkan banner status onboarding yang jelas di `ProviderDashboardPage.jsx` (`draft`: lengkapi profil; `pending`: sedang ditinjau admin; `rejected`: tampilkan alasan penolakan dari audit log/catatan admin dan tombol ajukan ulang).

### 3.2. Lengkapi UI Panel Administrator (`AdminDashboardPage.jsx`)
- **Masalah**:
  - Backend `server/src/routes/admin.js` sudah sangat lengkap, tetapi UI hanya memakai 3 dari 10 endpoint!
- **Tindakan**:
  - Tambahkan tombol **Tolak Pengajuan** (dengan input alasan wajib) di tab Antrean Mitra (`POST /api/v1/admin/providers/:id/reject`), serta tampilkan dokumen `provider_verifications` lewat endpoint media privat admin.
  - Tambahkan tab **Moderasi Layanan** (`GET /admin/services` + tombol Terbitkan / Tangguhkan / Jadikan Draft via `POST /admin/services/:id/moderate` + laporan `service_reports`).
  - Tambahkan tab **Log Audit** (`GET /admin/audit-logs`) dengan diff `before_data` / `after_data` yang rapi.
  - Tambahkan filter status & paginasi untuk tab Pesanan, Sengketa, Mitra, dan Layanan.
  - Pastikan admin hanya memakai cookie sesi (header legacy `X-Admin-Id` sudah kita buang di pass sebelumnya, verifikasi tidak ada sisa di file lain).

### 3.3. Deep-Link Notifikasi & Edit Buku Alamat
- **Notifikasi**:
  - Simpan URL tujuan atau `related_type` + `related_id` secara presisi, dan arahkan klik notifikasi di `Navbar.jsx` ke detail item (`/pesan/:id`, `/pesanan/:id`, `/mitra/pesanan/:id`, `/penawaran/:id`, `/mitra/permintaan-langsung`), bukan hanya ke daftar umum.
- **Edit Buku Alamat**:
  - Backend sudah punya `PATCH /api/v1/me/addresses/:id`, tetapi `AddressBookPage.jsx` hanya punya Tambah & Hapus. Tambahkan tombol **Edit Alamat** dan **Jadikan Alamat Utama (`is_default`)** di UI!

---

## Phase 4 — Identitas Akun, Keamanan Produksi, & Pengalaman Chat Real-Time

### 4.1. Manajemen Akun Lengkap
- **Yang belum ada**:
  - **Halaman Profil & Pengaturan Akun (`/akun`)**: edit nama lengkap, foto profil, ganti nomor HP (dengan pembaruan `phone_enc` + `phone_hash`), ganti kata sandi (verifikasi kata sandi lama), dan daftar sesi login aktif (`sessions`) dengan tombol "Keluar dari semua perangkat".
  - **Alur Lupa / Reset Kata Sandi** dan **Verifikasi Kontak** (OTP WhatsApp/Email atau token verifikasi email, bukan `phone_verified_at = NOW()` otomatis).
  - **Role switching yang jelas**: jika suatu saat user ingin menjadi buyer sekaligus provider (skema `user_roles` sudah mendukung multi-role!), sediakan mekanisme upgrade akun buyer menjadi mitra atau kelola role di `/akun`.

### 4.2. Chat Real-Time (SSE / WebSocket) & Lampiran Gambar
- **Masalah**:
  - `ChatPage.jsx` polling setiap 3 detik dan `Navbar.jsx` polling notifikasi setiap 10 detik. Di skala besar atau serverless, polling terus-menerus boros koneksi DB dan terasa lambat.
  - Kolom `messages.attachment_private_path` dan `message_type = 'image' | 'location_share'` sudah ada di skema, tapi endpoint `POST /conversations/:id/messages` belum mendukung upload gambar!
- **Tindakan**:
  - Implementasikan **Server-Sent Events (SSE)** atau WebSocket untuk pengiriman pesan baru & notifikasi instan (dengan fallback polling interval adaptif jika berjalan di serverless Vercel yang membatasi durasi koneksi).
  - Tambahkan upload gambar privat di chat (`POST /conversations/:id/messages` multipart + endpoint `GET /conversations/:id/messages/:msgId/attachment` dengan cek peserta percakapan).

### 4.3. Keamanan & Kebersihan Produksi
- **Perbaikan yang perlu dilakukan**:
  1. **CSRF / Origin check**: Cookie `skilloka_token` memakai `sameSite: 'lax'`, tetapi untuk pertahanan berlapis pada request mutasi (`POST/PUT/PATCH/DELETE`), tambahkan verifikasi `Origin`/`Referer` terhadap `CLIENT_ORIGIN` (atau CSRF token).
  2. **Rate limiting menyeluruh**: Saat ini `rateLimit` hanya dipasang di `/auth/login` dan `/auth/register`. Pasang rate limit juga pada `/osm/*` (melindungi kuota Nominatim), `/inquiries`, `/conversations/:id/messages`, dan endpoint upload file.
  3. **Validasi `JWT_SECRET` & `ENCRYPTION_KEY` saat startup**: Gagal cepat (*fail fast*) di `server/src/index.js` jika `JWT_SECRET` masih default atau `ENCRYPTION_KEY` tidak valid, sebelum melayani request.
  4. **Pembersihan sesi kedaluwarsa**: Tambahkan cleanup berkala untuk baris `sessions` yang sudah lewat `expires_at` atau dicabut lama.
  5. **Hardening `AccessGate` & `AppRouter`**: Pastikan user `provider` atau `admin` yang sedang menguji fitur pembeli tidak terblokir membingungkan, atau beri penjelas peran yang jelas; serta sediakan halaman **404 Not Found** yang proper alih-alih diam-diam me-render `HomePage` untuk URL salah!

---

## Phase 5 — Performa, Kualitas Kode, & Pengujian Otomatis

### 5.1. Code Splitting & Optimasi Frontend
- `vite build` saat ini menghasilkan satu bundle JS `527.20 kB` karena seluruh halaman (Buyer, Provider, Admin) di-import serentak di `AppRouter.jsx`.
- **Tindakan**:
  - Gunakan `React.lazy()` + `<Suspense fallback={<LoadingSkeleton />}>` di `AppRouter.jsx` untuk halaman admin, mitra, dan halaman sekunder.
  - Bundel `leaflet` lewat npm (`client/package.json`) menggantikan CDN `unpkg.com` di `client/index.html`, lalu hapus `'https://unpkg.com'` dari `scriptSrc` & `styleSrc` di `helmet` CSP (`server/src/index.js`).
  - Hapus duplikasi formatter/helper tanggal & status antar file (`catalog.js` vs `buyer.js` vs `provider.js` vs `messages/index.js`).

### 5.2. Pengujian Otomatis Menyeluruh (Unit, Integration, & E2E)
- `server/scripts/blackbox-test.js` saat ini hanya menguji 16 kasus (auth, catalog dasar, enkripsi, blind index).
- **Tindakan**:
  - Tambahkan test otomatis untuk:
    - Alur end-to-end: `register -> onboarding -> admin approve -> create service -> inquiry -> offer -> accept -> change request -> media upload -> awaiting_buyer_approval -> accept-completion -> review -> dispute -> admin resolve`.
    - Uji keamanan otorisasi lintas user (IDOR test: buyer A akses booking/alamat/chat/media buyer B harus 404/403; provider A ubah layanan/booking provider B harus 404).
    - Uji validasi bentrok jadwal & penawaran kedaluwarsa (`valid_until`).
    - Uji frontend E2E (Playwright) untuk alur kritis mobile & desktop serta audit aksesibilitas (`axe-core`).

---

## Checklist Urutan Eksekusi untuk Claude

1. **[Phase 0]** Hapus `SecurityPage.jsx`, `security.js`, rute `/keamanan`, `demoPresets` / `demo_url`, isolasi `demo-users` ke dev flag, seragamkan `awaiting_buyer_approval`, dan hitung badge mitra dari database.
2. **[Phase 1]** Tambah peta interaktif "Lihat Sekitar" (`NearbyServicesMap`) + bundel `leaflet` via npm, lengkapi filter harga/sort/paginasi & pengelompokan kota-kecamatan di katalog, buat halaman profil publik mitra (`/penyedia/:id`) lengkap dengan portofolio, dan aktifkan `favorite_services`.
3. **[Phase 2]** Buat halaman daftar inquiry buyer, cek `valid_until` penawaran, lengkapi transisi status (`on_the_way`, `awaiting_buyer_approval`, `cancelled` oleh buyer/provider, resolusi status booking pasca-dispute), aktifkan validasi jadwal & cuti anti-bentrok, tutup kebocoran `phone` di inquiry/chat sebelum booking, tambah upload foto layanan (`service_media`) & bukti dispute (`dispute_media`) + lapor layanan (`service_reports`).
4. **[Phase 3]** Buat alur pengajuan onboarding & verifikasi KTP/kios mitra (`/mitra/profil`), lengkapi panel admin (reject mitra, moderasi layanan, laporan layanan, log audit, paginasi), tambah edit alamat utama di `AddressBookPage`, dan perbaiki deep-link notifikasi.
5. **[Phase 4–5]** Tambah manajemen akun (`/akun`, ganti sandi, kelola sesi, reset sandi), upgrade chat ke SSE + lampiran gambar, tambah rate limiter & origin check + halaman 404, terapkan `React.lazy()` code-splitting, dan perluas test IDOR + E2E.
