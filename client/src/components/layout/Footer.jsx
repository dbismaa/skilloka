import React from 'react';

export const Footer = ({ onNavigate }) => {
  return (
    <footer className="mt-16 bg-surface border-t border-hairline py-10 text-ink-soft">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-8">
        <div className="flex flex-col md:flex-row justify-between items-start gap-6">
          <div className="flex flex-col gap-2 max-w-sm">
            <div className="flex items-center gap-2">
              <span className="font-bold text-lg text-ink">SKILLOKA</span>
            </div>
            <p className="text-xs leading-relaxed text-ink-soft">
              Direktori & pemesanan jasa lokal terstruktur berbasis keahlian dan kecamatan di Indonesia.
            </p>
          </div>

          <div className="flex flex-wrap gap-8 text-xs">
            <div className="flex flex-col gap-2">
              <span className="font-bold text-ink uppercase tracking-wider text-[11px]">Navigasi</span>
              <button
                type="button"
                onClick={() => onNavigate && onNavigate('/')}
                className="text-left hover:text-brick transition-colors"
              >
                Beranda
              </button>
              <button
                type="button"
                onClick={() => onNavigate && onNavigate('/jasa')}
                className="text-left hover:text-brick transition-colors"
              >
                Cari Jasa
              </button>
              <button
                type="button"
                onClick={() => onNavigate && onNavigate('/cara-kerja')}
                className="text-left hover:text-brick transition-colors"
              >
                Cara Kerja
              </button>
            </div>

            <div className="flex flex-col gap-2">
              <span className="font-bold text-ink uppercase tracking-wider text-[11px]">Akun</span>
              <button
                type="button"
                onClick={() => onNavigate && onNavigate('/akun')}
                className="text-left hover:text-brick transition-colors"
              >
                Akun Saya
              </button>
              <button
                type="button"
                onClick={() => onNavigate && onNavigate('/jasa?tampilan=peta')}
                className="text-left hover:text-brick transition-colors"
              >
                Lihat Jasa di Peta
              </button>
            </div>
          </div>
        </div>

        <div className="p-3.5 bg-paper rounded-md border border-hairline text-xs flex flex-col gap-1.5">
          <span className="font-semibold text-ink">Pemberitahuan Transaksi & Privasi:</span>
          <p className="text-ink-soft leading-relaxed">
            Pembayaran disepakati langsung dengan mitra; SKILLOKA belum memproses dana. Alamat rumah pelanggan dan pangkalan mitra panggilan dilindungi demi privasi.
          </p>
        </div>

        <div className="pt-4 border-t border-hairline flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-ink-soft">
          <span>&copy; 2026 SKILLOKA. Hak cipta dilindungi.</span>
          <div className="flex items-center gap-2">
            <span>Data peta </span>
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
