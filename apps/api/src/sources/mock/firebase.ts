// Firebase/BigQuery giả: tính "số gốc" từ danh sách event trong bộ nhớ, theo đúng ánh xạ ở 04.
// Adapter live sẽ tính cùng các số này bằng SQL trên events_* hoặc đọc dashboard_agg.

import { addDays, eachDay, type DateRange } from '@trainaway/contract';
import { normalizeAdFormat, type AdFormat } from '../../rules';
import { EVENTS } from '../event-names';
import type { CohortRow, DailyBqRow, FirebaseSource, FirebaseUaFilter, LevelBase, LevelBaseRow, RangeDistinct } from '../types';
import type { RawEvent } from './dataset';

interface UserInfo {
  firstOpenDay: string;
  version: string;
  country: string | null;
  trafficSource: string | null;
}

const MAX_N = 7;

export function createMockFirebase(events: RawEvent[], warn: (msg: string) => void = console.warn): FirebaseSource {
  const byDay = new Map<string, RawEvent[]>();
  const byUser = new Map<string, RawEvent[]>();
  const users = new Map<string, UserInfo>();
  const cohortByDay = new Map<string, string[]>();
  const activeDays = new Map<string, Set<string>>();
  const revenueByUserDay = new Map<string, Map<string, number>>();
  const formatCache = new Map<string | null, AdFormat>();

  const adFormat = (e: RawEvent): AdFormat => {
    let f = formatCache.get(e.adFormat);
    if (!f) {
      f = normalizeAdFormat(e.adFormat, warn);
      formatCache.set(e.adFormat, f);
    }
    return f;
  };

  for (const e of events) {
    push(byDay, e.day, e);
    push(byUser, e.user, e);
    if (e.name === EVENTS.firstOpen && !users.has(e.user)) {
      users.set(e.user, { firstOpenDay: e.day, version: e.version, country: e.country, trafficSource: e.trafficSource });
      push(cohortByDay, e.day, e.user);
    }
    if (e.name === EVENTS.userEngagement) {
      const s = activeDays.get(e.user) ?? new Set<string>();
      s.add(e.day);
      activeDays.set(e.user, s);
    }
    if ((e.name === EVENTS.adImpression || e.name === EVENTS.inAppPurchase) && e.valueUsd != null) {
      const m = revenueByUserDay.get(e.user) ?? new Map<string, number>();
      m.set(e.day, (m.get(e.day) ?? 0) + e.valueUsd);
      revenueByUserDay.set(e.user, m);
    }
  }

  return {
    async dailyBase(r: DateRange): Promise<DailyBqRow[]> {
      const rows: DailyBqRow[] = [];
      for (const date of eachDay(r.from, r.to)) {
        const list = byDay.get(date);
        if (!list) continue; // ngày không có bảng => "—" (R-02)
        const active = new Set<string>();
        const fresh = new Set<string>();
        const removed = new Set<string>();
        const sessions = new Set<string>();
        let engagementMsec = 0;
        let sessionEngagementMsec = 0;
        let impressions = 0;
        for (const e of list) {
          if (e.name === EVENTS.userEngagement) active.add(e.user);
          else if (e.name === EVENTS.firstOpen) fresh.add(e.user);
          else if (e.name === EVENTS.appRemove) removed.add(e.user);
          else if (e.name === EVENTS.sessionStart && e.sessionId) sessions.add(`${e.user}|${e.sessionId}`);
          else if (e.name === EVENTS.adImpression) impressions++;
          if (e.engMsec != null) {
            engagementMsec += e.engMsec;
            if (e.sessionId) sessionEngagementMsec += e.engMsec;
          }
        }
        rows.push({
          date,
          activeUsers: active.size,
          newUsers: fresh.size,
          uninstallUsers: removed.size,
          engagementMsec,
          sessions: sessions.size,
          sessionEngagementMsec,
          impressions,
        });
      }
      return rows;
    },

    async rangeDistinct(r: DateRange): Promise<RangeDistinct> {
      const active = new Set<string>();
      const ad = new Set<string>();
      const rewarded = new Set<string>();
      let hasData = false;
      for (const date of eachDay(r.from, r.to)) {
        const list = byDay.get(date);
        if (!list) continue;
        hasData = true;
        for (const e of list) {
          if (e.name === EVENTS.userEngagement) active.add(e.user);
          else if (e.name === EVENTS.adImpression) {
            ad.add(e.user);
            if (adFormat(e) === 'rewarded') rewarded.add(e.user);
          }
        }
      }
      return { activeUsers: active.size, adUsers: ad.size, rewardedUsers: rewarded.size, hasData };
    },

    async cohortDaily(r: DateRange, f: FirebaseUaFilter): Promise<CohortRow[]> {
      const rows: CohortRow[] = [];
      for (const date of eachDay(r.from, r.to)) {
        if (!byDay.has(date)) continue;
        const cohort = (cohortByDay.get(date) ?? []).filter((u) => {
          const info = users.get(u)!;
          if (f.campaignNames && !(info.trafficSource && f.campaignNames.includes(info.trafficSource))) return false;
          if (f.countryNames && !(info.country && f.countryNames.includes(info.country))) return false;
          return true;
        });
        const returned = Array<number>(MAX_N + 1).fill(0);
        const revenueUsd = Array<number>(MAX_N + 1).fill(0);
        for (const u of cohort) {
          const days = activeDays.get(u);
          const rev = revenueByUserDay.get(u);
          let cum = 0;
          for (let n = 0; n <= MAX_N; n++) {
            const d = addDays(date, n);
            if (days?.has(d)) returned[n]!++;
            cum += rev?.get(d) ?? 0;
            revenueUsd[n]! += cum;
          }
        }
        rows.push({ cohortDate: date, cohortSize: cohort.length, returned, revenueUsd });
      }
      return rows;
    },

    async levelStats(r: DateRange, appVersion?: string): Promise<LevelBase> {
      const acc = new Map<number, Acc>();
      let firstOpenUsers = 0;
      let hasData = false;
      for (const date of eachDay(r.from, r.to)) {
        if (byDay.has(date)) hasData = true;
        for (const u of cohortByDay.get(date) ?? []) {
          if (appVersion && users.get(u)!.version !== appVersion) continue;
          firstOpenUsers++;
          for (const e of byUser.get(u) ?? []) {
            if (e.day > r.to || e.level == null) continue; // tính tới hết ngày kết thúc (Q-40)
            if (appVersion && e.version !== appVersion) continue;
            const a = getAcc(acc, e.level);
            switch (e.name) {
              case EVENTS.levelStart:
                a.start.add(u);
                a.startCount++;
                break;
              case EVENTS.levelEnd:
                if (e.success === 1) {
                  a.win.add(u);
                  a.winCount++;
                }
                break;
              case EVENTS.inAppPurchase:
                a.iap.add(u);
                a.iapCount++;
                break;
              case EVENTS.levelRevive:
                a.revive.add(u);
                a.reviveCount++;
                break;
              case EVENTS.adImpression: {
                a.adImpressions++;
                a.adRevenueUsd += e.valueUsd ?? 0;
                const fmt = adFormat(e);
                if (fmt === 'rewarded') {
                  a.rewarded.add(u);
                  a.rewardedCount++;
                } else if (fmt === 'interstitial') {
                  a.inter.add(u);
                  a.interCount++;
                }
                break;
              }
            }
          }
        }
      }
      const levels: LevelBaseRow[] = [...acc.entries()]
        .sort(([a], [b]) => a - b)
        .map(([level, a]) => ({
          level,
          startUsers: a.start.size,
          startCount: a.startCount,
          winUsers: a.win.size,
          winCount: a.winCount,
          iapUsers: a.iap.size,
          iapCount: a.iapCount,
          rewardedUsers: a.rewarded.size,
          rewardedCount: a.rewardedCount,
          interUsers: a.inter.size,
          interCount: a.interCount,
          adImpressions: a.adImpressions,
          adRevenueUsd: a.adRevenueUsd,
          reviveUsers: a.revive.size,
          reviveCount: a.reviveCount,
        }));
      return { firstOpenUsers, hasData, levels };
    },

    async appVersions(): Promise<string[]> {
      return [...new Set(events.map((e) => e.version))].sort();
    },
  };
}

interface Acc {
  start: Set<string>;
  startCount: number;
  win: Set<string>;
  winCount: number;
  iap: Set<string>;
  iapCount: number;
  rewarded: Set<string>;
  rewardedCount: number;
  inter: Set<string>;
  interCount: number;
  adImpressions: number;
  adRevenueUsd: number;
  revive: Set<string>;
  reviveCount: number;
}

function getAcc(m: Map<number, Acc>, level: number): Acc {
  let a = m.get(level);
  if (!a) {
    a = {
      start: new Set(),
      startCount: 0,
      win: new Set(),
      winCount: 0,
      iap: new Set(),
      iapCount: 0,
      rewarded: new Set(),
      rewardedCount: 0,
      inter: new Set(),
      interCount: 0,
      adImpressions: 0,
      adRevenueUsd: 0,
      revive: new Set(),
      reviveCount: 0,
    };
    m.set(level, a);
  }
  return a;
}

function push<K, V>(m: Map<K, V[]>, k: K, v: V) {
  const list = m.get(k);
  if (list) list.push(v);
  else m.set(k, [v]);
}
