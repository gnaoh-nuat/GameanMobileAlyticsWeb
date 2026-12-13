import { defineConfig, devices } from '@playwright/test';

// E2E chạy trên api mock (dữ liệu giả, hôm nay = 08/11/2026) + web dev server ở cổng riêng (3002 / 5174)
// để không xung đột với `npm run dev` (3001 / 5173) đang chạy live MongoDB.
export default defineConfig({
  testDir: 'e2e',
  timeout: 30_000,
  fullyParallel: true,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:5174',
    viewport: { width: 1440, height: 900 },
    // Máy chưa chạy `npx playwright install chromium` có thể dùng trình duyệt có sẵn: PW_CHANNEL=msedge hoặc chrome.
    channel: process.env.PW_CHANNEL || undefined,
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } }],
  webServer: [
    {
      command: 'npm run dev -w @trainaway/api',
      url: 'http://127.0.0.1:3002/api/health',
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        ...process.env,
        API_PORT: '3002',
        DATA_SOURCE: 'mock',
        MOCK_DATASET: 'fake',
        MOCK_TODAY: '2026-11-08',
      },
    },
    {
      command: 'npm run dev -w @trainaway/web -- --bypass-lock',
      url: 'http://localhost:5174',
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        ...process.env,
        WEB_PORT: '5174',
        VITE_API_TARGET: 'http://127.0.0.1:3002',
      },
    },
  ],
});
