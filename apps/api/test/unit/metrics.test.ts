// Test đơn vị theo 07-test-plan.md. Số mong đợi lấy từ samples/ (dữ liệu giả) và dữ liệu nhỏ viết trong test.
import { describe, expect, it, vi } from 'vitest';
import * as M from '../../src/metrics/blocks';
import { dateVN, geoTargetToIso, isoToCountryNames, isoToGeoTargets, normalizeAdFormat } from '../../src/rules';
import { loadSamples } from '../../src/sources/mock/dataset';
import { createMockFirebase } from '../../src/sources/mock/firebase';
import { createMockGoogleAds, createMockLevelPlay } from '../../src/sources/mock/others';
import type { CohortRow, DailyBqRow } from '../../src/sources/types';

const samples = loadSamples();
const fb = createMockFirebase(samples.events, () => {});
const lp = createMockLevelPlay(samples.lp);
const ads = createMockGoogleAds(samples.ads);
const TODAY = '2026-11-08';
const RANGE = { from: '2026-11-01', to: '2026-11-07' };
const RATE = 25_000;

const bqRow = (date: string, p: Partial<DailyBqRow> = {}): DailyBqRow => ({
  date,
  activeUsers: 0,
  newUsers: 0,
  uninstallUsers: 0,
  engagementMsec: 0,
  sessions: 0,
  sessionEngagementMsec: 0,
  impressions: 0,
  ...p,
});
const cohort = (cohortDate: string, size: number, returned: number[], revenueUsd = Array(8).fill(0)): CohortRow => ({
  cohortDate,
  cohortSize: size,
  returned: [size, ...returned, ...Array(7 - returned.length).fill(0)],
  revenueUsd,
});

describe('UA Cohort', () => {
  it('TC-01: Spent, Install, CPI của FAKE_TrainAway_VN_UAC ngày 01/11', async () => {
    const rows = await ads.daily({ from: '2026-11-01', to: '2026-11-01' }, { campaignIds: ['90000000001'], countryCriterionIds: null });
    const [row] = M.uaCohort({ from: '2026-11-01', to: '2026-11-01' }, rows, [], TODAY, RATE);
    expect(row!.spent).toBe(300_000);
    expect(row!.installs).toBe(120);
    expect(row!.cpi).toBe(2_500);
  });

  it('TC-13: chi 180,000đ, 0 conversion => CPI "—"', async () => {
    const rows = await ads.daily({ from: '2026-11-03', to: '2026-11-03' }, { campaignIds: null, countryCriterionIds: null });
    const [row] = M.uaCohort({ from: '2026-11-03', to: '2026-11-03' }, rows, [], TODAY, RATE);
    expect(row!.spent).toBe(180_000);
    expect(row!.cpi).toBeNull();
  });

  it('TC-14: campaign không chi tiền => Spent 0, CPI/ROAS "—"', async () => {
    const r = { from: '2026-11-01', to: '2026-11-01' };
    const rows = await ads.daily(r, { campaignIds: ['90000000002'], countryCriterionIds: null });
    const [row] = M.uaCohort(r, rows, [cohort('2026-11-01', 5, [1], Array(8).fill(1))], TODAY, RATE);
    expect(row!.spent).toBe(0);
    expect(row!.cpi).toBeNull();
    expect(row!.googleAdsRoas).toBeNull();
    expect(row!.d.every((c) => c.roas === null)).toBe(true);
  });

  it('TC-08: ROAS D0 = $1 × 25,000 / 300,000 = 8.33%, retention D0 = 100%', () => {
    const r = { from: '2026-11-01', to: '2026-11-01' };
    const ua = [{ date: '2026-11-01', costMicros: 300_000 * 1e6, conversions: 120, conversionsValue: 0 }];
    const [row] = M.uaCohort(r, ua, [cohort('2026-11-01', 10, [2], [1, 1, 1, 1, 1, 1, 1, 1])], TODAY, RATE);
    expect(row!.d[0]!.roas).toBeCloseTo(0.083333, 5);
    expect(row!.d[0]!.retention).toBe(1);
  });

  it('TC-15: cohort 05/11, hôm nay 08/11 => D0–D2 có số, D3–D7 "—"', () => {
    const r = { from: '2026-11-05', to: '2026-11-05' };
    const ua = [{ date: '2026-11-05', costMicros: 1e11, conversions: 10, conversionsValue: 0 }];
    const [row] = M.uaCohort(r, ua, [cohort('2026-11-05', 10, [3, 2, 1, 1, 1, 1, 1], Array(8).fill(1))], TODAY, RATE);
    expect(row!.d.slice(0, 3).every((c) => c.roas != null && c.retention != null)).toBe(true);
    expect(row!.d.slice(3).every((c) => c.roas === null && c.retention === null)).toBe(true);
  });

  it('TC-23: N = 7 => 7 dòng từ 01/11 tới 07/11', () => {
    expect(M.uaDates('2026-11-07', 7)).toEqual({ from: '2026-11-01', to: '2026-11-07' });
  });
});

describe('Level (samples)', () => {
  it('TC-02: level 1 có Start 2, Win 1, Drop 50%, Win Rate 50%, P-rate 50%', async () => {
    const out = M.levels(await fb.levelStats(RANGE));
    const l1 = out.levels[0]!;
    expect(l1.startUsers).toBe(2);
    expect(l1.winUsers).toBe(1);
    expect(l1.dropStartToWin).toBe(0.5);
    expect(l1.winRate).toBe(0.5);
    expect(l1.pRate).toBe(0.5);
  });

  it('TC-47: First Open 2, Start L1 2 => Drop Before Level 1 = 0 (0.00%)', async () => {
    const out = M.levels(await fb.levelStats(RANGE));
    expect(out.dropBeforeLevel1).toEqual({ count: 0, rate: 0 });
  });

  it('TC-09: Retain L2 = 319/739 = 43.17%, %Delta = −56.83%', () => {
    const base = (level: number, startUsers: number) => ({
      level,
      startUsers,
      startCount: startUsers,
      winUsers: 0,
      winCount: 0,
      iapUsers: 0,
      iapCount: 0,
      rewardedUsers: 0,
      rewardedCount: 0,
      interUsers: 0,
      interCount: 0,
      adImpressions: 0,
      adRevenueUsd: 0,
      reviveUsers: 0,
      reviveCount: 0,
    });
    const out = M.levels({ firstOpenUsers: 789, hasData: true, levels: [base(1, 739), base(2, 319)] });
    expect(out.levels[1]!.retain).toBeCloseTo(0.4317, 4);
    expect(out.levels[1]!.delta).toBeCloseTo(-0.5683, 4);
    expect(out.dropBeforeLevel1.count).toBe(50);
    expect(out.dropBeforeLevel1.rate).toBeCloseTo(0.0634, 4);
  });
});

describe('Acquisition và Engagement (samples)', () => {
  it('TC-03: 01/11 có New Users 2, Active Users 1, Engagement time 65 giây', async () => {
    const day = { from: '2026-11-01', to: '2026-11-01' };
    const bq = await fb.dailyBase(day);
    const acq = M.acquisition(day, bq, await fb.rangeDistinct(day), null);
    expect(acq.series.find((s) => s.id === 'new_users')!.points[0]!.value).toBe(2);
    expect(acq.series.find((s) => s.id === 'active_bq')!.points[0]!.value).toBe(1);
    expect(M.engagement(day, bq).kpi.engagementTime).toBe(65);
  });

  it('TC-10: New Users 10, 20, 30, 0, 0, 10, 0 => Total 70, Daily 10', () => {
    const counts = [10, 20, 30, 0, 0, 10, 0];
    const bq = counts.map((n, i) => bqRow(`2026-11-0${i + 1}`, { newUsers: n }));
    const acq = M.acquisition(RANGE, bq, { activeUsers: 0, adUsers: 0, rewardedUsers: 0, hasData: true }, null);
    expect(acq.kpi.newUsers).toEqual({ daily: 10, total: 70 });
  });

  it('TC-11/TC-21: ngày không có dữ liệu => null, khoảng rỗng => KPI null', () => {
    const acq = M.acquisition(RANGE, [bqRow('2026-11-01', { activeUsers: 5 })], { activeUsers: 5, adUsers: 0, rewardedUsers: 0, hasData: true }, null);
    expect(acq.series[0]!.points[2]!.value).toBeNull();
    const empty = M.acquisition(RANGE, [], { activeUsers: 0, adUsers: 0, rewardedUsers: 0, hasData: false }, null);
    expect(empty.kpi.active).toEqual({ daily: null, total: null });
  });

  it('TC-27: đường LevelPlay đối chiếu nằm riêng, KPI chỉ dùng BigQuery', () => {
    const acq = M.acquisition(
      { from: '2026-11-01', to: '2026-11-01' },
      [bqRow('2026-11-01', { activeUsers: 80 })],
      { activeUsers: 80, adUsers: 0, rewardedUsers: 0, hasData: true },
      [{ date: '2026-11-01', revenue: 0, impressions: 0, clicks: 0, sessions: 0, engagedSessions: 0, activeUsers: 95 }],
    );
    expect(acq.series.find((s) => s.id === 'active_lp')!.points[0]!.value).toBe(95);
    expect(acq.kpi.active).toEqual({ daily: 80, total: 80 });
  });
});

describe('LevelPlay (samples)', () => {
  it('TC-04: eCPM 01/11 = $8.3333, CTR = 4.00%', async () => {
    const out = M.levelplay(RANGE, await lp.daily(RANGE));
    expect(out.rows[0]!.ecpm).toBeCloseTo(8.3333, 4);
    expect(out.rows[0]!.ctr).toBeCloseTo(0.04, 6);
  });
  it('TC-05: eCPM dòng tổng = $8.2593, tính từ tổng số gốc', async () => {
    const out = M.levelplay(RANGE, await lp.daily(RANGE));
    expect(out.total.ecpm).toBeCloseTo(8.2593, 4);
  });
  it('TC-12: 03/11 revenue 0 => $0, eCPM/CTR/Imp per Session "—"; 04/11 không có dòng => "—"', async () => {
    const out = M.levelplay(RANGE, await lp.daily(RANGE));
    const d3 = out.rows[2]!;
    expect(d3.revenue).toBe(0);
    expect(d3.ecpm).toBeNull();
    expect(d3.ctr).toBeNull();
    expect(d3.impPerSession).toBe(0); // sessions = 95 > 0 nên 0/95 = 0
    expect(out.rows[3]!.revenue).toBeNull();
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
    const out = M.ad(r, [bqRow('2026-11-01', { activeUsers: 10 }), bqRow('2026-11-02')], { activeUsers: 10, adUsers: 0, rewardedUsers: 0, hasData: true }, null);
    const imp = out.series.find((s) => s.id === 'impressions_bq')!;
    const per = out.series.find((s) => s.id === 'imp_per_dau')!;
    expect(imp.points.map((p) => p.value)).toEqual([0, 0]);
    expect(per.points.map((p) => p.value)).toEqual([0, null]);
  });
  it('TC-28: KPI Impressions dùng BigQuery, LevelPlay chỉ là đường đối chiếu', () => {
    const r = { from: '2026-11-01', to: '2026-11-01' };
    const out = M.ad(
      r,
      [bqRow('2026-11-01', { activeUsers: 50, impressions: 100 })],
      { activeUsers: 50, adUsers: 40, rewardedUsers: 10, hasData: true },
      [{ date: '2026-11-01', revenue: 1, impressions: 150, clicks: 0, sessions: 0, engagedSessions: 0, activeUsers: 60 }],
    );
    expect(out.kpi.impressions).toBe(100);
    expect(out.series.find((s) => s.id === 'impressions_lp')!.points[0]!.value).toBe(150);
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
  it('TC-33: VN => criterion 2704 và geo.country "Vietnam"', () => {
    expect(isoToGeoTargets('VN')).toEqual([2704]);
    expect(isoToCountryNames('VN')).toEqual(['Vietnam']);
    expect(geoTargetToIso(2764)).toBe('TH');
  });
  it('TC-34: chuẩn hóa ad_format, giá trị lạ vào other và có cảnh báo', () => {
    const warn = vi.fn();
    expect(normalizeAdFormat('Rewarded Video', warn)).toBe('rewarded');
    expect(normalizeAdFormat('rewarded', warn)).toBe('rewarded');
    expect(normalizeAdFormat('Interstitial', warn)).toBe('interstitial');
    expect(normalizeAdFormat('xyz', warn)).toBe('other');
    expect(warn).toHaveBeenCalledTimes(1);
  });
});
