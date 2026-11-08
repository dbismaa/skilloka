import React from 'react';
import { Navbar } from './Navbar';
import { Footer } from './Footer';

export const Layout = ({ children, currentPath = '/', onNavigate }) => {
  return (
    <div className="min-h-screen bg-paper flex flex-col justify-between">
      <Navbar currentPath={currentPath} onNavigate={onNavigate} />
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-6 sm:py-8">
        {children}
      </main>
      <Footer onNavigate={onNavigate} />
    </div>
  );
};
