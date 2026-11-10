import React, { useEffect, useState } from 'react';
import { Button } from '../components/common/Button';
import { LoadingSkeleton } from '../components/common/LoadingSkeleton';
import { LockIcon, ShieldCheckIcon, AlertCircleIcon } from '../components/common/Icons';

// Halaman bukti keamanan data (UTS):
// membandingkan isi kolom terenkripsi di PostgreSQL dengan hasil dekripsi yang ditampilkan di web.
export const SecurityPage = () => {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [text, setText] = useState('Jl. Pajajaran No. 42, Baranangsiang, Bogor Timur');
  const [result, setResult] = useState(null);
  const [trying, setTrying] = useState(false);

  useEffect(() => {
    fetch('/api/v1/security/encrypted-data', { credentials: 'include' })
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.success) throw new Error(json.message || 'Gagal memuat data keamanan.');
        setData(json.data);
      })
      .catch((e) => setError(e.message));
  }, []);

  const tryEncrypt = async (e) => {
    e.preventDefault();
    setTrying(true);
    setError('');
    try {
      const res = await fetch('/api/v1/security/playground', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) throw new Error(json.message || 'Gagal memproses teks.');
      setResult(json.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setTrying(false);
    }
  };

  const mechanisms = [
    { title: 'AES-256-GCM', text: 'Nomor HP, alamat, isi pesan, deskripsi kebutuhan, dan alamat pesanan dienkripsi dengan IV acak + auth tag sebelum disimpan.' },
    { title: 'Blind Index (HMAC-SHA256)', text: 'Nomor HP terenkripsi tetap bisa dipakai untuk login lewat sidik jari HMAC, tanpa menyimpan nomor aslinya.' },
    { title: 'bcrypt', text: 'Kata sandi di-hash satu arah dengan salt acak per pengguna, sehingga tidak dapat dikembalikan.' },
    { title: 'Sesi httpOnly', text: 'Token login disimpan di cookie httpOnly dan sesinya dicabut di server ketika pengguna keluar.' },
  ];

  return (
    <div className="max-w-5xl mx-auto flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <span className="text-xs font-bold text-brick tracking-wider uppercase">Keamanan & Privasi</span>
        <h1 className="text-2xl font-bold text-ink tracking-tight">Keamanan Data Anda</h1>
        <p className="text-sm text-ink-soft leading-relaxed max-w-3xl">
          Bandingkan data milik Anda seperti yang tersimpan di basis data PostgreSQL (terenkripsi) dengan yang ditampilkan
          di halaman web (didekripsi oleh server setelah identitas Anda diverifikasi).
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {mechanisms.map((m) => (
          <div key={m.title} className="p-5 bg-surface border border-hairline rounded-md flex flex-col gap-2">
            <span className="w-8 h-8 rounded-md bg-brick/10 text-brick flex items-center justify-center">
              <ShieldCheckIcon className="w-4 h-4" />
            </span>
            <h2 className="text-sm font-bold text-ink">{m.title}</h2>
            <p className="text-xs text-ink-soft leading-relaxed">{m.text}</p>
          </div>
        ))}
      </div>

      {error && (
        <div className="p-3 rounded bg-brick/10 border border-brick/30 text-brick text-sm flex items-center gap-2" role="alert">
          <AlertCircleIcon className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {!data && !error ? (
        <LoadingSkeleton count={2} />
      ) : data ? (
        <section className="bg-surface border border-hairline rounded-md overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-hairline bg-paper/50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-ink">Data Anda di Basis Data</h2>
              <p className="text-xs text-ink-soft">
                Algoritma {data.algorithm} · format <code className="font-mono">{data.format}</code>
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-leaf">
              <LockIcon className="w-3.5 h-3.5" /> {data.fields?.length || 0} kolom terenkripsi
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-paper text-[11px] uppercase tracking-wider text-ink-soft">
                <tr>
                  <th className="px-5 py-3 font-bold">Data</th>
                  <th className="px-5 py-3 font-bold">Tabel.kolom</th>
                  <th className="px-5 py-3 font-bold">Tersimpan di PostgreSQL</th>
                  <th className="px-5 py-3 font-bold">Ditampilkan di Web</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {(data.fields || []).map((f) => (
                  <tr key={`${f.table}.${f.column}.${f.row_id}`} className="align-top">
                    <td className="px-5 py-3 font-semibold text-ink">{f.label}</td>
                    <td className="px-5 py-3 font-mono text-xs text-ink-soft whitespace-nowrap">{f.table}.{f.column}</td>
                    <td className="px-5 py-3 max-w-xs">
                      <code className="break-all font-mono text-[11px] text-rust-red">{f.encrypted}</code>
                    </td>
                    <td className="px-5 py-3 text-leaf">{f.decrypted}</td>
                  </tr>
                ))}
                {data.blind_index && (
                  <tr className="align-top">
                    <td className="px-5 py-3 font-semibold text-ink">Indeks pencarian nomor HP</td>
                    <td className="px-5 py-3 font-mono text-xs text-ink-soft whitespace-nowrap">{data.blind_index.column}</td>
                    <td className="px-5 py-3 max-w-xs">
                      <code className="break-all font-mono text-[11px] text-rust-red">{data.blind_index.value}</code>
                    </td>
                    <td className="px-5 py-3 italic text-ink-soft">Tidak ditampilkan (hanya untuk mencocokkan saat login)</td>
                  </tr>
                )}
                <tr className="align-top">
                  <td className="px-5 py-3 font-semibold text-ink">Kata sandi</td>
                  <td className="px-5 py-3 font-mono text-xs text-ink-soft">users.password</td>
                  <td className="px-5 py-3 max-w-xs">
                    <code className="break-all font-mono text-[11px] text-rust-red">{data.password_hash}</code>
                  </td>
                  <td className="px-5 py-3 italic text-ink-soft">Tidak dapat didekripsi (hash satu arah)</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      <section className="p-5 bg-surface border border-hairline rounded-md flex flex-col gap-4">
        <div>
          <h2 className="text-base font-bold text-ink">Coba Enkripsi & Dekripsi</h2>
          <p className="text-xs text-ink-soft">Teks dikirim ke REST API Node.js, dienkripsi, lalu didekripsi kembali oleh server.</p>
        </div>
        <form onSubmit={tryEncrypt} className="flex flex-col sm:flex-row gap-2">
          <label htmlFor="teks-uji" className="sr-only">Teks asli</label>
          <input
            id="teks-uji"
            className="flex-1 bg-surface border border-border rounded-md px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:border-brick focus:ring-2 focus:ring-brick/20"
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={500}
            required
          />
          <Button type="submit" loading={trying}>Enkripsi</Button>
        </form>
        {result && (
          <dl className="grid gap-3 text-sm">
            <div className="p-3 rounded-md bg-paper border border-hairline">
              <dt className="text-[11px] font-bold uppercase tracking-wider text-ink-soft">1. Teks asli</dt>
              <dd className="mt-1 text-ink">{result.plain}</dd>
            </div>
            <div className="p-3 rounded-md bg-brick/5 border border-brick/20">
              <dt className="text-[11px] font-bold uppercase tracking-wider text-ink-soft">2. Hasil enkripsi (yang disimpan ke basis data)</dt>
              <dd className="mt-1 break-all font-mono text-xs text-rust-red">{result.encrypted}</dd>
            </div>
            <div className="p-3 rounded-md bg-leaf/5 border border-leaf/20">
              <dt className="text-[11px] font-bold uppercase tracking-wider text-ink-soft">3. Hasil dekripsi (yang ditampilkan ke pengguna)</dt>
              <dd className="mt-1 text-leaf">{result.decrypted}</dd>
            </div>
          </dl>
        )}
      </section>
    </div>
  );
};
