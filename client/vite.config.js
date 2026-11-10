import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // Semua request /api diteruskan ke REST API Node.js
    proxy: {
      '/api': 'http://localhost:5000',
      '/uploads': 'http://localhost:5000', // foto unggahan (portofolio) dari server
    },
  },
});
