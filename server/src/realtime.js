// Pemberitahuan waktu nyata lewat Server-Sent Events (SSE).
// PostgreSQL menyiarkan setiap notifikasi / pesan chat baru (trigger + pg_notify di schema.sql);
// satu koneksi khusus di sini mendengarkannya (LISTEN) lalu meneruskan ke browser pengguna terkait.
// Di hosting serverless koneksi panjang tidak tersedia, sehingga browser kembali memakai polling.
import pg from 'pg';

export const REALTIME_ENABLED = !process.env.VERCEL;
const MAX_STREAMS_PER_USER = 6;
const HEARTBEAT_MS = 25_000;

// userId -> Set<{ res, sessionId }>
const streams = new Map();

function send(userId, event, data) {
  const set = streams.get(String(userId));
  if (!set) return;
  const frame = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const s of set) s.res.write(frame);
}

let listener = null;
async function connectListener() {
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  client.on('notification', (msg) => {
    try {
      const p = JSON.parse(msg.payload);
      const data = p.type === 'message' ? { conversation_id: Number(p.conversation_id) } : {};
      for (const uid of new Set((p.users || []).map(String))) send(uid, p.type, data);
    } catch {
      /* payload tidak dikenal: abaikan */
    }
  });
  // Koneksi putus (mis. basis data dinyalakan ulang): sambung lagi setelah jeda singkat
  const retry = () => {
    if (listener !== client) return;
    listener = null;
    client.end().catch(() => {});
    setTimeout(() => startRealtime(), 5000).unref();
  };
  client.on('error', retry);
  client.on('end', retry);
  await client.connect();
  await client.query('LISTEN skilloka_events');
  listener = client;
}

export function startRealtime() {
  if (!REALTIME_ENABLED || listener) return;
  connectListener().catch((err) => {
    console.error('[realtime] Gagal mendengarkan basis data:', err.message);
    setTimeout(() => startRealtime(), 5000).unref();
  });
}

/** Handler GET /events (dipasang setelah requireAuth). */
export function eventStream(req, res) {
  if (!REALTIME_ENABLED) return res.status(204).end();
  const key = String(req.user.id);
  const set = streams.get(key) || new Set();
  if (set.size >= MAX_STREAMS_PER_USER) return res.status(429).end();

  res.status(200).set({
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no', // minta proxy (nginx) tidak menahan data
  });
  res.flushHeaders();
  res.write('retry: 5000\n\nevent: ready\ndata: {}\n\n');

  const entry = { res, sessionId: req.sessionId };
  set.add(entry);
  streams.set(key, set);
  const heartbeat = setInterval(() => res.write(': ping\n\n'), HEARTBEAT_MS);
  req.on('close', () => {
    clearInterval(heartbeat);
    set.delete(entry);
    if (!set.size) streams.delete(key);
  });
}

/** Tutup aliran milik sesi yang sudah dicabut (logout / keluar dari semua perangkat). */
export function closeStreams(userId, sessionIds = null) {
  const set = streams.get(String(userId));
  if (!set) return;
  for (const s of [...set]) {
    if (!sessionIds || sessionIds.includes(s.sessionId)) s.res.end();
  }
}
