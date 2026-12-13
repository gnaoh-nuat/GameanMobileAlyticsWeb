import { describe, expect, it } from 'vitest';
import { METRICS } from '../src/content/metrics';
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
    { level: 1, startUsers: 300, retain: 1, name: 'Tiếng Việt, "có dấu"' },
    { level: 2, startUsers: 180, retain: null, name: 'x' },
  ];
  const csv = buildCsv(
    [
      { header: 'Level', value: (r: (typeof rows)[number]) => r.level },
      { header: 'Users Start Level', value: (r) => r.startUsers },
      { header: 'Retain Level (%)', value: (r) => pctRaw(r.retain) },
      { header: 'Tên', value: (r) => r.name },
    ],
    rows,
  );
  it('bắt đầu bằng BOM, số thô, ô "—" thành ô trống, có escape', () => {
    expect(csv.startsWith('﻿')).toBe(true);
    const lines = csv.slice(1).trim().split('\r\n');
    expect(lines[0]).toBe('Level,Users Start Level,Retain Level (%),Tên');
    expect(lines[1]).toBe('1,300,100,"Tiếng Việt, ""có dấu"""');
    expect(lines[2]).toBe('2,180,,x');
  });
  it('tên file có tên bảng và khoảng ngày', () => {
    expect(csvFileName('level-detail', '2026-11-01', '2026-11-07')).toBe('level-detail_01-11-2026_07-11-2026.csv');
  });
  it('phần trăm xuất dạng số thô theo đơn vị %', () => {
    expect(pctRaw(0.04)).toBe(4);
    expect(pctRaw(null)).toBeNull();
  });
});

describe('heat map (TC-51, phần đơn vị)', () => {
  it('nhỏ nhất bậc 1, lớn nhất bậc 4, "—" không tô', () => {
    const vals = [1.25, 0.98, 0, null];
    const r = columnRange(vals);
    expect(heatLevel(1.25, r)).toBe(4);
    expect(heatLevel(0, r)).toBe(1);
    expect(heatLevel(null, r)).toBe(0);
    expect(heatLevel(0.7, r)).toBe(3);
  });
});

describe('METRICS (5 khối đã tinh gọn theo MongoDB)', () => {
  it('chỉ giữ 23 chỉ số hợp lệ, M-28 ghi rõ xấp xỉ, không còn chỉ số LevelPlay/UA/uninstall/pRate/adRevenue', () => {
    expect(Object.keys(METRICS)).toEqual([
      'M-01',
      'M-03',
      'M-04',
      'M-05',
      'M-06',
      'M-07',
      'M-28',
      'M-29',
      'M-30',
      'M-31',
      'M-32',
      'M-33',
      'M-34',
      'M-35',
      'M-36',
      'M-37',
      'M-38',
      'M-39',
      'M-40',
      'M-41',
      'M-42',
      'M-43',
      'M-44',
    ]);
    expect(METRICS['M-28'].def).toContain('xấp xỉ từ audience_track.duration');
    const serialized = JSON.stringify(METRICS);
    expect(serialized).not.toMatch(/LevelPlay|Google Ads|Uninstall|ROAS|CPI|pRate|Ad Revenue|eCPM|IAP|Revive/i);
  });
});
