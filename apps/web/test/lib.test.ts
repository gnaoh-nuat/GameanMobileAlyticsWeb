import { describe, expect, it } from 'vitest';
import { buildCsv, csvFileName, pctRaw } from '../src/lib/csv';
import {
  chartDate,
  formatDec2,
  formatDuration,
  formatInt,
  formatMMSS,
  formatPct,
  formatPp,
  formatUsd,
  formatVnd,
  tableDate,
} from '../src/lib/format';
import { columnRange, heatLevel } from '../src/lib/heatmap';

describe('định dạng (02, F-08)', () => {
  it('số, phần trăm, tiền, thời gian', () => {
    expect(formatInt(1114)).toBe('1,114');
    expect(formatInt(190.6)).toBe('191');
    expect(formatPct(0.1883)).toBe('18.83%');
    expect(formatPp(-0.56834)).toBe('−56.83%');
    expect(formatUsd(8.333333)).toBe('$8.3333');
    expect(formatUsd(0)).toBe('$0.0000');
    expect(formatVnd(2500)).toBe('2,500đ');
    expect(formatVnd(472260)).toBe('472,260đ');
    expect(formatDuration(65)).toBe('00:01:05');
    expect(formatDuration(495)).toBe('00:08:15');
    expect(formatMMSS(251)).toBe('04:11');
    expect(formatDec2(1.966)).toBe('1.97');
  });
  it('TC-18: null, NaN, Infinity => "—"', () => {
    for (const v of [null, undefined, NaN, Infinity]) {
      expect(formatInt(v)).toBe('—');
      expect(formatPct(v)).toBe('—');
      expect(formatUsd(v)).toBe('—');
      expect(formatDuration(v)).toBe('—');
    }
  });
  it('TC-54: ngày biểu đồ DD/MM, bảng DD/MM/YYYY', () => {
    expect(chartDate('2026-11-02')).toBe('02/11');
    expect(tableDate('2026-11-02')).toBe('02/11/2026');
  });
});

describe('CSV (TC-52, phần đơn vị)', () => {
  const rows = [
    { date: '2026-11-01', spent: 300000, cpi: 2500, name: 'Tiếng Việt, "có dấu"' },
    { date: '2026-11-03', spent: 180000, cpi: null, name: 'x' },
  ];
  const csv = buildCsv(
    [
      { header: 'Ngày', value: (r: (typeof rows)[number]) => tableDate(r.date) },
      { header: 'Spent (VND)', value: (r) => r.spent },
      { header: 'CPI (VND)', value: (r) => r.cpi },
      { header: 'Tên', value: (r) => r.name },
    ],
    rows,
  );
  it('bắt đầu bằng BOM, số thô, ô "—" thành ô trống, có escape', () => {
    expect(csv.startsWith('﻿')).toBe(true);
    const lines = csv.slice(1).trim().split('\r\n');
    expect(lines[0]).toBe('Ngày,Spent (VND),CPI (VND),Tên');
    expect(lines[1]).toBe('01/11/2026,300000,2500,"Tiếng Việt, ""có dấu"""');
    expect(lines[2]).toBe('03/11/2026,180000,,x');
  });
  it('tên file có tên bảng và khoảng ngày', () => {
    expect(csvFileName('ua-cohort', '2026-11-01', '2026-11-07')).toBe('ua-cohort_01-11-2026_07-11-2026.csv');
  });
  it('phần trăm xuất dạng số thô theo đơn vị %', () => {
    expect(pctRaw(0.04)).toBe(4);
    expect(pctRaw(null)).toBeNull();
  });
});

describe('heat map (TC-39, TC-51, phần đơn vị)', () => {
  it('nhỏ nhất bậc 1, lớn nhất bậc 4, "—" không tô', () => {
    const vals = [1.25, 0.98, 0, null];
    const r = columnRange(vals);
    expect(heatLevel(1.25, r)).toBe(4);
    expect(heatLevel(0, r)).toBe(1);
    expect(heatLevel(null, r)).toBe(0);
    expect(heatLevel(0.7, r)).toBe(3);
  });
});
