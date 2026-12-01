import React from 'react';
import { LeafIcon } from '../common/Icons';

export const Footer = ({ onNavigate }) => {
  const go = (path) => () => onNavigate && onNavigate(path);
  const link = 'text-left text-white/75 hover:text-white transition-colors py-0.5';

  return (
    <footer className="mt-12 bg-forest-deep text-white/75 sm:rounded-b-2xl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col gap-8">
        <div className="flex flex-col md:flex-row justify-between items-start gap-8">
          <div className="flex flex-col gap-3 max-w-sm">
            <div className="flex items-center gap-2">
              <span className="w-9 h-9 rounded-full bg-forest flex items-center justify-center text-white">
                <LeafIcon className="w-5 h-5" />
              </span>
              <span className="font-bold text-lg text-white tracking-[-0.02em]">SKILLOKA</span>
            </div>
            <p className="text-sm leading-relaxed">Cari dan pesan jasa lokal di sekitar Anda, dengan rincian biaya yang jelas sebelum pekerjaan dimulai.</p>
          </div>

          <div className="flex flex-wrap gap-x-12 gap-y-6 text-sm">
            <div className="flex flex-col gap-1.5">
              <span className="font-semibold text-white text-xs mb-1">Jelajahi</span>
              <button type="button" onClick={go('/')} className={link}>
                Beranda
              </button>
              <button type="button" onClick={go('/jasa')} className={link}>
                Cari Jasa
              </button>
              <button type="button" onClick={go('/jasa?tampilan=peta')} className={link}>
                Lihat Jasa di Peta
              </button>
              <button type="button" onClick={go('/cara-kerja')} className={link}>
                Cara Kerja
              </button>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="font-semibold text-white text-xs mb-1">Akun</span>
              <button type="button" onClick={go('/akun')} className={link}>
                Akun Saya
              </button>
              <button type="button" onClick={go('/permintaan')} className={link}>
                Permintaan Saya
              </button>
              <button type="button" onClick={go('/pesanan')} className={link}>
                Pesanan Saya
              </button>
            </div>
          </div>
        </div>

        <p className="p-4 bg-white/5 rounded-xl border border-white/10 text-xs leading-relaxed">
          Pembayaran disepakati langsung dengan mitra; SKILLOKA belum memproses dana. Alamat lengkap dan nomor HP pelanggan baru dibuka kepada
          mitra setelah pesanan terbit.
        </p>

        <div className="pt-5 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <span>&copy; 2026 SKILLOKA</span>
          <span>
            Data peta{' '}
            <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="text-sage-bar font-semibold hover:underline">
              © OpenStreetMap contributors
            </a>
          </span>
        </div>
      </div>
    </footer>
  );
};
