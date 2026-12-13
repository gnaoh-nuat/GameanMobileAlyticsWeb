// Công thức chỉ số theo docs/02-metrics.md. Hàm thuần: nhận số gốc từ lớp nguồn MongoDB, trả phần dữ liệu của từng khối.

import {
  addDays,
  dayCount,
  type DateRange,
  type DailyTotal,
  type LevelRow,
  type Num,
  type Series,
} from '@trainaway/contract';
import type { CohortRow, DailyRow, LevelBase, RangeDistinct } from '../sources/types';
import { meanOrNull, safeDiv, seriesByDay, sumOrNull, values } from './common';

// ---------- 1. Acquisition (M-01 → M-07) ----------

/** Daily = SUM / N (N = số ngày lịch); Total theo tham số. */
function dailyTotal(series: Series, range: DateRange, total: Num): DailyTotal {
  const sum = sumOrNull(values(series));
  return { daily: sum == null ? null : sum / dayCount(range.from, range.to), total: sum == null ? null : total };
}

export function acquisition(range: DateRange, daily: DailyRow[], distinct: RangeDistinct) {
  const active = seriesByDay('active_users', range, daily, (r) => r.activeUsers);
  const fresh = seriesByDay('new_users', range, daily, (r) => r.newUsers);
  return {
    kpi: {
      active: dailyTotal(active, range, distinct.hasData ? distinct.activeUsers : null), // M-03, M-04
      newUsers: dailyTotal(fresh, range, sumOrNull(values(fresh))), // M-06, M-07
    },
    series: [active, fresh],
  };
}

// ---------- 2. Engagement (M-28 → M-30) ----------

export function engagement(range: DateRange, daily: DailyRow[]) {
  const engagementTime = seriesByDay('engagement_time', range, daily, (r) => safeDiv(r.engagementSec, r.activeUsers));
  const sessionTime = seriesByDay('session_time', range, daily, (r) => safeDiv(r.engagementSec, r.sessions));
  const perUser = seriesByDay('sessions_per_user', range, daily, (r) => safeDiv(r.sessions, r.activeUsers));
  const inRange = daily.filter((r) => r.date >= range.from && r.date <= range.to);
  const sum = (f: (r: DailyRow) => number) => (inRange.length ? inRange.reduce((a, r) => a + f(r), 0) : null);
  const sessions = sum((r) => r.sessions);
  const totalEngSec = sum((r) => r.engagementSec);
  return {
    kpi: {
      engagementTime: meanOrNull(values(engagementTime)), // M-28: trung bình các ngày
      sessionTime: safeDiv(totalEngSec, sessions), // M-29
      sessionsPerUser: safeDiv(sessions, sum((r) => r.activeUsers)), // M-30
    },
    series: [engagementTime, sessionTime, perUser],
  };
}

// ---------- 3. Retention (M-31) ----------

const RETENTION_N = [1, 3, 7] as const;

export function retention(range: DateRange, cohorts: CohortRow[], today: string) {
  const series: Series[] = [];
  const kpi: Record<string, Num> = {};
  for (const n of RETENTION_N) {
    let num = 0;
    let den = 0;
    const s = seriesByDay(
      `d${n}`,
      range,
      cohorts.map((c) => ({ ...c, date: c.cohortDate })),
      (c) => {
        if (c.cohortSize === 0 || addDays(c.date, n) >= today) return null;
        num += c.returned[n]!;
        den += c.cohortSize;
        return c.returned[n]! / c.cohortSize;
      },
    );
    series.push(s);
    kpi[`d${n}`] = den > 0 ? num / den : null; // trung bình có trọng số (Q-19)
  }
  return { kpi: { d1: kpi.d1 ?? null, d3: kpi.d3 ?? null, d7: kpi.d7 ?? null }, series };
}

// ---------- 4. Monetization – Ad (M-32 → M-35) ----------

export function ad(range: DateRange, daily: DailyRow[], distinct: RangeDistinct) {
  const imp = seriesByDay('impressions', range, daily, (r) => r.impressions);
  const perDau = seriesByDay('imp_per_dau', range, daily, (r) => safeDiv(r.impressions, r.activeUsers));
  const inRange = daily.filter((r) => r.date >= range.from && r.date <= range.to);
  const totalImp = sumOrNull(values(imp));
  const totalDau = inRange.length ? inRange.reduce((a, r) => a + r.activeUsers, 0) : null;
  return {
    kpi: {
      impressions: totalImp, // M-32
      optIn: distinct.hasData ? safeDiv(distinct.rewardedUsers, distinct.activeUsers) : null, // M-34
      impPerDau: safeDiv(totalImp, totalDau), // M-33
      frequency: distinct.hasData ? safeDiv(totalImp, distinct.adUsers) : null, // M-35
    },
    series: [imp, perDau],
  };
}

// ---------- 5. Level Analysis (M-36 → M-44) ----------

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
