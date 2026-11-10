// Membuat tabel (jika belum ada) dan mengisi data contoh saat database masih kosong
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool } from './db.js';
import { seed } from './seed.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export async function migrate() {
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  await pool.query(schema);

  const { rows } = await pool.query('SELECT COUNT(*)::int AS total FROM users');
  if (rows[0].total === 0) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await seed(client);
      await client.query('COMMIT');
      console.log('[db] Data contoh berhasil dibuat');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }
}
