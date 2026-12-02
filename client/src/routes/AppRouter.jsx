import React, { useState, useEffect } from 'react';
import { Layout } from '../components/layout/Layout';
import { HomePage } from '../pages/public/HomePage';
import { CatalogPage } from '../pages/public/CatalogPage';
import { ServiceDetailPage } from '../pages/public/ServiceDetailPage';
import { HowItWorksPage } from '../pages/public/HowItWorksPage';
import { DirectInquiryPage } from '../pages/buyer/DirectInquiryPage';
import { OfferDetailPage } from '../pages/buyer/OfferDetailPage';
import { BookingDetailPage } from '../pages/buyer/BookingDetailPage';
import { BuyerBookingsPage } from '../pages/buyer/BuyerBookingsPage';
import { AddressBookPage } from '../pages/buyer/AddressBookPage';
import { ProviderDashboardPage } from '../pages/provider/ProviderDashboardPage';
import { ProviderInquiriesPage } from '../pages/provider/ProviderInquiriesPage';
import { ProviderOfferBuilderPage } from '../pages/provider/ProviderOfferBuilderPage';
import { ProviderBookingsPage } from '../pages/provider/ProviderBookingsPage';
import { ProviderBookingDetailPage } from '../pages/provider/ProviderBookingDetailPage';
import { ProviderSchedulePage } from '../pages/provider/ProviderSchedulePage';
import { ProviderCoveragePage } from '../pages/provider/ProviderCoveragePage';
import { ProviderServicesPage } from '../pages/provider/ProviderServicesPage';
import { ProviderPortfoliosPage } from '../pages/provider/ProviderPortfoliosPage';
import { AdminDashboardPage } from '../pages/admin/AdminDashboardPage';
import { ChatPage } from '../components/chat/ChatPage';
import { AccessGate } from '../components/auth/AccessGate';

export const AppRouter = () => {
  const [currentPath, setCurrentPath] = useState(window.location.pathname || '/');
  const [searchParams, setSearchParams] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    const obj = {};
    for (const [key, val] of params.entries()) {
      obj[key] = val;
    }
    return obj;
  });

  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(window.location.pathname);
      const params = new URLSearchParams(window.location.search);
      const obj = {};
      for (const [key, val] of params.entries()) {
        obj[key] = val;
      }
      setSearchParams(obj);
      window.scrollTo(0, 0);
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    const titleFor = (path) => {
      if (path === '/') return 'SKILLOKA — Direktori & Pemesanan Jasa Lokal';
      if (path === '/jasa') return 'Cari Jasa | SKILLOKA';
      if (path.startsWith('/jasa/') && path.endsWith('/tanya')) return 'Tanyakan Layanan | SKILLOKA';
      if (path.startsWith('/jasa/')) return 'Detail Layanan | SKILLOKA';
      if (path.startsWith('/penawaran/')) return 'Rincian Penawaran | SKILLOKA';
      if (path === '/pesanan') return 'Daftar Pesanan | SKILLOKA';
      if (path.startsWith('/pesanan/')) return 'Rincian Pesanan | SKILLOKA';
      if (path === '/alamat') return 'Buku Alamat | SKILLOKA';
      if (path === '/cara-kerja') return 'Cara Kerja | SKILLOKA';
      if (path === '/pesan' || path.startsWith('/pesan/')) return 'Pesan | SKILLOKA';
      if (path === '/mitra' || path === '/mitra/ringkasan') return 'Ringkasan Kios Mitra | SKILLOKA';
      if (path.startsWith('/mitra/pesan')) return 'Pesan Mitra | SKILLOKA';
      if (path.includes('/buat-penawaran')) return 'Buat Penawaran | SKILLOKA';
      if (path === '/mitra/permintaan-langsung') return 'Pertanyaan Layanan | SKILLOKA';
      if (path.startsWith('/mitra/pesanan')) return 'Pesanan Mitra | SKILLOKA';
      if (path === '/mitra/jadwal') return 'Jadwal Kios | SKILLOKA';
      if (path === '/mitra/wilayah-layanan') return 'Wilayah Layanan | SKILLOKA';
      if (path === '/mitra/layanan') return 'Kelola Layanan | SKILLOKA';
      if (path === '/mitra/portofolio') return 'Portofolio Mitra | SKILLOKA';
      if (path.startsWith('/admin')) return 'Panel Admin | SKILLOKA';
      return 'SKILLOKA — Direktori & Pemesanan Jasa Lokal';
    };
    document.title = titleFor(currentPath);
  }, [currentPath]);

  const navigate = (url) => {
    const [pathPart, queryPart] = url.split('?');
    const newPath = pathPart || '/';
    const obj = {};
    if (queryPart) {
      const params = new URLSearchParams(queryPart);
      for (const [key, val] of params.entries()) {
        obj[key] = val;
      }
    }
    window.history.pushState({}, '', url);
    setCurrentPath(newPath);
    setSearchParams(obj);
    window.scrollTo(0, 0);
  };

  // Bungkus halaman privat: wajib login, opsional dibatasi peran
  const guard = (element, roles) => (
    <AccessGate roles={roles} onNavigate={navigate}>
      {element}
    </AccessGate>
  );

  const renderContent = () => {
    const page = renderPage();
    if (currentPath.startsWith('/admin')) return guard(page, ['admin']);
    if (currentPath.startsWith('/mitra')) return guard(page, ['provider']);
    if (currentPath === '/pesan' || currentPath.startsWith('/pesan/')) return guard(page);
    if (
      currentPath === '/pesanan' ||
      currentPath.startsWith('/pesanan/') ||
      currentPath === '/alamat' ||
      currentPath.startsWith('/penawaran/') ||
      (currentPath.startsWith('/jasa/') && currentPath.endsWith('/tanya'))
    ) {
      return guard(page, ['buyer']);
    }
    return page;
  };

  const renderPage = () => {
    if (currentPath === '/') {
      return <HomePage onNavigate={navigate} />;
    }

    if (currentPath === '/jasa') {
      return <CatalogPage searchParams={searchParams} onNavigate={navigate} />;
    }

    if (currentPath.startsWith('/jasa/') && currentPath.endsWith('/tanya')) {
      const serviceId = currentPath.replace('/jasa/', '').replace('/tanya', '');
      return <DirectInquiryPage serviceId={serviceId} onNavigate={navigate} />;
    }

    if (currentPath.startsWith('/jasa/')) {
      const serviceId = currentPath.replace('/jasa/', '');
      return <ServiceDetailPage serviceId={serviceId} onNavigate={navigate} />;
    }

    if (currentPath.startsWith('/penawaran/')) {
      const offerId = currentPath.replace('/penawaran/', '');
      return <OfferDetailPage offerId={offerId} onNavigate={navigate} />;
    }

    if (currentPath === '/pesanan') {
      return <BuyerBookingsPage onNavigate={navigate} />;
    }

    if (currentPath === '/pesan' || currentPath.startsWith('/pesan/')) {
      const convId = currentPath.startsWith('/pesan/') ? parseInt(currentPath.replace('/pesan/', ''), 10) : null;
      return <ChatPage onNavigate={navigate} initialConversationId={convId} />;
    }

    if (currentPath === '/mitra/pesan' || currentPath.startsWith('/mitra/pesan/')) {
      const convId = currentPath.startsWith('/mitra/pesan/') ? parseInt(currentPath.replace('/mitra/pesan/', ''), 10) : null;
      return <ChatPage onNavigate={navigate} initialConversationId={convId} />;
    }

    if (currentPath.startsWith('/pesanan/')) {
      const bookingId = currentPath.replace('/pesanan/', '');
      return <BookingDetailPage bookingId={bookingId} onNavigate={navigate} />;
    }

    if (currentPath === '/alamat') {
      return <AddressBookPage onNavigate={navigate} />;
    }

    if (currentPath === '/cara-kerja') {
      return <HowItWorksPage onNavigate={navigate} />;
    }

    if (currentPath === '/mitra' || currentPath === '/mitra/ringkasan') {
      return <ProviderDashboardPage onNavigate={navigate} />;
    }

    if (currentPath.startsWith('/mitra/permintaan-langsung/') && currentPath.endsWith('/buat-penawaran')) {
      const inquiryId = currentPath.replace('/mitra/permintaan-langsung/', '').replace('/buat-penawaran', '');
      return <ProviderOfferBuilderPage inquiryId={inquiryId} onNavigate={navigate} />;
    }

    if (currentPath === '/mitra/permintaan-langsung') {
      return <ProviderInquiriesPage onNavigate={navigate} />;
    }

    if (currentPath.startsWith('/mitra/pesanan/')) {
      const bookingId = currentPath.replace('/mitra/pesanan/', '');
      return <ProviderBookingDetailPage bookingId={bookingId} onNavigate={navigate} />;
    }

    if (currentPath === '/mitra/pesanan') {
      return <ProviderBookingsPage onNavigate={navigate} />;
    }

    if (currentPath === '/mitra/jadwal') {
      return <ProviderSchedulePage onNavigate={navigate} />;
    }

    if (currentPath === '/mitra/wilayah-layanan') {
      return <ProviderCoveragePage onNavigate={navigate} />;
    }

    if (currentPath === '/mitra/layanan') {
      return <ProviderServicesPage onNavigate={navigate} />;
    }

    if (currentPath === '/mitra/portofolio') {
      return <ProviderPortfoliosPage onNavigate={navigate} />;
    }

    if (currentPath === '/admin' || currentPath === '/admin/dashboard') {
      return <AdminDashboardPage onNavigate={navigate} />;
    }

    return <HomePage onNavigate={navigate} />;
  };

  return (
    <Layout currentPath={currentPath} onNavigate={navigate}>
      {renderContent()}
    </Layout>
  );
};
