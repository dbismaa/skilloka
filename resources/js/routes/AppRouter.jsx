import React, { useState, useEffect } from 'react';
import { Layout } from '../components/layout/Layout';
import { HomePage } from '../pages/public/HomePage';
import { CatalogPage } from '../pages/public/CatalogPage';
import { ServiceDetailPage } from '../pages/public/ServiceDetailPage';
import { HowItWorksPage } from '../pages/public/HowItWorksPage';
import { DirectInquiryPage } from '../pages/buyer/DirectInquiryPage';
import { OfferDetailPage } from '../pages/buyer/OfferDetailPage';
import { BookingDetailPage } from '../pages/buyer/BookingDetailPage';
import { AddressBookPage } from '../pages/buyer/AddressBookPage';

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

  const renderContent = () => {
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

    return <HomePage onNavigate={navigate} />;
  };

  return (
    <Layout currentPath={currentPath} onNavigate={navigate}>
      {renderContent()}
    </Layout>
  );
};
