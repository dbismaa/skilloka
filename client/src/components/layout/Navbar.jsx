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
  StoreIcon,
  ChatIcon,
  ClipboardIcon,
  CalendarIcon,
  BellIcon,
} from '../common/Icons';

export const Navbar = ({ currentPath = '/', onNavigate }) => {
  const { user, authModalOpen, authModalTab, closeAuthModal, openAuthModal } = useAuth();

  const isMitraArea = currentPath.startsWith('/mitra');
  const isAdminArea = currentPath.startsWith('/admin');

  const [notifications, setNotifications] = useState([]);
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);
  const notifTriggerRef = useRef(null);
  const notifPopoverRef = useRef(null);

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

  const baseNavItems = isAdminArea ? adminNavItems : isMitraArea ? providerNavItems : buyerNavItems;
  const navItems = baseNavItems;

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
    } catch {
      // Abaikan gangguan polling sesaat
    }
  };

  useEffect(() => {
    loadNotifs();
    if (!user) return undefined;
    const interval = setInterval(loadNotifs, 10000);
    return () => clearInterval(interval);
  }, [user?.id]);

  // Posisikan popover notifikasi relatif ke tombol pemicu pada browser tanpa anchor positioning
  useEffect(() => {
    const pop = notifPopoverRef.current;
    const trigger = notifTriggerRef.current;
    if (!pop || !trigger) return undefined;

    const handleToggle = (e) => {
      if (e.newState !== 'open') return;
      const rect = trigger.getBoundingClientRect();
      const top = Math.round(rect.bottom + 8);
      const right = Math.max(12, Math.round(window.innerWidth - rect.right));
      pop.style.top = `${top}px`;
      pop.style.right = `${right}px`;
      pop.style.left = 'auto';
      pop.style.bottom = 'auto';
      pop.style.margin = '0';
    };

    pop.addEventListener('toggle', handleToggle);
    return () => pop.removeEventListener('toggle', handleToggle);
  }, [user?.id]);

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

  const closeNotifPopover = () => {
    const pop = notifPopoverRef.current;
    if (pop && pop.matches(':popover-open') && typeof pop.hidePopover === 'function') {
      pop.hidePopover();
    }
  };

  const handleNotifClick = async (notif) => {
    try {
      await markNotificationRead(notif.id);
    } catch {
      // Tetap navigasi meski gagal menandai dibaca
    }
    setUnreadNotifCount((prev) => Math.max(0, prev - 1));
    setNotifications((prev) => prev.map((n) => (n.id === notif.id ? { ...n, is_read: true } : n)));
    closeNotifPopover();

    if (notif.related_type === 'conversation') {
      handleNav(isMitraArea ? '/mitra/pesan' : '/pesan');
    } else if (notif.related_type === 'booking') {
      handleNav(isMitraArea ? '/mitra/pesanan' : '/pesanan');
    } else if (notif.related_type === 'inquiry') {
      handleNav(isMitraArea ? '/mitra/permintaan-langsung' : '/pesanan');
    } else {
      handleNav(isMitraArea ? '/mitra' : '/');
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await markAllNotificationsRead();
    } catch {
      return;
    }
    setUnreadNotifCount(0);
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
  };

  const homePath = isAdminArea ? '/admin' : isMitraArea ? '/mitra' : '/';
  const areaBadge = isAdminArea ? 'Admin' : isMitraArea ? 'Kios Mitra' : 'Kota Bogor';
  const subtitle = isAdminArea
    ? 'Pusat Kendali Platform'
    : isMitraArea
    ? 'Panel Pengelolaan Kios'
    : 'Direktori Jasa Lokal';
  const userInitial = user?.full_name ? user.full_name.charAt(0).toUpperCase() : 'U';

  return (
    <>
      <header className="sticky top-0 z-40 bg-surface/95 backdrop-blur border-b border-hairline">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <a
            href={homePath}
            onClick={(e) => {
              if (!onNavigate || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
              e.preventDefault();
              handleNav(homePath);
            }}
            className="flex items-center gap-3 rounded-lg py-1 pr-2 hover:opacity-90 transition-opacity"
          >
            <span className="w-9 h-9 rounded-lg bg-brick flex items-center justify-center text-white font-bold text-base shrink-0">
              {isAdminArea ? 'A' : isMitraArea ? 'M' : 'S'}
            </span>
            <span className="flex flex-col">
              <span className="flex items-center gap-2">
                <span className="font-bold text-base sm:text-lg tracking-tight text-ink">SKILLOKA</span>
                <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-paper text-ink-soft border border-hairline">
                  {areaBadge}
                </span>
              </span>
              <span className="text-[11px] text-ink-soft hidden sm:block leading-none mt-0.5">
                {subtitle}
              </span>
            </span>
          </a>

          <nav aria-label="Navigasi utama" className="hidden md:flex items-center gap-1">
            {navItems.map((item) => {
              const active = isItemActive(item.path);
              return (
                <a
                  key={item.path}
                  href={item.path}
                  aria-current={active ? 'page' : undefined}
                  onClick={(e) => {
                    if (!onNavigate || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                    e.preventDefault();
                    handleNav(item.path);
                  }}
                  className={`relative px-3 py-2 text-sm font-medium rounded-lg transition-colors flex items-center ${
                    active
                      ? 'text-brick font-semibold bg-brick/8 after:absolute after:inset-x-3 after:bottom-1 after:h-0.5 after:bg-brick after:rounded-full'
                      : 'text-ink-soft hover:text-ink hover:bg-paper'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            {user && (
              <>
                <button
                  ref={notifTriggerRef}
                  type="button"
                  popoverTarget="skilloka-notifications-popover"
                  popoverTargetAction="toggle"
                  aria-label={
                    unreadNotifCount > 0
                      ? `Pemberitahuan (${unreadNotifCount} belum dibaca)`
                      : 'Pemberitahuan'
                  }
                  className="relative p-2 text-ink-soft hover:text-ink hover:bg-paper rounded-lg border border-hairline transition-colors cursor-pointer"
                >
                  <BellIcon className="w-4 h-4" aria-hidden="true" />
                  {unreadNotifCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 bg-brick text-white text-[10px] font-bold rounded-full flex items-center justify-center tabular-nums">
                      {unreadNotifCount > 9 ? '9+' : unreadNotifCount}
                    </span>
                  )}
                </button>

                <div
                  ref={notifPopoverRef}
                  id="skilloka-notifications-popover"
                  popover="auto"
                  aria-label="Daftar pemberitahuan"
                  className="popover-surface fixed w-80 sm:w-96 bg-surface border border-hairline rounded-xl shadow-xl overflow-hidden p-0 text-ink"
                >
                  <div className="p-3 border-b border-hairline bg-paper/60 flex items-center justify-between">
                    <span className="text-xs font-bold text-ink">Pemberitahuan</span>
                    {unreadNotifCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        className="text-xs text-brick hover:underline font-semibold"
                      >
                        Tandai semua dibaca
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-hairline">
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-xs text-ink-soft">
                        Belum ada pemberitahuan baru.
                      </div>
                    ) : (
                      notifications.map((notif) => (
                        <button
                          key={notif.id}
                          type="button"
                          onClick={() => handleNotifClick(notif)}
                          className={`w-full p-3 text-left transition-colors block cursor-pointer ${
                            notif.is_read ? 'bg-surface hover:bg-paper/40 opacity-75' : 'bg-paper/70 hover:bg-paper'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-ink truncate">{notif.title}</span>
                            {!notif.is_read && <span className="w-2 h-2 rounded-full bg-brick shrink-0" />}
                          </div>
                          <p className="text-xs text-ink-soft mt-0.5 line-clamp-2">{notif.message}</p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              </>
            )}

            {user ? (
              <button
                type="button"
                onClick={() => openAuthModal('demo')}
                aria-label={`Kelola akun ${user.full_name}`}
                className="inline-flex items-center gap-2 px-2.5 py-1.5 bg-paper hover:bg-hairline/60 border border-hairline rounded-lg transition-colors text-left cursor-pointer"
              >
                <span className="w-6 h-6 rounded-md bg-ink text-white font-bold text-xs flex items-center justify-center shrink-0">
                  {userInitial}
                </span>
                <span className="hidden sm:flex flex-col">
                  <span className="text-xs font-bold text-ink leading-none truncate max-w-[110px]">
                    {user.full_name}
                  </span>
                  <span className="text-[11px] text-ink-soft leading-none mt-0.5">
                    {user.primary_role === 'provider' ? 'Mitra' : user.primary_role === 'admin' ? 'Admin' : 'Pelanggan'}
                  </span>
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => openAuthModal('demo')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-brick hover:bg-brick-dk rounded-lg transition-colors cursor-pointer"
              >
                Masuk / Daftar
              </button>
            )}

            {!user ? null : isAdminArea ? (
              <button
                type="button"
                onClick={() => handleNav('/')}
                className="hidden md:inline-flex items-center px-3 py-1.5 text-xs font-semibold text-ink bg-paper hover:bg-hairline/60 border border-hairline rounded-lg transition-colors cursor-pointer"
              >
                Keluar Panel Admin
              </button>
            ) : isMitraArea ? (
              <button
                type="button"
                onClick={() => handleNav('/')}
                className="hidden md:inline-flex items-center px-3 py-1.5 text-xs font-semibold text-ink bg-paper hover:bg-hairline/60 border border-hairline rounded-lg transition-colors cursor-pointer"
              >
                Area Pelanggan
              </button>
            ) : user.primary_role === 'provider' ? (
              <button
                type="button"
                onClick={() => handleNav('/mitra')}
                className="hidden md:inline-flex items-center px-3 py-1.5 text-xs font-semibold text-brick bg-paper hover:bg-hairline/60 border border-hairline rounded-lg transition-colors cursor-pointer"
              >
                Kios Mitra
              </button>
            ) : user.primary_role === 'admin' ? (
              <button
                type="button"
                onClick={() => handleNav('/admin')}
                className="hidden md:inline-flex items-center px-3 py-1.5 text-xs font-semibold text-brick bg-paper hover:bg-hairline/60 border border-hairline rounded-lg transition-colors cursor-pointer"
              >
                Panel Admin
              </button>
            ) : null}
          </div>
        </div>
      </header>

      <nav
        aria-label="Navigasi seluler"
        className="fixed bottom-0 inset-x-0 z-40 bg-surface/95 backdrop-blur border-t border-hairline pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom,0px))] px-2 flex md:hidden items-center justify-around shadow-lg"
      >
        {navItems.map((item) => {
          const active = isItemActive(item.path);
          const IconComponent = item.icon;
          return (
            <a
              key={item.path}
              href={item.path}
              aria-current={active ? 'page' : undefined}
              onClick={(e) => {
                if (!onNavigate || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                e.preventDefault();
                handleNav(item.path);
              }}
              className={`flex-1 min-w-[52px] py-1 flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors rounded-md ${
                active ? 'text-brick font-semibold' : 'text-ink-soft hover:text-ink'
              }`}
            >
              <IconComponent className={`w-5 h-5 ${active ? 'text-brick' : 'text-ink-soft'}`} aria-hidden="true" />
              <span className="truncate max-w-[68px] leading-tight text-center">{item.label}</span>
              {active && <span className="w-4 h-0.5 rounded-full bg-brick mt-0.5" aria-hidden="true" />}
            </a>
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
