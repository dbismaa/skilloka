// Leaflet dibundel bersama aplikasi (bukan dari CDN), sehingga CSP cukup script-src 'self'.
// Komponen peta membaca window.L; modul ini diimpor oleh setiap komponen peta sehingga
// Leaflet hanya ikut dimuat di halaman yang memang menampilkan peta.
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

if (typeof window !== 'undefined') window.L = L;

export default L;
