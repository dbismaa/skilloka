// Koneksi ke PostgreSQL memakai connection pool (node-postgres)
import pg from 'pg';

export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  max: process.env.VERCEL ? 3 : 10, // serverless: banyak instans kecil, jadi koneksi per instans dibatasi
});

/** Helper query dengan parameter ($1, $2, ...) untuk mencegah SQL injection. */
export function query(text, params) {
  return pool.query(text, params);
}

/** Menunggu sampai PostgreSQL siap menerima koneksi (berguna saat database baru dinyalakan). */
export async function waitForDatabase(retries = 30, delayMs = 1000) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      await pool.query('SELECT 1');
      return;
    } catch (err) {
      if (attempt === retries) throw err;
      console.log(`[db] Menunggu PostgreSQL siap... (${attempt}/${retries})`);
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
}
