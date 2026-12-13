import { ERROR_CODES, isIsoDate, type ErrorCode } from '@trainaway/contract';
import { todayVN } from './rules';

export interface AppConfig {
  dataSource: 'mock' | 'live';
  mockDataset: 'fake' | 'samples';
  /** "Hôm nay" theo UTC+7 ở chế độ mock (mặc định MOCK_TODAY). */
  today: () => string;
  /** Giả lập lỗi: khóa là 'mongodb' hoặc tên endpoint (acquisition, engagement, retention, ad, level, meta). */
  mockFail: Map<string, ErrorCode>;
  port: number;
  mongoUri: string;
  mongoDb: string;
  mongoCollection: string;
  mongoMaxPoolSize: number;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const dataSource = env.DATA_SOURCE === 'live' ? 'live' : 'mock';
  const mockToday = env.MOCK_TODAY && isIsoDate(env.MOCK_TODAY) ? env.MOCK_TODAY : '2026-11-08';

  const mockFail = new Map<string, ErrorCode>();
  if (dataSource === 'mock') {
    for (const part of (env.MOCK_FAIL ?? '').split(',')) {
      const [key, code] = part.split(':').map((s) => s.trim());
      if (key && code && (ERROR_CODES as readonly string[]).includes(code)) mockFail.set(key, code as ErrorCode);
    }
  }

  const rawPool = Number(env.MONGODB_MAX_POOL_SIZE ?? '8');
  const mongoMaxPoolSize = Number.isFinite(rawPool) && rawPool >= 1 ? Math.min(50, Math.floor(rawPool)) : 8;

  return {
    dataSource,
    mockDataset: env.MOCK_DATASET === 'samples' ? 'samples' : 'fake',
    today: dataSource === 'mock' ? () => mockToday : () => todayVN(),
    mockFail,
    port: Number(env.PORT ?? '3001'),
    mongoUri: (env.MONGODB_URI || env.MONGODB_RAW_URI || '').trim(),
    mongoDb: (env.MONGODB_DB || env.MONGODB_RAW_DB || 'train_away').trim(),
    mongoCollection: (env.MONGODB_COLLECTION || 'event').trim(),
    mongoMaxPoolSize,
  };
}
