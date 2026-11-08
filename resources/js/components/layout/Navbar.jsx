import React, { useState } from 'react';
import { MenuIcon, XIcon, SearchIcon } from '../common/Icons';

export const Navbar = ({ currentPath = '/', onNavigate }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = [
    { label: 'Beranda', path: '/' },
    { label: 'Cari Jasa', path: '/jasa' },
    { label: 'Buku Alamat', path: '/alamat' },
    { label: 'Pesanan Aktif', path: '/pesanan/701' },
    { label: 'Cara Kerja', path: '/cara-kerja' },
  ];

  const handleNav = (path) => {
    setMobileMenuOpen(false);
    if (onNavigate) onNavigate(path);
  };

  return (
    <header className="sticky top-0 z-40 bg-surface border-b border-hairline">
      <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
        <div
          onClick={() => handleNav('/')}
          className="flex items-center gap-2.5 cursor-pointer select-none"
        >
          <div className="w-8 h-8 rounded-md bg-brick flex items-center justify-center text-white font-bold text-lg">
            S
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-lg tracking-tight text-ink">SKILLOKA</span>
              <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-amber-500 text-ink tracking-wider">
                DEMO
              </span>
            </div>
            <span className="text-[11px] text-ink-soft hidden sm:block leading-none">
              Direktori & Pemesanan Jasa Lokal
            </span>
          </div>
        </div>

        <nav className="hidden md:flex items-center gap-1">
          {navItems.map((item) => {
            const isActive = currentPath === item.path || (item.path !== '/' && currentPath.startsWith(item.path));
            return (
              <button
                key={item.path}
                type="button"
                onClick={() => handleNav(item.path)}
                className={`px-3 py-2 text-sm font-medium rounded-md transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-brick focus-visible:outline-offset-2 ${
                  isActive
                    ? 'text-brick font-bold bg-paper'
                    : 'text-ink-soft hover:text-ink hover:bg-paper'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="hidden sm:flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleNav('/jasa')}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-brick bg-paper hover:bg-hairline/60 border border-hairline rounded-md transition-colors"
          >
            <SearchIcon className="w-3.5 h-3.5" />
            <span>Pilih Kecamatan</span>
          </button>
        </div>

        <div className="flex md:hidden items-center">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Buka menu navigasi"
            className="p-2 text-ink rounded-md hover:bg-paper focus-visible:outline-2 focus-visible:outline-brick"
          >
            {mobileMenuOpen ? <XIcon className="w-6 h-6" /> : <MenuIcon className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="md:hidden border-t border-hairline bg-surface px-4 py-3 flex flex-col gap-1 shadow-sm">
          {navItems.map((item) => {
            const isActive = currentPath === item.path;
            return (
              <button
                key={item.path}
                type="button"
                onClick={() => handleNav(item.path)}
                className={`w-full text-left px-3 py-2.5 text-base rounded-md transition-colors font-medium min-h-[44px] flex items-center ${
                  isActive
                    ? 'text-brick font-bold bg-paper'
                    : 'text-ink hover:bg-paper'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <div className="pt-2 border-t border-hairline mt-1">
            <button
              type="button"
              onClick={() => handleNav('/jasa')}
              className="w-full text-center px-4 py-2.5 text-sm font-semibold text-white bg-brick rounded-md min-h-[44px]"
            >
              Cari Jasa di Sekitarmu
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
