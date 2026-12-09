// Bảng dùng chung (TanStack Table v8): sắp xếp khi bấm tiêu đề (▲/▼), ẩn cột, phân trang,
// heat map theo từng cột (05), dòng tổng in đậm ở cuối. Dữ liệu dòng đã sắp xếp dùng lại cho CSV (F-13a).

import {
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type PaginationState,
  type SortingState,
  type Table,
  type VisibilityState,
} from '@tanstack/react-table';
import { useMemo, type ReactNode } from 'react';
import type { MetricId } from '../content/metrics';
import { buildCsv, csvFileName, downloadCsv, pctRaw, type CsvColumn, type CsvValue } from '../lib/csv';
import { format, tableDate, type Fmt } from '../lib/format';
import { columnRange, heatLevel } from '../lib/heatmap';
import { Info, Skeleton } from './ui';

export interface Col<T> {
  id: string;
  header: string;
  metric?: MetricId;
  /** Giá trị dùng để sắp xếp, tô heat map và xuất CSV. */
  value: (r: T) => number | string | null;
  fmt?: Fmt;
  /** Hiển thị riêng (mặc định: format(value, fmt)). */
  cell?: (r: T) => ReactNode;
  heat?: boolean;
  /** Cột ngày: căn trái, hiển thị DD/MM/YYYY. */
  date?: boolean;
  sticky?: boolean;
  /** Cột CSV riêng (mặc định: một cột, đơn vị theo fmt). */
  csv?: CsvColumn<T>[];
}

const UNIT: Partial<Record<Fmt, string>> = { pct: ' (%)', pp: ' (%)', usd: ' (USD)', vnd: ' (VND)', duration: ' (giây)' };

export function useDataTable<T>(opts: {
  rows: T[];
  cols: Col<T>[];
  sorting: SortingState;
  onSortingChange: (s: SortingState) => void;
  visibility?: VisibilityState;
  pagination?: PaginationState;
  onPaginationChange?: (p: PaginationState) => void;
}): Table<T> {
  const { rows, cols, sorting, onSortingChange, visibility, pagination, onPaginationChange } = opts;
  const columns = useMemo<ColumnDef<T>[]>(
    () =>
      cols.map((c) => ({
        id: c.id,
        accessorFn: (r: T) => c.value(r) ?? undefined,
        sortUndefined: 'last',
        sortingFn: 'basic',
        sortDescFirst: !(c.date || c.sticky),
      })),
    [cols],
  );
  return useReactTable<T>({
    data: rows,
    columns,
    state: { sorting, columnVisibility: visibility ?? {}, ...(pagination ? { pagination } : {}) },
    onSortingChange: (u) => onSortingChange(typeof u === 'function' ? u(sorting) : u),
    onPaginationChange: (u) => pagination && onPaginationChange?.(typeof u === 'function' ? u(pagination) : u),
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    ...(pagination ? { getPaginationRowModel: getPaginationRowModel() } : {}),
    autoResetPageIndex: false,
  });
}

function renderCell<T>(c: Col<T>, r: T): ReactNode {
  if (c.cell) return c.cell(r);
  const v = c.value(r);
  if (c.date) return tableDate(String(v));
  return format(typeof v === 'number' ? v : null, c.fmt ?? 'int');
}

/** Xuất đúng các dòng (đã lọc, đã sắp xếp, mọi trang) và các cột đang hiển thị (F-13a). */
export function exportCsv<T>(table: Table<T>, cols: Col<T>[], name: string, from: string, to: string) {
  const visible = cols.filter((c) => table.getColumn(c.id)?.getIsVisible() !== false);
  const csvCols = visible.flatMap<CsvColumn<T>>(
    (c) =>
      c.csv ?? [
        {
          header: `${c.header}${c.fmt ? (UNIT[c.fmt] ?? '') : ''}`,
          value: (r: T): CsvValue => {
            const v = c.value(r);
            if (c.date) return tableDate(String(v));
            return c.fmt === 'pct' || c.fmt === 'pp' ? pctRaw(v as number | null) : v;
          },
        },
      ],
  );
  const rows = table.getPrePaginationRowModel().rows.map((r) => r.original);
  downloadCsv(buildCsv(csvCols, rows), csvFileName(name, from, to));
}

export function DataTable<T>({
  table,
  cols,
  label,
  total,
  loading,
  skeletonRows = 8,
}: {
  table: Table<T>;
  cols: Col<T>[];
  label: string;
  total?: T | null;
  loading?: boolean;
  skeletonRows?: number;
}) {
  const visible = cols.filter((c) => table.getColumn(c.id)?.getIsVisible() !== false);
  const all = table.getPrePaginationRowModel().rows;
  const ranges = useMemo(() => {
    const m = new Map<string, ReturnType<typeof columnRange>>();
    for (const c of cols) if (c.heat) m.set(c.id, columnRange(all.map((r) => c.value(r.original) as number | null)));
    return m;
  }, [all, cols]);

  return (
    <div className="table-scroll">
      <table className="data" aria-label={label}>
        <thead>
          <tr>
            {visible.map((c) => {
              const col = table.getColumn(c.id)!;
              const dir = col.getIsSorted();
              const cls = [c.date || c.sticky ? 'left' : '', c.sticky ? 'sticky-col' : ''].join(' ').trim();
              return (
                <th
                  key={c.id}
                  className={cls || undefined}
                  aria-sort={dir === 'asc' ? 'ascending' : dir === 'desc' ? 'descending' : 'none'}
                >
                  <span className="th-inner">
                    <button type="button" className="sort-btn" onClick={col.getToggleSortingHandler()}>
                      {c.header}
                      <span aria-hidden>{dir === 'asc' ? ' ▲' : dir === 'desc' ? ' ▼' : ''}</span>
                    </button>
                    {c.metric && <Info metric={c.metric} />}
                  </span>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {loading
            ? Array.from({ length: skeletonRows }, (_, i) => (
                <tr key={i}>
                  {visible.map((c) => (
                    <td key={c.id}>
                      <Skeleton h={14} />
                    </td>
                  ))}
                </tr>
              ))
            : table.getRowModel().rows.map((row) => (
                <tr key={row.id}>
                  {visible.map((c) => {
                    const v = c.value(row.original);
                    const h = c.heat ? heatLevel(typeof v === 'number' ? v : null, ranges.get(c.id) ?? null) : 0;
                    const cls = [
                      c.date || c.sticky ? 'left' : '',
                      c.sticky ? 'sticky-col' : '',
                      h ? `heat-${h}` : '',
                    ]
                      .join(' ')
                      .trim();
                    return (
                      <td key={c.id} className={cls || undefined}>
                        {renderCell(c, row.original)}
                      </td>
                    );
                  })}
                </tr>
              ))}
          {!loading && total && (
            <tr className="total">
              {visible.map((c, i) => (
                <td key={c.id} className={i === 0 ? 'left' : undefined}>
                  {i === 0 ? 'Tổng' : renderCell(c, total)}
                </td>
              ))}
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
