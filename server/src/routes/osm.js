// Proxy reverse geocoding OpenStreetMap Nominatim (port OsmProxyController.php).
// Browser tidak memanggil Nominatim langsung; server menambahkan User-Agent, batas waktu, dan cache sederhana.
import { Router } from 'express';
import { query } from '../db.js';
import { ok, fail, wrap, num } from '../utils/http.js';
import { osmLimiter } from '../middleware/security.js';

const router = Router();
const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/reverse';
const USER_AGENT = 'SKILLOKA/1.0';
const TIMEOUT_MS = 8000;
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 jam
const CACHE_MAX = 500;
const ATTRIBUTION = '© OpenStreetMap contributors';

// Cache in-memory: kunci = koordinat dibulatkan 5 desimal (±1 m)
const cache = new Map();

const formatArea = (a) =>
  a
    ? {
        id: Number(a.id),
        parent_id: a.parent_id === null ? null : Number(a.parent_id),
        area_type: a.area_type,
        area_code: a.area_code,
        name: a.name,
        center_latitude: num(a.center_latitude),
        center_longitude: num(a.center_longitude),
        is_active: a.is_active,
      }
    : null;

const likeEscape = (s) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

async function fetchNominatim(lat, lon) {
  const url = `${NOMINATIM_URL}?${new URLSearchParams({ format: 'jsonv2', lat, lon, addressdetails: '1' })}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/json', 'Accept-Language': 'id' },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

// GET /osm/reverse?lat=&lon=
router.get(
  '/osm/reverse',
  osmLimiter,
  wrap(async (req, res) => {
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);

    if (
      req.query.lat === undefined || req.query.lon === undefined ||
      !Number.isFinite(lat) || !Number.isFinite(lon) || !lat || !lon ||
      Math.abs(lat) > 90 || Math.abs(lon) > 180
    ) {
      return fail(res, 422, 'Koordinat lintang dan bujur wajib disertakan.');
    }

    const key = `${lat.toFixed(5)},${lon.toFixed(5)}`;
    const hit = cache.get(key);
    if (hit && hit.expires > Date.now()) {
      return ok(res, { ...hit.data, cached: true });
    }

    try {
      const osm = await fetchNominatim(lat, lon);
      if (osm && !osm.error) {
        const addr = osm.address || {};
        const road = addr.road ?? addr.pedestrian ?? addr.path ?? 'Jalan Sekitar';
        const village = addr.suburb ?? addr.village ?? addr.neighbourhood ?? '';
        const district = addr.city_district ?? addr.subdistrict ?? addr.municipality ?? 'Bogor Tengah';
        const city = addr.city ?? addr.town ?? addr.regency ?? 'Kota Bogor';
        const province = addr.state ?? 'Jawa Barat';

        const matched = (
          await query(
            `SELECT * FROM areas WHERE area_type = 'district' AND name ILIKE $1 ORDER BY id LIMIT 1`,
            [`%${likeEscape(String(district))}%`]
          )
        ).rows[0];

        const data = {
          display_name: osm.display_name ?? `${road}, ${district}, ${city}`,
          road,
          village,
          district_suggestion: district,
          city,
          province,
          latitude: lat,
          longitude: lon,
          osm_type: osm.osm_type ?? null,
          osm_id: osm.osm_id ?? null,
          matched_area: formatArea(matched),
          attribution: ATTRIBUTION,
          cached: false,
        };

        if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value); // buang entri tertua
        cache.set(key, { data, expires: Date.now() + CACHE_TTL_MS });
        return ok(res, data);
      }
    } catch {
      // Nominatim gagal/timeout: lanjut ke data cadangan di bawah
    }

    // Cadangan bila layanan OSM tidak bisa dihubungi: pakai kecamatan terdekat dari koordinat
    const nearest = (
      await query(
        `SELECT * FROM areas WHERE area_type = 'district' AND center_latitude IS NOT NULL
          ORDER BY (center_latitude - $1) ^ 2 + (center_longitude - $2) ^ 2 LIMIT 1`,
        [lat, lon]
      )
    ).rows[0];
    ok(res, {
      display_name: `Titik Koordinat (${lat}, ${lon})`,
      road: 'Lokasi Terpilih di Peta',
      village: '',
      district_suggestion: nearest ? nearest.name : 'Bogor Tengah',
      city: 'Kota Bogor',
      province: 'Jawa Barat',
      latitude: lat,
      longitude: lon,
      matched_area: formatArea(nearest),
      attribution: ATTRIBUTION,
      cached: true,
    });
  })
);

// GET /osm/search?q= — cari alamat dengan teks (dibatasi wilayah Indonesia)
const searchCache = new Map();
router.get(
  '/osm/search',
  osmLimiter,
  wrap(async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (q.length < 3 || q.length > 200) {
      return fail(res, 422, 'Kata kunci alamat minimal 3 karakter.', { q: ['Kata kunci alamat minimal 3 karakter.'] });
    }

    const key = q.toLowerCase();
    const hit = searchCache.get(key);
    if (hit && hit.expires > Date.now()) return ok(res, hit.data);

    const url = `https://nominatim.openstreetmap.org/search?${new URLSearchParams({
      format: 'jsonv2', q, countrycodes: 'id', limit: '5', addressdetails: '0',
    })}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const r = await fetch(url, {
        headers: { 'User-Agent': USER_AGENT, Accept: 'application/json', 'Accept-Language': 'id' },
        signal: controller.signal,
      });
      if (!r.ok) return fail(res, 502, 'Layanan peta sedang tidak dapat dihubungi. Silakan geser penanda pada peta.');
      const list = await r.json();
      const data = (Array.isArray(list) ? list : []).map((p) => ({
        display_name: p.display_name,
        lat: Number(p.lat),
        lon: Number(p.lon),
        osm_type: p.osm_type ?? null,
        osm_id: p.osm_id ?? null,
      }));
      if (searchCache.size >= CACHE_MAX) searchCache.delete(searchCache.keys().next().value);
      searchCache.set(key, { data, expires: Date.now() + CACHE_TTL_MS });
      return ok(res, data);
    } catch {
      return fail(res, 502, 'Layanan peta sedang tidak dapat dihubungi. Silakan geser penanda pada peta.');
    } finally {
      clearTimeout(timer);
    }
  })
);

export default router;
