// Validasi jadwal mitra: jam operasional mingguan, blokir jadwal (libur/cuti), dan bentrok dengan pesanan aktif.
// Seluruh perhitungan hari & jam memakai zona Asia/Jakarta (UTC+7, tanpa daylight saving).
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_NAMES = ['', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];

// Pesanan dengan status ini masih menyita waktu mitra
export const BUSY_STATUSES = ['confirmed', 'on_the_way', 'in_progress'];

/** Hari (1 = Senin ... 7 = Minggu) dan jam "HH:MM:SS" menurut WIB. */
function wibParts(date) {
  const d = new Date(new Date(date).getTime() + WIB_OFFSET_MS);
  const pad = (n) => String(n).padStart(2, '0');
  return {
    weekday: d.getUTCDay() === 0 ? 7 : d.getUTCDay(),
    time: `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`,
    day: `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`,
  };
}

const hhmm = (t) => String(t).slice(0, 5);

/**
 * Memeriksa apakah mitra bisa bekerja pada rentang waktu [start, end].
 * Mengembalikan null bila bisa, atau pesan alasan (string) bila tidak.
 *
 * opts.weekly   : cek jam operasional mingguan (default true)
 * opts.overlapOnly : rentang cukup bersinggungan dengan jam buka (untuk rentang perkiraan dari pelanggan);
 *                    bawaan false = seluruh rentang harus berada di dalam jam buka
 * opts.bookings : cek bentrok dengan pesanan aktif (default true)
 * opts.excludeBookingId : abaikan satu pesanan (mis. pesanan yang sedang dijadwal ulang)
 */
export async function checkProviderSlot(db, providerId, start, end, opts = {}) {
  const { weekly = true, bookings = true, overlapOnly = false, excludeBookingId = null } = opts;
  const startAt = new Date(start);
  const endAt = end ? new Date(end) : startAt;
  if (Number.isNaN(startAt.getTime()) || Number.isNaN(endAt.getTime())) return 'Format tanggal tidak valid.';

  if (weekly) {
    const { rows } = await db.query(
      'SELECT weekday, start_time, end_time, is_active FROM provider_weekly_schedules WHERE provider_id = $1',
      [providerId]
    );
    // Mitra yang belum mengatur jadwal mingguan dianggap fleksibel (tidak dibatasi jam operasional)
    if (rows.length) {
      const s = wibParts(startAt);
      const e = wibParts(endAt);
      const windows = (weekday) => rows.filter((r) => r.is_active && Number(r.weekday) === weekday);
      const startDay = windows(s.weekday);
      if (!startDay.length) return `Mitra tutup pada hari ${DAY_NAMES[s.weekday]}. Silakan pilih hari lain.`;

      const fits =
        s.day === e.day
          ? startDay.some((w) =>
              overlapOnly && s.time !== e.time
                ? String(w.start_time) < e.time && s.time < String(w.end_time)
                : String(w.start_time) <= s.time && e.time <= String(w.end_time))
          : startDay.some((w) => String(w.start_time) <= s.time && s.time <= String(w.end_time)) &&
            windows(e.weekday).some((w) => String(w.start_time) <= e.time && e.time <= String(w.end_time));
      if (!fits) {
        const hours = startDay.map((w) => `${hhmm(w.start_time)}–${hhmm(w.end_time)}`).join(', ');
        return `Waktu yang dipilih di luar jam operasional mitra. Hari ${DAY_NAMES[s.weekday]} buka pukul ${hours} WIB.`;
      }
    }
  }

  const off = await db.query(
    `SELECT reason FROM provider_unavailabilities
      WHERE provider_id = $1 AND starts_at <= $3 AND ends_at >= $2 ORDER BY starts_at LIMIT 1`,
    [providerId, startAt, endAt]
  );
  if (off.rowCount) {
    return `Mitra sedang libur pada waktu tersebut${off.rows[0].reason ? ` (${off.rows[0].reason})` : ''}. Silakan pilih tanggal lain.`;
  }

  if (bookings) {
    const clash = await db.query(
      `SELECT booking_code FROM bookings
        WHERE provider_id = $1 AND booking_status = ANY($4)
          AND scheduled_start_at < $3 AND scheduled_end_at > $2
          AND ($5::bigint IS NULL OR id <> $5::bigint)
        LIMIT 1`,
      [providerId, startAt, endAt, BUSY_STATUSES, excludeBookingId]
    );
    if (clash.rowCount) return 'Mitra sudah memiliki pesanan lain pada waktu tersebut. Silakan pilih waktu lain.';
  }
  return null;
}
