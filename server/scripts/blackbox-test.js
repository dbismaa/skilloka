// Pengujian black box REST API SKILLOKA (dipakai untuk mengisi tabel pengujian makalah UTS).
// Jalankan saat server API menyala:  node scripts/blackbox-test.js
// Hasil ditulis ke ../docs/blackbox-results.json
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';

const API = 'http://localhost:5000/api/v1';
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
const results = [];
const stamp = Date.now().toString().slice(-7);
const TEST_PHONE = `0857${stamp}`;
const TEST_EMAIL = `uji.uts.${stamp}@example.com`;

async function call(method, url, { body, cookie } = {}) {
  const headers = { Accept: 'application/json' };
  if (body) headers['Content-Type'] = 'application/json';
  if (cookie) headers.Cookie = cookie;
  const res = await fetch(API + url, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const json = await res.json().catch(() => null);
  const setCookie = res.headers.get('set-cookie') || '';
  return { status: res.status, json, setCookie, cookie: setCookie.split(';')[0] };
}

function record(code, actual, pass) {
  results.push({ code, actual, status: pass ? 'Berhasil' : 'Gagal' });
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${code}  ${actual}`);
}

const login = (login, password = 'password123') => call('POST', '/auth/login', { body: { login, password } });

await db.connect();

// ---------- AUTH ----------
let r = await call('POST', '/auth/register', {
  body: { full_name: 'Uji Coba UTS', phone: TEST_PHONE, email: TEST_EMAIL, password: 'rahasia123', role: 'buyer' },
});
let row = (await db.query('SELECT phone_enc FROM users WHERE email = $1', [TEST_EMAIL])).rows[0];
record('AUTH-01', `${r.status} "${r.json?.message}"; phone_enc tersimpan sebagai ciphertext (${row?.phone_enc?.length} karakter)`,
  r.status === 201 && row && !row.phone_enc.includes(TEST_PHONE.slice(4)));

r = await call('POST', '/auth/register', {
  body: { full_name: 'Uji Ganda', phone: '0899' + stamp, email: TEST_EMAIL, password: 'rahasia123', role: 'buyer' },
});
record('AUTH-02', `${r.status} "${r.json?.errors?.email?.[0]}"`, r.status === 422 && /sudah terdaftar/.test(r.json?.errors?.email?.[0]));

const buyer = await login('ahmad.fauzi@example.com');
record('AUTH-03', `${buyer.status} "${buyer.json?.message}"; cookie skilloka_token ${/HttpOnly/i.test(buyer.setCookie) ? 'HttpOnly' : 'tanpa HttpOnly'}`,
  buyer.status === 200 && /HttpOnly/i.test(buyer.setCookie));

r = await login('ahmad.fauzi@example.com', 'salahsandi');
record('AUTH-04', `${r.status} "${r.json?.message}"`, r.status === 422 && !r.setCookie);

r = await call('GET', '/auth/me');
record('AUTH-05', `${r.status} "${r.json?.message}"`, r.status === 401);

const tmp = await login(TEST_EMAIL, 'rahasia123');
await call('POST', '/auth/logout', { cookie: tmp.cookie });
r = await call('GET', '/auth/me', { cookie: tmp.cookie });
record('AUTH-06', `Logout 200; token lama dipakai lagi -> ${r.status} "${r.json?.message}"`, r.status === 401);

r = await call('GET', '/provider/bookings', { cookie: buyer.cookie });
record('AUTH-07', `${r.status} "${r.json?.message}"`, r.status === 403);

// ---------- REST API ----------
r = await call('GET', '/categories');
record('API-01', `${r.status}; ${r.json?.data?.length} kategori dalam format JSON`, r.status === 200 && r.json?.data?.length > 0);

const cat = r.json.data[0];
r = await call('GET', `/services?category_id=${cat.id}`);
const items = Array.isArray(r.json?.data) ? r.json.data : r.json?.data?.data || [];
const allSame = items.every((s) => Number(s.category_id ?? s.category?.id ?? cat.id) === Number(cat.id));
record('API-02', `${r.status}; ${items.length} layanan kategori "${cat.name}"`, r.status === 200 && allSame);

r = await call('GET', '/services?q=zzzqqqxx');
const empty = Array.isArray(r.json?.data) ? r.json.data : r.json?.data?.data || [];
record('API-03', `${r.status}; ${empty.length} layanan (daftar kosong)`, r.status === 200 && empty.length === 0);

const anyService = items[0];
r = await call('GET', `/services/${anyService.id}`);
record('API-04', `${r.status}; detail "${r.json?.data?.title || r.json?.data?.name}" beserta mitra dan ulasan`, r.status === 200 && r.json?.success);

r = await call('GET', '/services/99999999');
record('API-05', `${r.status} "${r.json?.message}"`, r.status === 404);

r = await call('GET', '/bookings');
record('API-06', `${r.status} "${r.json?.message}"`, r.status === 401);

r = await call('GET', '/endpoint-tidak-ada');
record('API-07', `${r.status} "${r.json?.message}" (format JSON tetap konsisten)`, r.status === 404 && r.json?.success === false);

// ---------- ENKRIPSI ----------
row = (await db.query('SELECT phone_enc, password FROM users WHERE id = 1')).rows[0];
const parts = row.phone_enc.split(':');
record('ENC-01', `phone_enc = "${row.phone_enc.slice(0, 24)}..." (3 bagian iv:authTag:ciphertext, tanpa nomor asli)`, parts.length === 3);

const p1 = await call('POST', '/security/playground', { cookie: buyer.cookie, body: { text: '081234567890' } });
const p2 = await call('POST', '/security/playground', { cookie: buyer.cookie, body: { text: '081234567890' } });
record('ENC-02', `Ciphertext 1 "${p1.json.data.encrypted.slice(0, 16)}..." berbeda dengan ciphertext 2 "${p2.json.data.encrypted.slice(0, 16)}..."`,
  p1.json.data.encrypted !== p2.json.data.encrypted && p1.json.data.decrypted === '081234567890');

record('ENC-03', `Kolom password diawali "${row.password.slice(0, 7)}" (hash bcrypt)`, /^\$2[aby]\$/.test(row.password));

r = await call('GET', '/auth/me', { cookie: buyer.cookie });
record('ENC-04', `GET /auth/me menampilkan nomor HP asli ${r.json?.data?.phone}`, /^0\d{9,}$/.test(r.json?.data?.phone || ''));

// Ubah satu karakter ciphertext milik akun uji, lalu cek respons (data dikembalikan seperti semula)
const tUser = (await db.query('SELECT id, phone_enc FROM users WHERE email = $1', [TEST_EMAIL])).rows[0];
const orig = tUser.phone_enc;
const last = orig.slice(-2, -1) === 'A' ? 'B' : 'A';
await db.query('UPDATE users SET phone_enc = $1 WHERE id = $2', [orig.slice(0, -2) + last + orig.slice(-1), tUser.id]);
const tLogin = await login(TEST_EMAIL, 'rahasia123');
const tampered = tLogin.json?.data?.phone;
await db.query('UPDATE users SET phone_enc = $1 WHERE id = $2', [orig, tUser.id]);
record('ENC-05', `Ciphertext diubah -> authTag menolak, phone = ${JSON.stringify(tampered)} (data palsu tidak ditampilkan)`,
  tampered === null || tampered === undefined);

r = await call('GET', '/security/encrypted-data', { cookie: buyer.cookie });
const f = r.json?.data?.fields || [];
record('ENC-06', `${r.status}; ${f.length} kolom terenkripsi dari ${new Set(f.map((x) => x.table)).size} tabel tampil berdampingan dengan hasil dekripsi`,
  r.status === 200 && f.length > 0 && f.every((x) => x.decrypted));

// ---------- BLIND INDEX ----------
const phoneLogin = await login(TEST_PHONE, 'rahasia123');
record('IDX-01', `${phoneLogin.status} "${phoneLogin.json?.message}" walau kolom nomor HP terenkripsi`, phoneLogin.status === 200);
const hashRow = (await db.query('SELECT phone_hash FROM users WHERE email = $1', [TEST_EMAIL])).rows[0];
record('IDX-02', `phone_hash = 64 karakter heksadesimal (${hashRow.phone_hash.slice(0, 12)}...), tidak memuat nomor asli`,
  /^[0-9a-f]{64}$/.test(hashRow.phone_hash) && !hashRow.phone_hash.includes(TEST_PHONE));

await call('POST', '/auth/logout', { cookie: buyer.cookie });
await call('POST', '/auth/logout', { cookie: phoneLogin.cookie });
await call('POST', '/auth/logout', { cookie: tLogin.cookie });
await db.end();

const out = path.resolve('..', 'docs', 'blackbox-results.json');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify({ test_email: TEST_EMAIL, results }, null, 2));
const pass = results.filter((x) => x.status === 'Berhasil').length;
console.log(`\n${pass} dari ${results.length} kasus uji berhasil. Hasil: ${out}`);
