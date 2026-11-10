import React from 'react';
import { createRoot } from 'react-dom/client';
import { AppRouter } from './routes/AppRouter';
import { ToastProvider } from './context/ToastContext';
import { AuthProvider } from './context/AuthContext';
import './app.css';

// Semua request ke REST API ikut membawa cookie sesi. Bila server membalas 401 (sesi berakhir/
// sudah logout), beri tahu AuthContext agar tampilan kembali ke status belum login.
const nativeFetch = window.fetch.bind(window);
window.fetch = async (input, init = {}) => {
  const url = typeof input === 'string' ? input : input.url;
  const isApi = url.startsWith('/api/');
  const res = await nativeFetch(input, isApi ? { credentials: 'include', ...init } : init);
  if (isApi && res.status === 401 && !url.includes('/auth/me') && !url.includes('/auth/login')) {
    window.dispatchEvent(new Event('skilloka:session-expired'));
  }
  return res;
};

function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <AppRouter />
      </ToastProvider>
    </AuthProvider>
  );
}

const rootElement = document.getElementById('app');
if (rootElement) {
  createRoot(rootElement).render(<App />);
}
