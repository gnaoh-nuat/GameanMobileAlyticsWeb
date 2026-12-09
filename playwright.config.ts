import { defineConfig, devices } from '@playwright/test';

// E2E chạy trên api mock (dữ liệu giả, hôm nay = 08/11/2026) + web dev server.
// Lỗi nguồn dữ liệu được giả lập bằng page.route trong từng test.
export default defineConfig({
  testDir: 'e2e',
  timeout: 30_000,
  fullyParallel: true,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:5173',
    viewport: { width: 1440, height: 900 },
    // Máy chưa chạy `npx playwright install chromium` có thể dùng trình duyệt có sẵn: PW_CHANNEL=msedge hoặc chrome.
    channel: process.env.PW_CHANNEL || undefined,
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } }],
  webServer: [
    { command: 'npm run dev -w @trainaway/api', url: 'http://127.0.0.1:3001/api/health', reuseExistingServer: true, timeout: 60_000 },
    { command: 'npm run dev -w @trainaway/web', url: 'http://localhost:5173', reuseExistingServer: true, timeout: 60_000 },
  ],
});
