// REST API katalog publik: beranda, kategori, wilayah, daftar & detail layanan, profil mitra, favorit, dan laporan layanan.
// Hanya layanan berstatus `published` milik mitra yang sudah `approved` yang tampil untuk publik.
import { Router } from 'express';
import { query } from '../db.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { reportLimiter } from '../middleware/security.js';
import { ok, fail, wrap, idParam, num, HttpError } from '../utils/http.js';

const router = Router();
const PER_PAGE = 12;
const MAX_PER_PAGE = 60; // tampilan peta memuat lebih banyak titik sekaligus
const FALLBACK_IMAGE = '/images/services/photo-1581092160607-ee22621dd758.jpg';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Syarat layanan tampil di katalog publik
const PUBLIC_SERVICE = `s.listing_status = 'published' AND pp.onboarding_status = 'approved'`;

/** (float) ala PHP: null -> 0 */
const flt = (v) => (v === null || v === undefined ? 0 : Number(v));
/** Rata-rata ulasan 1 desimal; 0 bila belum ada ulasan (jumlah ulasan dikirim terpisah) */
const ratingOf = (avg) => (avg === null || avg === undefined ? 0 : Math.round(Number(avg) * 10) / 10);

/** Badge mitra diturunkan dari data nyata: nomor terverifikasi & dokumen yang disetujui admin. */
function badgesOf(p) {
  const badges = [];
  if (p.phone_verified_at) badges.push('Kontak Terverifikasi');
  if (p.identity_verified) badges.push('Identitas Diperiksa');
  if (p.skill_verified) badges.push('Keahlian Terverifikasi');
  return badges;
}
const VERIFIED_SQL = (type) =>
  `EXISTS (SELECT 1 FROM provider_verifications v
            WHERE v.provider_id = pp.user_id AND v.verification_status = 'approved' AND v.verification_type ${type})`;
const BADGE_COLUMNS = `u.phone_verified_at,
         ${VERIFIED_SQL("IN ('identity', 'workshop')")} AS identity_verified,
         ${VERIFIED_SQL("= 'skill'")} AS skill_verified`;

/**
 * Titik layanan untuk peta. Layanan kios memakai titik kios (alamat usaha, memang publik);
 * layanan panggilan hanya memakai titik PERKIRAAN wilayah mitra — alamat pribadi mitra tidak pernah dikirim.
 */
function mapPointOf(s) {
  const workshop = s.service_mode === 'workshop' && s.workshop_latitude !== null && s.workshop_longitude !== null;
  const lat = workshop ? s.workshop_latitude : s.approximate_latitude ?? s.workshop_latitude;
  const lng = workshop ? s.workshop_longitude : s.approximate_longitude ?? s.workshop_longitude;
  if (lat === null || lat === undefined || lng === null || lng === undefined) return null;
  return {
    latitude: Number(lat),
    longitude: Number(lng),
    kind: workshop ? 'workshop' : 'area',
    address: workshop ? s.workshop_address : null,
  };
}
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
         ${BADGE_COLUMNS},
         (SELECT m.file_path FROM service_media m WHERE m.service_id = s.id ORDER BY m.sort_order, m.id LIMIT 1) AS image_path,
         COALESCE((SELECT array_agg(a.name ORDER BY a.id)
                     FROM provider_service_areas psa JOIN areas a ON a.id = psa.area_id
                    WHERE psa.provider_id = s.provider_id), '{}') AS coverage_districts
    FROM services s
    JOIN provider_profiles pp ON pp.user_id = s.provider_id
    JOIN users u ON u.id = pp.user_id
    JOIN service_categories c ON c.id = s.category_id
    LEFT JOIN areas ba ON ba.id = pp.base_area_id
    LEFT JOIN LATERAL (
           SELECT AVG(r.rating) AS reviews_avg_rating, COUNT(*)::int AS reviews_count
             FROM reviews r WHERE r.service_id = s.id AND r.review_status = 'published') rv ON TRUE`;

function formatServiceCard(s) {
  const rating = ratingOf(s.reviews_avg_rating);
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
      phone_verified: s.phone_verified_at !== null,
      badges: badgesOf(s),
      rating,
      reviews_count: s.reviews_count,
      service_radius_km: flt(s.service_radius_km),
    },
    map_point: mapPointOf(s),
    is_favorite: false,
    coverage_districts: s.coverage_districts,
    // Jarak dari titik pengguna (km, 1 desimal); null bila pengguna tidak mengirim lokasinya
    distance_km: s.distance_km == null ? null : Math.round(Number(s.distance_km) * 10) / 10,
  };
}

/** Tandai kartu layanan yang disimpan (favorit) oleh pengguna yang sedang login. */
async function markFavorites(user, cards) {
  if (!user || !cards.length) return cards;
  const { rows } = await query(
    'SELECT service_id FROM favorite_services WHERE user_id = $1 AND service_id = ANY($2::bigint[])',
    [user.id, cards.map((c) => c.id)]
  );
  const saved = new Set(rows.map((r) => Number(r.service_id)));
  for (const c of cards) c.is_favorite = saved.has(c.id);
  return cards;
}

/** Pemilik layanan/profil atau admin boleh melihat data yang belum tayang publik */
const canPreview = (user, providerId) =>
  !!user && (Number(user.id) === Number(providerId) || user.roles.includes('admin'));

// GET /home
router.get(
  '/home',
  optionalAuth,
  wrap(async (req, res) => {
    const [categories, areas, cities, featured] = await Promise.all([
      query(
        `SELECT c.*, (SELECT COUNT(*) FROM services s JOIN provider_profiles pp ON pp.user_id = s.provider_id
                       WHERE s.category_id = c.id AND ${PUBLIC_SERVICE}) AS services_count
           FROM service_categories c WHERE c.is_active = TRUE ORDER BY c.id`
      ),
      query(`SELECT * FROM areas WHERE area_type = 'district' AND is_active = TRUE ORDER BY id`),
      query(`SELECT * FROM areas WHERE area_type = 'city' AND is_active = TRUE ORDER BY name`),
      query(`${CARD_SELECT} WHERE ${PUBLIC_SERVICE} ORDER BY s.id DESC LIMIT 6`),
    ]);

    ok(res, {
      categories: categories.rows.map(formatCategory),
      areas: areas.rows.map(formatArea),
      cities: cities.rows.map(formatArea),
      featured_services: await markFavorites(req.user, featured.rows.map(formatServiceCard)),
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

// GET /services — pencarian + filter + urutan + paginasi (bawaan 12 per halaman)
// Filter : q, category_id, mode, area_id, city_id, min_price, max_price, available=1
// Lokasi : lat,lng (jarak & urutan terdekat), radius_km (jarak maksimum),
//          bounds=min_lat,max_lat,min_lng,max_lng ("cari di area peta ini")
router.get(
  '/services',
  optionalAuth,
  wrap(async (req, res) => {
    const q = req.query;
    const where = [PUBLIC_SERVICE];
    const params = [];
    const add = (sql, value) => {
      params.push(value);
      where.push(sql.replace('?', `$${params.length}`));
    };
    const filled = (v) => typeof v === 'string' && v.trim() !== '';
    const asNum = (v) => (filled(v) && Number.isFinite(Number(v)) ? Number(v) : null);

    if (filled(q.q)) {
      params.push(`%${likeEscape(q.q.trim())}%`);
      const n = `$${params.length}`;
      where.push(`(s.title ILIKE ${n} OR s.description ILIKE ${n} OR pp.display_name ILIKE ${n})`);
    }
    if (filled(q.category_id) && q.category_id !== 'all') add('s.category_id = ?', asNum(q.category_id) ?? -1);
    if (filled(q.mode) && q.mode !== 'all') add('s.service_mode = ?', q.mode);
    if (filled(q.area_id)) {
      add(
        'EXISTS (SELECT 1 FROM provider_service_areas x WHERE x.provider_id = s.provider_id AND x.area_id = ?)',
        asNum(q.area_id) ?? -1
      );
    } else if (filled(q.city_id)) {
      add(
        `EXISTS (SELECT 1 FROM provider_service_areas x JOIN areas xa ON xa.id = x.area_id
                  WHERE x.provider_id = s.provider_id AND xa.parent_id = ?)`,
        asNum(q.city_id) ?? -1
      );
    }
    if (q.available === '1') where.push('pp.is_available = TRUE');
    if (asNum(q.min_price) !== null) add('s.base_price >= ?', asNum(q.min_price));
    if (asNum(q.max_price) !== null) add('s.base_price <= ?', asNum(q.max_price));

    // Titik layanan di peta: layanan kios memakai titik kios, lainnya titik perkiraan wilayah mitra
    const pLat = `(CASE WHEN x.service_mode = 'workshop' THEN COALESCE(x.workshop_latitude, x.approximate_latitude)
                        ELSE COALESCE(x.approximate_latitude, x.workshop_latitude) END)`;
    const pLng = `(CASE WHEN x.service_mode = 'workshop' THEN COALESCE(x.workshop_longitude, x.approximate_longitude)
                        ELSE COALESCE(x.approximate_longitude, x.workshop_longitude) END)`;

    // Pencarian terdekat: bila pengguna mengirim titik lokasinya (lat, lng), jarak dihitung dengan rumus haversine
    const lat = asNum(q.lat);
    const lng = asNum(q.lng);
    const hasGeo = lat !== null && lng !== null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
    let distanceSql = 'NULL::float8';
    if (hasGeo) {
      params.push(lat, lng);
      const [a, b] = [`$${params.length - 1}::float8`, `$${params.length}::float8`];
      distanceSql = `6371 * 2 * ASIN(SQRT(
           POWER(SIN(RADIANS(${pLat} - ${a}) / 2), 2) +
           COS(RADIANS(${a})) * COS(RADIANS(${pLat})) * POWER(SIN(RADIANS(${pLng} - ${b}) / 2), 2)))`;
    }

    // Filter yang bergantung pada titik peta / jarak diterapkan di luar subquery kartu
    const outer = [];
    const radius = asNum(q.radius_km);
    if (hasGeo && radius !== null && radius > 0) {
      params.push(Math.min(radius, 500));
      outer.push(`y.distance_km <= $${params.length}`);
    }
    if (filled(q.bounds)) {
      const b = q.bounds.split(',').map(Number);
      if (b.length === 4 && b.every(Number.isFinite) && b[0] <= b[1] && b[2] <= b[3]) {
        params.push(...b);
        const n = params.length;
        outer.push(`y.map_lat BETWEEN $${n - 3} AND $${n - 2} AND y.map_lng BETWEEN $${n - 1} AND $${n}`);
      }
    }

    const sorts = {
      lowest_price: 'y.base_price ASC, y.id DESC',
      highest_price: 'y.base_price DESC, y.id DESC',
      rating: 'y.reviews_avg_rating DESC NULLS LAST, y.reviews_count DESC, y.id DESC',
      nearest: 'y.distance_km ASC NULLS LAST, y.id DESC',
    };
    const sortKey = sorts[q.sort] && !(q.sort === 'nearest' && !hasGeo) ? q.sort : 'latest';
    const orderBy = sorts[sortKey] || 'y.id DESC';

    const perPage = Math.min(MAX_PER_PAGE, Math.max(1, Number.parseInt(q.per_page, 10) || PER_PAGE));
    const page = Math.max(1, Number.parseInt(q.page, 10) || 1);

    const fromSql = `FROM (SELECT x.*, ${distanceSql} AS distance_km, ${pLat} AS map_lat, ${pLng} AS map_lng
                             FROM (${CARD_SELECT} WHERE ${where.join(' AND ')}) x) y
                     ${outer.length ? `WHERE ${outer.join(' AND ')}` : ''}`;

    const total = (await query(`SELECT COUNT(*)::int AS total ${fromSql}`, params)).rows[0].total;
    const { rows } = await query(
      `SELECT y.* ${fromSql} ORDER BY ${orderBy} LIMIT ${perPage} OFFSET ${(page - 1) * perPage}`,
      params
    );

    const lastPage = Math.max(1, Math.ceil(total / perPage));
    const from = rows.length ? (page - 1) * perPage + 1 : null;

    ok(res, {
      current_page: page,
      data: await markFavorites(req.user, rows.map(formatServiceCard)),
      from,
      last_page: lastPage,
      per_page: perPage,
      to: from ? from + rows.length - 1 : null,
      total,
      sort: sortKey,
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

    const [schedules, unavailabilities, favorite, media, reviews, completed] = await Promise.all([
      query('SELECT * FROM provider_weekly_schedules WHERE provider_id = $1 ORDER BY weekday, start_time', [s.provider_id]),
      // Tanggal libur mendatang (tanpa alasan pribadi mitra) agar pelanggan tidak memilih tanggal tersebut
      query(
        `SELECT starts_at, ends_at FROM provider_unavailabilities
          WHERE provider_id = $1 AND ends_at >= NOW() ORDER BY starts_at LIMIT 30`,
        [s.provider_id]
      ),
      req.user
        ? query('SELECT 1 FROM favorite_services WHERE user_id = $1 AND service_id = $2', [req.user.id, id])
        : { rowCount: 0 },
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
      image_url: card.image_url,
      listing_status: s.listing_status,
      is_public: Boolean(isPublic),
      is_favorite: favorite.rowCount > 0,
      map_point: card.map_point,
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
        phone_verified: s.phone_verified_at !== null,
        base_area_name: s.base_area_name || '',
        service_radius_km: flt(s.service_radius_km),
        approximate_latitude: flt(s.approximate_latitude),
        approximate_longitude: flt(s.approximate_longitude),
        workshop_address: s.workshop_address,
        workshop_latitude: flt(s.workshop_latitude),
        workshop_longitude: flt(s.workshop_longitude),
        rating,
        reviews_count: s.reviews_count,
        badges: badgesOf(s),
        schedules: schedules.rows.map(formatSchedule),
        unavailabilities: unavailabilities.rows.map((u) => ({ starts_at: u.starts_at, ends_at: u.ends_at })),
      },
      media: media.rows.map((m) => ({
        id: Number(m.id), file_path: m.file_path, url: mediaUrl(m.file_path), media_type: m.media_type, caption: m.caption,
      })),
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
        `SELECT pp.*, ba.name AS base_area_name, rv.reviews_avg_rating, rv.reviews_count, ${BADGE_COLUMNS},
                (SELECT COUNT(*)::int FROM bookings b
                  WHERE b.provider_id = pp.user_id AND b.booking_status = 'completed') AS completed_orders
           FROM provider_profiles pp
           JOIN users u ON u.id = pp.user_id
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

    const [areas, schedules, services, reviews, portfolios] = await Promise.all([
      query(
        `SELECT a.id, a.name, a.center_latitude, a.center_longitude
           FROM provider_service_areas psa JOIN areas a ON a.id = psa.area_id
          WHERE psa.provider_id = $1 ORDER BY a.id`,
        [id]
      ),
      query('SELECT * FROM provider_weekly_schedules WHERE provider_id = $1 ORDER BY weekday, start_time', [id]),
      query(
        `SELECT s.id, s.title, s.service_mode, s.base_price, s.price_type, c.name AS category_name,
                (SELECT m.file_path FROM service_media m WHERE m.service_id = s.id ORDER BY m.sort_order, m.id LIMIT 1) AS image_path
           FROM services s JOIN service_categories c ON c.id = s.category_id
          WHERE s.provider_id = $1 AND s.listing_status = 'published' ORDER BY s.id`,
        [id]
      ),
      query(
        `SELECT r.id, r.rating, r.comment, r.created_at, u.full_name AS buyer_name
           FROM reviews r LEFT JOIN users u ON u.id = r.buyer_id
          WHERE r.provider_id = $1 AND r.review_status = 'published' ORDER BY r.id DESC`,
        [id]
      ),
      query(
        `SELECT p.id, p.title, p.description, p.media_path, p.service_id, s.title AS service_title
           FROM provider_portfolios p LEFT JOIN services s ON s.id = p.service_id
          WHERE p.provider_id = $1 AND p.is_published = TRUE ORDER BY p.id DESC`,
        [id]
      ),
    ]);

    ok(res, {
      id: Number(p.user_id),
      user_id: Number(p.user_id),
      display_name: p.display_name,
      bio: p.bio,
      experience_years: p.experience_years,
      photo_url: p.photo_path ? mediaUrl(p.photo_path) : null,
      is_available: Boolean(p.is_available),
      onboarding_status: p.onboarding_status,
      phone_verified: p.phone_verified_at !== null,
      badges: badgesOf(p),
      completed_orders: p.completed_orders,
      member_since: p.created_at,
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
        category_name: s.category_name,
        image_url: mediaUrl(s.image_path),
      })),
      portfolios: portfolios.rows.map((f) => ({
        id: Number(f.id),
        title: f.title,
        description: f.description,
        image_url: mediaUrl(f.media_path),
        service_id: f.service_id === null ? null : Number(f.service_id),
        service_title: f.service_title,
      })),
      reviews: reviews.rows.map(formatReview),
    });
  })
);

// =====================================================================
// FAVORIT (layanan tersimpan)
// =====================================================================

// GET /me/favorites — layanan yang disimpan pengguna (yang masih tayang)
router.get(
  '/me/favorites',
  requireAuth,
  wrap(async (req, res) => {
    const { rows } = await query(
      `${CARD_SELECT}
        JOIN favorite_services f ON f.service_id = s.id AND f.user_id = $1
       WHERE ${PUBLIC_SERVICE} ORDER BY f.created_at DESC`,
      [req.user.id]
    );
    ok(res, rows.map((r) => ({ ...formatServiceCard(r), is_favorite: true })));
  })
);

// POST /services/:id/favorite — simpan layanan
router.post(
  '/services/:id/favorite',
  requireAuth,
  wrap(async (req, res) => {
    const id = idParam(req);
    const svc = await query(
      `SELECT 1 FROM services s JOIN provider_profiles pp ON pp.user_id = s.provider_id WHERE s.id = $1 AND ${PUBLIC_SERVICE}`,
      [id]
    );
    if (!svc.rowCount) throw new HttpError(404, 'Layanan tidak ditemukan.');
    await query('INSERT INTO favorite_services (user_id, service_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [req.user.id, id]);
    ok(res, { service_id: id, is_favorite: true }, 'Layanan disimpan ke favorit.');
  })
);

// DELETE /services/:id/favorite — hapus dari favorit
router.delete(
  '/services/:id/favorite',
  requireAuth,
  wrap(async (req, res) => {
    const id = idParam(req);
    await query('DELETE FROM favorite_services WHERE user_id = $1 AND service_id = $2', [req.user.id, id]);
    ok(res, { service_id: id, is_favorite: false }, 'Layanan dihapus dari favorit.');
  })
);

// =====================================================================
// LAPORAN LAYANAN
// =====================================================================
const REPORT_REASONS = ['misleading', 'fraud', 'inappropriate', 'wrong_category', 'duplicate', 'other'];

// POST /services/:id/report — laporkan layanan ke tim moderasi
router.post(
  '/services/:id/report',
  requireAuth,
  reportLimiter,
  wrap(async (req, res) => {
    const id = idParam(req);
    const { reason, details } = req.body ?? {};
    const errors = {};
    if (!REPORT_REASONS.includes(reason)) errors.reason = ['Alasan laporan wajib dipilih.'];
    if (details !== undefined && details !== null && (typeof details !== 'string' || details.length > 1000)) {
      errors.details = ['Keterangan laporan maksimal 1000 karakter.'];
    } else if (reason === 'other' && (typeof details !== 'string' || details.trim().length < 10)) {
      errors.details = ['Jelaskan alasan laporan minimal 10 karakter.'];
    }
    if (Object.keys(errors).length) return fail(res, 422, Object.values(errors)[0][0], errors);

    const svc = (await query('SELECT id, provider_id, title FROM services WHERE id = $1', [id])).rows[0];
    if (!svc) throw new HttpError(404, 'Layanan tidak ditemukan.');
    if (Number(svc.provider_id) === Number(req.user.id)) return fail(res, 422, 'Anda tidak dapat melaporkan layanan milik sendiri.');

    const open = await query(
      `SELECT 1 FROM service_reports WHERE service_id = $1 AND reporter_id = $2 AND report_status = 'open'`,
      [id, req.user.id]
    );
    if (open.rowCount) return fail(res, 422, 'Laporan Anda untuk layanan ini masih ditinjau tim moderasi.');

    await query(
      `INSERT INTO service_reports (service_id, reporter_id, report_reason, details) VALUES ($1, $2, $3, $4)`,
      [id, req.user.id, reason, typeof details === 'string' && details.trim() ? details.trim() : null]
    );
    await query(
      `INSERT INTO notifications (user_id, event_type, title, message, related_type, related_id)
       SELECT ur.user_id, 'service.reported', 'Laporan Layanan Baru', $1, 'service_report', $2
         FROM user_roles ur JOIN roles r ON r.id = ur.role_id
         JOIN users u ON u.id = ur.user_id AND u.deleted_at IS NULL
        WHERE r.code = 'admin'`,
      [`Layanan "${svc.title}" dilaporkan pengguna dan menunggu peninjauan.`, id]
    );
    ok(res, null, 'Laporan terkirim. Terima kasih, tim moderasi akan meninjaunya.', 201);
  })
);

export default router;
