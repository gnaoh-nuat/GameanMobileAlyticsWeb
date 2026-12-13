import type { AppConfig } from '../config';
import { createMongoSource } from './live';
import { loadSamples, type MockDataset } from './mock/dataset';
import { createMockSource } from './mock/firebase';
import { generateFakeDataset } from './mock/generate';
import { SourceError, type AnalyticsSource } from './types';

export function createSources(config: AppConfig, dataset?: MockDataset): AnalyticsSource {
  if (config.dataSource === 'live') return createMongoSource(config);
  const ds =
    dataset ?? (config.mockDataset === 'samples' ? loadSamples() : generateFakeDataset({ today: config.today() }));
  const base = createMockSource(ds.events, config.today);
  const code = config.mockFail.get('mongodb');
  if (!code) return base;
  return new Proxy(base, {
    get: (target, prop) => {
      if (prop === 'close') return target.close;
      return async () => {
        throw new SourceError(code, 'mongodb', `MOCK_FAIL mongodb:${code}`);
      };
    },
  });
}

export * from './types';
