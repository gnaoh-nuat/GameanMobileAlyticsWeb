import { describe, expect, it, vi } from 'vitest';
import { loadConfig } from '../../src/config';
import { todayVN } from '../../src/rules';
import { createMongoSource } from '../../src/sources/live/mongo';

type Doc = Record<string, unknown>;
const REMOVE = Symbol('REMOVE');

const recordedPipelines: unknown[][] = [];
let mockDocs: Doc[] = [];

function getPath(obj: unknown, path: string): unknown {
  let cur: unknown = obj;
  for (const part of path.split('.')) {
    if (cur == null || typeof cur !== 'object') return undefined;
    if (Array.isArray(cur) && /^\d+$/.test(part)) cur = cur[Number(part)];
    else cur = (cur as Doc)[part];
  }
  return cur;
}

function setPath(obj: Doc, path: string, val: unknown): void {
  const parts = path.split('.');
  let cur: Doc = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const p = parts[i]!;
    if (!cur[p] || typeof cur[p] !== 'object') cur[p] = {};
    cur = cur[p] as Doc;
  }
  cur[parts[parts.length - 1]!] = val;
}

function cmp(a: unknown, b: unknown): number {
  if (a instanceof Date && b instanceof Date) return a.getTime() - b.getTime();
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  if (typeof a === 'string' && typeof b === 'string') return a < b ? -1 : a > b ? 1 : 0;
  return String(a ?? '') < String(b ?? '') ? -1 : String(a ?? '') > String(b ?? '') ? 1 : 0;
}

function bsonType(v: unknown): string {
  if (v === undefined) return 'missing';
  if (v === null) return 'null';
  if (v instanceof Date) return 'date';
  if (Array.isArray(v)) return 'array';
  if (typeof v === 'string') return 'string';
  if (typeof v === 'number') return 'double';
  if (typeof v === 'boolean') return 'bool';
  if (typeof v === 'object') return 'object';
  return 'unknown';
}

function matchFilter(doc: Doc, filter: Doc): boolean {
  for (const [k, cond] of Object.entries(filter)) {
    if (k === '$and' && Array.isArray(cond)) {
      if (!cond.every((c) => matchFilter(doc, c as Doc))) return false;
      continue;
    }
    if (k === '$or' && Array.isArray(cond)) {
      if (!cond.some((c) => matchFilter(doc, c as Doc))) return false;
      continue;
    }
    const val = getPath(doc, k);
    if (cond && typeof cond === 'object' && !(cond instanceof Date) && !Array.isArray(cond)) {
      for (const [op, rhs] of Object.entries(cond as Doc)) {
        if (op === '$eq' && cmp(val, rhs) !== 0) return false;
        if (op === '$ne' && val === rhs) return false;
        if (op === '$gt' && !(val !== undefined && val !== null && cmp(val, rhs) > 0)) return false;
        if (op === '$gte' && !(val !== undefined && val !== null && cmp(val, rhs) >= 0)) return false;
        if (op === '$lt' && !(val !== undefined && val !== null && cmp(val, rhs) < 0)) return false;
        if (op === '$lte' && !(val !== undefined && val !== null && cmp(val, rhs) <= 0)) return false;
        if (op === '$in' && Array.isArray(rhs) && !rhs.includes(val)) return false;
        if (op === '$type' && bsonType(val) !== rhs) return false;
        if (op === '$exists' && Boolean(val !== undefined) !== Boolean(rhs)) return false;
      }
    } else if (val !== cond) {
      return false;
    }
  }
  return true;
}

function evalExpr(doc: Doc, expr: unknown): unknown {
  if (expr === '$$REMOVE') return REMOVE;
  if (typeof expr === 'string') return expr.startsWith('$') ? getPath(doc, expr.slice(1)) : expr;
  if (expr == null || typeof expr !== 'object' || expr instanceof Date) return expr;
  if (Array.isArray(expr)) return expr.map((x) => evalExpr(doc, x));

  const obj = expr as Doc;
  if ('$isString' in obj) {
    throw new Error("Unrecognized expression '$isString'");
  }
  if ('$type' in obj) return bsonType(evalExpr(doc, obj.$type));
  if ('$isNumber' in obj) return typeof evalExpr(doc, obj.$isNumber) === 'number';
  if ('$and' in obj) return (obj.$and as unknown[]).every((x) => Boolean(evalExpr(doc, x)));
  if ('$or' in obj) return (obj.$or as unknown[]).some((x) => Boolean(evalExpr(doc, x)));
  if ('$eq' in obj) {
    const [a, b] = obj.$eq as [unknown, unknown];
    return evalExpr(doc, a) === evalExpr(doc, b);
  }
  if ('$ne' in obj) {
    const [a, b] = obj.$ne as [unknown, unknown];
    return evalExpr(doc, a) !== evalExpr(doc, b);
  }
  if ('$gt' in obj) {
    const [a, b] = obj.$gt as [unknown, unknown];
    const va = evalExpr(doc, a);
    const vb = evalExpr(doc, b);
    return typeof va === 'number' && typeof vb === 'number' && va > vb;
  }
  if ('$lt' in obj) {
    const [a, b] = obj.$lt as [unknown, unknown];
    const va = evalExpr(doc, a);
    const vb = evalExpr(doc, b);
    return typeof va === 'number' && typeof vb === 'number' && va < vb;
  }
  if ('$cond' in obj) {
    const [test, t, f] = obj.$cond as [unknown, unknown, unknown];
    return evalExpr(doc, test) ? evalExpr(doc, t) : evalExpr(doc, f);
  }
  if ('$concat' in obj) {
    return (obj.$concat as unknown[]).map((x) => String(evalExpr(doc, x) ?? '')).join('');
  }
  if ('$size' in obj) {
    const arr = evalExpr(doc, obj.$size);
    return Array.isArray(arr) ? arr.length : 0;
  }
  if ('$dateToString' in obj) {
    const spec = obj.$dateToString as { date: unknown; timezone?: string };
    const d = evalExpr(doc, spec.date);
    if (!(d instanceof Date)) return null;
    const offsetMs = spec.timezone === '+07:00' ? 7 * 3_600_000 : 0;
    return new Date(d.getTime() + offsetMs).toISOString().slice(0, 10);
  }

  const out: Doc = {};
  for (const [k, v] of Object.entries(obj)) out[k] = evalExpr(doc, v);
  return out;
}

function runPipeline(input: Doc[], pipeline: Doc[]): Doc[] {
  recordedPipelines.push(pipeline);
  let rows = input.map((d) => ({ ...d }));

  for (const stage of pipeline) {
    if ('$match' in stage) {
      rows = rows.filter((d) => matchFilter(d, stage.$match as Doc));
    } else if ('$project' in stage) {
      const spec = stage.$project as Doc;
      const includeMode = Object.entries(spec).some(([k, v]) => k !== '_id' && v === 1);
      rows = rows.map((d) => {
        const out: Doc = {};
        if (spec._id !== 0 && includeMode && '_id' in d) out._id = d._id;
        for (const [k, v] of Object.entries(spec)) {
          if (k === '_id' && v === 0) continue;
          if (v === 1) {
            const val = getPath(d, k);
            if (val !== undefined) setPath(out, k, val);
          } else {
            const val = evalExpr(d, v);
            if (val !== REMOVE) out[k] = val;
          }
        }
        return out;
      });
    } else if ('$sort' in stage) {
      const entries = Object.entries(stage.$sort as Record<string, 1 | -1>);
      rows.sort((a, b) => {
        for (const [k, dir] of entries) {
          const c = cmp(getPath(a, k), getPath(b, k));
          if (c !== 0) return c * dir;
        }
        return 0;
      });
    } else if ('$limit' in stage) {
      rows = rows.slice(0, Number(stage.$limit));
    } else if ('$group' in stage) {
      const spec = stage.$group as Doc;
      const groups = new Map<string, { id: unknown; items: Doc[] }>();
      for (const d of rows) {
        const idVal = evalExpr(d, spec._id);
        const key = JSON.stringify(idVal);
        let g = groups.get(key);
        if (!g) {
          g = { id: idVal, items: [] };
          groups.set(key, g);
        }
        g.items.push(d);
      }
      rows = [...groups.values()].map(({ id, items }) => {
        const out: Doc = { _id: id };
        for (const [k, acc] of Object.entries(spec)) {
          if (k === '_id') continue;
          const accObj = acc as Doc;
          if ('$addToSet' in accObj) {
            const seen = new Set<string>();
            const list: unknown[] = [];
            for (const item of items) {
              const v = evalExpr(item, accObj.$addToSet);
              if (v === REMOVE || v === undefined) continue;
              const s = JSON.stringify(v);
              if (!seen.has(s)) {
                seen.add(s);
                list.push(v);
              }
            }
            out[k] = list;
          } else if ('$sum' in accObj) {
            out[k] = items.reduce((sum, item) => {
              const v = evalExpr(item, accObj.$sum);
              return sum + (typeof v === 'number' ? v : 0);
            }, 0);
          } else if ('$min' in accObj) {
            let best: unknown = undefined;
            for (const item of items) {
              const v = evalExpr(item, accObj.$min);
              if (v !== undefined && v !== null && (best === undefined || cmp(v, best) < 0)) best = v;
            }
            out[k] = best ?? null;
          } else if ('$first' in accObj) {
            out[k] = items.length ? evalExpr(items[0]!, accObj.$first) : null;
          }
        }
        return out;
      });
    }
  }
  return rows;
}

vi.mock('mongodb', async (importOriginal) => {
  const actual = await importOriginal<typeof import('mongodb')>();
  class FakeMongoClient {
    async connect() {
      return this;
    }
    async close() {}
    db() {
      return {
        collection: () => ({
          find(filter: Doc = {}) {
            let list = mockDocs.filter((d) => matchFilter(d, filter));
            const cursor = {
              sort(s: Record<string, 1 | -1>) {
                const entries = Object.entries(s);
                list = [...list].sort((a, b) => {
                  for (const [k, dir] of entries) {
                    const c = cmp(getPath(a, k), getPath(b, k));
                    if (c !== 0) return c * dir;
                  }
                  return 0;
                });
                return cursor;
              },
              limit(n: number) {
                list = list.slice(0, n);
                return cursor;
              },
              async toArray() {
                return list;
              },
            };
            return cursor;
          },
          async findOne(filter: Doc = {}) {
            return mockDocs.find((d) => matchFilter(d, filter)) ?? null;
          },
          async distinct(field: string) {
            return [...new Set(mockDocs.map((d) => getPath(d, field)).filter((v) => v !== undefined))];
          },
          aggregate(pipeline: Doc[]) {
            return {
              async toArray() {
                return runPipeline(mockDocs, pipeline);
              },
            };
          },
        }),
      };
    }
  }
  return { ...actual, MongoClient: FakeMongoClient };
});

function hasIsString(node: unknown): boolean {
  if (!node || typeof node !== 'object') return false;
  if (Array.isArray(node)) return node.some(hasIsString);
  return Object.entries(node as Doc).some(([k, v]) => k === '$isString' || hasIsString(v));
}

function doc(
  eventName: string,
  isoUtc7: string,
  params: Record<string, unknown>,
): Doc {
  const createdAt = new Date(isoUtc7);
  return {
    event_name: eventName,
    created_at: createdAt,
    mongo_date: createdAt.toISOString().slice(0, 10).replace(/-/g, ''),
    parameters: params,
  };
}

describe('createMongoSource query correctness & global first_open dedup', () => {
  it('khử trùng lặp first_open toàn cục theo ngày sớm nhất, không dùng $isString, lọc duration hữu hạn và chuẩn hóa level_id', async () => {
    recordedPipelines.length = 0;
    mockDocs = [
      // u2 mở game lần đầu TRƯỚC khoảng chọn (2026-10-19), rồi có first_open lặp lại vào 2026-10-22
      doc('audience_infor', '2026-10-19T10:00:00+07:00', {
        action_name: 'first_open',
        audience_id: 'u2',
        session_id: 's0',
        version: '1.8.0',
      }),
      doc('audience_infor', '2026-10-22T12:00:00+07:00', {
        action_name: 'first_open',
        audience_id: 'u2',
        session_id: 's2',
        version: '1.8.0',
      }),
      // u1 mở game lần đầu ngày 2026-10-21 và lặp lại first_open vào 2026-10-23
      doc('audience_infor', '2026-10-21T09:00:00+07:00', {
        action_name: 'first_open',
        audience_id: 'u1',
        session_id: 's1',
        version: '1.8.0',
      }),
      doc('audience_infor', '2026-10-23T09:00:00+07:00', {
        action_name: 'first_open',
        audience_id: 'u1',
        session_id: 's3',
        version: '1.8.0',
      }),
      // u1 quay lại ngày 2026-10-22 (D1) và 2026-10-24 (D3)
      doc('audience_track', '2026-10-22T10:00:00+07:00', {
        action_name: 'end',
        audience_id: 'u1',
        session_id: 's1b',
        duration: 120,
        version: '1.8.0',
      }),
      // duration NaN/Infinity/-5 phải bị loại khỏi engagementSec
      doc('audience_track', '2026-10-22T11:00:00+07:00', {
        action_name: 'end',
        audience_id: 'u1',
        session_id: 's1b',
        duration: Number.NaN,
        version: '1.8.0',
      }),
      doc('audience_track', '2026-10-22T11:05:00+07:00', {
        action_name: 'end',
        audience_id: 'u1',
        session_id: 's1b',
        duration: Number.POSITIVE_INFINITY,
        version: '1.8.0',
      }),
      doc('audience_track', '2026-10-24T10:00:00+07:00', {
        action_name: 'end',
        audience_id: 'u1',
        session_id: 's4',
        duration: -5,
        version: '1.8.0',
      }),
      // Level events cho u1 ("0" -> 1, "Lv_0001" -> 1, "1" -> 2)
      doc('level_track', '2026-10-21T09:05:00+07:00', {
        action_name: 'start',
        action_type: 'null',
        level_id: '0',
        audience_id: 'u1',
        session_id: 's1',
        version: '1.8.0',
      }),
      doc('level_track', '2026-10-21T09:06:00+07:00', {
        action_name: 'end',
        action_type: 'win',
        level_id: 'Lv_0001',
        audience_id: 'u1',
        session_id: 's1',
        version: '1.8.0',
      }),
      doc('level_track', '2026-10-21T09:07:00+07:00', {
        action_name: 'start',
        action_type: 'null',
        level_id: '1',
        audience_id: 'u1',
        session_id: 's1',
        version: '1.8.0',
      }),
      // Quảng cáo cho u1
      doc('ad_impression', '2026-10-23T09:10:00+07:00', {
        action_name: 'impression',
        ad_format: 'rewarded_video',
        audience_id: 'u1',
        session_id: 's3',
        version: '1.8.0',
      }),
      // Bản ghi muộn nhất để kiểm tra metadata() UTC+7 (2026-10-27 23:59:55+07:00)
      doc('audience_track', '2026-10-27T23:59:55+07:00', {
        action_name: 'start',
        audience_id: 'u2',
        session_id: 's5',
        version: '1.9.0',
      }),
    ];

    const src = createMongoSource(
      loadConfig({ DATA_SOURCE: 'live', MONGODB_RAW_URI: 'mongodb://localhost/test', MONGODB_RAW_DB: 'train_away' }),
    );
    const range = { from: '2026-10-21', to: '2026-10-27' };

    const [meta, daily, distinct, cohorts, levels] = await Promise.all([
      src.metadata(),
      src.dailyBase(range),
      src.rangeDistinct(range),
      src.cohortDaily(range),
      src.levelStats(range),
    ]);

    await src.close?.();

    // Không bất kỳ pipeline nào dùng $isString
    expect(recordedPipelines.length).toBeGreaterThan(0);
    for (const p of recordedPipelines) {
      expect(hasIsString(p)).toBe(false);
    }

    expect(meta).toEqual({
      today: todayVN(),
      updatedAt: '2026-10-27T23:59:55+07:00',
      appVersions: ['1.8.0', '1.9.0'],
    });

    // newUsers chỉ đếm u1 đúng 1 lần vào ngày 2026-10-21 (u2 đã mở ngày 2026-10-19)
    const totalNewUsers = daily.reduce((s, r) => s + r.newUsers, 0);
    expect(totalNewUsers).toBe(1);
    expect(daily.find((r) => r.date === '2026-10-21')?.newUsers).toBe(1);
    expect(daily.find((r) => r.date === '2026-10-22')?.newUsers).toBe(0);
    expect(daily.find((r) => r.date === '2026-10-23')?.newUsers).toBe(0);

    // duration NaN/Infinity/-5 bị loại, chỉ còn 120s ở ngày 2026-10-22
    expect(daily.find((r) => r.date === '2026-10-22')?.engagementSec).toBe(120);
    expect(daily.find((r) => r.date === '2026-10-24')?.engagementSec).toBe(0);

    expect(distinct).toEqual({
      activeUsers: 2,
      adUsers: 1,
      rewardedUsers: 1,
      hasData: true,
    });

    // cohortDaily: chỉ có cohort 2026-10-21 với cohortSize = 1, quay lại D1 (10-22), D2 (10-23) & D3 (10-24)
    expect(cohorts).toEqual([
      {
        cohortDate: '2026-10-21',
        cohortSize: 1,
        returned: [1, 1, 1, 1, 0, 0, 0, 0],
      },
    ]);

    // levelStats: firstOpenUsers = 1 (u1), Level 1 ("0" + "Lv_0001") start=1 win=1, Level 2 ("1") start=1 win=0
    expect(levels).toEqual({
      firstOpenUsers: 1,
      hasData: true,
      levels: [
        { level: 1, startUsers: 1, startCount: 1, winUsers: 1, winCount: 1 },
        { level: 2, startUsers: 1, startCount: 1, winUsers: 0, winCount: 0 },
      ],
    });
  });
});
