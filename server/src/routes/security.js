// REST API "Keamanan Data" (bukti UTS): menampilkan isi asli kolom terenkripsi di PostgreSQL
// berdampingan dengan hasil dekripsinya. Hanya data milik pengguna yang sedang login.
import { Router } from 'express';
import { query } from '../db.js';
import { encrypt, decrypt, safeDecrypt } from '../utils/crypto.js';
import { requireAuth } from '../middleware/auth.js';
import { ok, fail, wrap } from '../utils/http.js';

const router = Router();
const LIMIT = 5;

const field = (table, column, rowId, label, cipher) => ({
  table,
  column,
  row_id: Number(rowId),
  label,
  encrypted: cipher, // nilai persis seperti yang tersimpan di database
  decrypted: safeDecrypt(cipher), // hasil dekripsi untuk ditampilkan di web
});

// GET /security/encrypted-data
router.get(
  '/security/encrypted-data',
  requireAuth,
  wrap(async (req, res) => {
    const uid = req.user.id;

    const [user, addresses, messages, inquiries, bookings] = await Promise.all([
      query('SELECT id, password, phone_enc, phone_hash FROM users WHERE id = $1', [uid]),
      query(
        `SELECT id, label, recipient_name_enc, recipient_phone_enc, full_address_enc, access_notes_enc
           FROM user_addresses WHERE user_id = $1 AND deleted_at IS NULL ORDER BY id DESC LIMIT ${LIMIT}`,
        [uid]
      ),
      // Pesan yang dikirim atau diterima (pengguna adalah pembeli atau mitra dalam percakapan)
      query(
        `SELECT m.id, m.body_enc, m.sender_id
           FROM messages m JOIN conversations c ON c.id = m.conversation_id
          WHERE (c.buyer_id = $1 OR c.provider_id = $1) AND m.body_enc IS NOT NULL
          ORDER BY m.created_at DESC, m.id DESC LIMIT ${LIMIT}`,
        [uid]
      ),
      query(
        `SELECT id, brief_enc FROM service_inquiries
          WHERE buyer_id = $1 OR provider_id = $1 ORDER BY id DESC LIMIT ${LIMIT}`,
        [uid]
      ),
      query(
        `SELECT id, booking_code, address_snapshot_enc FROM bookings
          WHERE (buyer_id = $1 OR provider_id = $1) AND address_snapshot_enc IS NOT NULL
          ORDER BY id DESC LIMIT ${LIMIT}`,
        [uid]
      ),
    ]);

    const u = user.rows[0];
    const fields = [field('users', 'phone_enc', u.id, 'Nomor HP akun', u.phone_enc)];

    for (const a of addresses.rows) {
      fields.push(field('user_addresses', 'recipient_name_enc', a.id, `Nama penerima (${a.label})`, a.recipient_name_enc));
      fields.push(field('user_addresses', 'recipient_phone_enc', a.id, `HP penerima (${a.label})`, a.recipient_phone_enc));
      fields.push(field('user_addresses', 'full_address_enc', a.id, `Alamat lengkap (${a.label})`, a.full_address_enc));
      fields.push(field('user_addresses', 'access_notes_enc', a.id, `Catatan akses (${a.label})`, a.access_notes_enc));
    }
    for (const m of messages.rows) {
      const arah = Number(m.sender_id) === Number(uid) ? 'dikirim' : 'diterima';
      fields.push(field('messages', 'body_enc', m.id, `Pesan chat #${m.id} (${arah})`, m.body_enc));
    }
    for (const i of inquiries.rows) {
      fields.push(field('service_inquiries', 'brief_enc', i.id, `Brief permintaan #${i.id}`, i.brief_enc));
    }
    for (const b of bookings.rows) {
      fields.push(field('bookings', 'address_snapshot_enc', b.id, `Alamat pesanan ${b.booking_code}`, b.address_snapshot_enc));
    }

    ok(res, {
      algorithm: 'AES-256-GCM',
      format: 'iv:authTag:ciphertext (base64)',
      password_hash: u.password, // bcrypt: hash satu arah, TIDAK bisa didekripsi
      blind_index: { column: 'users.phone_hash', value: u.phone_hash }, // HMAC-SHA256 untuk login via nomor HP
      fields: fields.filter((f) => f.encrypted),
    });
  })
);

// POST /security/playground — mencoba enkripsi lalu dekripsi teks bebas
router.post(
  '/security/playground',
  requireAuth,
  (req, res) => {
    const text = typeof req.body?.text === 'string' ? req.body.text : '';
    if (!text || text.length > 500) {
      return fail(res, 422, 'Teks wajib diisi (maks. 500 karakter).', { text: ['Teks wajib diisi (maks. 500 karakter).'] });
    }
    const encrypted = encrypt(text);
    ok(res, { plain: text, encrypted, decrypted: decrypt(encrypted) });
  }
);

export default router;
