import type { SourceName } from '@trainaway/contract';
import type { AppConfig } from '../config';
import { loadSamples, type MockDataset } from './mock/dataset';
import { createMockFirebase } from './mock/firebase';
import { generateFakeDataset } from './mock/generate';
import { createMockGoogleAds, createMockLevelPlay } from './mock/others';
import { createLiveSources } from './live';
import { SourceError, type DataSources } from './types';

export function createSources(config: AppConfig, dataset?: MockDataset): DataSources {
  if (config.dataSource === 'live') return createLiveSources();
  const ds =
    dataset ?? (config.mockDataset === 'samples' ? loadSamples() : generateFakeDataset({ today: config.today() }));
  return withMockFailures(
    {
      firebase: createMockFirebase(ds.events),
      levelplay: createMockLevelPlay(ds.lp),
      googleads: createMockGoogleAds(ds.ads),
    },
    config,
  );
}

/** Nguồn nằm trong MOCK_FAIL thì mọi lần gọi đều ném SourceError. */
function withMockFailures(sources: DataSources, config: AppConfig): DataSources {
  const map: Record<keyof DataSources, SourceName> = {
    firebase: 'bigquery',
    levelplay: 'levelplay',
    googleads: 'googleads',
  };
  const out = { ...sources };
  for (const key of Object.keys(map) as (keyof DataSources)[]) {
    const name = map[key];
    const code = config.mockFail.get(name);
    if (!code) continue;
    out[key] = new Proxy(sources[key], {
      get: () => async () => {
        throw new SourceError(code, name, `MOCK_FAIL ${name}:${code}`);
      },
    }) as never;
  }
  return out;
}

export * from './types';
