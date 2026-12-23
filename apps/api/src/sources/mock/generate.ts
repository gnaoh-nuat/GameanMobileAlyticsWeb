// Sinh bộ DỮ LIỆU GIẢ có seed theo cấu trúc `train_away.event` cho chế độ mock.
// Cùng seed + cùng "hôm nay" => cùng dữ liệu. Có sẵn trường hợp biên: ngày thiếu dữ liệu, ngày không có quảng cáo.

import { addDays } from '@trainaway/contract';
import { ACTIONS, EVENTS } from '../event-names';
import { toRawEvent, type MockDataset, type MongoEventDoc, type RawEvent } from './dataset';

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
    missingDay: addDays(today, -20),
    noAds: addDays(today, -10),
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

function isoAtVN(day: string, secondsIntoDay: number): string {
  const ms = Date.parse(`${day}T00:00:00+07:00`) + Math.floor(secondsIntoDay * 1000);
  return `${new Date(ms + 7 * 3_600_000).toISOString().slice(0, 19)}+07:00`;
}

export function generateFakeDocs({ today, days = 60, seed = 20261108 }: GenerateOptions): MongoEventDoc[] {
  const rnd = mulberry32(seed);
  const special = specialDays(today);
  const firstDay = addDays(today, -days);
  const docs: MongoEventDoc[] = [];
  let userSeq = 0;

  for (let i = 0; i < days; i++) {
    const day = addDays(firstDay, i);
    const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
    const weekend = weekday === 0 || weekday === 6;
    const newCount = Math.round(35 + 12 * Math.sin(i / 5) + (weekend ? 12 : 0) + rnd() * 10);

    for (let k = 0; k < newCount; k++) {
      userSeq++;
      const user = `fake_u${String(userSeq).padStart(5, '0')}`;
      const version = day < addDays(today, -30) ? '1.0.0' : rnd() < 0.8 ? '1.1.0' : '1.0.0';
      const skill = 0.6 + 0.4 * rnd();
      const neverPlays = rnd() < 0.06; // Drop Before Level 1

      const push = (
        d: string,
        sec: number,
        event_name: string,
        ga_session_id: string,
        extra: NonNullable<MongoEventDoc['event_params']> = {},
      ) => {
        if (d === special.missingDay || d >= today) return;
        const created_at = isoAtVN(d, sec);
        docs.push({
          event_name,
          event_date: new Date(Date.parse(created_at)).toISOString().slice(0, 10).replace(/-/g, ''),
          created_at,
          user_pseudo_id: user,
          ga_session_id,
          app_version: version,
          event_params: extra,
        });
      };

      let level = 1;
      for (let t = 0; addDays(day, t) < today; t++) {
        const d = addDays(day, t);
        const active = t === 0 || rnd() < 0.42 * Math.exp(-t / 7) + 0.04;
        if (!active) continue;
        let sec = 8 * 3600 + rnd() * 3600 * 12;
        const sessions = 1 + (rnd() < 0.4 ? 1 : 0) + (rnd() < 0.15 ? 1 : 0);

        for (let s = 0; s < sessions; s++) {
          sec += 60 + rnd() * 1800;
          if (sec > 85_000) break;
          const session_id = `s_${user}_${t}_${s}`;
          if (t === 0 && s === 0) {
            push(d, sec, EVENTS.firstOpen, session_id);
          }
          push(d, sec, EVENTS.audienceTrack, session_id, { action_name: ACTIONS.start, duration: 0 });

          const attempts = neverPlays ? 0 : 1 + Math.floor(rnd() * 4);
          for (let a = 0; a < attempts; a++) {
            sec += 20 + rnd() * 40;
            const level_id = String(level - 1); // 0-indexed giống dữ liệu thật v1.8.0/v1.9.0
            push(d, sec, EVENTS.levelTrack, session_id, {
              action_name: a === 0 ? ACTIONS.start : rnd() < 0.35 ? ACTIONS.retry : ACTIONS.start,
              action_type: 'null',
              level_id,
            });
            const winP = skill * (0.97 - 0.005 * level) * (HARD_LEVELS.has(level) ? 0.5 : 1);
            const win = rnd() < winP;
            sec += 40 + rnd() * 80;
            push(d, sec, EVENTS.levelTrack, session_id, {
              action_name: ACTIONS.end,
              action_type: win ? ACTIONS.win : 'lose',
              level_id,
            });

            if (d !== special.noAds) {
              if (level >= 3 && rnd() < 0.35) {
                sec += 5;
                push(d, sec, EVENTS.adImpression, session_id, {
                  action_name: 'impression',
                  ad_format: 'interstitial',
                  value: round4(0.006 + rnd() * 0.008),
                });
              }
              if (!win && rnd() < 0.25) {
                sec += 5;
                push(d, sec, EVENTS.adImpression, session_id, {
                  action_name: 'impression',
                  ad_format: rnd() < 0.1 ? 'rewarded' : 'rewarded_video',
                  value: round4(0.01 + rnd() * 0.012),
                });
              }
            }
            if (win) level = Math.min(level + 1, MAX_LEVEL);
          }

          sec += 30 + rnd() * 60;
          push(d, sec, EVENTS.audienceTrack, session_id, {
            action_name: ACTIONS.end,
            duration: Math.round(60 + rnd() * 300),
          });
        }
      }
    }
  }

  docs.sort((a, b) => a.created_at.localeCompare(b.created_at));
  return docs;
}

export function generateFakeDataset(opts: GenerateOptions): MockDataset {
  const events: RawEvent[] = generateFakeDocs(opts).map(toRawEvent);
  return { events };
}
