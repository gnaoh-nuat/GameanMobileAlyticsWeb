// Khối 3: Daily UA Cohort (F-04, F-05, F-13). Đổi khoảng ngày thì tải lại ngay;
// chiến dịch, quốc gia và N chỉ áp dụng khi bấm "Lấy dữ liệu" (Q-40).

import type { UaCohortResponse, UaFiltersResponse, UaRow } from '@trainaway/contract';
import type { SortingState } from '@tanstack/react-table';
import { Download, RotateCw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useApi } from '../../api';
import { pctRaw } from '../../lib/csv';
import { formatPct } from '../../lib/format';
import { DataTable, exportCsv, useDataTable, type Col } from '../DataTable';
import { Select } from '../Select';
import { Block, ErrorBanner } from '../ui';
import { type BlockProps } from './common';

const D_COLS: Col<UaRow>[] = Array.from({ length: 8 }, (_, n) => ({
  id: `d${n}`,
  header: `D${n}`,
  metric: 'M-27' as const,
  fmt: 'pct' as const,
  value: (r: UaRow) => r.d[n]?.roas ?? null,
  cell: (r: UaRow) => (
    <span className="roas-cell">
      {formatPct(r.d[n]?.roas)}
      <span className="sub">{formatPct(r.d[n]?.retention)}</span>
    </span>
  ),
  csv: [
    { header: `ROAS_D${n} (%)`, value: (r: UaRow) => pctRaw(r.d[n]?.roas) },
    { header: `Retention_D${n} (%)`, value: (r: UaRow) => pctRaw(r.d[n]?.retention) },
  ],
}));

const COLS: Col<UaRow>[] = [
  { id: 'date', header: 'Ngày', date: true, value: (r) => r.date },
  { id: 'spent', header: 'Spent', metric: 'M-23', fmt: 'vnd', value: (r) => r.spent },
  { id: 'cpi', header: 'CPI', metric: 'M-25', fmt: 'vnd', value: (r) => r.cpi },
  { id: 'installs', header: 'Install / Ads conv.', metric: 'M-24', fmt: 'int', value: (r) => r.installs },
  { id: 'googleAdsRoas', header: 'Google Ads ROAS', metric: 'M-26', fmt: 'pct', value: (r) => r.googleAdsRoas },
  ...D_COLS,
];

interface Applied {
  campaignId: string;
  country: string;
  days: number;
}
const NO_FILTER: Applied = { campaignId: '', country: '', days: 7 };

export function UaCohortBlock({ range }: BlockProps) {
  const filters = useApi<UaFiltersResponse>('ua-filters', {});
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState<Applied>(NO_FILTER);
  const [applied, setApplied] = useState<Applied>(NO_FILTER);
  const [sorting, setSorting] = useState<SortingState>([{ id: 'date', desc: false }]);

  const params = {
    from: range.from,
    to: range.to,
    campaignIds: applied.campaignId,
    countries: applied.country,
    days: String(applied.days),
  };
  const { state, reload } = useApi<UaCohortResponse>('ua-cohort', params);
  const rows = state.status === 'ok' ? state.data.rows : [];
  const table = useDataTable({ rows, cols: COLS, sorting, onSortingChange: setSorting });

  const campaigns = filters.state.status === 'ok' ? filters.state.data.campaigns : [];
  const countries = filters.state.status === 'ok' ? filters.state.data.countries : [];
  const shownCampaigns = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? campaigns.filter((c) => c.name.toLowerCase().includes(q) || c.id.includes(q)) : campaigns;
  }, [campaigns, search]);

  const daysValid = Number.isInteger(draft.days) && draft.days >= 1 && draft.days <= 366;
  const filtered = applied.campaignId !== '' || applied.country !== '';
  const noResult = filtered && rows.length > 0 && rows.every((r) => !r.spent && !r.installs);
  const clear = () => {
    setSearch('');
    setDraft(NO_FILTER);
    setApplied(NO_FILTER);
  };

  return (
    <Block
      id="ua-cohort"
      title="3. Daily UA Cohort"
      info="Chi phí Google Ads, số lượt cài và ROAS D0–D7 theo ngày cài. Nguồn: Google Ads và BigQuery"
    >
      <div className="toolbar">
        <input
          className="ctl"
          type="search"
          placeholder="Tìm tên hoặc ID campaign"
          aria-label="Tìm campaign"
          style={{ width: 220 }}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Select
          aria-label="Chiến dịch"
          value={draft.campaignId}
          options={[
            { value: '', label: 'Tất cả chiến dịch' },
            ...shownCampaigns.map((c) => ({ value: c.id, label: `${c.name} (${c.id})` })),
          ]}
          onChange={(v) => setDraft({ ...draft, campaignId: v })}
        />
        <Select
          aria-label="Quốc gia"
          value={draft.country}
          options={[{ value: '', label: 'Tất cả quốc gia' }, ...countries.map((c) => ({ value: c, label: c }))]}
          onChange={(v) => setDraft({ ...draft, country: v })}
        />
        <label className="field">
          <span className="muted small">Số ngày</span>
          <input
            className="ctl"
            type="number"
            min={1}
            max={366}
            value={Number.isNaN(draft.days) ? '' : draft.days}
            onChange={(e) => setDraft({ ...draft, days: e.target.valueAsNumber })}
          />
        </label>
        <label className="field">
          <span className="muted small">Sắp xếp theo</span>
          <Select
            value={sorting[0]?.id ?? 'date'}
            options={COLS.map((c) => ({ value: c.id, label: c.header }))}
            onChange={(v) => setSorting([{ id: v, desc: v !== 'date' }])}
          />
        </label>
        <button type="button" className="btn btn-primary" disabled={!daysValid} onClick={() => setApplied(draft)}>
          Lấy dữ liệu
        </button>
        <button type="button" className="btn" onClick={reload}>
          <RotateCw size={14} aria-hidden /> Tải lại bảng ROAS
        </button>
        <button
          type="button"
          className="btn"
          disabled={state.status !== 'ok'}
          onClick={() => exportCsv(table, COLS, 'ua-cohort', range.from, range.to)}
        >
          <Download size={14} aria-hidden /> Xuất CSV
        </button>
      </div>
      {filters.state.status === 'error' && (
        <ErrorBanner error={filters.state.error} fallback="googleads" onRetry={filters.reload} />
      )}
      {state.status === 'error' ? (
        <ErrorBanner error={state.error} fallback="googleads" onRetry={reload} />
      ) : noResult ? (
        <div className="empty">
          Không có dữ liệu cho bộ lọc này{' '}
          <button type="button" className="btn" onClick={clear}>
            Xóa bộ lọc
          </button>
        </div>
      ) : (
        <DataTable
          table={table}
          cols={COLS}
          label="Daily UA Cohort"
          loading={state.status === 'loading'}
          skeletonRows={Math.min(applied.days, 10)}
        />
      )}
    </Block>
  );
}
