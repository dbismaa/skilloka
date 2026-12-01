import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useRealtime } from '../../lib/realtime';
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
  LeafIcon,
  MenuIcon,
  XIcon,
  LogOutIcon,
} from '../common/Icons';

const formatNotifTime = (iso) => {
  if (!iso) return '';
  const diff = Math.max(0, Date.now() - new Date(iso).getTime());
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'Baru saja';
  if (min < 60) return `${min} menit lalu`;
  const hours = Math.floor(min / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} hari lalu`;
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', timeZone: 'Asia/Jakarta' }).format(new Date(iso));
};

export const Navbar = ({ currentPath = '/', onNavigate }) => {
  const { user, authModalOpen, authModalTab, closeAuthModal, openAuthModal, logout } = useAuth();
  const roles = user?.roles || [];
  const hasProviderRole = roles.includes('provider');
  const hasAdminRole = roles.includes('admin');

  const isMitraArea = currentPath.startsWith('/mitra');
  const isAdminArea = currentPath.startsWith('/admin');

  const [notifications, setNotifications] = useState([]);
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef(null);
  const [accountOpen, setAccountOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const accountRef = useRef(null);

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
    { label: 'Permintaan', path: '/mitra/permintaan-langsung', icon: ReceiptIcon },
    { label: 'Pesanan', path: '/mitra/pesanan', icon: ClipboardIcon },
    { label: 'Jadwal', path: '/mitra/jadwal', icon: CalendarIcon },
  ];

  const adminNavItems = [
    { label: 'Pusat Kendali', path: '/admin', icon: StoreIcon },
    { label: 'Katalog Jasa', path: '/jasa', icon: SearchIcon },
  ];

  const navItems = isAdminArea ? adminNavItems : isMitraArea ? providerNavItems : buyerNavItems;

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

  // Notifikasi baru datang seketika lewat SSE; polling hanya cadangan (jarang bila SSE aktif, berhenti saat tab tersembunyi)
  const live = useRealtime('notification', () => loadNotifs(), Boolean(user));

  useEffect(() => {
    loadNotifs();
    if (!user) return undefined;
    const tick = () => document.visibilityState === 'visible' && loadNotifs();
    const interval = setInterval(tick, live ? 120000 : 20000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [user?.id, live]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
      if (accountRef.current && !accountRef.current.contains(e.target)) {
        setAccountOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleNav = (path) => {
    setDrawerOpen(false);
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
    setNotifOpen(false);
    if (!notif.is_read) {
      setUnreadNotifCount((prev) => Math.max(0, prev - 1));
      setNotifications((prev) => prev.map((n) => (n.id === notif.id ? { ...n, is_read: true } : n)));
      markNotificationRead(notif.id).catch(() => {});
    }
    // Server menyertakan alamat halaman detail yang tepat (pesanan, penawaran, percakapan, ...)
    if (notif.link) handleNav(notif.link);
  };

  const accountMenu = [
    { label: 'Akun Saya', path: '/akun' },
    ...(hasAdminRole ? [{ label: 'Panel Admin', path: '/admin' }] : []),
    ...(hasProviderRole
      ? [
          { label: 'Kios Mitra', path: '/mitra' },
          { label: 'Profil & Verifikasi Mitra', path: '/mitra/profil' },
          { label: 'Layanan Saya', path: '/mitra/layanan' },
          { label: 'Portofolio', path: '/mitra/portofolio' },
          { label: 'Wilayah Layanan', path: '/mitra/wilayah-layanan' },
        ]
      : []),
    ...(!hasAdminRole
      ? [
          { label: 'Permintaan Saya', path: '/permintaan' },
          { label: 'Layanan Tersimpan', path: '/favorit' },
          { label: 'Buku Alamat', path: '/alamat' },
        ]
      : []),
  ];

  const handleLogout = async () => {
    setAccountOpen(false);
    await logout();
    handleNav('/');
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

  const getBadgeText = () => {
    if (isAdminArea) return 'ADMIN';
    if (isMitraArea) return 'KIOS MITRA';
    return '';
  };

  const getSubtitle = () => {
    if (isAdminArea) return 'Pusat Kendali & Moderasi Platform';
    if (isMitraArea) return 'Panel Pengelolaan Kios Jasa';
    return 'Direktori & Pemesanan Jasa Lokal';
  };

  const userInitial = user?.full_name ? user.full_name.charAt(0).toUpperCase() : 'U';

  return (
    <>
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-hairline sm:rounded-t-2xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => handleNav(isAdminArea ? '/admin' : isMitraArea ? '/mitra' : '/')}
            className="flex items-center gap-2.5 select-none text-left rounded-full"
            aria-label="SKILLOKA, ke halaman utama"
          >
            <span className="w-9 h-9 rounded-full bg-forest flex items-center justify-center text-white shrink-0">
              <LeafIcon className="w-5 h-5" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-lg tracking-[-0.02em] text-forest-dark">SKILLOKA</span>
                {getBadgeText() && (
                  <span className="text-[10px] uppercase font-semibold tracking-wider px-2 py-0.5 rounded-full bg-sage-pastel text-forest">
                    {getBadgeText()}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-sage-muted hidden sm:block leading-none mt-0.5">
                {getSubtitle()}
              </p>
            </div>
          </button>

          <nav className="hidden lg:flex items-center gap-1" aria-label="Navigasi utama">
            {navItems.map((item) => {
              const active = isItemActive(item.path);
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => handleNav(item.path)}
                  aria-current={active ? 'page' : undefined}
                  className={`px-3.5 py-2 text-sm rounded-full transition-colors duration-150 ${
                    active ? 'text-forest font-semibold bg-sage-pastel' : 'text-sage-muted font-medium hover:text-forest-dark hover:bg-sage-pastel/60'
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
                className="relative w-10 h-10 flex items-center justify-center text-sage-muted hover:text-forest-dark hover:bg-sage-pastel rounded-full border border-sage-pastel transition-colors"
                aria-label={unreadNotifCount > 0 ? `Pemberitahuan, ${unreadNotifCount} belum dibaca` : 'Pemberitahuan'}
                aria-expanded={notifOpen}
              >
                <BellIcon className="w-4 h-4" />
                {unreadNotifCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 bg-forest text-white text-[9px] font-bold rounded-full flex items-center justify-center tabular-nums">
                    {unreadNotifCount > 9 ? '9+' : unreadNotifCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute -right-24 sm:right-0 mt-2 w-[min(22rem,calc(100vw-1.5rem))] bg-white border border-hairline rounded-xl shadow-floating overflow-hidden z-50 animate-modal-in">
                  <div className="p-3 border-b border-hairline bg-cream/60 flex items-center justify-between">
                    <span className="text-xs font-semibold text-forest-dark">Pemberitahuan</span>
                    {unreadNotifCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        className="text-[11px] text-forest hover:underline font-medium"
                      >
                        Tandai Semua Dibaca
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-hairline">
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-xs text-sage-muted">
                        Belum ada pemberitahuan.
                      </div>
                    ) : (
                      notifications.map((notif) => (
                        <button
                          type="button"
                          key={notif.id}
                          onClick={() => handleNotifClick(notif)}
                          className={`w-full p-3 text-left transition-colors ${
                            notif.is_read ? 'bg-white hover:bg-cream/50 opacity-75' : 'bg-cream/70 hover:bg-cream'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-forest-dark truncate">
                              {notif.title}
                            </span>
                            {!notif.is_read && (
                              <span className="w-2 h-2 rounded-full bg-forest shrink-0" />
                            )}
                          </div>
                          <p className="text-xs text-sage-muted mt-0.5 line-clamp-2">
                            {notif.message}
                          </p>
                          <span className="text-[11px] text-sage-muted mt-1 block tabular-nums">{formatNotifTime(notif.created_at)}</span>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
            )}

            {user ? (
              <div className="relative" ref={accountRef}>
                <button
                  type="button"
                  onClick={() => setAccountOpen(!accountOpen)}
                  aria-haspopup="menu"
                  aria-expanded={accountOpen}
                  aria-label="Menu akun"
                  className="inline-flex items-center gap-2 pl-1.5 pr-1.5 sm:pr-3 min-h-[40px] bg-white hover:bg-sage-pastel border border-sage-pastel rounded-full transition-colors text-left"
                >
                  {user.photo_path ? (
                    <img src={user.photo_path} alt="" className="w-7 h-7 rounded-full object-cover shrink-0" />
                  ) : (
                    <div className="w-7 h-7 rounded-full bg-forest text-white font-bold text-xs flex items-center justify-center shrink-0">
                      {userInitial}
                    </div>
                  )}
                  <div className="hidden sm:flex flex-col">
                    <span className="text-xs font-bold text-forest-dark leading-none truncate max-w-[110px]">
                      {user.full_name}
                    </span>
                    <span className="text-[10px] text-sage-muted leading-none mt-0.5">
                      {hasAdminRole ? 'Admin' : hasProviderRole ? 'Mitra' : 'Pelanggan'}
                    </span>
                  </div>
                </button>

                {accountOpen && (
                  <div role="menu" className="absolute right-0 mt-2 w-60 bg-white border border-hairline rounded-xl shadow-floating overflow-hidden z-50 py-1.5 animate-modal-in">
                    <div className="px-3.5 py-2 border-b border-hairline">
                      <span className="text-xs font-semibold text-forest-dark block truncate">{user.full_name}</span>
                      <span className="text-[11px] text-sage-muted block truncate">{user.email || user.phone}</span>
                    </div>
                    {accountMenu.map((item) => (
                      <button
                        key={item.path}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setAccountOpen(false);
                          handleNav(item.path);
                        }}
                        className="w-full text-left px-3.5 py-2 text-sm text-forest-dark hover:bg-cream transition-colors"
                      >
                        {item.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleLogout}
                      className="w-full text-left px-3.5 py-2 text-sm font-medium text-rust-red hover:bg-cream border-t border-hairline transition-colors"
                    >
                      Keluar
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => openAuthModal('login')}
                className="inline-flex items-center gap-1.5 px-4 min-h-[40px] text-sm font-bold text-white bg-forest hover:bg-forest-hover rounded-full transition-colors"
              >
                Masuk / Daftar
              </button>
            )}

            {!user ? null : isAdminArea ? (
              <button
                type="button"
                onClick={() => handleNav('/')}
                className="hidden lg:inline-flex items-center gap-1.5 px-4 min-h-[40px] text-xs font-semibold text-forest-dark bg-white hover:bg-sage-pastel border border-sage-pastel rounded-full transition-colors"
              >
                <span>Keluar Panel Admin</span>
              </button>
            ) : isMitraArea ? (
              <button
                type="button"
                onClick={() => handleNav('/')}
                className="hidden lg:inline-flex items-center gap-1.5 px-4 min-h-[40px] text-xs font-semibold text-forest-dark bg-white hover:bg-sage-pastel border border-sage-pastel rounded-full transition-colors"
              >
                <span>Tampilan Pelanggan</span>
              </button>
            ) : hasProviderRole ? (
              <button
                type="button"
                onClick={() => handleNav('/mitra')}
                className="hidden lg:inline-flex items-center gap-1.5 px-4 min-h-[40px] text-xs font-semibold text-forest bg-white hover:bg-sage-pastel border border-sage-pastel rounded-full transition-colors"
              >
                <span>Masuk Kios Mitra</span>
              </button>
            ) : hasAdminRole ? (
              <button
                type="button"
                onClick={() => handleNav('/admin')}
                className="hidden lg:inline-flex items-center gap-1.5 px-4 min-h-[40px] text-xs font-semibold text-forest bg-white hover:bg-sage-pastel border border-sage-pastel rounded-full transition-colors"
              >
                <span>Panel Admin</span>
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden w-10 h-10 flex items-center justify-center rounded-full border border-sage-pastel text-forest-dark hover:bg-sage-pastel transition-colors"
              aria-label="Buka menu"
              aria-expanded={drawerOpen}
            >
              <MenuIcon className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu navigasi">
          <div className="fixed inset-0 bg-forest-dark/55 backdrop-blur-[2px] animate-backdrop-in" onClick={() => setDrawerOpen(false)} />
          <div className="absolute right-0 top-0 h-full w-[min(20rem,88vw)] bg-cream shadow-floating flex flex-col rounded-l-2xl overflow-hidden animate-drawer-in">
            <div className="flex items-center justify-between px-5 h-16 border-b border-hairline bg-white">
              <span className="font-semibold text-forest-dark tracking-[-0.01em]">Menu</span>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="w-10 h-10 flex items-center justify-center rounded-full text-sage-muted hover:bg-sage-pastel"
                aria-label="Tutup menu"
              >
                <XIcon className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-1">
              {navItems.map((item) => {
                const active = isItemActive(item.path);
                const IconComponent = item.icon;
                return (
                  <button
                    key={item.path}
                    type="button"
                    onClick={() => handleNav(item.path)}
                    aria-current={active ? 'page' : undefined}
                    className={`w-full flex items-center gap-3 px-4 min-h-[48px] rounded-2xl text-sm text-left transition-colors ${
                      active ? 'bg-forest text-white font-bold' : 'text-forest-dark font-medium hover:bg-sage-pastel'
                    }`}
                  >
                    <IconComponent className="w-5 h-5 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}

              {user && (
                <>
                  <span className="mt-4 mb-1 px-4 text-[11px] font-bold uppercase tracking-wider text-sage-muted">Akun</span>
                  {accountMenu.map((item) => (
                    <button
                      key={item.path}
                      type="button"
                      onClick={() => handleNav(item.path)}
                      className="w-full text-left px-4 min-h-[44px] rounded-2xl text-sm text-forest-dark hover:bg-sage-pastel transition-colors"
                    >
                      {item.label}
                    </button>
                  ))}
                  {(isMitraArea || isAdminArea) && (
                    <button
                      type="button"
                      onClick={() => handleNav('/')}
                      className="w-full text-left px-4 min-h-[44px] rounded-2xl text-sm text-forest-dark hover:bg-sage-pastel transition-colors"
                    >
                      Tampilan Pelanggan
                    </button>
                  )}
                </>
              )}
            </div>

            <div className="p-4 border-t border-sage-pastel bg-white">
              {user ? (
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    handleLogout();
                  }}
                  className="w-full flex items-center justify-center gap-2 min-h-[44px] rounded-full border border-sage-bar text-sm font-semibold text-rust-red hover:bg-sage-pastel transition-colors"
                >
                  <LogOutIcon className="w-4 h-4" />
                  Keluar
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    openAuthModal('login');
                  }}
                  className="w-full min-h-[44px] rounded-full bg-forest hover:bg-forest-hover text-sm font-bold text-white transition-colors"
                >
                  Masuk / Daftar
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <AuthModal
        isOpen={authModalOpen}
        initialTab={authModalTab}
        onClose={closeAuthModal}
        onNavigate={handleNav}
      />
    </>
  );
};
