import { describe, expect, it } from 'vitest';
import { addDays, dayCount, eachDay, isIsoDate, parseDateRange, uaQuerySchema } from '../src';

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

describe('uaQuerySchema', () => {
  it('mặc định 7 ngày, tách danh sách', () => {
    expect(uaQuerySchema.parse({ campaignIds: '1,2', countries: 'VN' })).toEqual({
      campaignIds: ['1', '2'],
      countries: ['VN'],
      days: 7,
    });
  });
  it('chặn chuỗi lạ trong campaignIds (TC-63)', () => {
    expect(uaQuerySchema.safeParse({ campaignIds: "' OR 1=1 --" }).success).toBe(false);
  });
});
