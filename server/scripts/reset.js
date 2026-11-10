// Menghapus SEMUA tabel lalu membuat ulang skema + data contoh
import 'dotenv/config';
import { pool } from '../src/db.js';
import { migrate } from '../src/migrate.js';

await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
await migrate();
console.log('[db] Database berhasil di-reset');
await pool.end();
