// Khối 1 (Acquisition), 4 (Engagement), 5 (Retention), 6 (Monetization – Ad) theo 05.

import type {
  AcquisitionResponse,
  AdResponse,
  DailyTotal,
  EngagementResponse,
  RetentionResponse,
  Series,
} from '@trainaway/contract';
import { eachDay } from '@trainaway/contract';
import { useApi } from '../../api';
import type { MetricId } from '../../content/metrics';
import { formatDec2, formatDuration, formatInt, formatMMSS, formatPct } from '../../lib/format';
import { Chart, type ChartSeries, type ColorKey } from '../Chart';
import { Block, Info, Kpi, Skeleton } from '../ui';
import { hasSeries, Load, lpNote, rangeParams, SourceLine, valuesFor, type BlockProps } from './common';

// ---------------- 1. Acquisition ----------------

function AcqCard({
  title,
  metrics,
  kpi,
  source,
  dates,
  series,
  provisionalFrom,
  legendNote,
}: {
  title: string;
  metrics: [MetricId, MetricId, MetricId];
  kpi: DailyTotal;
  source: string;
  dates: string[];
  series: ChartSeries[];
  provisionalFrom: string;
  legendNote?: string;
}) {
  return (
    <div className="card">
      <div className="kpi-label">
        <b>{title}</b>
        <Info metric={metrics[0]} />
      </div>
      <div className="kpi-pair">
        <div>
          <div className="kpi-note">
            Daily <Info metric={metrics[1]} />
          </div>
          <div className="kpi-value">{formatInt(kpi.daily)}</div>
        </div>
        <div>
          <div className="kpi-note">
            Total <Info metric={metrics[2]} />
          </div>
          <div className="kpi-value">{formatInt(kpi.total)}</div>
        </div>
      </div>
      <SourceLine text={source} />
      <Chart
        x={{ kind: 'date', dates }}
        panels={[{ series, fmt: formatInt }]}
        height={160}
        label={`${title} theo ngày`}
        provisionalFrom={provisionalFrom}
        legendNote={legendNote}
      />
    </div>
  );
}

export function AcquisitionBlock({ range }: BlockProps) {
  const { state, reload } = useApi<AcquisitionResponse>('acquisition', rangeParams(range));
  const dates = eachDay(range.from, range.to);
  return (
    <Block id="acquisition" title="1. Acquisition" info="Số người chơi hoạt động, người chơi mới và số lượt gỡ game theo ngày">
      <Load
        state={state}
        source="bigquery"
        onRetry={reload}
        skeleton={
          <div className="row cols-3">
            {[0, 1, 2].map((i) => (
              <div className="card" key={i}>
                <Skeleton h={28} w={120} />
                <div style={{ height: 8 }} />
                <Skeleton h={160} />
              </div>
            ))}
          </div>
        }
      >
        {(d) => {
          const v = (id: string) => valuesFor(d.series, id, dates);
          const active: ChartSeries[] = [{ id: 'active_bq', name: 'BigQuery', values: v('active_bq'), color: 'blue' }];
          if (hasSeries(d.series, 'active_lp'))
            active.push({ id: 'active_lp', name: 'LevelPlay', values: v('active_lp'), color: 'orange', dashed: true });
          return (
            <div className="row cols-3">
              <AcqCard
                title="Active Users"
                metrics={['M-01', 'M-03', 'M-04']}
                kpi={d.kpi.active}
                source={hasSeries(d.series, 'active_lp') ? 'BigQuery, LevelPlay (nét đứt)' : 'BigQuery'}
                dates={dates}
                series={active}
                provisionalFrom={d.provisionalFrom}
                legendNote={lpNote(d)}
              />
              <AcqCard
                title="New Users"
                metrics={['M-05', 'M-06', 'M-07']}
                kpi={d.kpi.newUsers}
                source="BigQuery"
                dates={dates}
                series={[{ id: 'new_users', name: 'New Users', values: v('new_users'), color: 'green' }]}
                provisionalFrom={d.provisionalFrom}
              />
              <AcqCard
                title="Uninstall Users"
                metrics={['M-08', 'M-09', 'M-10']}
                kpi={d.kpi.uninstall}
                source="BigQuery (chỉ Android)"
                dates={dates}
                series={[{ id: 'uninstall', name: 'Uninstall Users', values: v('uninstall'), color: 'red' }]}
                provisionalFrom={d.provisionalFrom}
              />
            </div>
          );
        }}
      </Load>
    </Block>
  );
}

// ---------------- 4. Engagement ----------------

const kpiSkeleton = (n: number, chartH: number) => (
  <>
    <div className={`row cols-${n}`}>
      {Array.from({ length: n }, (_, i) => (
        <div className="card" key={i}>
          <Skeleton h={14} w={100} />
          <div style={{ height: 8 }} />
          <Skeleton h={28} w={80} />
        </div>
      ))}
    </div>
    <div style={{ height: 16 }} />
    <Skeleton h={chartH} />
  </>
);

const line = (series: Series[], dates: string[], id: string, name: string, color: ColorKey): ChartSeries => ({
  id,
  name,
  values: valuesFor(series, id, dates),
  color,
});

export function EngagementBlock({ range }: BlockProps) {
  const { state, reload } = useApi<EngagementResponse>('engagement', rangeParams(range));
  const dates = eachDay(range.from, range.to);
  return (
    <Block id="engagement" title="4. Engagement" info="Thời gian chơi và số phiên chơi của mỗi người chơi">
      <Load state={state} source="bigquery" onRetry={reload} skeleton={kpiSkeleton(3, 240)}>
        {(d) => (
          <>
            <div className="row cols-3">
              <Kpi label="Engagement time" metric="M-28" value={formatDuration(d.kpi.engagementTime)} />
              <Kpi label="Session time" metric="M-29" value={formatDuration(d.kpi.sessionTime)} />
              <Kpi label="Sessions" metric="M-30" value={formatDec2(d.kpi.sessionsPerUser)} />
            </div>
            <div className="row cols-2" style={{ marginTop: 16 }}>
              <div className="card">
                <h3 className="chart-title">Daily Engagement Time và Daily Session Time</h3>
                <Chart
                  x={{ kind: 'date', dates }}
                  panels={[
                    {
                      series: [
                        line(d.series, dates, 'engagement_time', 'Engagement time', 'blue'),
                        line(d.series, dates, 'session_time', 'Session time', 'orange'),
                      ],
                      fmt: formatDuration,
                      axisFmt: formatMMSS,
                    },
                  ]}
                  height={240}
                  label="Engagement time và Session time theo ngày"
                  provisionalFrom={d.provisionalFrom}
                />
              </div>
              <div className="card">
                <h3 className="chart-title">Sessions / Active User</h3>
                <Chart
                  x={{ kind: 'date', dates }}
                  panels={[
                    {
                      series: [line(d.series, dates, 'sessions_per_user', 'Sessions / Active User', 'blue')],
                      fmt: formatDec2,
                    },
                  ]}
                  height={240}
                  label="Sessions / Active User theo ngày"
                  provisionalFrom={d.provisionalFrom}
                />
              </div>
            </div>
          </>
        )}
      </Load>
    </Block>
  );
}

// ---------------- 5. Retention ----------------

export function RetentionBlock({ range }: BlockProps) {
  const { state, reload } = useApi<RetentionResponse>('retention', rangeParams(range));
  const dates = eachDay(range.from, range.to);
  return (
    <Block id="retention" title="5. Retention" info="Tỷ lệ người chơi mới quay lại sau 1, 3 và 7 ngày, theo ngày cài">
      <Load state={state} source="bigquery" onRetry={reload} skeleton={kpiSkeleton(3, 240)}>
        {(d) => (
          <>
            <div className="row cols-3">
              <Kpi label="Retention D1" metric="M-31" value={formatPct(d.kpi.d1)} />
              <Kpi label="Retention D3" metric="M-31" value={formatPct(d.kpi.d3)} />
              <Kpi label="Retention D7" metric="M-31" value={formatPct(d.kpi.d7)} />
            </div>
            <div className="card" style={{ marginTop: 16 }}>
              <h3 className="chart-title">Retention D1 / D3 / D7 theo ngày cohort</h3>
              <Chart
                x={{ kind: 'date', dates }}
                panels={[
                  {
                    series: [
                      line(d.series, dates, 'd1', 'D1', 'blue'),
                      line(d.series, dates, 'd3', 'D3', 'orange'),
                      line(d.series, dates, 'd7', 'D7', 'teal'),
                    ],
                    fmt: formatPct,
                    axisFmt: (v) => `${Math.round(v * 100)}%`,
                  },
                ]}
                height={240}
                label="Retention D1, D3, D7 theo ngày cohort"
                provisionalFrom={d.provisionalFrom}
              />
            </div>
          </>
        )}
      </Load>
    </Block>
  );
}

// ---------------- 6. Monetization – Ad ----------------

export function AdBlock({ range }: BlockProps) {
  const { state, reload } = useApi<AdResponse>('ad', rangeParams(range));
  const dates = eachDay(range.from, range.to);
  return (
    <Block id="ad" title="6. Monetization – Ad" info="Số lượt hiển thị quảng cáo và mức độ người chơi xem quảng cáo">
      <Load state={state} source="bigquery" onRetry={reload} skeleton={kpiSkeleton(4, 280)}>
        {(d) => {
          const top: ChartSeries[] = [
            { ...line(d.series, dates, 'impressions_bq', 'Impressions (BigQuery)', 'blue'), type: 'bar' },
          ];
          if (hasSeries(d.series, 'impressions_lp'))
            top.push({ ...line(d.series, dates, 'impressions_lp', 'Impressions (LevelPlay)', 'orange'), dashed: true });
          return (
            <>
              <div className="row cols-4">
                <Kpi label="Impressions" metric="M-32" value={formatInt(d.kpi.impressions)} />
                <Kpi label="Opt-in" metric="M-34" value={formatPct(d.kpi.optIn)} />
                <Kpi label="Impressions / DAU" metric="M-33" value={formatDec2(d.kpi.impPerDau)} />
                <Kpi label="Frequency Show" metric="M-35" value={formatDec2(d.kpi.frequency)} />
              </div>
              <div className="card" style={{ marginTop: 16 }}>
                <h3 className="chart-title">Impressions và Impressions / DAU</h3>
                <Chart
                  x={{ kind: 'date', dates }}
                  panels={[
                    { series: top, fmt: formatInt },
                    {
                      series: [line(d.series, dates, 'imp_per_dau', 'Impressions / DAU', 'teal')],
                      fmt: formatDec2,
                    },
                  ]}
                  height={280}
                  label="Impressions và Impressions / DAU theo ngày"
                  provisionalFrom={d.provisionalFrom}
                  legendNote={lpNote(d)}
                />
              </div>
            </>
          );
        }}
      </Load>
    </Block>
  );
}
