import React, { useState, useEffect, lazy, Suspense } from 'react';
import { Layout } from '../components/layout/Layout';
import { HomePage } from '../pages/public/HomePage';
import { NotFoundPage } from '../pages/public/NotFoundPage';
import { AccessGate } from '../components/auth/AccessGate';
import { LoadingSkeleton } from '../components/common/LoadingSkeleton';

// Beranda dimuat langsung; halaman lain dipecah menjadi berkas terpisah dan baru diunduh saat dibuka,
// sehingga pengunjung tidak ikut mengunduh kode panel mitra/admin dan pustaka peta.
const page = (loader, name) => lazy(() => loader().then((m) => ({ default: m[name] })));

const CatalogPage = page(() => import('../pages/public/CatalogPage'), 'CatalogPage');
const ServiceDetailPage = page(() => import('../pages/public/ServiceDetailPage'), 'ServiceDetailPage');
const ProviderProfilePage = page(() => import('../pages/public/ProviderProfilePage'), 'ProviderProfilePage');
const HowItWorksPage = page(() => import('../pages/public/HowItWorksPage'), 'HowItWorksPage');
const DirectInquiryPage = page(() => import('../pages/buyer/DirectInquiryPage'), 'DirectInquiryPage');
const OfferDetailPage = page(() => import('../pages/buyer/OfferDetailPage'), 'OfferDetailPage');
const BookingDetailPage = page(() => import('../pages/buyer/BookingDetailPage'), 'BookingDetailPage');
const BuyerBookingsPage = page(() => import('../pages/buyer/BuyerBookingsPage'), 'BuyerBookingsPage');
const BuyerInquiriesPage = page(() => import('../pages/buyer/BuyerInquiriesPage'), 'BuyerInquiriesPage');
const FavoritesPage = page(() => import('../pages/buyer/FavoritesPage'), 'FavoritesPage');
const AddressBookPage = page(() => import('../pages/buyer/AddressBookPage'), 'AddressBookPage');
const AccountPage = page(() => import('../pages/AccountPage'), 'AccountPage');
const ChatPage = page(() => import('../components/chat/ChatPage'), 'ChatPage');
const ProviderDashboardPage = page(() => import('../pages/provider/ProviderDashboardPage'), 'ProviderDashboardPage');
const ProviderProfileSettingsPage = page(() => import('../pages/provider/ProviderProfileSettingsPage'), 'ProviderProfileSettingsPage');
const ProviderInquiriesPage = page(() => import('../pages/provider/ProviderInquiriesPage'), 'ProviderInquiriesPage');
const ProviderOfferBuilderPage = page(() => import('../pages/provider/ProviderOfferBuilderPage'), 'ProviderOfferBuilderPage');
const ProviderBookingsPage = page(() => import('../pages/provider/ProviderBookingsPage'), 'ProviderBookingsPage');
const ProviderBookingDetailPage = page(() => import('../pages/provider/ProviderBookingDetailPage'), 'ProviderBookingDetailPage');
const ProviderSchedulePage = page(() => import('../pages/provider/ProviderSchedulePage'), 'ProviderSchedulePage');
const ProviderCoveragePage = page(() => import('../pages/provider/ProviderCoveragePage'), 'ProviderCoveragePage');
const ProviderServicesPage = page(() => import('../pages/provider/ProviderServicesPage'), 'ProviderServicesPage');
const ProviderPortfoliosPage = page(() => import('../pages/provider/ProviderPortfoliosPage'), 'ProviderPortfoliosPage');
const AdminDashboardPage = page(() => import('../pages/admin/AdminDashboardPage'), 'AdminDashboardPage');

const readSearch = () => Object.fromEntries(new URLSearchParams(window.location.search).entries());

/** Cocokkan pola seperti "/jasa/:id/tanya"; segmen ":nama" hanya menerima angka. Mengembalikan objek parameter atau null. */
function match(pattern, path) {
  const a = pattern.split('/');
  const b = path.split('/');
  if (a.length !== b.length) return null;
  const params = {};
  for (let i = 0; i < a.length; i++) {
    if (a[i].startsWith(':')) {
      if (!/^\d+$/.test(b[i])) return null;
      params[a[i].slice(1)] = b[i];
    } else if (a[i] !== b[i]) {
      return null;
    }
  }
  return params;
}

const LOGIN = []; // cukup login, peran apa pun
const PROVIDER = ['provider'];
const ADMIN = ['admin'];

// Daftar rute: [pola, pembuat elemen, peran yang boleh membuka (undefined = publik)]
const ROUTES = [
  ['/', ({ nav }) => <HomePage onNavigate={nav} />],
  ['/jasa', ({ nav, search, searchKey }) => <CatalogPage key={searchKey} searchParams={search} onNavigate={nav} />],
  ['/jasa/:id', ({ nav, id }) => <ServiceDetailPage serviceId={id} onNavigate={nav} />],
  ['/jasa/:id/tanya', ({ nav, id }) => <DirectInquiryPage serviceId={id} onNavigate={nav} />, LOGIN],
  ['/penyedia/:id', ({ nav, id }) => <ProviderProfilePage providerId={id} onNavigate={nav} />],
  ['/cara-kerja', ({ nav }) => <HowItWorksPage onNavigate={nav} />],

  ['/akun', ({ nav }) => <AccountPage onNavigate={nav} />, LOGIN],
  ['/permintaan', ({ nav }) => <BuyerInquiriesPage onNavigate={nav} />, LOGIN],
  ['/penawaran/:id', ({ nav, id }) => <OfferDetailPage offerId={id} onNavigate={nav} />, LOGIN],
  ['/pesanan', ({ nav }) => <BuyerBookingsPage onNavigate={nav} />, LOGIN],
  ['/pesanan/:id', ({ nav, id }) => <BookingDetailPage bookingId={id} onNavigate={nav} />, LOGIN],
  ['/favorit', ({ nav }) => <FavoritesPage onNavigate={nav} />, LOGIN],
  ['/alamat', ({ nav }) => <AddressBookPage onNavigate={nav} />, LOGIN],
  ['/pesan', ({ nav }) => <ChatPage onNavigate={nav} initialConversationId={null} />, LOGIN],
  ['/pesan/:id', ({ nav, id }) => <ChatPage key={id} onNavigate={nav} initialConversationId={Number(id)} />, LOGIN],

  ['/mitra', ({ nav }) => <ProviderDashboardPage onNavigate={nav} />, PROVIDER],
  ['/mitra/ringkasan', ({ nav }) => <ProviderDashboardPage onNavigate={nav} />, PROVIDER],
  ['/mitra/profil', ({ nav }) => <ProviderProfileSettingsPage onNavigate={nav} />, PROVIDER],
  ['/mitra/pesan', ({ nav }) => <ChatPage onNavigate={nav} initialConversationId={null} />, PROVIDER],
  ['/mitra/pesan/:id', ({ nav, id }) => <ChatPage key={id} onNavigate={nav} initialConversationId={Number(id)} />, PROVIDER],
  ['/mitra/permintaan-langsung', ({ nav }) => <ProviderInquiriesPage onNavigate={nav} />, PROVIDER],
  ['/mitra/permintaan-langsung/:id/buat-penawaran', ({ nav, id }) => <ProviderOfferBuilderPage inquiryId={id} onNavigate={nav} />, PROVIDER],
  ['/mitra/pesanan', ({ nav }) => <ProviderBookingsPage onNavigate={nav} />, PROVIDER],
  ['/mitra/pesanan/:id', ({ nav, id }) => <ProviderBookingDetailPage bookingId={id} onNavigate={nav} />, PROVIDER],
  ['/mitra/jadwal', ({ nav }) => <ProviderSchedulePage onNavigate={nav} />, PROVIDER],
  ['/mitra/wilayah-layanan', ({ nav }) => <ProviderCoveragePage onNavigate={nav} />, PROVIDER],
  ['/mitra/layanan', ({ nav }) => <ProviderServicesPage onNavigate={nav} />, PROVIDER],
  ['/mitra/portofolio', ({ nav }) => <ProviderPortfoliosPage onNavigate={nav} />, PROVIDER],

  ['/admin', ({ nav, search, searchKey }) => <AdminDashboardPage key={searchKey} searchParams={search} onNavigate={nav} />, ADMIN],
  ['/admin/dashboard', ({ nav, search, searchKey }) => <AdminDashboardPage key={searchKey} searchParams={search} onNavigate={nav} />, ADMIN],
];

export const AppRouter = () => {
  const [currentPath, setCurrentPath] = useState(window.location.pathname || '/');
  const [search, setSearch] = useState(readSearch);
  // Berubah setiap navigasi, sehingga halaman berfilter (katalog, admin) memuat ulang filternya dari alamat baru
  const [navCount, setNavCount] = useState(0);

  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(window.location.pathname);
      setSearch(readSearch());
      setNavCount((n) => n + 1);
      window.scrollTo(0, 0);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = (url) => {
    window.history.pushState({}, '', url);
    setCurrentPath(window.location.pathname);
    setSearch(readSearch());
    setNavCount((n) => n + 1);
    window.scrollTo(0, 0);
  };

  // Garis miring di akhir alamat diabaikan ("/jasa/" = "/jasa")
  const path = currentPath.length > 1 ? currentPath.replace(/\/+$/, '') : currentPath;

  let content = <NotFoundPage onNavigate={navigate} />;
  for (const [pattern, render, roles] of ROUTES) {
    const params = match(pattern, path);
    if (!params) continue;
    const element = render({ nav: navigate, search, searchKey: `${pattern}#${navCount}`, ...params });
    content = roles ? (
      <AccessGate roles={roles.length ? roles : undefined} onNavigate={navigate}>
        {element}
      </AccessGate>
    ) : (
      element
    );
    break;
  }

  return (
    <Layout currentPath={path} onNavigate={navigate}>
      <Suspense fallback={<LoadingSkeleton />}>{content}</Suspense>
    </Layout>
  );
};
