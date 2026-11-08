import React from 'react';
import { 
  HomeIcon, 
  SearchIcon, 
  MapPinIcon, 
  ReceiptIcon, 
  InfoIcon, 
  StoreIcon, 
  ChatIcon, 
  ClipboardIcon, 
  CalendarIcon 
} from '../common/Icons';

export const Navbar = ({ currentPath = '/', onNavigate }) => {
  const isMitraArea = currentPath.startsWith('/mitra');
  const isAdminArea = currentPath.startsWith('/admin');

  const buyerNavItems = [
    { label: 'Beranda', path: '/', icon: HomeIcon },
    { label: 'Cari Jasa', path: '/jasa', icon: SearchIcon },
    { label: 'Buku Alamat', path: '/alamat', icon: MapPinIcon },
    { label: 'Pesanan', path: '/pesanan', icon: ReceiptIcon },
    { label: 'Cara Kerja', path: '/cara-kerja', icon: InfoIcon },
  ];

  const providerNavItems = [
    { label: 'Ringkasan', path: '/mitra', icon: StoreIcon },
    { label: 'Antrean Tanya', path: '/mitra/permintaan-langsung', icon: ChatIcon },
    { label: 'Pesanan Kerja', path: '/mitra/pesanan', icon: ClipboardIcon },
    { label: 'Jadwal & Cuti', path: '/mitra/jadwal', icon: CalendarIcon },
    { label: 'Wilayah Layanan', path: '/mitra/wilayah-layanan', icon: MapPinIcon },
  ];

  const adminNavItems = [
    { label: 'Pusat Kendali', path: '/admin', icon: StoreIcon },
    { label: 'Katalog Jasa', path: '/jasa', icon: SearchIcon },
    { label: 'Kios Mitra', path: '/mitra', icon: ClipboardIcon },
  ];

  const navItems = isAdminArea ? adminNavItems : isMitraArea ? providerNavItems : buyerNavItems;

  const handleNav = (path) => {
    if (onNavigate) {
      onNavigate(path);
    } else {
      window.location.href = path;
    }
  };

  const isItemActive = (path) => {
    if (path === '/') return currentPath === '/';
    if (path === '/mitra') return currentPath === '/mitra' || currentPath === '/mitra/ringkasan';
    if (path === '/pesanan') return currentPath === '/pesanan' || currentPath.startsWith('/pesanan/');
    if (path === '/admin') return currentPath.startsWith('/admin');
    return currentPath === path || currentPath.startsWith(path + '/');
  };

  const getInitial = () => {
    if (isAdminArea) return 'A';
    if (isMitraArea) return 'M';
    return 'S';
  };

  const getBadgeText = () => {
    if (isAdminArea) return 'ADMIN';
    if (isMitraArea) return 'KIOS MITRA';
    return 'DEMO';
  };

  const getSubtitle = () => {
    if (isAdminArea) return 'Pusat Kendali & Moderasi Platform';
    if (isMitraArea) return 'Panel Pengelolaan Jasa & SPK';
    return 'Direktori & Pemesanan Jasa Lokal';
  };

  return (
    <>
      <header className="sticky top-0 z-40 bg-surface border-b border-hairline">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
          <div
            onClick={() => handleNav(isAdminArea ? '/admin' : isMitraArea ? '/mitra' : '/')}
            className="flex items-center gap-3 cursor-pointer select-none"
          >
            <div className={`w-8 h-8 rounded-md flex items-center justify-center text-white font-bold text-lg ${isAdminArea || isMitraArea ? 'bg-ink' : 'bg-brick'}`}>
              {getInitial()}
            </div>
            <div className="flex flex-col">
              <div className="flex items-center gap-2">
                <span className="font-bold text-lg tracking-tight text-ink">SKILLOKA</span>
                <span className={`px-1.5 py-0.2 rounded text-[10px] font-bold tracking-wider ${isAdminArea || isMitraArea ? 'bg-ink text-white' : 'bg-amber-500 text-ink'}`}>
                  {getBadgeText()}
                </span>
              </div>
              <span className="text-[11px] text-ink-soft hidden sm:block leading-none">
                {getSubtitle()}
              </span>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-1.5">
            {navItems.map((item) => {
              const active = isItemActive(item.path);
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => handleNav(item.path)}
                  className={`px-3.5 py-2 text-sm font-medium rounded-md transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-brick focus-visible:outline-offset-2 ${
                    active
                      ? 'text-brick font-bold bg-paper'
                      : 'text-ink-soft hover:text-ink hover:bg-paper'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            {isAdminArea ? (
              <button
                type="button"
                onClick={() => handleNav('/')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-ink bg-paper hover:bg-hairline/60 border border-hairline rounded-md transition-colors"
              >
                <span>Keluar Panel Admin</span>
              </button>
            ) : isMitraArea ? (
              <>
                <button
                  type="button"
                  onClick={() => handleNav('/')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-ink bg-paper hover:bg-hairline/60 border border-hairline rounded-md transition-colors"
                >
                  <span>Beralih ke Pelanggan</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleNav('/admin')}
                  className="hidden sm:inline-flex px-2 py-1.5 text-xs text-ink-soft hover:text-ink hover:bg-paper rounded transition-colors"
                >
                  Admin
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => handleNav('/mitra')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-brick bg-paper hover:bg-hairline/60 border border-hairline rounded-md transition-colors"
                >
                  <span>Masuk Kios Mitra</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleNav('/admin')}
                  className="hidden sm:inline-flex px-2 py-1.5 text-xs text-ink-soft hover:text-ink hover:bg-paper rounded transition-colors"
                >
                  Admin
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <nav className="fixed bottom-0 inset-x-0 z-40 bg-surface/98 backdrop-blur border-t border-hairline py-1.5 px-2 flex md:hidden items-center justify-around shadow-lg">
        {navItems.map((item) => {
          const active = isItemActive(item.path);
          const IconComponent = item.icon;
          return (
            <button
              key={item.path}
              type="button"
              onClick={() => handleNav(item.path)}
              className={`flex-1 min-w-[56px] py-1 flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
                active ? 'text-brick font-bold' : 'text-ink-soft hover:text-ink'
              }`}
            >
              <IconComponent className={`w-5 h-5 ${active ? 'text-brick' : 'text-ink-soft'}`} />
              <span className="truncate max-w-[68px] leading-tight text-center">{item.label}</span>
              {active && <span className="w-1 h-1 rounded-full bg-brick mt-0.5" />}
            </button>
          );
        })}
      </nav>
    </>
  );
};
