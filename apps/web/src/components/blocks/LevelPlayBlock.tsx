// Khối 2: LevelPlay Unity theo ngày (F-02, F-03, F-13). Ngày theo UTC (BR-02).

import type { LevelPlayResponse, LevelPlayRow } from '@trainaway/contract';
import type { SortingState } from '@tanstack/react-table';
import { Download } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useApi } from '../../api';
import { format, tableDate } from '../../lib/format';
import { Chart } from '../Chart';
import { DataTable, exportCsv, useDataTable, type Col } from '../DataTable';
import { Select } from '../Select';
import { Block, Skeleton } from '../ui';
import { Load, rangeParams, type BlockProps } from './common';

type Key = Exclude<keyof LevelPlayRow, 'date'>;

const METRIC_COLS: Col<LevelPlayRow>[] = (
  [
    ['revenue', 'Revenue', 'M-11', 'usd'],
    ['impressions', 'Impressions', 'M-12', 'int'],
    ['ecpm', 'eCPM', 'M-13', 'usd'],
    ['clicks', 'Clicks', 'M-14', 'int'],
    ['ctr', 'CTR', 'M-15', 'pct'],
    ['sessions', 'Sessions', 'M-16', 'int'],
    ['engagedSessions', 'Engaged Sessions', 'M-17', 'int'],
    ['impPerSession', 'Imp / Session', 'M-18', 'dec2'],
    ['impPerEngagedSession', 'Imp / Engaged Session', 'M-19', 'dec2'],
    ['revenuePerActiveUser', 'Revenue / Active User', 'M-20', 'usd'],
    ['sessionsPerActiveUser', 'Sessions / Active User', 'M-21', 'dec2'],
    ['impPerActiveUser', 'Imp / Active User', 'M-22', 'dec2'],
    ['activeUsers', 'Active Users', 'M-02', 'int'],
  ] as const
).map(([id, header, metric, fmt]) => ({
  id,
  header,
  metric,
  fmt,
  heat: true,
  value: (r: LevelPlayRow) => r[id as Key],
}));

const COLS: Col<LevelPlayRow>[] = [{ id: 'date', header: 'Ngày', date: true, value: (r) => r.date }, ...METRIC_COLS];

function matches(r: LevelPlayRow, q: string): boolean {
  if (!q) return true;
  if (tableDate(r.date).includes(q)) return true;
  return METRIC_COLS.some((c) => {
    const v = c.value(r);
    return typeof v === 'number' && format(v, c.fmt!).includes(q);
  });
}

function MetricSelect({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="field">
      <span className="muted small">{label}</span>
      <Select
        value={value}
        options={METRIC_COLS.map((c) => ({ value: c.id, label: c.header }))}
        onChange={onChange}
      />
    </label>
  );
}

function LevelPlayContent({ d, range }: { d: LevelPlayResponse; range: BlockProps['range'] }) {
  const [top, setTop] = useState('revenue');
  const [bottom, setBottom] = useState('impressions');
  const [query, setQuery] = useState('');
  const [sorting, setSorting] = useState<SortingState>([{ id: 'date', desc: false }]);

  const rows = useMemo(() => d.rows.filter((r) => matches(r, query.trim())), [d.rows, query]);
  const table = useDataTable({ rows, cols: COLS, sorting, onSortingChange: setSorting });

  const dates = d.rows.map((r) => r.date);
  const panel = (id: string, color: 'blue' | 'orange') => {
    const c = METRIC_COLS.find((x) => x.id === id)!;
    return {
      series: [{ id, name: c.header, values: d.rows.map((r) => c.value(r) as number | null), color }],
      fmt: (v: number | null) => format(v, c.fmt!),
      axisFmt: c.fmt === 'usd' ? (v: number) => `$${v}` : undefined,
    };
  };
  const sort = sorting[0] ?? { id: 'date', desc: false };

  return (
    <>
      <div className="toolbar">
        <MetricSelect label="Biểu đồ trên" value={top} onChange={setTop} />
        <MetricSelect label="Biểu đồ dưới" value={bottom} onChange={setBottom} />
      </div>
      <Chart
        x={{ kind: 'date', dates }}
        panels={[panel(top, 'blue'), panel(bottom, 'orange')]}
        height={280}
        label="Chỉ số LevelPlay theo ngày (UTC)"
        provisionalFrom={d.provisionalFrom}
      />
      <div className="toolbar">
        <input
          className="ctl"
          type="search"
          placeholder="Tìm ngày (DD/MM) hoặc giá trị"
          aria-label="Tìm trong bảng LevelPlay"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <label className="field">
          <span className="muted small">Sắp xếp theo</span>
          <Select
            value={sort.id}
            options={COLS.map((c) => ({ value: c.id, label: c.header }))}
            onChange={(v) => setSorting([{ id: v, desc: sort.desc }])}
          />
        </label>
        <button type="button" className="btn" aria-pressed={!sort.desc} onClick={() => setSorting([{ id: sort.id, desc: false }])}>
          Tăng dần
        </button>
        <button type="button" className="btn" aria-pressed={sort.desc} onClick={() => setSorting([{ id: sort.id, desc: true }])}>
          Giảm dần
        </button>
        <span className="grow" />
        <span className="muted small" aria-live="polite">
          {rows.length} / {d.rows.length} dòng
        </span>
        <button type="button" className="btn" onClick={() => exportCsv(table, COLS, 'levelplay', range.from, range.to)}>
          <Download size={14} aria-hidden /> Xuất CSV
        </button>
      </div>
      <DataTable table={table} cols={COLS} label="LevelPlay theo ngày" total={d.total} />
    </>
  );
}

export function LevelPlayBlock({ range }: BlockProps) {
  const { state, reload } = useApi<LevelPlayResponse>('levelplay', rangeParams(range));
  return (
    <Block
      id="levelplay"
      title="2. LevelPlay Unity theo ngày"
      info="Doanh thu và lượt hiển thị quảng cáo do LevelPlay báo cáo. Nguồn: LevelPlay"
      badge={<span className="muted small">Ngày theo UTC</span>}
    >
      <Load
        state={state}
        source="levelplay"
        onRetry={reload}
        skeleton={
          <>
            <Skeleton h={280} />
            <div style={{ height: 16 }} />
            <Skeleton h={300} />
          </>
        }
      >
        {(d) => <LevelPlayContent d={d} range={range} />}
      </Load>
    </Block>
  );
}
