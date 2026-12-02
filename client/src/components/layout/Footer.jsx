import React from 'react';

export const Footer = ({ onNavigate }) => {
  const go = (e, path) => {
    if (!onNavigate) return;
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <footer className="mt-16 bg-surface border-t border-hairline py-10 text-ink-soft pb-24 md:pb-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-8">
        <div className="flex flex-col md:flex-row justify-between items-start gap-8">
          <div className="flex flex-col gap-2 max-w-sm">
            <span className="font-bold text-lg text-ink tracking-tight">SKILLOKA</span>
            <p className="text-sm leading-relaxed text-ink-soft">
              Direktori & pemesanan jasa lokal berbasis keahlian dan kecamatan di Kota Bogor.
            </p>
          </div>

          <div className="flex flex-wrap gap-10 text-sm">
            <div className="flex flex-col gap-2">
              <span className="font-semibold text-ink text-xs">Navigasi</span>
              <a
                href="/"
                onClick={(e) => go(e, '/')}
                className="text-ink-soft hover:text-brick transition-colors"
              >
                Beranda
              </a>
              <a
                href="/jasa"
                onClick={(e) => go(e, '/jasa')}
                className="text-ink-soft hover:text-brick transition-colors"
              >
                Cari Jasa
              </a>
              <a
                href="/cara-kerja"
                onClick={(e) => go(e, '/cara-kerja')}
                className="text-ink-soft hover:text-brick transition-colors"
              >
                Cara Kerja
              </a>
            </div>

            <div className="flex flex-col gap-2">
              <span className="font-semibold text-ink text-xs">Wilayah Layanan</span>
              <span className="text-ink-soft">Kota Bogor (6 Kecamatan)</span>
              <span className="text-ink-soft">Bogor Tengah, Timur, Selatan</span>
              <span className="text-ink-soft">Bogor Utara, Barat, Tanah Sareal</span>
            </div>
          </div>
        </div>

        <div className="p-4 bg-paper rounded-lg border border-hairline text-xs flex flex-col gap-1">
          <span className="font-semibold text-ink">Transparansi Transaksi & Privasi</span>
          <p className="text-ink-soft leading-relaxed">
            Pembayaran disepakati langsung dengan mitra setelah pekerjaan selesai; SKILLOKA belum memproses dana. Alamat rumah pelanggan dan lokasi pangkalan mitra dilindungi sebelum kesepakatan dikonfirmasi.
          </p>
        </div>

        <div className="pt-4 border-t border-hairline flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-ink-soft">
          <span>&copy; 2026 SKILLOKA.</span>
          <div className="flex items-center gap-1.5">
            <span>Data peta</span>
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noreferrer"
              className="text-brick font-semibold hover:underline"
            >
              © OpenStreetMap contributors
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
};
