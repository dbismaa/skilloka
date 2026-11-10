import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../context/AuthContext';
import { AuthModal } from '../auth/AuthModal';
import {
  fetchNotifications,
  markNotificationRead,
  markAllNotificationsRead,
} from '../../api/chat';
import { 
  HomeIcon, 
  SearchIcon, 
  MapPinIcon, 
  ReceiptIcon, 
  InfoIcon, 
  StoreIcon, 
  ChatIcon, 
  ClipboardIcon, 
  CalendarIcon,
  BellIcon,
  CheckIcon,
  ShieldCheckIcon,
} from '../common/Icons';

export const Navbar = ({ currentPath = '/', onNavigate }) => {
  const { user, authModalOpen, authModalTab, closeAuthModal, openAuthModal } = useAuth();

  const isMitraArea = currentPath.startsWith('/mitra');
  const isAdminArea = currentPath.startsWith('/admin');

  const [notifications, setNotifications] = useState([]);
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef(null);

  const buyerNavItems = [
    { label: 'Beranda', path: '/', icon: HomeIcon },
    { label: 'Cari Jasa', path: '/jasa', icon: SearchIcon },
    { label: 'Pesan', path: '/pesan', icon: ChatIcon },
    { label: 'Pesanan', path: '/pesanan', icon: ReceiptIcon },
    { label: 'Alamat', path: '/alamat', icon: MapPinIcon },
  ];

  const providerNavItems = [
    { label: 'Ringkasan', path: '/mitra', icon: StoreIcon },
    { label: 'Pesan', path: '/mitra/pesan', icon: ChatIcon },
    { label: 'Pertanyaan', path: '/mitra/permintaan-langsung', icon: ChatIcon },
    { label: 'Pesanan', path: '/mitra/pesanan', icon: ClipboardIcon },
    { label: 'Jadwal', path: '/mitra/jadwal', icon: CalendarIcon },
  ];

  const adminNavItems = [
    { label: 'Pusat Kendali', path: '/admin', icon: StoreIcon },
    { label: 'Katalog Jasa', path: '/jasa', icon: SearchIcon },
  ];

  // Halaman bukti enkripsi data (UTS) tersedia untuk semua pengguna yang sudah login
  const securityItem = { label: 'Keamanan', path: '/keamanan', icon: ShieldCheckIcon };

  const baseNavItems = isAdminArea ? adminNavItems : isMitraArea ? providerNavItems : buyerNavItems;
  const navItems = user ? [...baseNavItems, securityItem] : baseNavItems;

  const loadNotifs = async () => {
    if (!user) {
      setNotifications([]);
      setUnreadNotifCount(0);
      return;
    }
    try {
      const res = await fetchNotifications();
      if (res && res.data) {
        setNotifications(res.data);
        setUnreadNotifCount(res.unread_count || 0);
      }
    } catch (e) {
    }
  };

  useEffect(() => {
    loadNotifs();
    if (!user) return undefined;
    const interval = setInterval(loadNotifs, 10000);
    return () => clearInterval(interval);
  }, [user?.id]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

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
    if (path === '/pesan') return currentPath === '/pesan' || currentPath.startsWith('/pesan/');
    if (path === '/mitra/pesan') return currentPath === '/mitra/pesan' || currentPath.startsWith('/mitra/pesan/');
    if (path === '/admin') return currentPath.startsWith('/admin');
    return currentPath === path || currentPath.startsWith(path + '/');
  };

  const handleNotifClick = async (notif) => {
    try {
      await markNotificationRead(notif.id);
    } catch (e) {
      // tetap lanjutkan navigasi walau gagal menandai dibaca
    }
    setUnreadNotifCount((prev) => Math.max(0, prev - 1));
    setNotifications((prev) =>
      prev.map((n) => (n.id === notif.id ? { ...n, is_read: true } : n))
    );
    setNotifOpen(false);

    if (notif.related_type === 'conversation') {
      handleNav(isMitraArea ? `/mitra/pesan` : `/pesan`);
    } else if (notif.related_type === 'booking') {
      handleNav(isMitraArea ? `/mitra/pesanan` : `/pesanan`);
    } else if (notif.related_type === 'inquiry') {
      handleNav(isMitraArea ? `/mitra/permintaan-langsung` : `/pesanan`);
    } else {
      handleNav(isMitraArea ? `/mitra` : `/`);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await markAllNotificationsRead();
    } catch (e) {
      return;
    }
    setUnreadNotifCount(0);
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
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
    if (isMitraArea) return 'Panel Pengelolaan Kios Jasa';
    return 'Direktori & Pemesanan Jasa Lokal';
  };

  const userInitial = user?.full_name ? user.full_name.charAt(0).toUpperCase() : 'U';

  return (
    <>
      <header className="sticky top-0 z-40 bg-surface border-b border-hairline">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div
            onClick={() => handleNav(isAdminArea ? '/admin' : isMitraArea ? '/mitra' : '/')}
            className="flex items-center gap-3 cursor-pointer select-none"
          >
            <div className="w-10 h-10 rounded-lg bg-brick flex items-center justify-center text-white font-black text-lg tracking-wider shadow-sm">
              {getInitial()}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-lg tracking-tight text-ink font-serif">
                  SKILLOKA
                </span>
                <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-hairline text-ink-soft border border-hairline">
                  {getBadgeText()}
                </span>
              </div>
              <p className="text-[11px] text-ink-soft hidden sm:block leading-none mt-0.5">
                {getSubtitle()}
              </p>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-1">
            {navItems.map((item) => {
              const active = isItemActive(item.path);
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => handleNav(item.path)}
                  className={`px-3 py-2 text-sm font-medium rounded-md transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-brick focus-visible:outline-offset-2 ${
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
            {user && (
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => setNotifOpen(!notifOpen)}
                className="relative p-2 text-ink-soft hover:text-ink hover:bg-paper rounded-md border border-hairline transition-colors"
                title="Pemberitahuan"
              >
                <BellIcon className="w-4 h-4" />
                {unreadNotifCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 bg-brick text-white text-[9px] font-bold rounded-full flex items-center justify-center tabular-nums">
                    {unreadNotifCount > 9 ? '9+' : unreadNotifCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-surface border border-hairline rounded-lg shadow-xl overflow-hidden z-50 animate-fade-in">
                  <div className="p-3 border-b border-hairline bg-paper/60 flex items-center justify-between">
                    <span className="text-xs font-bold text-ink">Pemberitahuan</span>
                    {unreadNotifCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        className="text-[11px] text-brick hover:underline font-semibold"
                      >
                        Tandai Semua Dibaca
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-hairline">
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-xs text-ink-soft">
                        Tidak ada pemberitahuan baru.
                      </div>
                    ) : (
                      notifications.map((notif) => (
                        <div
                          key={notif.id}
                          onClick={() => handleNotifClick(notif)}
                          className={`p-3 text-left cursor-pointer transition-colors ${
                            notif.is_read ? 'bg-surface hover:bg-paper/40 opacity-70' : 'bg-paper/70 hover:bg-paper'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-ink truncate">
                              {notif.title}
                            </span>
                            {!notif.is_read && (
                              <span className="w-2 h-2 rounded-full bg-brick shrink-0" />
                            )}
                          </div>
                          <p className="text-xs text-ink-soft mt-0.5 line-clamp-2">
                            {notif.message}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
            )}

            {user ? (
              <button
                type="button"
                onClick={() => openAuthModal('demo')}
                className="inline-flex items-center gap-2 px-2.5 py-1.5 bg-paper hover:bg-hairline/60 border border-hairline rounded-md transition-colors text-left"
                title="Ganti akun atau keluar"
              >
                <div className="w-6 h-6 rounded bg-ink text-white font-bold text-xs flex items-center justify-center shrink-0">
                  {userInitial}
                </div>
                <div className="hidden sm:flex flex-col">
                  <span className="text-xs font-bold text-ink leading-none truncate max-w-[110px]">
                    {user.full_name}
                  </span>
                  <span className="text-[10px] text-ink-soft leading-none mt-0.5">
                    {user.primary_role === 'provider' ? 'Mitra' : user.primary_role === 'admin' ? 'Admin' : 'Pelanggan'} • Akun
                  </span>
                </div>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => openAuthModal('demo')}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-brick hover:bg-brick-dk rounded-md transition-colors"
              >
                Masuk / Daftar
              </button>
            )}

            {!user ? null : isAdminArea ? (
              <button
                type="button"
                onClick={() => handleNav('/')}
                className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-ink bg-paper hover:bg-hairline/60 border border-hairline rounded-md transition-colors"
              >
                <span>Keluar Panel Admin</span>
              </button>
            ) : isMitraArea ? (
              <button
                type="button"
                onClick={() => handleNav('/')}
                className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-ink bg-paper hover:bg-hairline/60 border border-hairline rounded-md transition-colors"
              >
                <span>Beralih ke Pelanggan</span>
              </button>
            ) : user.primary_role === 'provider' ? (
              <button
                type="button"
                onClick={() => handleNav('/mitra')}
                className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-brick bg-paper hover:bg-hairline/60 border border-hairline rounded-md transition-colors"
              >
                <span>Masuk Kios Mitra</span>
              </button>
            ) : user.primary_role === 'admin' ? (
              <button
                type="button"
                onClick={() => handleNav('/admin')}
                className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-brick bg-paper hover:bg-hairline/60 border border-hairline rounded-md transition-colors"
              >
                <span>Panel Admin</span>
              </button>
            ) : null}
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

      <AuthModal
        isOpen={authModalOpen}
        initialTab={authModalTab}
        onClose={closeAuthModal}
        onNavigate={handleNav}
      />
    </>
  );
};
