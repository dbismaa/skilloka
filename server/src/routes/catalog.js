// REST API katalog publik (port CatalogController.php): beranda, kategori, wilayah, daftar & detail layanan, profil mitra.
// Hanya layanan berstatus `published` milik mitra yang sudah `approved` yang tampil untuk publik.
import { Router } from 'express';
import { query } from '../db.js';
import { optionalAuth } from '../middleware/auth.js';
import { ok, wrap, idParam, num, HttpError } from '../utils/http.js';

const router = Router();
const PER_PAGE = 12;
const FALLBACK_IMAGE = '/images/services/photo-1581092160607-ee22621dd758.jpg';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Syarat layanan tampil di katalog publik
const PUBLIC_SERVICE = `s.listing_status = 'published' AND pp.onboarding_status = 'approved'`;

/** (float) ala PHP: null -> 0 */
const flt = (v) => (v === null || v === undefined ? 0 : Number(v));
/** round((float)(avg ?? 5.0), 1) */
const ratingOf = (avg) => Math.round((avg === null || avg === undefined ? 5 : Number(avg)) * 10) / 10;
/** Format tanggal 'd M Y' seperti Carbon, mis. "05 Nov 2026" (zona Asia/Jakarta) */
function formatDmy(date) {
  if (!date) return null;
  const d = new Date(new Date(date).getTime() + 7 * 60 * 60 * 1000);
  return `${String(d.getUTCDate()).padStart(2, '0')} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}
/** Path media menjadi URL publik */
const mediaUrl = (p) => (!p ? FALLBACK_IMAGE : /^(https?:)?\//.test(p) ? p : `/${p}`);
/** Escape karakter wildcard LIKE dari input pengguna */
const likeEscape = (s) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

const formatArea = (a) => ({
  id: Number(a.id),
  parent_id: a.parent_id === null ? null : Number(a.parent_id),
  area_type: a.area_type,
  area_code: a.area_code,
  name: a.name,
  center_latitude: num(a.center_latitude),
  center_longitude: num(a.center_longitude),
  is_active: a.is_active,
});

const formatCategory = (c) => ({
  id: Number(c.id),
  parent_id: c.parent_id === null ? null : Number(c.parent_id),
  name: c.name,
  slug: c.slug,
  risk_level: c.risk_level,
  is_active: c.is_active,
  ...(c.services_count !== undefined ? { services_count: Number(c.services_count) } : {}),
});

const formatSchedule = (s) => ({
  weekday: s.weekday,
  start_time: String(s.start_time).slice(0, 5),
  end_time: String(s.end_time).slice(0, 5),
  is_active: Boolean(s.is_active),
});

const formatReview = (r) => ({
  id: Number(r.id),
  buyer_name: r.buyer_name || 'Pelanggan Terverifikasi',
  rating: r.rating,
  comment: r.comment,
  created_at: formatDmy(r.created_at),
});

// Kolom kartu layanan: data layanan + kategori + mitra + rata-rata ulasan + gambar pertama + wilayah layanan mitra
const CARD_SELECT = `
  SELECT s.id, s.provider_id, s.category_id, s.title, s.slug, s.description, s.service_mode, s.price_type,
         s.base_price, s.estimated_duration_minutes, s.listing_status,
         c.id AS cat_id, c.name AS category_name, c.slug AS category_slug,
         pp.display_name, pp.bio, pp.experience_years, pp.is_available, pp.service_radius_km,
         pp.approximate_latitude, pp.approximate_longitude,
         pp.workshop_address, pp.workshop_latitude, pp.workshop_longitude, pp.onboarding_status,
         ba.name AS base_area_name,
         rv.reviews_avg_rating, rv.reviews_count,
         u.phone_verified_at,
         (SELECT 1 FROM provider_verifications pv
           WHERE pv.provider_id = s.provider_id AND pv.verification_status = 'approved' LIMIT 1) AS skill_verified,
         (SELECT m.file_path FROM service_media m WHERE m.service_id = s.id ORDER BY m.sort_order, m.id LIMIT 1) AS image_path,
         COALESCE((SELECT array_agg(a.name ORDER BY a.id)
                     FROM provider_service_areas psa JOIN areas a ON a.id = psa.area_id
                    WHERE psa.provider_id = s.provider_id), '{}') AS coverage_districts
    FROM services s
    JOIN provider_profiles pp ON pp.user_id = s.provider_id
    JOIN service_categories c ON c.id = s.category_id
    JOIN users u ON u.id = s.provider_id
    LEFT JOIN areas ba ON ba.id = pp.base_area_id
    LEFT JOIN LATERAL (
           SELECT AVG(r.rating) AS reviews_avg_rating, COUNT(*)::int AS reviews_count
             FROM reviews r WHERE r.service_id = s.id AND r.review_status = 'published') rv ON TRUE`;

function formatServiceCard(s) {
  const rating = ratingOf(s.reviews_avg_rating);
  // Badge dihitung dari data nyata: "Kontak Terverifikasi" dari phone_verified_at,
  // "Keahlian Terdaftar" dari provider_verifications yang disetujui.
  const badges = [];
  if (s.phone_verified_at) badges.push('Kontak Terverifikasi');
  if (s.skill_verified) badges.push('Keahlian Terdaftar');
  return {
    id: Number(s.id),
    title: s.title,
    slug: s.slug,
    service_mode: s.service_mode,
    price_type: s.price_type,
    base_price: flt(s.base_price),
    starting_price: flt(s.base_price),
    estimated_duration_minutes: s.estimated_duration_minutes,
    category_id: Number(s.category_id),
    category_name: s.category_name || '',
    image_url: mediaUrl(s.image_path),
    provider: {
      id: Number(s.provider_id),
      display_name: s.display_name || '',
      base_area_name: s.base_area_name || '',
      is_available: Boolean(s.is_available),
      phone_verified: Boolean(s.phone_verified_at),
      badges,
      rating,
      reviews_count: s.reviews_count,
    },
    coverage_districts: s.coverage_districts,
    // Jarak dari titik pengguna (km, 1 desimal); null bila pengguna tidak mengirim lokasinya
    distance_km: s.distance_km == null ? null : Math.round(Number(s.distance_km) * 10) / 10,
  };
}

/** Pemilik layanan/profil atau admin boleh melihat data yang belum tayang publik */
const canPreview = (user, providerId) =>
  !!user && (Number(user.id) === Number(providerId) || user.roles.includes('admin'));

// GET /home
router.get(
  '/home',
  wrap(async (req, res) => {
    const [categories, areas, featured] = await Promise.all([
      query(
        `SELECT c.*, (SELECT COUNT(*) FROM services s JOIN provider_profiles pp ON pp.user_id = s.provider_id
                       WHERE s.category_id = c.id AND ${PUBLIC_SERVICE}) AS services_count
           FROM service_categories c WHERE c.is_active = TRUE ORDER BY c.id`
      ),
      query(`SELECT * FROM areas WHERE area_type = 'district' AND is_active = TRUE ORDER BY id`),
      query(`${CARD_SELECT} WHERE ${PUBLIC_SERVICE} ORDER BY s.id DESC LIMIT 6`),
    ]);

    ok(res, {
      categories: categories.rows.map(formatCategory),
      areas: areas.rows.map(formatArea),
      featured_services: featured.rows.map(formatServiceCard),
    });
  })
);

// GET /categories
router.get(
  '/categories',
  wrap(async (req, res) => {
    const { rows } = await query('SELECT * FROM service_categories WHERE is_active = TRUE ORDER BY id');
    ok(res, rows.map(formatCategory));
  })
);

// GET /areas?parent_id=&area_type=
router.get(
  '/areas',
  wrap(async (req, res) => {
    const where = ['is_active = TRUE'];
    const params = [];
    const { parent_id: parentId, area_type: areaType } = req.query;

    if (parentId !== undefined && parentId !== '') {
      params.push(Number.isInteger(Number(parentId)) ? Number(parentId) : -1);
      where.push(`parent_id = $${params.length}`);
    }
    if (typeof areaType === 'string' && areaType !== '') {
      params.push(areaType);
      where.push(`area_type = $${params.length}`);
    }

    const { rows } = await query(`SELECT * FROM areas WHERE ${where.join(' AND ')} ORDER BY id`, params);
    ok(res, rows.map(formatArea));
  })
);

// GET /services — pencarian + filter + paginasi (bentuk objek paginator Laravel, 12 per halaman)
router.get(
  '/services',
  wrap(async (req, res) => {
    const q = req.query;
    const where = [PUBLIC_SERVICE];
    const params = [];
    const add = (sql, value) => {
      params.push(value);
      where.push(sql.replace('?', `$${params.length}`));
    };
    const filled = (v) => typeof v === 'string' && v.trim() !== '';
    const asNum = (v) => (Number.isFinite(Number(v)) ? Number(v) : null);

    if (filled(q.q)) {
      params.push(`%${likeEscape(q.q.trim())}%`);
      where.push(`(s.title ILIKE $${params.length} OR s.description ILIKE $${params.length})`);
    }
    if (filled(q.category_id) && q.category_id !== 'all') add('s.category_id = ?', asNum(q.category_id) ?? -1);
    if (filled(q.mode) && q.mode !== 'all') add('s.service_mode = ?', q.mode);
    if (filled(q.area_id)) {
      add(
        'EXISTS (SELECT 1 FROM provider_service_areas x WHERE x.provider_id = s.provider_id AND x.area_id = ?)',
        asNum(q.area_id) ?? -1
      );
    }
    if (filled(q.min_price) && asNum(q.min_price) !== null) add('s.base_price >= ?', asNum(q.min_price));
    if (filled(q.max_price) && asNum(q.max_price) !== null) add('s.base_price <= ?', asNum(q.max_price));

    // Pencarian terdekat: bila pengguna mengirim titik lokasinya (lat, lng), hitung jarak ke
    // titik mitra dengan rumus haversine. Layanan kios memakai titik kios, lainnya titik perkiraan.
    const lat = filled(q.lat) ? asNum(q.lat) : null;
    const lng = filled(q.lng) ? asNum(q.lng) : null;
    const hasGeo = lat !== null && lng !== null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
    const pLat = `(CASE WHEN x.service_mode = 'workshop' THEN COALESCE(x.workshop_latitude, x.approximate_latitude)
                        ELSE COALESCE(x.approximate_latitude, x.workshop_latitude) END)`;
    const pLng = `(CASE WHEN x.service_mode = 'workshop' THEN COALESCE(x.workshop_longitude, x.approximate_longitude)
                        ELSE COALESCE(x.approximate_longitude, x.workshop_longitude) END)`;
    // lat/lng sudah dipastikan angka (asNum), jadi aman ditulis langsung ke dalam SQL
    const distanceSql = hasGeo
      ? `6371 * 2 * ASIN(SQRT(
           POWER(SIN(RADIANS(${pLat} - (${lat})) / 2), 2) +
           COS(RADIANS(${lat})) * COS(RADIANS(${pLat})) * POWER(SIN(RADIANS(${pLng} - (${lng})) / 2), 2)))`
      : 'NULL::float8';

    const sorts = {
      lowest_price: 'x.base_price ASC, x.id DESC',
      highest_price: 'x.base_price DESC, x.id DESC',
      rating: 'x.reviews_avg_rating DESC NULLS LAST, x.id DESC',
      nearest: 'distance_km ASC NULLS LAST, x.id DESC',
    };
    const orderBy = (q.sort === 'nearest' && !hasGeo ? null : sorts[q.sort]) || 'x.id DESC';

    const page = Math.max(1, Number.parseInt(q.page, 10) || 1);
    const whereSql = where.join(' AND ');

    const total = (
      await query(
        `SELECT COUNT(*)::int AS total FROM services s JOIN provider_profiles pp ON pp.user_id = s.provider_id WHERE ${whereSql}`,
        params
      )
    ).rows[0].total;

    const { rows } = await query(
      `SELECT x.*, ${distanceSql} AS distance_km
         FROM (${CARD_SELECT} WHERE ${whereSql}) x
        ORDER BY ${orderBy} LIMIT ${PER_PAGE} OFFSET ${(page - 1) * PER_PAGE}`,
      params
    );

    // Objek paginator setara LengthAwarePaginator Laravel
    const lastPage = Math.max(1, Math.ceil(total / PER_PAGE));
    const path = `${req.protocol}://${req.get('host')}${req.baseUrl}/services`;
    const pageUrl = (p) => (p >= 1 && p <= lastPage ? `${path}?page=${p}` : null);
    const from = rows.length ? (page - 1) * PER_PAGE + 1 : null;

    ok(res, {
      current_page: page,
      data: rows.map(formatServiceCard),
      first_page_url: pageUrl(1),
      from,
      last_page: lastPage,
      last_page_url: pageUrl(lastPage),
      links: [
        { url: pageUrl(page - 1), label: '&laquo; Previous', active: false },
        ...Array.from({ length: lastPage }, (_, i) => ({ url: pageUrl(i + 1), label: String(i + 1), active: i + 1 === page })),
        { url: pageUrl(page + 1), label: 'Next &raquo;', active: false },
      ],
      next_page_url: pageUrl(page + 1),
      path,
      per_page: PER_PAGE,
      prev_page_url: pageUrl(page - 1),
      to: from ? from + rows.length - 1 : null,
      total,
    });
  })
);

// GET /services/:id — detail layanan
router.get(
  '/services/:id',
  optionalAuth,
  wrap(async (req, res) => {
    const id = idParam(req);
    const s = (await query(`${CARD_SELECT} WHERE s.id = $1`, [id])).rows[0];
    const isPublic = s && s.listing_status === 'published' && s.onboarding_status === 'approved';
    if (!s || (!isPublic && !canPreview(req.user, s.provider_id))) {
      throw new HttpError(404, 'Layanan tidak ditemukan.');
    }

    const [schedules, media, reviews, completed] = await Promise.all([
      query('SELECT * FROM provider_weekly_schedules WHERE provider_id = $1 ORDER BY weekday, start_time', [s.provider_id]),
      query('SELECT id, file_path, media_type, caption FROM service_media WHERE service_id = $1 ORDER BY sort_order, id', [id]),
      query(
        `SELECT r.id, r.rating, r.comment, r.created_at, u.full_name AS buyer_name
           FROM reviews r LEFT JOIN users u ON u.id = r.buyer_id
          WHERE r.service_id = $1 AND r.review_status = 'published' ORDER BY r.id`,
        [id]
      ),
      query(`SELECT COUNT(*)::int AS total FROM bookings WHERE service_id = $1 AND booking_status = 'completed'`, [id]),
    ]);

    const rating = ratingOf(s.reviews_avg_rating);
    const card = formatServiceCard(s);

    ok(res, {
      id: card.id,
      title: s.title,
      slug: s.slug,
      description: s.description,
      service_mode: s.service_mode,
      price_type: s.price_type,
      base_price: card.base_price,
      starting_price: card.starting_price,
      estimated_duration_minutes: s.estimated_duration_minutes,
      warranty_days: 30,
      image_url: card.image_url,
      rating,
      review_count: s.reviews_count,
      completed_orders: completed.rows[0].total,
      category_id: card.category_id,
      category_name: card.category_name,
      coverage_districts: s.coverage_districts,
      category: { id: Number(s.cat_id), name: s.category_name, slug: s.category_slug },
      provider: {
        id: Number(s.provider_id),
        user_id: Number(s.provider_id),
        display_name: s.display_name,
        bio: s.bio,
        experience_years: s.experience_years,
        is_available: Boolean(s.is_available),
        phone_verified: true,
        base_area_name: s.base_area_name || 'Kota Bogor',
        service_radius_km: flt(s.service_radius_km),
        approximate_latitude: flt(s.approximate_latitude),
        approximate_longitude: flt(s.approximate_longitude),
        workshop_address: s.workshop_address,
        workshop_latitude: flt(s.workshop_latitude),
        workshop_longitude: flt(s.workshop_longitude),
        rating,
        reviews_count: s.reviews_count,
        badges: BADGES,
        schedules: schedules.rows.map(formatSchedule),
      },
      media: media.rows.map((m) => ({ id: Number(m.id), file_path: m.file_path, media_type: m.media_type, caption: m.caption })),
      reviews: reviews.rows.map(formatReview),
    });
  })
);

// GET /providers/:id — profil publik mitra (id = user_id mitra)
router.get(
  '/providers/:id',
  optionalAuth,
  wrap(async (req, res) => {
    const id = idParam(req);
    const p = (
      await query(
        `SELECT pp.*, ba.name AS base_area_name, rv.reviews_avg_rating, rv.reviews_count
           FROM provider_profiles pp
           LEFT JOIN areas ba ON ba.id = pp.base_area_id
           LEFT JOIN LATERAL (
                  SELECT AVG(r.rating) AS reviews_avg_rating, COUNT(*)::int AS reviews_count
                    FROM reviews r WHERE r.provider_id = pp.user_id AND r.review_status = 'published') rv ON TRUE
          WHERE pp.user_id = $1`,
        [id]
      )
    ).rows[0];
    if (!p || (p.onboarding_status !== 'approved' && !canPreview(req.user, id))) {
      throw new HttpError(404, 'Penyedia jasa tidak ditemukan.');
    }

    const [areas, schedules, services, reviews] = await Promise.all([
      query(
        `SELECT a.id, a.name, a.center_latitude, a.center_longitude
           FROM provider_service_areas psa JOIN areas a ON a.id = psa.area_id
          WHERE psa.provider_id = $1 ORDER BY a.id`,
        [id]
      ),
      query('SELECT * FROM provider_weekly_schedules WHERE provider_id = $1 ORDER BY weekday, start_time', [id]),
      query(
        `SELECT id, title, service_mode, base_price, price_type FROM services
          WHERE provider_id = $1 AND listing_status = 'published' ORDER BY id`,
        [id]
      ),
      query(
        `SELECT r.id, r.rating, r.comment, r.created_at, u.full_name AS buyer_name
           FROM reviews r LEFT JOIN users u ON u.id = r.buyer_id
          WHERE r.provider_id = $1 AND r.review_status = 'published' ORDER BY r.id`,
        [id]
      ),
    ]);

    ok(res, {
      id: Number(p.user_id),
      user_id: Number(p.user_id),
      display_name: p.display_name,
      bio: p.bio,
      experience_years: p.experience_years,
      is_available: Boolean(p.is_available),
      base_area_name: p.base_area_name ?? null,
      service_radius_km: flt(p.service_radius_km),
      approximate_latitude: flt(p.approximate_latitude),
      approximate_longitude: flt(p.approximate_longitude),
      workshop_address: p.workshop_address,
      workshop_latitude: flt(p.workshop_latitude),
      workshop_longitude: flt(p.workshop_longitude),
      rating: ratingOf(p.reviews_avg_rating),
      review_count: p.reviews_count,
      reviews_count: p.reviews_count,
      service_areas: areas.rows.map((a) => ({
        id: Number(a.id),
        name: a.name,
        center_latitude: flt(a.center_latitude),
        center_longitude: flt(a.center_longitude),
      })),
      coverage_districts: areas.rows.map((a) => a.name),
      schedules: schedules.rows.map(formatSchedule),
      services: services.rows.map((s) => ({
        id: Number(s.id),
        title: s.title,
        service_mode: s.service_mode,
        base_price: flt(s.base_price),
        starting_price: flt(s.base_price),
        price_type: s.price_type,
      })),
      reviews: reviews.rows.map(formatReview),
    });
  })
);

export default router;
