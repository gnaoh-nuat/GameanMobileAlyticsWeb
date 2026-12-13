import { describe, expect, it } from 'vitest';
import * as contract from '../src';
import {
  addDays,
  dayCount,
  eachDay,
  ERROR_CODES,
  isIsoDate,
  levelQuerySchema,
  parseDateRange,
  SOURCE_LABELS,
} from '../src';

describe('dates', () => {
  it('cộng ngày qua cuối tháng, không phụ thuộc múi giờ', () => {
    expect(addDays('2026-10-31', 1)).toBe('2026-11-01');
    expect(addDays('2026-11-01', -1)).toBe('2026-10-31');
  });
  it('đếm và liệt kê ngày gồm cả hai đầu', () => {
    expect(dayCount('2026-11-01', '2026-11-07')).toBe(7);
    expect(eachDay('2026-11-01', '2026-11-03')).toEqual(['2026-11-01', '2026-11-02', '2026-11-03']);
  });
  it('từ chối ngày không tồn tại', () => {
    expect(isIsoDate('2026-02-30')).toBe(false);
    expect(isIsoDate('abc')).toBe(false);
  });
});

describe('parseDateRange (TC-22, phần đơn vị)', () => {
  it('chấp nhận khoảng hợp lệ', () => {
    expect(parseDateRange({ from: '2026-11-01', to: '2026-11-07' })).toEqual({
      ok: true,
      value: { from: '2026-11-01', to: '2026-11-07' },
    });
  });
  it('từ chối from > to', () => {
    expect(parseDateRange({ from: '2026-11-07', to: '2026-11-01' })).toEqual({ ok: false, code: 'range_inverted' });
  });
  it('từ chối ngày sai dạng', () => {
    expect(parseDateRange({ from: 'abc', to: '2026-11-01' })).toEqual({ ok: false, code: 'invalid_date' });
  });
  it('từ chối khoảng hơn 366 ngày', () => {
    expect(parseDateRange({ from: '2025-01-01', to: '2026-02-04' })).toEqual({ ok: false, code: 'range_too_long' });
  });
});

describe('levelQuerySchema', () => {
  it('chấp nhận appVersion hợp lệ và phân trang', () => {
    expect(levelQuerySchema.parse({ appVersion: '1.9.0', page: '2', pageSize: '25' })).toEqual({
      appVersion: '1.9.0',
      page: 2,
      pageSize: 25,
    });
  });
  it('chặn appVersion có ký tự lạ', () => {
    expect(levelQuerySchema.safeParse({ appVersion: "1.0; DROP" }).success).toBe(false);
  });
});

describe('contract alignment (MongoDB 5-block pruning)', () => {
  it('SourceName chỉ còn mongodb và ERROR_CODES khớp spec', () => {
    expect(Object.keys(SOURCE_LABELS)).toEqual(['mongodb']);
    expect(SOURCE_LABELS.mongodb).toBe('MongoDB');
    expect(ERROR_CODES).toEqual(['quota', 'network', 'config', 'unknown']);
    expect('uaQuerySchema' in contract).toBe(false);
  });
});
