import React from 'react';
import { Navbar } from './Navbar';
import { Footer } from './Footer';

/**
 * Kerangka halaman "framed canvas": konten berada di kontainer krem bersudut membulat
 * di atas kanvas luar berwarna sage (di ponsel kontainer memenuhi layar tanpa bingkai).
 */
export const Layout = ({ children, currentPath = '/', onNavigate }) => {
  return (
    <div className="min-h-screen bg-sage-frame sm:p-4 md:p-5 lg:p-6">
      <div className="min-h-screen sm:min-h-[calc(100vh-2rem)] md:min-h-[calc(100vh-2.5rem)] lg:min-h-[calc(100vh-3rem)] bg-cream sm:rounded-2xl sm:shadow-floating flex flex-col">
        <Navbar currentPath={currentPath} onNavigate={onNavigate} />
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 lg:py-10">{children}</main>
        <Footer onNavigate={onNavigate} />
      </div>
    </div>
  );
};
