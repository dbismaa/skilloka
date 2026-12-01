// REST API notifikasi. Hanya notifikasi milik pengguna yang login.
// Setiap notifikasi dilengkapi `link`: alamat halaman detail yang tepat sesuai peran penerima pada data terkait.
import { Router } from 'express';
import { query } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { ok, wrap, idParam } from '../utils/http.js';

const router = Router();

/** Alamat halaman tujuan saat notifikasi diklik. */
function linkOf(n) {
  const id = n.related_id;
  switch (n.related_type) {
    case 'conversation':
      return n.as_provider ? `/mitra/pesan/${id}` : `/pesan/${id}`;
    case 'booking':
      if (n.as_provider) return `/mitra/pesanan/${id}`;
      return n.as_buyer ? `/pesanan/${id}` : '/admin?tab=bookings';
    case 'offer':
      return `/penawaran/${id}`;
    case 'inquiry':
      return n.as_provider ? '/mitra/permintaan-langsung' : '/permintaan';
    case 'provider_profile':
      return String(id) === String(n.user_id) ? '/mitra/profil' : '/admin?tab=providers';
    case 'service':
      return '/mitra/layanan';
    case 'service_public':
      return `/jasa/${id}`;
    case 'service_report':
      return '/admin?tab=reports';
    case 'dispute':
      return '/admin?tab=disputes';
    default:
      return null;
  }
}

// GET /notifications — 30 notifikasi terbaru + jumlah yang belum dibaca
router.get(
  '/notifications',
  requireAuth,
  wrap(async (req, res) => {
    const [list, unread] = await Promise.all([
      query(
        `SELECT n.id, n.user_id, n.event_type, n.title, n.message, n.related_type, n.related_id, n.read_at, n.created_at,
                COALESCE(c.provider_id, b.provider_id, i.provider_id) = n.user_id AS as_provider,
                COALESCE(c.buyer_id, b.buyer_id, i.buyer_id) = n.user_id AS as_buyer
           FROM notifications n
           LEFT JOIN conversations c ON n.related_type = 'conversation' AND c.id = n.related_id
           LEFT JOIN bookings b ON n.related_type = 'booking' AND b.id = n.related_id
           LEFT JOIN service_inquiries i ON n.related_type = 'inquiry' AND i.id = n.related_id
          WHERE n.user_id = $1
          ORDER BY n.created_at DESC, n.id DESC LIMIT 30`,
        [req.user.id]
      ),
      query('SELECT COUNT(*)::int AS total FROM notifications WHERE user_id = $1 AND read_at IS NULL', [req.user.id]),
    ]);

    // Bentuk respons PHP: unread_count berada di tingkat atas, sejajar dengan data
    res.json({
      success: true,
      unread_count: unread.rows[0].total,
      data: list.rows.map((n) => ({
        id: Number(n.id),
        event_type: n.event_type,
        title: n.title,
        message: n.message,
        related_type: n.related_type,
        related_id: n.related_id === null ? null : Number(n.related_id),
        link: linkOf(n),
        is_read: n.read_at !== null,
        created_at: n.created_at ? n.created_at.toISOString() : null,
      })),
    });
  })
);

// PATCH /notifications/:id/read
router.patch(
  '/notifications/:id/read',
  requireAuth,
  wrap(async (req, res) => {
    const id = idParam(req);
    await query('UPDATE notifications SET read_at = NOW() WHERE id = $1 AND user_id = $2 AND read_at IS NULL', [
      id,
      req.user.id,
    ]);
    res.json({ success: true, message: 'Notifikasi ditandai dibaca.' });
  })
);

// POST /notifications/read-all
router.post(
  '/notifications/read-all',
  requireAuth,
  wrap(async (req, res) => {
    await query('UPDATE notifications SET read_at = NOW() WHERE user_id = $1 AND read_at IS NULL', [req.user.id]);
    res.json({ success: true, message: 'Semua notifikasi ditandai telah dibaca.' });
  })
);

export default router;
