// Titik masuk untuk hosting Vercel: seluruh REST API Express dijalankan sebagai satu fungsi serverless.
// Halaman React disajikan Vercel sebagai file statis (lihat vercel.json).
import { app } from '../server/src/index.js';

export default app;
