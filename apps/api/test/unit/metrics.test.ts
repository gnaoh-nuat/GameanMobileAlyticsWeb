// Test đơn vị theo 07-test-plan.md. Số mong đợi lấy từ samples/sample_fake_events.json và dữ liệu nhỏ viết trong test.
import { describe, expect, it, vi } from 'vitest';
import * as M from '../../src/metrics/blocks';
import { dateVN, normalizeAdFormat, normalizeLevelId } from '../../src/rules';
import { loadSamples } from '../../src/sources/mock/dataset';
import { createMockSource } from '../../src/sources/mock/firebase';
import type { CohortRow, DailyRow } from '../../src/sources/types';

const TODAY = '2026-11-08';
const RANGE = { from: '2026-11-01', to: '2026-11-07' };
const samples = loadSamples();
const src = createMockSource(samples.events, () => TODAY, () => {});

const dailyRow = (date: string, p: Partial<DailyRow> = {}): DailyRow => ({
  date,
  activeUsers: 0,
  newUsers: 0,
  engagementSec: 0,
  sessions: 0,
  impressions: 0,
  ...p,
});
const cohort = (cohortDate: string, size: number, returned: number[]): CohortRow => ({
  cohortDate,
  cohortSize: size,
  returned: [size, ...returned, ...Array(7 - returned.length).fill(0)],
});

describe('Level (samples)', () => {
  it('TC-02: level 1 có Start 2, Win 1, Drop 50%, Win Rate 50%', async () => {
    const out = M.levels(await src.levelStats(RANGE));
    const l1 = out.levels[0]!;
    expect(l1.level).toBe(1);
    expect(l1.startUsers).toBe(2);
    expect(l1.winUsers).toBe(1);
    expect(l1.dropStartToWin).toBe(0.5);
    expect(l1.winRate).toBe(0.5);
  });

  it('TC-47: First Open 2, Start L1 2 => Drop Before Level 1 = 0 (0.00%)', async () => {
    const out = M.levels(await src.levelStats(RANGE));
    expect(out.firstOpenUsers).toBe(2);
    expect(out.startLevel1).toBe(2);
    expect(out.dropBeforeLevel1).toEqual({ count: 0, rate: 0 });
  });

  it('TC-09: Retain L2 = 319/739 = 43.17%, %Delta = −56.83%', () => {
    const base = (level: number, startUsers: number) => ({
      level,
      startUsers,
      startCount: startUsers,
      winUsers: 0,
      winCount: 0,
    });
    const out = M.levels({ firstOpenUsers: 789, hasData: true, levels: [base(1, 739), base(2, 319)] });
    expect(out.levels[1]!.retain).toBeCloseTo(0.4317, 4);
    expect(out.levels[1]!.delta).toBeCloseTo(-0.5683, 4);
    expect(out.dropBeforeLevel1.count).toBe(50);
    expect(out.dropBeforeLevel1.rate).toBeCloseTo(0.0634, 4);
  });
});

describe('Acquisition và Engagement (samples)', () => {
  it('TC-03: 01/11 có New Users 2, Active Users 2, Engagement time 32.5 giây', async () => {
    const day = { from: '2026-11-01', to: '2026-11-01' };
    const daily = await src.dailyBase(day);
    const acq = M.acquisition(day, daily, await src.rangeDistinct(day));
    expect(acq.series.find((s) => s.id === 'new_users')!.points[0]!.value).toBe(2);
    expect(acq.series.find((s) => s.id === 'active_users')!.points[0]!.value).toBe(2);
    expect(M.engagement(day, daily).kpi.engagementTime).toBe(32.5);
    expect(M.engagement(day, daily).kpi.sessionTime).toBe(32.5);
    expect(M.engagement(day, daily).kpi.sessionsPerUser).toBe(1);
  });

  it('TC-10: New Users 10, 20, 30, 0, 0, 10, 0 => Total 70, Daily 10', () => {
    const counts = [10, 20, 30, 0, 0, 10, 0];
    const daily = counts.map((n, i) => dailyRow(`2026-11-0${i + 1}`, { newUsers: n }));
    const acq = M.acquisition(RANGE, daily, { activeUsers: 0, adUsers: 0, rewardedUsers: 0, hasData: true });
    expect(acq.kpi.newUsers).toEqual({ daily: 10, total: 70 });
  });

  it('TC-11/TC-21: ngày không có dữ liệu => null, khoảng rỗng => KPI null', () => {
    const acq = M.acquisition(
      RANGE,
      [dailyRow('2026-11-01', { activeUsers: 5 })],
      { activeUsers: 5, adUsers: 0, rewardedUsers: 0, hasData: true },
    );
    expect(acq.series[0]!.points[2]!.value).toBeNull();
    const empty = M.acquisition(RANGE, [], { activeUsers: 0, adUsers: 0, rewardedUsers: 0, hasData: false });
    expect(empty.kpi.active).toEqual({ daily: null, total: null });
  });
});

describe('Retention', () => {
  it('TC-06: D1 chỉ tính user hoạt động đúng ngày d+1 => 20.00%', () => {
    const out = M.retention({ from: '2026-11-01', to: '2026-11-01' }, [cohort('2026-11-01', 10, [2, 1])], TODAY);
    expect(out.series[0]!.points[0]!.value).toBe(0.2);
  });
  it('TC-07: KPI D1 là trung bình có trọng số => 12.50%', () => {
    const out = M.retention(
      { from: '2026-11-01', to: '2026-11-02' },
      [cohort('2026-11-01', 10, [2]), cohort('2026-11-02', 30, [3])],
      TODAY,
    );
    expect(out.kpi.d1).toBe(0.125);
  });
  it('TC-16: D1 = 0 user quay lại => 0 (vẫn vẽ điểm)', () => {
    const out = M.retention({ from: '2026-11-01', to: '2026-11-01' }, [cohort('2026-11-01', 10, [0])], TODAY);
    expect(out.series[0]!.points[0]!.value).toBe(0);
  });
  it('TC-15: cohort 05/11 không có D3, D7 khi hôm nay 08/11', () => {
    const out = M.retention({ from: '2026-11-05', to: '2026-11-05' }, [cohort('2026-11-05', 10, [1, 1, 1, 1, 1, 1, 1])], TODAY);
    expect(out.series.map((s) => s.points[0]!.value)).toEqual([0.1, null, null]);
  });
});

describe('Ad', () => {
  it('TC-17: Impressions 0 => 0; Impressions/DAU = 0 nếu DAU > 0, "—" nếu DAU = 0', () => {
    const r = { from: '2026-11-01', to: '2026-11-02' };
    const out = M.ad(
      r,
      [dailyRow('2026-11-01', { activeUsers: 10 }), dailyRow('2026-11-02')],
      { activeUsers: 10, adUsers: 0, rewardedUsers: 0, hasData: true },
    );
    const imp = out.series.find((s) => s.id === 'impressions')!;
    const per = out.series.find((s) => s.id === 'imp_per_dau')!;
    expect(imp.points.map((p) => p.value)).toEqual([0, 0]);
    expect(per.points.map((p) => p.value)).toEqual([0, null]);
  });

  it('TC-28: KPI Impressions, Opt-in và Frequency Show', () => {
    const r = { from: '2026-11-01', to: '2026-11-01' };
    const out = M.ad(
      r,
      [dailyRow('2026-11-01', { activeUsers: 50, impressions: 100 })],
      { activeUsers: 50, adUsers: 40, rewardedUsers: 10, hasData: true },
    );
    expect(out.kpi.impressions).toBe(100);
    expect(out.kpi.impPerDau).toBe(2);
    expect(out.kpi.frequency).toBe(2.5);
    expect(out.kpi.optIn).toBe(0.2);
  });
});

describe('Business rules', () => {
  it('TC-24: 31/10 16:30 UTC => ngày 31/10 theo UTC+7 (23:30)', () => {
    const ts = Date.parse('2026-10-31T16:30:00Z') * 1000;
    expect(dateVN(ts)).toBe('2026-10-31');
    expect(dateVN(Date.parse('2026-10-31T17:00:00Z') * 1000)).toBe('2026-11-01');
  });

  it('TC-34: chuẩn hóa ad_format, giá trị lạ vào other và có cảnh báo', () => {
    const warn = vi.fn();
    expect(normalizeAdFormat('Rewarded Video', warn)).toBe('rewarded');
    expect(normalizeAdFormat('rewarded_video', warn)).toBe('rewarded');
    expect(normalizeAdFormat('rewarded', warn)).toBe('rewarded');
    expect(normalizeAdFormat('Interstitial', warn)).toBe('interstitial');
    expect(normalizeAdFormat('xyz', warn)).toBe('other');
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('BR-13: chuẩn hóa level_id (0-indexed & Lv_xxxx)', () => {
    expect(normalizeLevelId('0')).toBe(1);
    expect(normalizeLevelId('1')).toBe(2);
    expect(normalizeLevelId('103')).toBe(104);
    expect(normalizeLevelId(0)).toBe(1);
    expect(normalizeLevelId('Lv_0001')).toBe(1);
    expect(normalizeLevelId('Lv_0009')).toBe(9);
    expect(normalizeLevelId('')).toBeNull();
    expect(normalizeLevelId(null)).toBeNull();
    expect(normalizeLevelId('bad')).toBeNull();
  });
});
