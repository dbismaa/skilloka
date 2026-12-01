// Langganan peristiwa waktu nyata dari server (Server-Sent Events, GET /api/v1/events).
// Satu koneksi dipakai bersama oleh seluruh halaman. Bila SSE tidak tersedia (mis. hosting serverless
// membalas 204) koneksi ditutup dan halaman tetap berjalan dengan polling biasa.
import { useEffect, useRef, useState } from 'react';

const EVENTS = ['notification', 'message'];
const listeners = new Map(EVENTS.map((e) => [e, new Set()]));
const statusListeners = new Set();
let source = null;
let live = false;
let failures = 0;

function setLive(value) {
  if (live === value) return;
  live = value;
  statusListeners.forEach((fn) => fn(value));
}

function connect() {
  if (source || typeof EventSource === 'undefined') return;
  const es = new EventSource('/api/v1/events', { withCredentials: true });
  source = es;
  es.addEventListener('ready', () => {
    failures = 0;
    setLive(true);
  });
  EVENTS.forEach((name) =>
    es.addEventListener(name, (e) => {
      let data = {};
      try {
        data = JSON.parse(e.data);
      } catch {
        /* abaikan data yang tidak bisa dibaca */
      }
      listeners.get(name).forEach((fn) => fn(data));
    })
  );
  es.onerror = () => {
    setLive(false);
    failures += 1;
    // Server tidak menyediakan SSE / sesi berakhir: berhenti mencoba, polling mengambil alih
    if (es.readyState === EventSource.CLOSED || failures >= 3) disconnect();
  };
}

function disconnect() {
  if (source) source.close();
  source = null;
  setLive(false);
}

const hasListeners = () => EVENTS.some((e) => listeners.get(e).size > 0);

// Browser membatasi ±6 koneksi per situs, dan koneksi SSE menempati satu slot selama terbuka.
// Agar banyak tab (atau halaman yang ditinggalkan) tidak menghabiskan slot itu, koneksi hanya
// dipegang oleh tab yang sedang terlihat dan dilepas saat tab disembunyikan / halaman ditinggalkan.
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') disconnect();
    else if (hasListeners()) {
      failures = 0;
      connect();
    }
  });
  window.addEventListener('pagehide', disconnect);
}

/**
 * Jalankan `handler` setiap peristiwa `event` ('notification' | 'message') datang.
 * `enabled` biasanya = pengguna sedang login. Mengembalikan true bila koneksi waktu nyata aktif,
 * sehingga pemanggil bisa memperlambat polling cadangannya.
 */
export function useRealtime(event, handler, enabled = true) {
  const ref = useRef(handler);
  ref.current = handler;
  const [isLive, setIsLive] = useState(live);

  useEffect(() => {
    if (!enabled) return undefined;
    const fn = (data) => ref.current(data);
    listeners.get(event).add(fn);
    statusListeners.add(setIsLive);
    failures = 0;
    connect();
    setIsLive(live);
    return () => {
      listeners.get(event).delete(fn);
      statusListeners.delete(setIsLive);
      if (!hasListeners()) disconnect();
    };
  }, [event, enabled]);

  return enabled && isLive;
}
