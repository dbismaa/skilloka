// Menjalankan server PostgreSQL lokal untuk pengembangan (tanpa perlu instal PostgreSQL manual).
// Data tersimpan di server/.pgdata. Jika Anda sudah punya PostgreSQL sendiri, script ini tidak perlu dipakai.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import EmbeddedPostgres from 'embedded-postgres';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, '..', '.pgdata');

const pg = new EmbeddedPostgres({
  databaseDir: dataDir,
  user: 'postgres',
  password: 'skilloka',
  port: 5433,
  persistent: true,
  // UTF-8 agar teks Indonesia & ikon emoji tersimpan dengan benar (default Windows = WIN1252)
  initdbFlags: ['--encoding=UTF8', '--locale=C'],
});

async function main() {
  if (!fs.existsSync(path.join(dataDir, 'PG_VERSION'))) {
    console.log('[postgres] Inisialisasi cluster database baru...');
    await pg.initialise();
  }
  await pg.start();
  try {
    await pg.createDatabase('skilloka');
    console.log('[postgres] Database "skilloka" dibuat');
  } catch {
    // database sudah ada
  }
  console.log('[postgres] PostgreSQL berjalan di localhost:5433 (db: skilloka, user: postgres)');
}

async function shutdown() {
  console.log('\n[postgres] Mematikan PostgreSQL...');
  await pg.stop();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

main().catch((err) => {
  console.error('[postgres] Gagal menyalakan PostgreSQL:', err);
  process.exit(1);
});
