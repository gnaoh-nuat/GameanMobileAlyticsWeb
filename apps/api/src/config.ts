import { ERROR_CODES, isIsoDate, type ErrorCode } from '@trainaway/contract';
import { todayVN } from './rules';

export interface AppConfig {
  dataSource: 'mock' | 'live';
  mockDataset: 'fake' | 'samples';
  /** "Hôm nay" theo UTC+7. Ở chế độ mock cố định bằng MOCK_TODAY (Q-40). */
  today: () => string;
  usdVndRate: number;
  /** Giả lập lỗi: khóa là tên nguồn (bigquery, levelplay, googleads) hoặc tên endpoint (Q-40). */
  mockFail: Map<string, ErrorCode>;
  port: number;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const dataSource = env.DATA_SOURCE === 'live' ? 'live' : 'mock';
  const mockToday = env.MOCK_TODAY && isIsoDate(env.MOCK_TODAY) ? env.MOCK_TODAY : '2026-11-08';
  const rate = Number(env.USD_VND_RATE ?? '25000');

  const mockFail = new Map<string, ErrorCode>();
  if (dataSource === 'mock') {
    for (const part of (env.MOCK_FAIL ?? '').split(',')) {
      const [key, code] = part.split(':').map((s) => s.trim());
      if (key && code && (ERROR_CODES as readonly string[]).includes(code)) mockFail.set(key, code as ErrorCode);
    }
  }

  return {
    dataSource,
    mockDataset: env.MOCK_DATASET === 'samples' ? 'samples' : 'fake',
    today: dataSource === 'mock' ? () => mockToday : () => todayVN(),
    usdVndRate: Number.isFinite(rate) && rate > 0 ? rate : 25000,
    mockFail,
    port: Number(env.PORT ?? '3001'),
  };
}
