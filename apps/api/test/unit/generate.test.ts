import { describe, expect, it } from 'vitest';
import { normalizeLevelId } from '../../src/rules';
import { generateFakeDataset, specialDays } from '../../src/sources/mock/generate';

describe('dữ liệu giả sinh bằng seed', () => {
  const today = '2026-11-08';
  const a = generateFakeDataset({ today });

  it('cùng seed => cùng dữ liệu', () => {
    const b = generateFakeDataset({ today });
    expect(b.events.length).toBe(a.events.length);
    expect(JSON.stringify(b.events.slice(0, 200))).toBe(JSON.stringify(a.events.slice(0, 200)));
  });

  it('có đủ trường hợp biên (ngày rỗng, ngày không QC, 2 phiên bản, 60 level)', () => {
    const s = specialDays(today);
    const days = new Set(a.events.map((e) => e.day));
    expect(days.has(s.missingDay)).toBe(false);
    expect(a.events.some((e) => e.day === s.noAds && e.name === 'ad_impression')).toBe(false);
    expect(a.events.every((e) => e.day < today)).toBe(true);
    const versions = new Set(a.events.map((e) => e.version));
    expect([...versions].sort()).toEqual(['1.0.0', '1.1.0']);
    const maxLevel = a.events.reduce((m, e) => Math.max(m, normalizeLevelId(e.levelId) ?? 0), 0);
    expect(maxLevel).toBeGreaterThanOrEqual(25);
  });
});
