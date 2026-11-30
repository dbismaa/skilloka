// Penyimpanan file unggahan (public = portofolio, private = bukti kerja).
//
// File ditulis ke folder storage/ DAN disalin ke tabel `stored_files` di PostgreSQL.
// Folder di hosting bersifat sementara (bisa kosong lagi setiap aplikasi dinyalakan ulang),
// jadi salinan di basis data adalah sumber utamanya: bila file tidak ada di folder,
// file dipulihkan dari basis data sebelum dikirim ke pengguna.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { query } from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Di hosting serverless (Vercel) folder aplikasi hanya-baca, sehingga dipakai folder sementara sistem.
export const STORAGE_DIR =
  process.env.STORAGE_DIR ||
  (process.env.VERCEL ? path.join(os.tmpdir(), 'skilloka-storage') : path.join(__dirname, '..', 'storage'));

/** Kunci file di basis data = path relatif terhadap STORAGE_DIR, mis. "public/portfolios/abc.jpg". */
function keyOf(absPath) {
  const rel = path.relative(STORAGE_DIR, absPath);
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) return null;
  return rel.split(path.sep).join('/');
}

/** Menyalin file yang baru diunggah ke basis data. */
export async function persistFile(absPath, mimeType) {
  const key = keyOf(absPath);
  if (!key) throw new Error('Lokasi file berada di luar folder penyimpanan.');
  const data = await fs.promises.readFile(absPath);
  await query(
    `INSERT INTO stored_files (file_key, mime_type, data) VALUES ($1, $2, $3)
     ON CONFLICT (file_key) DO UPDATE SET mime_type = EXCLUDED.mime_type, data = EXCLUDED.data`,
    [key, mimeType, data]
  );
}

/** Memastikan file ada di folder; bila tidak ada, dipulihkan dari basis data. Mengembalikan true bila tersedia. */
export async function ensureLocalFile(absPath) {
  if (fs.existsSync(absPath)) return true;
  const key = keyOf(absPath);
  if (!key) return false;
  const { rows } = await query('SELECT data FROM stored_files WHERE file_key = $1', [key]);
  if (!rows[0]) return false;
  await fs.promises.mkdir(path.dirname(absPath), { recursive: true });
  await fs.promises.writeFile(absPath, rows[0].data);
  return true;
}

/** Menghapus file dari folder dan dari basis data. */
export function removeStoredFile(absPath) {
  if (!absPath) return;
  fs.unlink(absPath, () => {});
  const key = keyOf(absPath);
  if (key) query('DELETE FROM stored_files WHERE file_key = $1', [key]).catch(() => {});
}
