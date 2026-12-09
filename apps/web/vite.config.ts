import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Máy dev: Vite chuyển tiếp /api sang tiến trình api (06). Khi deploy, Load Balancer làm việc này.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': 'http://127.0.0.1:3001',
    },
  },
  preview: {
    port: 4173,
    proxy: {
      '/api': 'http://127.0.0.1:3001',
    },
  },
});
