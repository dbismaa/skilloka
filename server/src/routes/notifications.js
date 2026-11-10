// REST API notifikasi (port NotificationController.php). Hanya notifikasi milik pengguna yang login.
import { Router } from 'express';
import { query } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { ok, wrap, idParam } from '../utils/http.js';

const router = Router();

// GET /notifications — 30 notifikasi terbaru + jumlah yang belum dibaca
router.get(
  '/notifications',
  requireAuth,
  wrap(async (req, res) => {
    const [list, unread] = await Promise.all([
      query(
        `SELECT id, event_type, title, message, related_type, related_id, read_at, created_at
           FROM notifications WHERE user_id = $1
          ORDER BY created_at DESC, id DESC LIMIT 30`,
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
