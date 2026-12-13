import { existsSync, readFileSync } from 'node:fs';
import { buildApp } from './app';
import { loadConfig } from './config';

// Máy dev: nạp apps/api/.env.local nhưng không ghi đè biến đã truyền từ shell / Playwright.
if (existsSync('.env.local')) {
  for (const rawLine of readFileSync('.env.local', 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = val;
  }
}

const config = loadConfig();
const app = buildApp({ config, logger: true });

app.log.info(
  {
    dataSource: config.dataSource,
    mockDataset: config.mockDataset,
    mongoDb: config.dataSource === 'live' ? config.mongoDb : undefined,
    mockFail: [...config.mockFail],
  },
  'khởi động api',
);

const shutdown = async () => {
  await app.close();
  process.exit(0);
};
process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);

// --dev: mặc định cổng 3001 cho Vite proxy, có thể đổi qua API_PORT (dùng khi chạy E2E song song với dev).
const port = process.argv.includes('--dev') ? Number(process.env.API_PORT || 3001) : config.port;
await app.listen({ port, host: '127.0.0.1' });
