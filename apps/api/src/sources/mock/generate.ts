// Sinh bộ DỮ LIỆU GIẢ có seed cho chế độ mock (Q-40). Cùng seed + cùng "hôm nay" => cùng dữ liệu.
// Không dùng dữ liệu thật của TrainAway. Có sẵn các trường hợp biên để kiểm tra giao diện:
// ngày BigQuery không có dữ liệu, ngày không có impression, ngày LevelPlay thiếu hoặc bằng 0,
// ngày Google Ads có chi phí nhưng 0 conversion, ngày campaign không chi tiền.

import { addDays } from '@trainaway/contract';
import { EVENTS } from '../event-names';
import { makeEvent, type MockDataset, type RawAdsRow, type RawEvent, type RawLpRow } from './dataset';

export const FAKE_CAMPAIGNS = [
  { id: '90000000001', name: 'FAKE_TrainAway_VN_UAC', home: 'Vietnam' },
  { id: '90000000002', name: 'FAKE_TrainAway_TH_UAC', home: 'Thailand' },
] as const;

const GEO_ID: Record<string, number> = { Vietnam: 2704, Thailand: 2764 };
const MAX_LEVEL = 60;
const HARD_LEVELS = new Set([10, 25, 40, 55]);

export interface GenerateOptions {
  today: string;
  days?: number;
  seed?: number;
}

/** Các ngày đặc biệt, tính lùi từ "hôm nay". */
export function specialDays(today: string) {
  return {
    bqMissing: addDays(today, -20),
    noAds: addDays(today, -10),
    lpMissing: addDays(today, -15),
    lpZero: addDays(today, -12),
    adsZeroConversion: addDays(today, -25),
    thZeroCost: addDays(today, -40),
  };
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const round4 = (x: number) => Math.round(x * 10000) / 10000;

/** micro giây UTC của một thời điểm trong ngày UTC+7. */
function tsAt(day: string, secondsIntoDay: number): number {
  return (Date.parse(`${day}T00:00:00+07:00`) + Math.floor(secondsIntoDay * 1000)) * 1000;
}

export function generateFakeDataset({ today, days = 60, seed = 20261108 }: GenerateOptions): MockDataset {
  const rnd = mulberry32(seed);
  const special = specialDays(today);
  const firstDay = addDays(today, -days);
  const events: RawEvent[] = [];
  /** installs[day][campaignName|organic][country] */
  const installs = new Map<string, Map<string, Map<string, number>>>();
  let userSeq = 0;

  for (let i = 0; i < days; i++) {
    const day = addDays(firstDay, i);
    const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
    const weekend = weekday === 0 || weekday === 6;
    const newCount = Math.round(35 + 12 * Math.sin(i / 5) + (weekend ? 12 : 0) + rnd() * 10);

    for (let k = 0; k < newCount; k++) {
      userSeq++;
      const user = `fake_u${String(userSeq).padStart(5, '0')}`;
      const r = rnd();
      const campaign = r < 0.45 ? FAKE_CAMPAIGNS[0] : r < 0.7 ? FAKE_CAMPAIGNS[1] : null;
      const country = campaign
        ? rnd() < 0.9
          ? campaign.home
          : campaign.home === 'Vietnam'
            ? 'Thailand'
            : 'Vietnam'
        : rnd() < 0.7
          ? 'Vietnam'
          : 'Thailand';
      const platform = rnd() < 0.65 ? 'ANDROID' : 'IOS';
      const version = day < addDays(today, -30) ? '1.0.0' : rnd() < 0.8 ? '1.1.0' : '1.0.0';
      const skill = 0.6 + 0.4 * rnd();
      const neverPlays = rnd() < 0.06; // Drop Before Level 1
      const trafficSource = campaign?.name ?? null;

      const key = campaign?.name ?? 'organic';
      const dayMap = installs.get(day) ?? new Map<string, Map<string, number>>();
      const cMap = dayMap.get(key) ?? new Map<string, number>();
      cMap.set(country, (cMap.get(country) ?? 0) + 1);
      dayMap.set(key, cMap);
      installs.set(day, dayMap);

      const base = { user, platform, version, country, trafficSource };
      const push = (ts: number, name: string, extra: Partial<RawEvent> = {}) =>
        events.push(
          makeEvent({
            ts,
            name,
            ...base,
            sessionId: null,
            engMsec: null,
            adFormat: null,
            level: null,
            success: null,
            valueUsd: null,
            ...extra,
          }),
        );

      let level = 1;
      let lastActive = day;
      for (let t = 0; addDays(day, t) < today; t++) {
        const d = addDays(day, t);
        const active = t === 0 || rnd() < 0.42 * Math.exp(-t / 7) + 0.04;
        if (!active) continue;
        lastActive = d;
        let sec = 8 * 3600 + rnd() * 3600 * 12;
        if (t === 0) push(tsAt(d, sec), EVENTS.firstOpen);
        const sessions = 1 + (rnd() < 0.4 ? 1 : 0) + (rnd() < 0.15 ? 1 : 0);

        for (let s = 0; s < sessions; s++) {
          sec += 60 + rnd() * 1800;
          if (sec > 86_000) break;
          const sessionId = String(Math.floor(tsAt(d, sec) / 1_000_000));
          const sess = { sessionId };
          push(tsAt(d, sec), EVENTS.sessionStart, sess);
          const attempts = neverPlays ? 0 : 1 + Math.floor(rnd() * 4);

          for (let a = 0; a < attempts; a++) {
            sec += 20 + rnd() * 40;
            push(tsAt(d, sec), EVENTS.levelStart, { ...sess, level });
            let winP = skill * (0.97 - 0.005 * level) * (HARD_LEVELS.has(level) ? 0.5 : 1);
            let success = rnd() < winP ? 1 : 0;
            if (!success && rnd() < 0.3) {
              sec += 30;
              push(tsAt(d, sec), EVENTS.levelRevive, { ...sess, level });
              winP = 0.5;
              success = rnd() < winP ? 1 : 0;
            }
            sec += 40 + rnd() * 80;
            push(tsAt(d, sec), EVENTS.levelEnd, { ...sess, level, success });

            if (d !== special.noAds) {
              if (level >= 3 && rnd() < 0.35) {
                sec += 5;
                push(tsAt(d, sec), EVENTS.adImpression, {
                  ...sess,
                  level,
                  adFormat: 'Interstitial',
                  valueUsd: round4(0.006 + rnd() * 0.008),
                });
              }
              if (!success && rnd() < 0.25) {
                sec += 5;
                push(tsAt(d, sec), EVENTS.adImpression, {
                  ...sess,
                  level,
                  adFormat: rnd() < 0.1 ? 'rewarded' : 'Rewarded Video',
                  valueUsd: round4(0.01 + rnd() * 0.012),
                });
              }
              if (rnd() < 0.05) {
                sec += 5;
                push(tsAt(d, sec), EVENTS.adImpression, {
                  ...sess,
                  level,
                  adFormat: 'Banner',
                  valueUsd: round4(0.0005 + rnd() * 0.0005),
                });
              }
            }
            if (rnd() < 0.012) {
              sec += 10;
              const price = [0.99, 1.99, 4.99][Math.floor(rnd() * 3)]!;
              push(tsAt(d, sec), EVENTS.inAppPurchase, { ...sess, level, valueUsd: price });
            }
            if (success) level = Math.min(level + 1, MAX_LEVEL);
          }

          sec += 30 + rnd() * 60;
          push(tsAt(d, sec), EVENTS.userEngagement, {
            ...sess,
            engMsec: Math.round(60_000 + rnd() * 300_000),
          });
        }
      }

      // Uninstall: chỉ Android (Q-20)
      const removeDay = addDays(lastActive, 1);
      if (platform === 'ANDROID' && removeDay < today && rnd() < 0.35) {
        push(tsAt(removeDay, 10 * 3600 + rnd() * 36_000), EVENTS.appRemove);
      }
    }
  }

  // Ngày bảng events_YYYYMMDD không có (R-02: hiển thị "—").
  const bqEvents = events.filter((e) => e.day !== special.bqMissing && e.day < today);
  bqEvents.sort((a, b) => a.ts - b.ts);

  return {
    events: bqEvents,
    lp: buildLevelPlay(events, firstDay, today, special, rnd),
    ads: buildAds(installs, firstDay, today, special, rnd),
  };
}

function buildLevelPlay(
  events: RawEvent[],
  firstDay: string,
  today: string,
  special: ReturnType<typeof specialDays>,
  rnd: () => number,
): RawLpRow[] {
  const stats = new Map<string, { users: Set<string>; imp: number; sessions: number }>();
  for (const e of events) {
    const s = stats.get(e.day) ?? { users: new Set<string>(), imp: 0, sessions: 0 };
    if (e.name === EVENTS.userEngagement) s.users.add(e.user);
    if (e.name === EVENTS.adImpression) s.imp++;
    if (e.name === EVENTS.sessionStart) s.sessions++;
    stats.set(e.day, s);
  }
  const rows: RawLpRow[] = [];
  for (let d = firstDay; d < today; d = addDays(d, 1)) {
    if (d === special.lpMissing) continue;
    const s = stats.get(d);
    if (!s) continue;
    const zero = d === special.lpZero;
    const impressions = zero ? 0 : Math.round(s.imp * (1.03 + 0.15 * rnd()));
    const sessions = Math.round(s.sessions * (1 + 0.05 * rnd()));
    rows.push({
      date: d,
      revenue: zero ? 0 : round4((impressions * (7 + 5 * rnd())) / 1000),
      impressions,
      clicks: zero ? 0 : Math.round(impressions * (0.02 + 0.02 * rnd())),
      sessions,
      engagedSessions: zero ? 0 : Math.round(sessions * (0.35 + 0.15 * rnd())),
      activeUsers: Math.round(s.users.size * (1.05 + 0.1 * rnd())),
    });
  }
  return rows;
}

function buildAds(
  installs: Map<string, Map<string, Map<string, number>>>,
  firstDay: string,
  today: string,
  special: ReturnType<typeof specialDays>,
  rnd: () => number,
): RawAdsRow[] {
  const rows: RawAdsRow[] = [];
  for (let d = firstDay; d < today; d = addDays(d, 1)) {
    for (const c of FAKE_CAMPAIGNS) {
      for (const country of ['Vietnam', 'Thailand']) {
        const actual = installs.get(d)?.get(c.name)?.get(country) ?? 0;
        let conversions = Math.round(actual * (0.85 + 0.25 * rnd()));
        let cost = Math.round(conversions * (2300 + 500 * rnd()));
        if (c.home === 'Vietnam' && country === 'Vietnam' && d === special.adsZeroConversion) {
          conversions = 0;
          cost = 180_000;
        }
        if (c.home === 'Thailand' && d === special.thZeroCost) {
          conversions = 0;
          cost = 0;
        }
        rows.push({
          date: d,
          campaignId: c.id,
          campaignName: c.name,
          countryCriterionId: GEO_ID[country]!,
          costMicros: cost * 1_000_000,
          conversions,
          conversionsValue: Math.round(conversions * (800 + 400 * rnd())),
          currency: 'VND',
        });
      }
    }
  }
  return rows;
}
