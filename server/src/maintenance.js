// Pekerjaan berkala: membersihkan sesi lama, menandai penawaran kedaluwarsa,
// dan menyelesaikan otomatis pesanan yang tidak dikonfirmasi pelanggan.
import { pool } from './db.js';

const AUTO_COMPLETE_DAYS = 3;
const INTERVAL_MS = 30 * 60 * 1000;

export async function runMaintenance() {
  // Sesi kedaluwarsa atau sudah dicabut lebih dari 7 hari tidak diperlukan lagi
  await pool.query(
    `DELETE FROM sessions
      WHERE expires_at < NOW() - INTERVAL '1 day' OR revoked_at < NOW() - INTERVAL '7 days'`
  );

  await pool.query(`UPDATE offers SET offer_status = 'expired' WHERE offer_status = 'sent' AND valid_until < NOW()`);

  // Mitra sudah mengajukan penyelesaian, tetapi pelanggan tidak merespons selama 3x24 jam
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      `SELECT b.id, b.buyer_id, b.provider_id, b.booking_code
         FROM bookings b
        WHERE b.booking_status = 'awaiting_buyer_approval'
          AND (SELECT MAX(l.created_at) FROM booking_status_logs l
                WHERE l.booking_id = b.id AND l.to_status = 'awaiting_buyer_approval')
              < NOW() - make_interval(days => $1::int)
        FOR UPDATE OF b SKIP LOCKED`,
      [AUTO_COMPLETE_DAYS]
    );
    for (const b of rows) {
      await client.query(
        `UPDATE bookings SET booking_status = 'completed', completed_at = NOW(), updated_at = NOW() WHERE id = $1`,
        [b.id]
      );
      await client.query(
        `INSERT INTO booking_status_logs (booking_id, actor_id, from_status, to_status, note)
         VALUES ($1, NULL, 'awaiting_buyer_approval', 'completed', $2)`,
        [b.id, `Pesanan diselesaikan otomatis karena tidak ada tanggapan pelanggan selama ${AUTO_COMPLETE_DAYS}x24 jam.`]
      );
      await client.query(
        `INSERT INTO notifications (user_id, event_type, title, message, related_type, related_id)
         SELECT u, 'booking.completed', 'Pesanan Selesai Otomatis', $2, 'booking', $3 FROM unnest($1::bigint[]) AS u`,
        [[b.buyer_id, b.provider_id], `Pesanan ${b.booking_code} ditandai selesai secara otomatis.`, b.id]
      );
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

const safeRun = () => runMaintenance().catch((err) => console.error('[maintenance]', err.message));

/** Server biasa: jalankan saat menyala lalu setiap 30 menit. */
export function scheduleMaintenance() {
  safeRun();
  setInterval(safeRun, INTERVAL_MS).unref();
}

/** Serverless: tidak ada proses yang terus hidup, jadi dijalankan menumpang request (paling sering 30 menit sekali per instans). */
let lastRun = 0;
export function maintenanceOnRequest(req, res, next) {
  if (Date.now() - lastRun > INTERVAL_MS) {
    lastRun = Date.now();
    safeRun();
  }
  next();
}
