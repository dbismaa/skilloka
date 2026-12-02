import React from 'react';
import { Navbar } from './Navbar';
import { Footer } from './Footer';

export const Layout = ({ children, currentPath = '/', onNavigate }) => {
  return (
    <div className="min-h-dvh bg-paper flex flex-col justify-between">
      <a href="#main-content" className="skip-link visually-hidden">
        Lewati ke konten utama
      </a>
      <Navbar currentPath={currentPath} onNavigate={onNavigate} />
      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 lg:py-10 pb-24 md:pb-12 focus:outline-none"
      >
        {children}
      </main>
      <Footer onNavigate={onNavigate} />
    </div>
  );
};
