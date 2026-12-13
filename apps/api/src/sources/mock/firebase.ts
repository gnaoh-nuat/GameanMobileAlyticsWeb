// Nguồn dữ liệu giả cho chế độ mock: đọc các event trong bộ nhớ theo đúng quy tắc của nguồn MongoDB thật.

import { addDays, eachDay, type DateRange } from '@trainaway/contract';
import { isoVNFromDate, normalizeAdFormat, normalizeLevelId, type AdFormat } from '../../rules';
import { ACTIONS, EVENTS } from '../event-names';
import type {
  AnalyticsSource,
  CohortRow,
  DailyRow,
  LevelBase,
  LevelBaseRow,
  RangeDistinct,
  SourceMetadata,
} from '../types';
import type { RawEvent } from './dataset';

const MAX_N = 7;

export function createMockSource(
  events: RawEvent[],
  todayFn: () => string,
  warn: (msg: string) => void = console.warn,
): AnalyticsSource {
  const byDay = new Map<string, RawEvent[]>();
  const byUser = new Map<string, RawEvent[]>();
  const firstOpenDayByUser = new Map<string, { day: string; version: string }>();
  const cohortByDay = new Map<string, string[]>();
  const activeDays = new Map<string, Set<string>>();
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
    const days = activeDays.get(e.user) ?? new Set<string>();
    days.add(e.day);
    activeDays.set(e.user, days);

    if (e.name === EVENTS.audienceInfor && e.actionName === ACTIONS.firstOpen) {
      const prev = firstOpenDayByUser.get(e.user);
      if (!prev || e.day < prev.day) {
        firstOpenDayByUser.set(e.user, { day: e.day, version: e.version });
      }
    }
  }

  for (const [user, info] of firstOpenDayByUser) {
    push(cohortByDay, info.day, user);
  }

  return {
    async metadata(): Promise<SourceMetadata> {
      const today = todayFn();
      const maxTs = events.reduce((m, e) => Math.max(m, e.tsMs), 0);
      const updatedAt = maxTs > 0 ? `${today}T09:05:00+07:00` : isoVNFromDate(new Date());
      const appVersions = [...new Set(events.map((e) => e.version).filter(Boolean))].sort();
      return { today, updatedAt, appVersions };
    },

    async dailyBase(r: DateRange): Promise<DailyRow[]> {
      const rows: DailyRow[] = [];
      for (const date of eachDay(r.from, r.to)) {
        const list = byDay.get(date);
        if (!list) continue;
        const active = new Set<string>();
        const fresh = new Set<string>();
        const sessions = new Set<string>();
        let engagementSec = 0;
        let impressions = 0;
        for (const e of list) {
          if (e.user) active.add(e.user);
          if (
            e.name === EVENTS.audienceInfor &&
            e.actionName === ACTIONS.firstOpen &&
            firstOpenDayByUser.get(e.user)?.day === date
          ) {
            fresh.add(e.user);
          }
          if (e.user && e.sessionId) sessions.add(`${e.user}|${e.sessionId}`);
          if (e.name === EVENTS.audienceTrack && e.actionName === ACTIONS.end && e.durationSec != null && e.durationSec > 0) {
            engagementSec += e.durationSec;
          }
          if (e.name === EVENTS.adImpression) impressions++;
        }
        rows.push({
          date,
          activeUsers: active.size,
          newUsers: fresh.size,
          engagementSec,
          sessions: sessions.size,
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
          if (e.user) active.add(e.user);
          if (e.name === EVENTS.adImpression) {
            ad.add(e.user);
            if (adFormat(e) === 'rewarded') rewarded.add(e.user);
          }
        }
      }
      return { activeUsers: active.size, adUsers: ad.size, rewardedUsers: rewarded.size, hasData };
    },

    async cohortDaily(r: DateRange): Promise<CohortRow[]> {
      const rows: CohortRow[] = [];
      for (const date of eachDay(r.from, r.to)) {
        const cohort = cohortByDay.get(date) ?? [];
        if (!byDay.has(date) && cohort.length === 0) continue;
        const returned = Array<number>(MAX_N + 1).fill(0);
        for (const u of cohort) {
          const days = activeDays.get(u);
          for (let n = 0; n <= MAX_N; n++) {
            if (days?.has(addDays(date, n))) returned[n]!++;
          }
        }
        rows.push({ cohortDate: date, cohortSize: cohort.length, returned });
      }
      return rows;
    },

    async levelStats(r: DateRange, appVersion?: string): Promise<LevelBase> {
      const acc = new Map<number, { start: Set<string>; startCount: number; win: Set<string>; winCount: number }>();
      let firstOpenUsers = 0;
      let hasData = false;

      for (const date of eachDay(r.from, r.to)) {
        if (byDay.has(date)) hasData = true;
        for (const u of cohortByDay.get(date) ?? []) {
          if (appVersion && firstOpenDayByUser.get(u)!.version !== appVersion) continue;
          firstOpenUsers++;
          for (const e of byUser.get(u) ?? []) {
            if (e.day < r.from || e.day > r.to || e.name !== EVENTS.levelTrack) continue;
            if (appVersion && e.version !== appVersion) continue;
            const level = normalizeLevelId(e.levelId);
            if (level == null) continue;
            let a = acc.get(level);
            if (!a) {
              a = { start: new Set(), startCount: 0, win: new Set(), winCount: 0 };
              acc.set(level, a);
            }
            if (e.actionName === ACTIONS.start || e.actionName === ACTIONS.retry) {
              a.start.add(u);
              a.startCount++;
            } else if (e.actionName === ACTIONS.end && e.actionType === ACTIONS.win) {
              a.win.add(u);
              a.winCount++;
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
        }));
      return { firstOpenUsers, hasData, levels };
    },
  };
}

function push<K, V>(m: Map<K, V[]>, k: K, v: V) {
  const list = m.get(k);
  if (list) list.push(v);
  else m.set(k, [v]);
}
