// Xuất CSV theo F-13: UTF-8 có BOM, số thô (không phân cách hàng nghìn, không ký hiệu tiền),
// đơn vị ghi ở tiêu đề cột, ô "—" thành ô trống, tên file có tên bảng và khoảng ngày.

import { tableDate } from './format';

export type CsvValue = string | number | null | undefined;
export interface CsvColumn<T> {
  header: string;
  value: (row: T) => CsvValue;
}

function cell(v: CsvValue): string {
  if (v == null || (typeof v === 'number' && !Number.isFinite(v))) return '';
  const s = String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function buildCsv<T>(columns: CsvColumn<T>[], rows: T[]): string {
  const lines = [columns.map((c) => cell(c.header)).join(',')];
  for (const r of rows) lines.push(columns.map((c) => cell(c.value(r))).join(','));
  return `﻿${lines.join('\r\n')}\r\n`;
}

/** ua-cohort_01-11-2026_07-11-2026.csv */
export function csvFileName(table: string, from: string, to: string): string {
  const d = (iso: string) => tableDate(iso).replace(/\//g, '-');
  return `${table}_${d(from)}_${d(to)}.csv`;
}

/** Tỷ số → số phần trăm thô cho cột có đơn vị (%). */
export const pctRaw = (v: number | null | undefined) => (v == null ? null : v * 100);

export function downloadCsv(content: string, fileName: string) {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
