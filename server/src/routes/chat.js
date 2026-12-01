// REST API percakapan (chat) pembeli <-> mitra.
// Isi pesan (messages.body_enc) DIENKRIPSI saat disimpan dan DIDEKRIPSI saat ditampilkan.
// Lampiran gambar disimpan di folder privat dan hanya bisa dibuka peserta percakapan.
import { Router } from 'express';
import path from 'node:path';
import { STORAGE_DIR, ensureLocalFile } from '../storage.js';
import { query, pool } from '../db.js';
import { encrypt, safeDecrypt } from '../utils/crypto.js';
import { requireAuth } from '../middleware/auth.js';
import { messageLimiter } from '../middleware/security.js';
import { imageUpload, removeFile } from '../utils/upload.js';
import { ok, fail, wrap, idParam, HttpError } from '../utils/http.js';

const router = Router();
const PRIVATE_DIR = path.resolve(STORAGE_DIR, 'private');
const CHAT_MEDIA_DIR = path.join(PRIVATE_DIR, 'chat-media');
const chatUpload = imageUpload(CHAT_MEDIA_DIR);
const attachmentUrl = (m) =>
  m.attachment_private_path ? `/api/v1/conversations/${m.conversation_id}/messages/${m.id}/attachment` : null;

/**
 * Nomor HP pihak lawan baru dibuka setelah ada pesanan (yang tidak dibatalkan) di antara keduanya.
 * Sebelum itu komunikasi cukup lewat chat, sesuai aturan privasi kontak.
 */
async function contactUnlocked(buyerId, providerId) {
  const { rowCount } = await query(
    `SELECT 1 FROM bookings WHERE buyer_id = $1 AND provider_id = $2 AND booking_status <> 'cancelled' LIMIT 1`,
    [buyerId, providerId]
  );
  return rowCount > 0;
}
const iso = (d) => (d ? new Date(d).toISOString() : null);

/** Ambil percakapan dan pastikan pengguna adalah pembeli ATAU mitranya (selain itu 404). */
async function findOwnConversation(id, userId) {
  const { rows } = await query(
    `SELECT c.*, s.title AS service_title
       FROM conversations c
       LEFT JOIN services s ON s.id = c.service_id
      WHERE c.id = $1 AND (c.buyer_id = $2 OR c.provider_id = $2)`,
    [id, userId]
  );
  if (!rows[0]) throw new HttpError(404, 'Percakapan tidak ditemukan.');
  return rows[0];
}

/** Tandai pesan dari pihak lawan sebagai sudah dibaca. */
const markRead = (convId, userId) =>
  query(
    `UPDATE messages SET read_at = NOW()
      WHERE conversation_id = $1 AND sender_id <> $2 AND read_at IS NULL`,
    [convId, userId]
  );

// GET /conversations — daftar percakapan milik pengguna (sebagai pembeli maupun mitra)
router.get('/conversations', requireAuth, wrap(async (req, res) => {
  const userId = Number(req.user.id);
  const { rows } = await query(
    `SELECT c.*, s.title AS service_title, sc.name AS category_name,
            pp.display_name AS provider_name, bu.full_name AS buyer_name,
            lm.id AS lm_id, lm.sender_id AS lm_sender_id, lm.body_enc AS lm_body_enc, lm.created_at AS lm_created_at,
            lm.message_type AS lm_type,
            (SELECT COUNT(*)::int FROM messages m
              WHERE m.conversation_id = c.id AND m.sender_id <> $1 AND m.read_at IS NULL) AS unread_count
       FROM conversations c
       LEFT JOIN services s ON s.id = c.service_id
       LEFT JOIN service_categories sc ON sc.id = s.category_id
       LEFT JOIN provider_profiles pp ON pp.user_id = c.provider_id
       LEFT JOIN users bu ON bu.id = c.buyer_id
       LEFT JOIN LATERAL (
         SELECT id, sender_id, body_enc, created_at, message_type FROM messages
          WHERE conversation_id = c.id ORDER BY id DESC LIMIT 1
       ) lm ON TRUE
      WHERE c.buyer_id = $1 OR c.provider_id = $1
      ORDER BY c.last_message_at DESC NULLS LAST, c.id DESC`,
    [userId]
  );

  const data = rows.map((c) => {
    const isBuyer = Number(c.buyer_id) === userId;
    return {
      id: Number(c.id),
      service_id: Number(c.service_id),
      service_title: c.service_title ?? 'Layanan',
      service_category: c.category_name ?? 'Jasa',
      conversation_status: c.conversation_status,
      last_message_at: iso(c.last_message_at),
      other_party: isBuyer
        ? { id: Number(c.provider_id), name: c.provider_name ?? 'Mitra', role_label: 'Mitra Kios' }
        : { id: Number(c.buyer_id), name: c.buyer_name ?? 'Pelanggan', role_label: 'Pelanggan' },
      unread_count: c.unread_count,
      last_message: c.lm_id
        ? {
            id: Number(c.lm_id),
            sender_id: Number(c.lm_sender_id),
            body: safeDecrypt(c.lm_body_enc) || (c.lm_type === 'image' ? 'Mengirim foto' : ''), // pratinjau pesan terakhir didekripsi
            created_at: iso(c.lm_created_at),
          }
        : null,
    };
  });

  return ok(res, data);
}));

// GET /conversations/:id — detail percakapan + seluruh pesan (sekaligus menandai dibaca)
router.get('/conversations/:id', requireAuth, wrap(async (req, res) => {
  const userId = Number(req.user.id);
  const conv = await findOwnConversation(idParam(req), userId);
  await markRead(conv.id, userId);

  const [{ rows: [svc] }, { rows: [party] }, { rows: msgs }] = await Promise.all([
    query(
      `SELECT s.id, s.title, s.base_price, s.service_mode, sc.name AS category_name
         FROM services s LEFT JOIN service_categories sc ON sc.id = s.category_id
        WHERE s.id = $1`,
      [conv.service_id]
    ),
    query(
      `SELECT pp.display_name AS provider_name, pu.phone_enc AS provider_phone_enc,
              bu.full_name AS buyer_name, bu.phone_enc AS buyer_phone_enc
         FROM conversations c
         LEFT JOIN provider_profiles pp ON pp.user_id = c.provider_id
         LEFT JOIN users pu ON pu.id = pp.user_id
         LEFT JOIN users bu ON bu.id = c.buyer_id
        WHERE c.id = $1`,
      [conv.id]
    ),
    query(
      `SELECT m.*, u.full_name AS sender_name
         FROM messages m LEFT JOIN users u ON u.id = m.sender_id
        WHERE m.conversation_id = $1
        ORDER BY m.id ASC`,
      [conv.id]
    ),
  ]);

  const isBuyer = Number(conv.buyer_id) === userId;
  const unlocked = await contactUnlocked(conv.buyer_id, conv.provider_id);
  const otherParty = isBuyer
    ? {
        id: Number(conv.provider_id),
        name: party?.provider_name ?? 'Mitra',
        phone: unlocked ? safeDecrypt(party?.provider_phone_enc) : null,
        role_label: 'Mitra Kios',
      }
    : {
        id: Number(conv.buyer_id),
        name: party?.buyer_name ?? 'Pelanggan',
        phone: unlocked ? safeDecrypt(party?.buyer_phone_enc) : null,
        role_label: 'Pelanggan',
      };

  return ok(res, {
    id: Number(conv.id),
    service: {
      id: Number(svc.id),
      title: svc.title,
      category: svc.category_name ?? 'Jasa',
      starting_price: svc.base_price,
      service_mode: svc.service_mode,
    },
    other_party: otherParty,
    contact_unlocked: unlocked,
    conversation_status: conv.conversation_status,
    messages: msgs.map((m) => ({
      id: Number(m.id),
      sender_id: Number(m.sender_id),
      is_me: Number(m.sender_id) === userId,
      sender_name: m.sender_name ?? 'Pengguna',
      message_type: m.message_type,
      body: safeDecrypt(m.body_enc),
      attachment_url: attachmentUrl(m),
      read_at: iso(m.read_at),
      created_at: iso(m.created_at),
    })),
  });
}));

// POST /conversations — mulai (atau lanjutkan) percakapan untuk sebuah layanan
router.post('/conversations', requireAuth, wrap(async (req, res) => {
  const userId = Number(req.user.id);
  const { service_id, initial_message } = req.body ?? {};

  // Validasi setara: service_id required|exists, initial_message nullable|string|max:2000
  const errors = {};
  const serviceId = Number(service_id);
  if (service_id === undefined || service_id === null || service_id === '') {
    errors.service_id = ['Layanan wajib dipilih.'];
  } else if (!Number.isInteger(serviceId) || serviceId <= 0) {
    errors.service_id = ['Layanan yang dipilih tidak valid.'];
  }
  if (initial_message !== undefined && initial_message !== null) {
    if (typeof initial_message !== 'string') errors.initial_message = ['Pesan awal harus berupa teks.'];
    else if (initial_message.length > 2000) errors.initial_message = ['Pesan awal maksimal 2000 karakter.'];
  }
  let service;
  if (!errors.service_id) {
    ({ rows: [service] } = await query('SELECT id, provider_id, title FROM services WHERE id = $1', [serviceId]));
    if (!service) errors.service_id = ['Layanan yang dipilih tidak valid.'];
  }
  if (Object.keys(errors).length) return fail(res, 422, 'Data yang dikirim tidak valid.', errors);

  if (Number(service.provider_id) === userId) {
    return fail(res, 422, 'Anda tidak dapat memulai percakapan dengan layanan milik sendiri.');
  }

  const message = typeof initial_message === 'string' ? initial_message.trim() : '';
  const client = await pool.connect();
  let convId;
  try {
    await client.query('BEGIN');
    // firstOrCreate: pakai percakapan yang sudah ada bila kombinasi layanan-pembeli-mitra sama
    const { rows: [created] } = await client.query(
      `INSERT INTO conversations (service_id, buyer_id, provider_id, conversation_status, last_message_at)
       VALUES ($1, $2, $3, 'active', NOW())
       ON CONFLICT (service_id, buyer_id, provider_id) DO NOTHING
       RETURNING id`,
      [service.id, userId, service.provider_id]
    );
    convId = created?.id ?? (await client.query(
      'SELECT id FROM conversations WHERE service_id = $1 AND buyer_id = $2 AND provider_id = $3',
      [service.id, userId, service.provider_id]
    )).rows[0].id;

    if (message) {
      await client.query(
        `INSERT INTO messages (conversation_id, sender_id, message_type, body_enc)
         VALUES ($1, $2, 'text', $3)`,
        [convId, userId, encrypt(message)]
      );
      await client.query('UPDATE conversations SET last_message_at = NOW() WHERE id = $1', [convId]);
      await client.query(
        `INSERT INTO notifications (user_id, event_type, title, message, related_type, related_id)
         VALUES ($1, 'message.created', 'Pertanyaan / Pesan Baru', $2, 'conversation', $3)`,
        [service.provider_id, `Pesan baru diterima untuk ${service.title}`, convId]
      );
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  return ok(res, { conversation_id: Number(convId) }, 'Percakapan berhasil dimulai.', 201);
}));

// POST /conversations/:id/messages — kirim pesan teks (JSON) atau foto (multipart, field "file" + "body" opsional)
router.post('/conversations/:id/messages', requireAuth, messageLimiter, chatUpload, wrap(async (req, res) => {
  try {
    const userId = Number(req.user.id);
    const conv = await findOwnConversation(idParam(req), userId);

    const { body, message_type } = req.body ?? {};
    const errors = {};
    const text = typeof body === 'string' ? body.trim() : '';
    if (!req.file && !text) errors.body = ['Isi pesan wajib diisi.'];
    else if (text.length > 3000) errors.body = ['Isi pesan maksimal 3000 karakter.'];
    if (!req.file && message_type !== undefined && message_type !== null && !['text', 'location_share'].includes(message_type)) {
      errors.message_type = ['Jenis pesan tidak valid.'];
    }
    if (Object.keys(errors).length) throw new HttpError(422, Object.values(errors)[0][0], errors);

    const type = req.file ? 'image' : message_type ?? 'text';
    const receiverId = userId === Number(conv.buyer_id) ? conv.provider_id : conv.buyer_id;

    const client = await pool.connect();
    let msg;
    try {
      await client.query('BEGIN');
      ({ rows: [msg] } = await client.query(
        `INSERT INTO messages (conversation_id, sender_id, message_type, body_enc, attachment_private_path)
         VALUES ($1, $2, $3, $4, $5) RETURNING id, conversation_id, sender_id, message_type, attachment_private_path, created_at`,
        [conv.id, userId, type, encrypt(text), req.file ? `chat-media/${req.file.filename}` : null]
      ));
      await client.query('UPDATE conversations SET last_message_at = NOW() WHERE id = $1', [conv.id]);
      // Satu notifikasi belum-dibaca per percakapan sudah cukup; pesan beruntun tidak menumpuk notifikasi
      await client.query(
        `INSERT INTO notifications (user_id, event_type, title, message, related_type, related_id)
         SELECT $1, 'message.created', 'Pesan Baru', $2, 'conversation', $3
          WHERE NOT EXISTS (SELECT 1 FROM notifications
                             WHERE user_id = $1 AND related_type = 'conversation' AND related_id = $3 AND read_at IS NULL)`,
        [receiverId, `Pesan baru mengenai ${conv.service_title ?? 'Layanan'}`, conv.id]
      );
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }

    return ok(res, {
      id: Number(msg.id),
      sender_id: Number(msg.sender_id),
      is_me: true,
      message_type: msg.message_type,
      body: text || null,
      attachment_url: attachmentUrl(msg),
      created_at: iso(msg.created_at),
    }, 'Pesan berhasil terkirim.', 201);
  } catch (err) {
    removeFile(req.file?.path);
    throw err;
  }
}));

// GET /conversations/:id/messages/:msgId/attachment — lampiran foto (privat, hanya peserta percakapan)
router.get('/conversations/:id/messages/:msgId/attachment', requireAuth, wrap(async (req, res) => {
  const conv = await findOwnConversation(idParam(req), Number(req.user.id));
  const { rows } = await query(
    'SELECT attachment_private_path FROM messages WHERE id = $1 AND conversation_id = $2',
    [idParam(req, 'msgId'), conv.id]
  );
  const rel = rows[0]?.attachment_private_path;
  const abs = rel ? path.resolve(PRIVATE_DIR, rel) : null;
  if (!abs || !abs.startsWith(CHAT_MEDIA_DIR + path.sep) || !(await ensureLocalFile(abs))) throw new HttpError(404, 'Lampiran tidak ditemukan.');
  res.set('Cache-Control', 'private, max-age=3600');
  return res.sendFile(abs);
}));

// PATCH /conversations/:id/read — tandai semua pesan dari pihak lawan sudah dibaca
router.patch('/conversations/:id/read', requireAuth, wrap(async (req, res) => {
  const userId = Number(req.user.id);
  const conv = await findOwnConversation(idParam(req), userId);
  await markRead(conv.id, userId);
  return res.json({ success: true, message: 'Pesan ditandai telah dibaca.' });
}));

export default router;
