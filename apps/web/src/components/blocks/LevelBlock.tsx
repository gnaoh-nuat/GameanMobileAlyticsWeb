// Khối 7: Level Analysis Overview (F-10) và Detail Metrics by Level (F-11, F-12, F-13).
// Một dropdown phiên bản app chung cho cả khối (Q-40). Bảng Detail dùng chung dữ liệu với Overview, phân trang ở trình duyệt.

import type { LevelOverviewResponse, LevelRow } from '@trainaway/contract';
import type { PaginationState, SortingState, VisibilityState } from '@tanstack/react-table';
import { Columns3, Download } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useApi } from '../../api';
import { formatInt, formatPct } from '../../lib/format';
import { Chart } from '../Chart';
import { DataTable, exportCsv, useDataTable, type Col } from '../DataTable';
import { Select } from '../Select';
import { Block, Info, Kpi, Skeleton } from '../ui';
import { Load, rangeParams, type BlockProps } from './common';

const COLS: Col<LevelRow>[] = [
  { id: 'level', header: 'Level', sticky: true, value: (r) => r.level },
  { id: 'startUsers', header: 'Users Start Level', metric: 'M-37', fmt: 'int', heat: true, value: (r) => r.startUsers },
  { id: 'retain', header: 'Retain Level', metric: 'M-40', fmt: 'pct', value: (r) => r.retain },
  { id: 'delta', header: '%Delta', metric: 'M-41', fmt: 'pp', value: (r) => r.delta },
  { id: 'playPerUser', header: 'Play/User', metric: 'M-42', fmt: 'dec2', value: (r) => r.playPerUser },
  { id: 'dropStartToWin', header: 'Drop From Start To Win', metric: 'M-43', fmt: 'pct', heat: true, value: (r) => r.dropStartToWin },
  { id: 'winRate', header: 'Win Rate', metric: 'M-44', fmt: 'pct', heat: true, value: (r) => r.winRate },
  { id: 'pRate', header: 'P-rate', metric: 'M-45', fmt: 'pct', value: (r) => r.pRate },
  { id: 'rewardUserRate', header: '%User Ad Reward', metric: 'M-46', fmt: 'pct', heat: true, value: (r) => r.rewardUserRate },
  { id: 'rewardPerUser', header: 'Ads Reward/User', metric: 'M-47', fmt: 'dec2', value: (r) => r.rewardPerUser },
  { id: 'interUserRate', header: '%User Ad Inter', metric: 'M-48', fmt: 'pct', heat: true, value: (r) => r.interUserRate },
  { id: 'interPerUser', header: 'Ads Inter/User', metric: 'M-49', fmt: 'dec2', heat: true, value: (r) => r.interPerUser },
  { id: 'adRevenue', header: 'Doanh thu QC', metric: 'M-50', fmt: 'usd', value: (r) => r.adRevenue },
  { id: 'ecpm', header: 'eCPM', metric: 'M-51', fmt: 'usd', value: (r) => r.ecpm },
  { id: 'revenuePerUser', header: 'Doanh thu/User', metric: 'M-52', fmt: 'usd', value: (r) => r.revenuePerUser },
  { id: 'reviveUserRate', header: '%User Revive', metric: 'M-53', fmt: 'pct', value: (r) => r.reviveUserRate },
  { id: 'avgRevive', header: 'Avg Revive', metric: 'M-54', fmt: 'dec2', value: (r) => r.avgRevive },
];

const PAGE_SIZES = [10, 25, 50, 100];

function ColumnMenu({ visibility, onChange }: { visibility: VisibilityState; onChange: (v: VisibilityState) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);
  return (
    <div className="colmenu" ref={ref}>
      <button type="button" className="btn" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <Columns3 size={14} aria-hidden /> Tuỳ chọn cột
      </button>
      {open && (
        <div className="colmenu-pop" role="group" aria-label="Chọn cột hiển thị">
          {COLS.slice(1).map((c) => (
            <label key={c.id}>
              <input
                type="checkbox"
                checked={visibility[c.id] !== false}
                onChange={(e) => onChange({ ...visibility, [c.id]: e.target.checked })}
              />
              {c.header}
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

function Detail({ levels, range }: { levels: LevelRow[]; range: BlockProps['range'] }) {
  const [sorting, setSorting] = useState<SortingState>([{ id: 'level', desc: false }]);
  const [visibility, setVisibility] = useState<VisibilityState>({});
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 25 });
  const table = useDataTable({
    rows: levels,
    cols: COLS,
    sorting,
    onSortingChange: setSorting,
    visibility,
    pagination,
    onPaginationChange: setPagination,
  });
  const pages = Math.max(1, table.getPageCount());
  useEffect(() => {
    if (pagination.pageIndex >= pages) setPagination((p) => ({ ...p, pageIndex: 0 }));
  }, [pages, pagination.pageIndex]);

  return (
    <div className="card" style={{ marginTop: 16 }}>
      <h3 className="chart-title">
        Detail Metrics by Level <Info text="Các chỉ số theo từng level của nhóm người chơi mở game lần đầu trong khoảng ngày" />
      </h3>
      <div className="toolbar">
        <ColumnMenu visibility={visibility} onChange={setVisibility} />
        <label className="field">
          <span className="muted small">Hiển thị</span>
          <Select
            value={String(pagination.pageSize)}
            options={PAGE_SIZES.map((n) => ({ value: String(n), label: String(n) }))}
            onChange={(v) => setPagination({ pageIndex: 0, pageSize: Number(v) })}
          />
        </label>
        <span className="grow" />
        <button type="button" className="btn" onClick={() => exportCsv(table, COLS, 'level-detail', range.from, range.to)}>
          <Download size={14} aria-hidden /> Xuất CSV
        </button>
      </div>
      <DataTable table={table} cols={COLS} label="Detail Metrics by Level" />
      <div className="pager">
        <button type="button" className="btn" disabled={!table.getCanPreviousPage()} onClick={() => table.previousPage()}>
          Prev
        </button>
        <span>
          Page {Math.min(pagination.pageIndex + 1, pages)} / {pages}
        </span>
        <button type="button" className="btn" disabled={!table.getCanNextPage()} onClick={() => table.nextPage()}>
          Next
        </button>
      </div>
    </div>
  );
}

function Overview({ d, range, appVersion }: { d: LevelOverviewResponse; range: BlockProps['range']; appVersion: string }) {
  if (!d.hasLevelData)
    return <div className="empty">{appVersion ? 'Phiên bản này chưa có dữ liệu level' : 'Chưa có dữ liệu level từ game'}</div>;
  const x = { kind: 'level' as const, levels: d.levels.map((l) => l.level) };
  const drop = d.dropBeforeLevel1;
  return (
    <>
      <div className="row cols-3">
        <Kpi label="First Open Users" metric="M-36" value={formatInt(d.firstOpenUsers)} />
        <Kpi label="User Start Level 1" metric="M-37" value={formatInt(d.startLevel1)} />
        <Kpi
          label="Drop Before Level 1"
          metric="M-38"
          value={drop.count == null ? '—' : `${formatInt(drop.count)} (${formatPct(drop.rate)})`}
        />
      </div>
      <div className="row cols-2" style={{ marginTop: 16 }}>
        <div className="card">
          <h3 className="chart-title">
            Retain User by Level <Info metric="M-40" />
          </h3>
          <Chart
            x={x}
            panels={[
              {
                series: [{ id: 'retain', name: 'Retain', type: 'bar', color: 'blue', values: d.levels.map((l) => l.retain) }],
                fmt: formatPct,
                axisFmt: (v) => `${Math.round(v * 100)}%`,
              },
            ]}
            height={240}
            label="Retain User theo level"
          />
        </div>
        <div className="card">
          <h3 className="chart-title">
            Win Rate by Level <Info metric="M-44" />
          </h3>
          <Chart
            x={x}
            panels={[
              {
                series: [{ id: 'winRate', name: 'Win Rate', color: 'blue', values: d.levels.map((l) => l.winRate) }],
                fmt: formatPct,
                axisFmt: (v) => `${Math.round(v * 100)}%`,
              },
            ]}
            height={240}
            label="Win Rate theo level"
          />
        </div>
      </div>
      <div className="card" style={{ marginTop: 16 }}>
        <h3 className="chart-title">
          IAP & Reward by Level <Info metric="M-55" /> <Info metric="M-56" />
        </h3>
        <Chart
          x={x}
          panels={[
            {
              series: [{ id: 'iap', name: 'Total IAP', type: 'bar', color: 'purple', values: d.levels.map((l) => l.totalIap) }],
              fmt: formatInt,
            },
            {
              series: [
                { id: 'reward', name: 'Total Reward', type: 'bar', color: 'blue', values: d.levels.map((l) => l.totalReward) },
              ],
              fmt: formatInt,
            },
          ]}
          height={320}
          label="IAP và Reward theo level"
        />
      </div>
      <Detail levels={d.levels} range={range} />
    </>
  );
}

export function LevelBlock({ range, appVersions }: BlockProps & { appVersions: string[] }) {
  const [appVersion, setAppVersion] = useState('');
  const { state, reload } = useApi<LevelOverviewResponse>('level/overview', { ...rangeParams(range), appVersion });
  return (
    <Block
      id="level"
      title="7. Level Analysis"
      info="Người chơi mở game lần đầu trong khoảng ngày đã đi tới level nào, thắng/thua và xem quảng cáo ra sao ở từng level"
      right={
        <label className="field">
          <span className="muted small">Phiên bản</span>
          <Select
            value={appVersion}
            options={[{ value: '', label: 'Tất cả phiên bản' }, ...appVersions.map((v) => ({ value: v, label: v }))]}
            onChange={setAppVersion}
          />
        </label>
      }
    >
      <Load
        state={state}
        source="bigquery"
        onRetry={reload}
        skeleton={
          <>
            <Skeleton h={80} />
            <div style={{ height: 16 }} />
            <Skeleton h={240} />
          </>
        }
      >
        {(d) => <Overview d={d} range={range} appVersion={appVersion} />}
      </Load>
    </Block>
  );
}
