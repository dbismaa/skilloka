// Modul enkripsi & dekripsi data sensitif (AES-256-GCM)
// Format data tersimpan di PostgreSQL:  iv:authTag:ciphertext  (semua base64)
import crypto from 'node:crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12; // 96 bit, ukuran IV yang direkomendasikan untuk GCM

function getKey() {
  const hex = process.env.ENCRYPTION_KEY || '';
  if (!/^[0-9a-fA-F]{64}$/.test(hex)) {
    throw new Error('ENCRYPTION_KEY harus 64 karakter heksadesimal (32 byte). Periksa file server/.env');
  }
  return Buffer.from(hex, 'hex');
}

/**
 * Mengenkripsi teks biasa (plaintext) menjadi ciphertext.
 * Setiap pemanggilan memakai IV acak, sehingga teks yang sama menghasilkan ciphertext berbeda.
 */
export function encrypt(plainText) {
  if (plainText === null || plainText === undefined || plainText === '') return null;

  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, getKey(), iv);
  const encrypted = Buffer.concat([cipher.update(String(plainText), 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag(); // menjamin data tidak diubah (integritas)

  return [iv.toString('base64'), authTag.toString('base64'), encrypted.toString('base64')].join(':');
}

/**
 * Mendekripsi ciphertext kembali menjadi teks biasa.
 * Akan gagal (melempar error) jika data atau kuncinya telah dimanipulasi.
 */
export function decrypt(payload) {
  if (!payload) return null;

  const [ivB64, tagB64, dataB64] = String(payload).split(':');
  if (!ivB64 || !tagB64 || !dataB64) throw new Error('Format data terenkripsi tidak valid');

  const decipher = crypto.createDecipheriv(ALGORITHM, getKey(), Buffer.from(ivB64, 'base64'));
  decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
  const decrypted = Buffer.concat([decipher.update(Buffer.from(dataB64, 'base64')), decipher.final()]);

  return decrypted.toString('utf8');
}

/**
 * Blind index: HMAC-SHA256 dari nilai yang sudah dinormalisasi.
 * Dipakai untuk MENCARI data terenkripsi (mis. login dengan nomor HP, cek nomor sudah terdaftar)
 * tanpa menyimpan nilai aslinya. Hasilnya selalu sama untuk input yang sama, tetapi tidak bisa dibalik.
 */
export function blindIndex(value) {
  const normalized = String(value ?? '').trim().toLowerCase();
  return crypto.createHmac('sha256', getKey()).update(`skilloka:${normalized}`).digest('hex');
}

/** Normalisasi nomor HP Indonesia: hapus spasi/strip, ubah +62 / 62 menjadi 0. */
export function normalizePhone(phone) {
  let p = String(phone ?? '').replace(/[^0-9+]/g, '');
  if (p.startsWith('+62')) p = '0' + p.slice(3);
  else if (p.startsWith('62')) p = '0' + p.slice(2);
  return p;
}

/** Versi aman dari decrypt: mengembalikan null bila gagal, agar satu data rusak tidak menjatuhkan halaman. */
export function safeDecrypt(payload) {
  try {
    return decrypt(payload);
  } catch {
    return null;
  }
}
