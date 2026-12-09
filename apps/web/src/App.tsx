import type { MetaResponse } from '@trainaway/contract';
import { useApi } from './api';
import { AcquisitionBlock, AdBlock, EngagementBlock, RetentionBlock } from './components/blocks/SimpleBlocks';
import { LevelBlock } from './components/blocks/LevelBlock';
import { LevelPlayBlock } from './components/blocks/LevelPlayBlock';
import { UaCohortBlock } from './components/blocks/UaCohortBlock';
import { Header, SideNav } from './components/layout';
import { ErrorBanner, Skeleton } from './components/ui';
import { useDateRange } from './hooks';

export function App() {
  const meta = useApi<MetaResponse>('meta', {});
  const data = meta.state.status === 'ok' ? meta.state.data : null;
  const [range, setRange] = useDateRange(data?.today ?? null);

  return (
    <>
      <Header range={range} today={data?.today ?? null} updatedAt={data?.updatedAt ?? null} onRange={setRange} />
      <div className="layout">
        <SideNav ready={!!range && !!data} />
        <main className="content">
          {meta.state.status === 'error' && (
            <ErrorBanner error={meta.state.error} fallback="bigquery" onRetry={meta.reload} />
          )}
          {!range || !data ? (
            meta.state.status === 'loading' && <Skeleton h={400} />
          ) : (
            <>
              <AcquisitionBlock range={range} />
              <LevelPlayBlock range={range} />
              <UaCohortBlock range={range} />
              <EngagementBlock range={range} />
              <RetentionBlock range={range} />
              <AdBlock range={range} />
              <LevelBlock range={range} appVersions={data.appVersions} />
            </>
          )}
        </main>
      </div>
    </>
  );
}
