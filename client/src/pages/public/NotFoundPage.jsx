import React from 'react';
import { Button } from '../../components/common/Button';
import { SearchIcon } from '../../components/common/Icons';

export const NotFoundPage = ({ onNavigate }) => (
  <div className="max-w-md mx-auto text-center py-16 flex flex-col items-center gap-4">
    <span className="text-5xl font-bold text-brick tabular-nums">404</span>
    <h1 className="text-xl font-bold text-ink">Halaman tidak ditemukan</h1>
    <p className="text-sm text-ink-soft leading-relaxed">
      Alamat yang Anda buka tidak ada atau sudah dipindahkan. Periksa kembali tautannya, atau lanjutkan dari salah satu halaman berikut.
    </p>
    <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
      <Button variant="primary" onClick={() => onNavigate && onNavigate('/jasa')}>
        <SearchIcon className="w-4 h-4" />
        <span>Cari Jasa</span>
      </Button>
      <Button variant="secondary" onClick={() => onNavigate && onNavigate('/')}>
        Ke Beranda
      </Button>
    </div>
  </div>
);
