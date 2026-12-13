import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const port = Number(process.env.WEB_PORT || 5173);
const apiTarget = process.env.VITE_API_TARGET || 'http://127.0.0.1:3001';

// Máy dev: Vite chuyển tiếp /api sang tiến trình api (06). Khi deploy, Load Balancer làm việc này.
export default defineConfig({
  plugins: [react()],
  server: {
    port,
    strictPort: true,
    proxy: {
      '/api': apiTarget,
    },
  },
  preview: {
    port: 4173,
    proxy: {
      '/api': apiTarget,
    },
  },
});
