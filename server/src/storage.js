// Lokasi penyimpanan file unggahan (public = portofolio, private = bukti kerja).
// Di hosting serverless (Vercel) folder aplikasi hanya-baca, sehingga dipakai folder sementara sistem.
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const STORAGE_DIR =
  process.env.STORAGE_DIR ||
  (process.env.VERCEL ? path.join(os.tmpdir(), 'skilloka-storage') : path.join(__dirname, '..', 'storage'));
