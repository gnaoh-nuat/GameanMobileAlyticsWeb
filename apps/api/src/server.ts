import { existsSync } from 'node:fs';
import { buildApp } from './app';
import { loadConfig } from './config';

// Máy dev: đọc apps/api/.env.local nếu có (không commit file này).
if (existsSync('.env.local')) process.loadEnvFile('.env.local');

const config = loadConfig();
const app = buildApp({ config, logger: true });

app.log.info(
  { dataSource: config.dataSource, mockDataset: config.mockDataset, today: config.today(), mockFail: [...config.mockFail] },
  'khởi động api',
);

// --dev: Vite proxy trỏ cố định cổng 3001, nên bỏ qua PORT mà công cụ chạy dev có thể đã đặt cho web.
const port = process.argv.includes('--dev') ? 3001 : config.port;
await app.listen({ port, host: '127.0.0.1' });
