// Công thức chỉ số theo docs/02-metrics.md. Hàm thuần: nhận số gốc từ lớp nguồn, trả phần dữ liệu của từng khối.

import {
  addDays,
  dayCount,
  eachDay,
  type DateRange,
  type DailyTotal,
  type LevelPlayRow,
  type LevelRow,
  type Num,
  type RoasCell,
  type Series,
  type UaRow,
} from '@trainaway/contract';
import type { CohortRow, DailyBqRow, LevelBase, LpDailyRow, RangeDistinct, UaDailyRow } from '../sources/types';
import { meanOrNull, safeDiv, seriesByDay, sumOrNull, values } from './common';

// ---------- 1. Acquisition (M-01 → M-10) ----------

/** Daily = SUM / N (N = số ngày lịch, Q-40); Total theo tham số. */
function dailyTotal(series: Series, range: DateRange, total: Num): DailyTotal {
  const sum = sumOrNull(values(series));
  return { daily: sum == null ? null : sum / dayCount(range.from, range.to), total: sum == null ? null : total };
}

export function acquisition(range: DateRange, bq: DailyBqRow[], distinct: RangeDistinct, lp: LpDailyRow[] | null) {
  const active = seriesByDay('active_bq', range, bq, (r) => r.activeUsers);
  const fresh = seriesByDay('new_users', range, bq, (r) => r.newUsers);
  const uninstall = seriesByDay('uninstall', range, bq, (r) => r.uninstallUsers);
  const series = [active, fresh, uninstall];
  if (lp) series.splice(1, 0, seriesByDay('active_lp', range, lp, (r) => r.activeUsers));
  return {
    kpi: {
      active: dailyTotal(active, range, distinct.hasData ? distinct.activeUsers : null), // M-03, M-04
      newUsers: dailyTotal(fresh, range, sumOrNull(values(fresh))), // M-06, M-07
      uninstall: dailyTotal(uninstall, range, sumOrNull(values(uninstall))), // M-09, M-10
    },
    series,
  };
}

// ---------- 2. LevelPlay (M-11 → M-22, BR-10) ----------

function lpRow(date: string, r: Omit<LpDailyRow, 'date'> | null): LevelPlayRow {
  if (!r) {
    return {
      date,
      revenue: null,
      impressions: null,
      ecpm: null,
      clicks: null,
      ctr: null,
      sessions: null,
      engagedSessions: null,
      impPerSession: null,
      impPerEngagedSession: null,
      revenuePerActiveUser: null,
      sessionsPerActiveUser: null,
      impPerActiveUser: null,
      activeUsers: null,
    };
  }
  const ecpm = safeDiv(r.revenue, r.impressions);
  return {
    date,
    revenue: r.revenue,
    impressions: r.impressions,
    ecpm: ecpm == null ? null : ecpm * 1000, // M-13
    clicks: r.clicks,
    ctr: safeDiv(r.clicks, r.impressions), // M-15
    sessions: r.sessions,
    engagedSessions: r.engagedSessions,
    impPerSession: safeDiv(r.impressions, r.sessions), // M-18
    impPerEngagedSession: safeDiv(r.impressions, r.engagedSessions), // M-19
    revenuePerActiveUser: safeDiv(r.revenue, r.activeUsers), // M-20
    sessionsPerActiveUser: safeDiv(r.sessions, r.activeUsers), // M-21
    impPerActiveUser: safeDiv(r.impressions, r.activeUsers), // M-22
    activeUsers: r.activeUsers,
  };
}

export function levelplay(range: DateRange, lp: LpDailyRow[]) {
  const byDate = new Map(lp.map((r) => [r.date, r]));
  const rows = eachDay(range.from, range.to).map((d) => lpRow(d, byDate.get(d) ?? null));
  const present = lp.filter((r) => r.date >= range.from && r.date <= range.to);
  const total = lpRow(
    'total',
    present.length
      ? present.reduce(
          (a, r) => ({
            revenue: a.revenue + r.revenue,
            impressions: a.impressions + r.impressions,
            clicks: a.clicks + r.clicks,
            sessions: a.sessions + r.sessions,
            engagedSessions: a.engagedSessions + r.engagedSessions,
            activeUsers: a.activeUsers + r.activeUsers,
          }),
          { revenue: 0, impressions: 0, clicks: 0, sessions: 0, engagedSessions: 0, activeUsers: 0 },
        )
      : null,
  );
  return { rows, total };
}

// ---------- 3. UA Cohort (M-23 → M-27) ----------

export const ROAS_DAYS = 8; // D0 … D7

/** N dòng lùi từ `to`, gồm cả ngày `to` (Q-22, Q-40). */
export function uaDates(to: string, days: number): DateRange {
  return { from: addDays(to, -(days - 1)), to };
}

export function uaCohort(
  range: DateRange,
  ads: UaDailyRow[],
  cohorts: CohortRow[],
  today: string,
  usdVndRate: number,
): UaRow[] {
  const adsByDate = new Map(ads.map((r) => [r.date, r]));
  const cohortByDate = new Map(cohorts.map((c) => [c.cohortDate, c]));
  return eachDay(range.from, range.to).map((date) => {
    const a = adsByDate.get(date);
    const spent = a ? a.costMicros / 1e6 : null; // M-23, VND
    const installs = a ? a.conversions : null; // M-24
    const c = cohortByDate.get(date);
    const d: RoasCell[] = [];
    for (let n = 0; n < ROAS_DAYS; n++) {
      const matured = addDays(date, n) < today; // hôm nay chưa có dữ liệu (M-31, Q-40)
      const retention =
        matured && c && c.cohortSize > 0 ? (n === 0 ? 1 : c.returned[n]! / c.cohortSize) : null;
      const roas = matured && c ? safeDiv(c.revenueUsd[n]! * usdVndRate, spent) : null;
      d.push({ roas, retention });
    }
    return {
      date,
      spent,
      installs,
      cpi: safeDiv(spent, installs), // M-25
      googleAdsRoas: a ? safeDiv(a.conversionsValue, spent) : null, // M-26
      d,
    };
  });
}

// ---------- 4. Engagement (M-28 → M-30) ----------

export function engagement(range: DateRange, bq: DailyBqRow[]) {
  const engagementTime = seriesByDay('engagement_time', range, bq, (r) => safeDiv(r.engagementMsec / 1000, r.activeUsers));
  const sessionTime = seriesByDay('session_time', range, bq, (r) => safeDiv(r.sessionEngagementMsec / 1000, r.sessions));
  const perUser = seriesByDay('sessions_per_user', range, bq, (r) => safeDiv(r.sessions, r.activeUsers));
  const inRange = bq.filter((r) => r.date >= range.from && r.date <= range.to);
  const sum = (f: (r: DailyBqRow) => number) => (inRange.length ? inRange.reduce((a, r) => a + f(r), 0) : null);
  const sessions = sum((r) => r.sessions);
  return {
    kpi: {
      engagementTime: meanOrNull(values(engagementTime)), // M-28: trung bình các ngày
      sessionTime: safeDiv(sum((r) => r.sessionEngagementMsec / 1000), sessions), // M-29
      sessionsPerUser: safeDiv(sessions, sum((r) => r.activeUsers)), // M-30
    },
    series: [engagementTime, sessionTime, perUser],
  };
}

// ---------- 5. Retention (M-31) ----------

const RETENTION_N = [1, 3, 7] as const;

export function retention(range: DateRange, cohorts: CohortRow[], today: string) {
  const series: Series[] = [];
  const kpi: Record<string, Num> = {};
  for (const n of RETENTION_N) {
    let num = 0;
    let den = 0;
    const s = seriesByDay(`d${n}`, range, cohorts.map((c) => ({ ...c, date: c.cohortDate })), (c) => {
      if (c.cohortSize === 0 || addDays(c.date, n) >= today) return null;
      num += c.returned[n]!;
      den += c.cohortSize;
      return c.returned[n]! / c.cohortSize;
    });
    series.push(s);
    kpi[`d${n}`] = den > 0 ? num / den : null; // trung bình có trọng số (Q-19)
  }
  return { kpi: { d1: kpi.d1 ?? null, d3: kpi.d3 ?? null, d7: kpi.d7 ?? null }, series };
}

// ---------- 6. Monetization – Ad (M-32 → M-35) ----------

export function ad(range: DateRange, bq: DailyBqRow[], distinct: RangeDistinct, lp: LpDailyRow[] | null) {
  const imp = seriesByDay('impressions_bq', range, bq, (r) => r.impressions);
  const perDau = seriesByDay('imp_per_dau', range, bq, (r) => safeDiv(r.impressions, r.activeUsers));
  const series = [imp, perDau];
  if (lp) series.splice(1, 0, seriesByDay('impressions_lp', range, lp, (r) => r.impressions));
  const inRange = bq.filter((r) => r.date >= range.from && r.date <= range.to);
  const totalImp = sumOrNull(values(imp));
  const totalDau = inRange.length ? inRange.reduce((a, r) => a + r.activeUsers, 0) : null;
  return {
    kpi: {
      impressions: totalImp, // M-32
      optIn: distinct.hasData ? safeDiv(distinct.rewardedUsers, distinct.activeUsers) : null, // M-34
      impPerDau: safeDiv(totalImp, totalDau), // M-33
      frequency: distinct.hasData ? safeDiv(totalImp, distinct.adUsers) : null, // M-35
    },
    series,
  };
}

// ---------- 7. Level Analysis (M-36 → M-56) ----------

export function levels(base: LevelBase) {
  const maxLevel = base.levels.reduce((m, l) => Math.max(m, l.level), 0);
  const byLevel = new Map(base.levels.map((l) => [l.level, l]));
  const start1 = byLevel.get(1)?.startUsers ?? 0;
  const rows: LevelRow[] = [];
  let prevRetain: Num = null;
  for (let level = 1; level <= maxLevel; level++) {
    const b = byLevel.get(level);
    const start = b?.startUsers ?? 0;
    const retain = safeDiv(start, start1); // M-40
    rows.push({
      level,
      startUsers: start, // M-37
      winUsers: b?.winUsers ?? 0, // M-39
      retain,
      delta: level === 1 ? 0 : retain == null || prevRetain == null ? null : retain - prevRetain, // M-41
      playPerUser: safeDiv(b?.startCount ?? 0, start), // M-42
      dropStartToWin: safeDiv(start - (b?.winUsers ?? 0), start), // M-43
      winRate: safeDiv(b?.winCount ?? 0, b?.startCount ?? 0), // M-44
      pRate: safeDiv(b?.iapUsers ?? 0, start), // M-45
      rewardUserRate: safeDiv(b?.rewardedUsers ?? 0, start), // M-46
      rewardPerUser: safeDiv(b?.rewardedCount ?? 0, start), // M-47
      interUserRate: safeDiv(b?.interUsers ?? 0, start), // M-48
      interPerUser: safeDiv(b?.interCount ?? 0, start), // M-49
      adRevenue: b ? b.adRevenueUsd : null, // M-50
      ecpm: (() => {
        const v = safeDiv(b?.adRevenueUsd ?? 0, b?.adImpressions ?? 0);
        return v == null ? null : v * 1000;
      })(), // M-51
      revenuePerUser: safeDiv(b?.adRevenueUsd ?? 0, start), // M-52
      reviveUserRate: safeDiv(b?.reviveUsers ?? 0, start), // M-53
      avgRevive: safeDiv(b?.reviveCount ?? 0, start), // M-54
      totalIap: b?.iapCount ?? 0, // M-55
      totalReward: b?.rewardedCount ?? 0, // M-56
    });
    prevRetain = retain;
  }
  const firstOpen = base.hasData ? base.firstOpenUsers : null;
  const startLevel1 = base.hasData ? start1 : null;
  const dropCount = firstOpen == null || startLevel1 == null ? null : firstOpen - startLevel1;
  return {
    hasLevelData: base.levels.length > 0,
    firstOpenUsers: firstOpen, // M-36
    startLevel1,
    dropBeforeLevel1: { count: dropCount, rate: safeDiv(dropCount, firstOpen) }, // M-38
    levels: rows,
  };
}
