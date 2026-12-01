-- =====================================================================
-- Skema basis data SKILLOKA (PostgreSQL)
-- Kolom berakhiran _enc   : data sensitif, DIENKRIPSI AES-256-GCM oleh server
-- Kolom berakhiran _hash  : blind index HMAC-SHA256 (untuk mencari data terenkripsi
--                           tanpa perlu mendekripsi seluruh tabel, mis. login via nomor HP)
-- =====================================================================

-- ---------- Pengguna, peran, sesi ----------
CREATE TABLE IF NOT EXISTS users (
  id                BIGSERIAL PRIMARY KEY,
  full_name         VARCHAR(120) NOT NULL,
  phone_enc         TEXT NOT NULL,                  -- nomor HP terenkripsi
  phone_hash        CHAR(64) NOT NULL UNIQUE,       -- blind index nomor HP (login & cek duplikat)
  email             VARCHAR(190) UNIQUE,
  password          TEXT NOT NULL,                  -- hash bcrypt (satu arah)
  photo_path        VARCHAR(255),
  phone_verified_at TIMESTAMPTZ,
  account_status    VARCHAR(20) NOT NULL DEFAULT 'active',
  last_login_at     TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at        TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_users_status ON users(account_status);

CREATE TABLE IF NOT EXISTS roles (
  id           SMALLINT PRIMARY KEY,
  code         VARCHAR(30) NOT NULL UNIQUE,         -- buyer | provider | admin
  display_name VARCHAR(60) NOT NULL
);

CREATE TABLE IF NOT EXISTS user_roles (
  user_id     BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_id     SMALLINT NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, role_id)
);

-- Sesi login: token JWT hanya berlaku selama baris sesi belum dicabut (logout)
CREATE TABLE IF NOT EXISTS sessions (
  id          UUID PRIMARY KEY,
  user_id     BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  ip_address  VARCHAR(45),
  user_agent  TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at  TIMESTAMPTZ NOT NULL,
  revoked_at  TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

-- ---------- Wilayah & alamat ----------
CREATE TABLE IF NOT EXISTS areas (
  id               BIGSERIAL PRIMARY KEY,
  parent_id        BIGINT REFERENCES areas(id) ON DELETE RESTRICT,
  area_type        VARCHAR(20) NOT NULL,             -- province | city | district | village
  area_code        VARCHAR(40) UNIQUE,
  name             VARCHAR(150) NOT NULL,
  center_latitude  NUMERIC(10,7),
  center_longitude NUMERIC(10,7),
  is_active        BOOLEAN NOT NULL DEFAULT TRUE
);
CREATE INDEX IF NOT EXISTS idx_areas_parent ON areas(parent_id);
CREATE INDEX IF NOT EXISTS idx_areas_type_name ON areas(area_type, name);

CREATE TABLE IF NOT EXISTS user_addresses (
  id                  BIGSERIAL PRIMARY KEY,
  user_id             BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  area_id             BIGINT NOT NULL REFERENCES areas(id) ON DELETE RESTRICT,
  label               VARCHAR(80) NOT NULL,
  recipient_name_enc  TEXT,                          -- terenkripsi
  recipient_phone_enc TEXT,                          -- terenkripsi
  full_address_enc    TEXT NOT NULL,                 -- terenkripsi
  latitude            NUMERIC(10,7) NOT NULL,
  longitude           NUMERIC(10,7) NOT NULL,
  osm_type            CHAR(1),
  osm_id              BIGINT,
  access_notes_enc    TEXT,                          -- terenkripsi
  is_default          BOOLEAN NOT NULL DEFAULT FALSE,
  deleted_at          TIMESTAMPTZ,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_user_addresses_user ON user_addresses(user_id, deleted_at);

-- ---------- Mitra (penyedia jasa) ----------
CREATE TABLE IF NOT EXISTS provider_profiles (
  user_id               BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE RESTRICT,
  display_name          VARCHAR(130) NOT NULL,
  bio                   TEXT,
  photo_path            VARCHAR(255),
  time_zone             VARCHAR(40) NOT NULL DEFAULT 'Asia/Jakarta',
  base_area_id          BIGINT NOT NULL REFERENCES areas(id) ON DELETE RESTRICT,
  approximate_latitude  NUMERIC(10,7),
  approximate_longitude NUMERIC(10,7),
  service_radius_km     NUMERIC(5,2) NOT NULL DEFAULT 10.00,
  workshop_address      TEXT,
  workshop_latitude     NUMERIC(10,7),
  workshop_longitude    NUMERIC(10,7),
  experience_years      SMALLINT,
  onboarding_status     VARCHAR(20) NOT NULL DEFAULT 'draft',   -- draft | pending | approved | rejected
  is_available          BOOLEAN NOT NULL DEFAULT FALSE,
  approved_at           TIMESTAMPTZ,
  approved_by           BIGINT REFERENCES users(id) ON DELETE SET NULL,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_provider_profiles_area ON provider_profiles(base_area_id, onboarding_status, is_available);

CREATE TABLE IF NOT EXISTS provider_service_areas (
  provider_id BIGINT NOT NULL REFERENCES provider_profiles(user_id) ON DELETE CASCADE,
  area_id     BIGINT NOT NULL REFERENCES areas(id) ON DELETE RESTRICT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (provider_id, area_id)
);
CREATE INDEX IF NOT EXISTS idx_psa_area ON provider_service_areas(area_id);

CREATE TABLE IF NOT EXISTS provider_verifications (
  id                    BIGSERIAL PRIMARY KEY,
  provider_id           BIGINT NOT NULL REFERENCES provider_profiles(user_id) ON DELETE RESTRICT,
  verification_type     VARCHAR(25) NOT NULL,
  verification_status   VARCHAR(20) NOT NULL DEFAULT 'pending',
  evidence_private_path VARCHAR(255),
  requested_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_at           TIMESTAMPTZ,
  reviewed_by           BIGINT REFERENCES users(id) ON DELETE SET NULL,
  expires_at            TIMESTAMPTZ,
  reviewer_notes        TEXT
);
CREATE INDEX IF NOT EXISTS idx_pv_provider ON provider_verifications(provider_id, verification_type, requested_at);

CREATE TABLE IF NOT EXISTS provider_weekly_schedules (
  id          BIGSERIAL PRIMARY KEY,
  provider_id BIGINT NOT NULL REFERENCES provider_profiles(user_id) ON DELETE CASCADE,
  weekday     SMALLINT NOT NULL CHECK (weekday BETWEEN 1 AND 7),  -- 1 = Senin ... 7 = Minggu
  start_time  TIME NOT NULL,
  end_time    TIME NOT NULL,
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE (provider_id, weekday, start_time, end_time)
);

CREATE TABLE IF NOT EXISTS provider_unavailabilities (
  id          BIGSERIAL PRIMARY KEY,
  provider_id BIGINT NOT NULL REFERENCES provider_profiles(user_id) ON DELETE CASCADE,
  starts_at   TIMESTAMPTZ NOT NULL,
  ends_at     TIMESTAMPTZ NOT NULL,
  reason      VARCHAR(180)
);
CREATE INDEX IF NOT EXISTS idx_pu_provider ON provider_unavailabilities(provider_id, starts_at, ends_at);

-- ---------- Katalog layanan ----------
CREATE TABLE IF NOT EXISTS service_categories (
  id         BIGSERIAL PRIMARY KEY,
  parent_id  BIGINT REFERENCES service_categories(id) ON DELETE RESTRICT,
  name       VARCHAR(100) NOT NULL,
  slug       VARCHAR(120) NOT NULL UNIQUE,
  risk_level VARCHAR(15) NOT NULL DEFAULT 'normal',
  is_active  BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS services (
  id                         BIGSERIAL PRIMARY KEY,
  provider_id                BIGINT NOT NULL REFERENCES provider_profiles(user_id) ON DELETE RESTRICT,
  category_id                BIGINT NOT NULL REFERENCES service_categories(id) ON DELETE RESTRICT,
  title                      VARCHAR(160) NOT NULL,
  slug                       VARCHAR(190) NOT NULL,
  description                TEXT NOT NULL,
  service_mode               VARCHAR(10) NOT NULL DEFAULT 'onsite' CHECK (service_mode IN ('onsite','workshop','remote')),
  price_type                 VARCHAR(20) NOT NULL DEFAULT 'starting_from',
  base_price                 NUMERIC(14,2) NOT NULL DEFAULT 0,
  estimated_duration_minutes SMALLINT,
  listing_status             VARCHAR(25) NOT NULL DEFAULT 'draft',   -- draft | published | paused | rejected
  published_at               TIMESTAMPTZ,
  created_at                 TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at                 TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (provider_id, slug)
);
CREATE INDEX IF NOT EXISTS idx_services_lookup ON services(category_id, listing_status, service_mode, base_price);

CREATE TABLE IF NOT EXISTS service_media (
  id          BIGSERIAL PRIMARY KEY,
  service_id  BIGINT NOT NULL REFERENCES services(id) ON DELETE CASCADE,
  file_path   VARCHAR(255) NOT NULL,                 -- URL publik, mis. /images/services/xxx.jpg
  media_type  VARCHAR(20) NOT NULL DEFAULT 'image',
  caption     VARCHAR(200),
  sort_order  SMALLINT NOT NULL DEFAULT 0,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_service_media ON service_media(service_id, sort_order);

CREATE TABLE IF NOT EXISTS provider_portfolios (
  id           BIGSERIAL PRIMARY KEY,
  provider_id  BIGINT NOT NULL REFERENCES provider_profiles(user_id) ON DELETE RESTRICT,
  service_id   BIGINT REFERENCES services(id) ON DELETE SET NULL,
  title        VARCHAR(160) NOT NULL,
  description  TEXT,
  media_path   VARCHAR(255) NOT NULL,
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_portfolios ON provider_portfolios(provider_id, is_published);

-- ---------- Percakapan, permintaan, penawaran, pesanan ----------
CREATE TABLE IF NOT EXISTS conversations (
  id                  BIGSERIAL PRIMARY KEY,
  service_id          BIGINT NOT NULL REFERENCES services(id) ON DELETE RESTRICT,
  buyer_id            BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  provider_id         BIGINT NOT NULL REFERENCES provider_profiles(user_id) ON DELETE RESTRICT,
  conversation_status VARCHAR(20) NOT NULL DEFAULT 'active',
  last_message_at     TIMESTAMPTZ,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (service_id, buyer_id, provider_id)
);
CREATE INDEX IF NOT EXISTS idx_conv_provider ON conversations(provider_id, last_message_at);
CREATE INDEX IF NOT EXISTS idx_conv_buyer ON conversations(buyer_id, last_message_at);

CREATE TABLE IF NOT EXISTS messages (
  id                      BIGSERIAL PRIMARY KEY,
  conversation_id         BIGINT NOT NULL REFERENCES conversations(id) ON DELETE RESTRICT,
  sender_id               BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  message_type            VARCHAR(20) NOT NULL DEFAULT 'text',
  body_enc                TEXT,                      -- isi pesan terenkripsi
  attachment_private_path VARCHAR(255),
  read_at                 TIMESTAMPTZ,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_messages_conv ON messages(conversation_id, created_at);

CREATE TABLE IF NOT EXISTS service_inquiries (
  id               BIGSERIAL PRIMARY KEY,
  service_id       BIGINT NOT NULL REFERENCES services(id) ON DELETE RESTRICT,
  buyer_id         BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  provider_id      BIGINT NOT NULL REFERENCES provider_profiles(user_id) ON DELETE RESTRICT,
  conversation_id  BIGINT NOT NULL REFERENCES conversations(id) ON DELETE RESTRICT,
  address_id       BIGINT REFERENCES user_addresses(id) ON DELETE RESTRICT,
  brief_enc        TEXT NOT NULL,                    -- deskripsi kebutuhan pelanggan terenkripsi
  desired_start_at TIMESTAMPTZ,
  desired_end_at   TIMESTAMPTZ,
  inquiry_status   VARCHAR(25) NOT NULL DEFAULT 'open',  -- open | offered | accepted | declined | closed
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_inq_provider ON service_inquiries(provider_id, inquiry_status, created_at);
CREATE INDEX IF NOT EXISTS idx_inq_buyer ON service_inquiries(buyer_id, created_at);

CREATE TABLE IF NOT EXISTS offers (
  id                BIGSERIAL PRIMARY KEY,
  inquiry_id        BIGINT NOT NULL REFERENCES service_inquiries(id) ON DELETE RESTRICT,
  provider_id       BIGINT NOT NULL REFERENCES provider_profiles(user_id) ON DELETE RESTRICT,
  version_no        SMALLINT NOT NULL DEFAULT 1,
  scope_description TEXT NOT NULL,
  planned_start_at  TIMESTAMPTZ NOT NULL,
  planned_end_at    TIMESTAMPTZ NOT NULL,
  subtotal_amount   NUMERIC(14,2) NOT NULL,
  total_amount      NUMERIC(14,2) NOT NULL,
  valid_until       TIMESTAMPTZ NOT NULL,
  offer_status      VARCHAR(20) NOT NULL DEFAULT 'draft',  -- draft | sent | accepted | declined | expired | superseded
  sent_at           TIMESTAMPTZ,
  responded_at      TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (inquiry_id, version_no)
);
CREATE INDEX IF NOT EXISTS idx_offers_inquiry ON offers(inquiry_id, offer_status);

CREATE TABLE IF NOT EXISTS offer_items (
  id         BIGSERIAL PRIMARY KEY,
  offer_id   BIGINT NOT NULL REFERENCES offers(id) ON DELETE CASCADE,
  item_type  VARCHAR(20) NOT NULL,                   -- labor | material | transport | other
  label      VARCHAR(180) NOT NULL,
  quantity   NUMERIC(12,2) NOT NULL DEFAULT 1,
  unit_price NUMERIC(14,2) NOT NULL DEFAULT 0,
  line_total NUMERIC(14,2) NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_offer_items ON offer_items(offer_id);

CREATE TABLE IF NOT EXISTS bookings (
  id                     BIGSERIAL PRIMARY KEY,
  booking_code           VARCHAR(35) NOT NULL UNIQUE,
  inquiry_id             BIGINT NOT NULL UNIQUE REFERENCES service_inquiries(id) ON DELETE RESTRICT,
  accepted_offer_id      BIGINT NOT NULL UNIQUE REFERENCES offers(id) ON DELETE RESTRICT,
  service_id             BIGINT NOT NULL REFERENCES services(id) ON DELETE RESTRICT,
  buyer_id               BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  provider_id            BIGINT NOT NULL REFERENCES provider_profiles(user_id) ON DELETE RESTRICT,
  service_mode_snapshot  VARCHAR(10) NOT NULL CHECK (service_mode_snapshot IN ('onsite','workshop','remote')),
  address_id             BIGINT REFERENCES user_addresses(id) ON DELETE RESTRICT,
  scope_snapshot         TEXT NOT NULL,
  service_title_snapshot VARCHAR(160) NOT NULL,
  provider_name_snapshot VARCHAR(130) NOT NULL,
  address_snapshot_enc   TEXT,                       -- alamat tujuan terenkripsi
  destination_latitude   NUMERIC(10,7),
  destination_longitude  NUMERIC(10,7),
  time_zone              VARCHAR(40) NOT NULL DEFAULT 'Asia/Jakarta',
  scheduled_start_at     TIMESTAMPTZ NOT NULL,
  scheduled_end_at       TIMESTAMPTZ NOT NULL,
  agreed_amount          NUMERIC(14,2) NOT NULL,
  current_amount         NUMERIC(14,2) NOT NULL,
  payment_arrangement    VARCHAR(25) NOT NULL DEFAULT 'outside_platform',
  booking_status         VARCHAR(30) NOT NULL DEFAULT 'confirmed',
  completed_at           TIMESTAMPTZ,
  cancelled_at           TIMESTAMPTZ,
  cancellation_reason    TEXT,
  created_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at             TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_bookings_provider ON bookings(provider_id, booking_status, scheduled_start_at, scheduled_end_at);
CREATE INDEX IF NOT EXISTS idx_bookings_buyer ON bookings(buyer_id, created_at);

CREATE TABLE IF NOT EXISTS booking_items (
  id            BIGSERIAL PRIMARY KEY,
  booking_id    BIGINT NOT NULL REFERENCES bookings(id) ON DELETE RESTRICT,
  offer_item_id BIGINT REFERENCES offer_items(id) ON DELETE RESTRICT,
  item_type     VARCHAR(20) NOT NULL,
  label         VARCHAR(180) NOT NULL,
  quantity      NUMERIC(12,2) NOT NULL,
  unit_price    NUMERIC(14,2) NOT NULL,
  line_total    NUMERIC(14,2) NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_booking_items ON booking_items(booking_id);

CREATE TABLE IF NOT EXISTS booking_status_logs (
  id          BIGSERIAL PRIMARY KEY,
  booking_id  BIGINT NOT NULL REFERENCES bookings(id) ON DELETE RESTRICT,
  actor_id    BIGINT REFERENCES users(id) ON DELETE RESTRICT,
  from_status VARCHAR(30),
  to_status   VARCHAR(30) NOT NULL,
  note        TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_bsl ON booking_status_logs(booking_id, created_at);

CREATE TABLE IF NOT EXISTS booking_media (
  id                BIGSERIAL PRIMARY KEY,
  booking_id        BIGINT NOT NULL REFERENCES bookings(id) ON DELETE RESTRICT,
  uploaded_by       BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  media_role        VARCHAR(25) NOT NULL,            -- before | progress | after
  file_private_path VARCHAR(255) NOT NULL,           -- path di server/storage/private (tidak publik)
  caption           VARCHAR(250),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_booking_media ON booking_media(booking_id, media_role);

CREATE TABLE IF NOT EXISTS booking_change_requests (
  id            BIGSERIAL PRIMARY KEY,
  booking_id    BIGINT NOT NULL REFERENCES bookings(id) ON DELETE RESTRICT,
  provider_id   BIGINT NOT NULL REFERENCES provider_profiles(user_id) ON DELETE RESTRICT,
  change_type   VARCHAR(10) NOT NULL DEFAULT 'addition' CHECK (change_type IN ('addition','reduction')),
  reason        TEXT NOT NULL,
  extra_total   NUMERIC(14,2) NOT NULL,
  change_status VARCHAR(20) NOT NULL DEFAULT 'pending',   -- pending | approved | rejected
  requested_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  responded_at  TIMESTAMPTZ,
  responded_by  BIGINT REFERENCES users(id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS idx_bcr ON booking_change_requests(booking_id, change_status);

CREATE TABLE IF NOT EXISTS booking_change_request_items (
  id                BIGSERIAL PRIMARY KEY,
  change_request_id BIGINT NOT NULL REFERENCES booking_change_requests(id) ON DELETE CASCADE,
  label             VARCHAR(180) NOT NULL,
  quantity          NUMERIC(12,2) NOT NULL,
  unit_price        NUMERIC(14,2) NOT NULL,
  line_total        NUMERIC(14,2) NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_bcri ON booking_change_request_items(change_request_id);

-- ---------- Ulasan, sengketa, sistem ----------
CREATE TABLE IF NOT EXISTS reviews (
  id            BIGSERIAL PRIMARY KEY,
  booking_id    BIGINT NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE RESTRICT,
  service_id    BIGINT NOT NULL REFERENCES services(id) ON DELETE RESTRICT,
  buyer_id      BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  provider_id   BIGINT NOT NULL REFERENCES provider_profiles(user_id) ON DELETE RESTRICT,
  rating        SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment       TEXT,
  review_status VARCHAR(20) NOT NULL DEFAULT 'published',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_reviews_provider ON reviews(provider_id, review_status, created_at);

CREATE TABLE IF NOT EXISTS disputes (
  id                    BIGSERIAL PRIMARY KEY,
  booking_id            BIGINT NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE RESTRICT,
  opened_by             BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  dispute_category      VARCHAR(40) NOT NULL,
  description_enc       TEXT NOT NULL,               -- kronologi sengketa terenkripsi
  dispute_status        VARCHAR(25) NOT NULL DEFAULT 'open',
  booking_status_before VARCHAR(30) NOT NULL,
  admin_id              BIGINT REFERENCES users(id) ON DELETE SET NULL,
  resolution_note       TEXT,
  opened_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at           TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_disputes ON disputes(dispute_status, opened_at);

CREATE TABLE IF NOT EXISTS dispute_media (
  id                BIGSERIAL PRIMARY KEY,
  dispute_id        BIGINT NOT NULL REFERENCES disputes(id) ON DELETE RESTRICT,
  uploaded_by       BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  file_private_path VARCHAR(255) NOT NULL,
  caption           VARCHAR(250),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS service_reports (
  id              BIGSERIAL PRIMARY KEY,
  service_id      BIGINT NOT NULL REFERENCES services(id) ON DELETE RESTRICT,
  reporter_id     BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  report_reason   VARCHAR(60) NOT NULL,
  details         TEXT,
  report_status   VARCHAR(20) NOT NULL DEFAULT 'open',
  moderator_id    BIGINT REFERENCES users(id) ON DELETE SET NULL,
  resolution_note TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at     TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS notifications (
  id           BIGSERIAL PRIMARY KEY,
  user_id      BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  event_type   VARCHAR(60) NOT NULL,
  title        VARCHAR(170) NOT NULL,
  message      TEXT NOT NULL,
  related_type VARCHAR(40),
  related_id   BIGINT,
  read_at      TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_notifications ON notifications(user_id, read_at, created_at);

CREATE TABLE IF NOT EXISTS favorite_services (
  user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  service_id BIGINT NOT NULL REFERENCES services(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, service_id)
);

CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id          BIGSERIAL PRIMARY KEY,
  admin_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  action      VARCHAR(100) NOT NULL,
  entity_type VARCHAR(50) NOT NULL,
  entity_id   BIGINT NOT NULL,
  before_data JSONB,
  after_data  JSONB,
  ip_address  VARCHAR(45),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_audit ON admin_audit_logs(entity_type, entity_id, created_at);

-- Salinan file unggahan (foto portofolio & bukti kerja). Folder di hosting bersifat sementara,
-- jadi isi file disimpan di sini dan dipulihkan ke folder saat dibutuhkan.
CREATE TABLE IF NOT EXISTS stored_files (
  file_key   VARCHAR(255) PRIMARY KEY,   -- path relatif, mis. public/portfolios/<uuid>.jpg
  mime_type  VARCHAR(100) NOT NULL,
  data       BYTEA NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =====================================================================
-- Penyesuaian skema untuk basis data yang sudah ada (aman dijalankan berulang)
-- =====================================================================
ALTER TABLE provider_profiles ADD COLUMN IF NOT EXISTS submitted_at TIMESTAMPTZ;      -- kapan verifikasi diajukan
ALTER TABLE provider_profiles ADD COLUMN IF NOT EXISTS rejection_reason TEXT;         -- alasan penolakan terakhir dari admin
CREATE INDEX IF NOT EXISTS idx_dispute_media ON dispute_media(dispute_id);
CREATE INDEX IF NOT EXISTS idx_service_reports ON service_reports(report_status, created_at);
CREATE INDEX IF NOT EXISTS idx_sessions_expiry ON sessions(expires_at);

-- Satu nama status untuk "menunggu konfirmasi pelanggan"
UPDATE bookings SET booking_status = 'awaiting_buyer_approval' WHERE booking_status = 'awaiting_customer_approval';
UPDATE booking_status_logs SET to_status = 'awaiting_buyer_approval' WHERE to_status = 'awaiting_customer_approval';
UPDATE booking_status_logs SET from_status = 'awaiting_buyer_approval' WHERE from_status = 'awaiting_customer_approval';

-- Pemberitahuan waktu nyata: setiap notifikasi / pesan chat baru disiarkan lewat LISTEN/NOTIFY,
-- lalu server meneruskannya ke browser penerima (Server-Sent Events).
CREATE OR REPLACE FUNCTION skilloka_notify_event() RETURNS trigger AS $fn$
DECLARE
  conv RECORD;
BEGIN
  IF TG_TABLE_NAME = 'notifications' THEN
    PERFORM pg_notify('skilloka_events', json_build_object('type', 'notification', 'users', json_build_array(NEW.user_id))::text);
  ELSE
    SELECT buyer_id, provider_id INTO conv FROM conversations WHERE id = NEW.conversation_id;
    PERFORM pg_notify('skilloka_events', json_build_object(
      'type', 'message', 'conversation_id', NEW.conversation_id,
      'users', json_build_array(conv.buyer_id, conv.provider_id))::text);
  END IF;
  RETURN NEW;
END
$fn$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_notifications_event ON notifications;
CREATE TRIGGER trg_notifications_event AFTER INSERT ON notifications
  FOR EACH ROW EXECUTE FUNCTION skilloka_notify_event();
DROP TRIGGER IF EXISTS trg_messages_event ON messages;
CREATE TRIGGER trg_messages_event AFTER INSERT ON messages
  FOR EACH ROW EXECUTE FUNCTION skilloka_notify_event();
