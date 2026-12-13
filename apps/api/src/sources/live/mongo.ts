import { addDays, type DateRange } from '@trainaway/contract';
import {
  MongoAPIError,
  MongoClient,
  MongoNetworkError,
  MongoNetworkTimeoutError,
  MongoServerError,
  MongoServerSelectionError,
  type Collection,
  type Document,
} from 'mongodb';
import type { AppConfig } from '../../config';
import { isoVNFromDate, normalizeAdFormat, normalizeLevelId } from '../../rules';
import { ACTIONS, EVENTS } from '../event-names';
import {
  SourceError,
  type AnalyticsSource,
  type CohortRow,
  type DailyRow,
  type LevelBase,
  type LevelBaseRow,
  type RangeDistinct,
  type SourceMetadata,
} from '../types';

export interface MongoPoolConfig {
  maxPoolSize: number;
  minPoolSize: number;
  serverSelectionTimeoutMS: number;
  maxIdleTimeMS: number;
}

export const MONGO_POOL_OPTIONS: MongoPoolConfig = {
  maxPoolSize: 8,
  minPoolSize: 0,
  serverSelectionTimeoutMS: 5_000,
  maxIdleTimeMS: 60_000,
};

const TZ = '+07:00';
const CHUNK_SIZE = 5_000;

const isString = (expr: string): Document => ({ $eq: [{ $type: expr }, 'string'] });

function utc7Range(from: string, to: string): { startUtc: Date; endUtc: Date } {
  return {
    startUtc: new Date(`${from}T00:00:00+07:00`),
    endUtc: new Date(`${addDays(to, 1)}T00:00:00+07:00`),
  };
}

function utc7Match(from: string, to: string): Document {
  const { startUtc, endUtc } = utc7Range(from, to);
  return {
    mongo_date: {
      $gte: addDays(from, -1).replace(/-/g, ''),
      $lte: addDays(to, 1).replace(/-/g, ''),
    },
    created_at: {
      $gte: startUtc,
      $lt: endUtc,
    },
  };
}

function mapMongoError(err: unknown): SourceError {
  if (err instanceof SourceError) return err;
  if (err instanceof MongoNetworkError || err instanceof MongoNetworkTimeoutError || err instanceof MongoServerSelectionError) {
    return new SourceError('network', 'mongodb', err.message);
  }
  if (err instanceof MongoAPIError) {
    return new SourceError('config', 'mongodb', err.message);
  }
  if (err instanceof MongoServerError && (err.code === 18 || err.code === 8000 || err.code === 13)) {
    return new SourceError('config', 'mongodb', err.message);
  }
  return new SourceError('unknown', 'mongodb', err instanceof Error ? err.message : String(err));
}

function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

export function createMongoSource(config: AppConfig): AnalyticsSource {
  let client: MongoClient | null = null;
  let connectPromise: Promise<Collection<Document>> | null = null;

  async function getCollection(): Promise<Collection<Document>> {
    if (!config.mongoUri) {
      throw new SourceError('config', 'mongodb', 'Thiếu MONGODB_URI hoặc MONGODB_RAW_URI');
    }
    if (!connectPromise) {
      connectPromise = (async () => {
        const c = new MongoClient(config.mongoUri, {
          ...MONGO_POOL_OPTIONS,
          maxPoolSize: config.mongoMaxPoolSize,
        });
        client = c;
        await c.connect();
        return c.db(config.mongoDb).collection(config.mongoCollection);
      })().catch((err) => {
        connectPromise = null;
        client = null;
        throw err;
      });
    }
    return connectPromise;
  }

  async function run<T>(fn: (col: Collection<Document>) => Promise<T>): Promise<T> {
    try {
      const col = await getCollection();
      return await fn(col);
    } catch (err) {
      throw mapMongoError(err);
    }
  }

  return {
    async metadata(): Promise<SourceMetadata> {
      return run(async (col) => {
        const [latestPartition, rawVersions] = await Promise.all([
          col.find({}, { projection: { mongo_date: 1 } }).sort({ mongo_date: -1 }).limit(1).toArray(),
          col.distinct('parameters.version'),
        ]);

        let latestCreatedAt: Date | null = null;
        const latestMd = latestPartition[0]?.mongo_date;
        if (typeof latestMd === 'string' && latestMd) {
          const latestDoc = await col
            .find({ mongo_date: latestMd }, { projection: { created_at: 1 } })
            .sort({ created_at: -1 })
            .limit(1)
            .toArray();
          const ca = latestDoc[0]?.created_at;
          if (ca instanceof Date && !Number.isNaN(ca.getTime())) latestCreatedAt = ca;
        }

        const appVersions = rawVersions
          .filter((v): v is string => typeof v === 'string' && v.trim() !== '')
          .sort();

        if (!latestCreatedAt) {
          const now = new Date();
          return { today: config.today(), updatedAt: isoVNFromDate(now), appVersions };
        }

        return {
          today: config.today(),
          updatedAt: isoVNFromDate(latestCreatedAt),
          appVersions,
        };
      });
    },

    async dailyBase(r: DateRange): Promise<DailyRow[]> {
      return run(async (col) => {
        const { startUtc, endUtc } = utc7Range(r.from, r.to);
        const [baseDocs, newUserDocs] = await Promise.all([
          col
            .aggregate<Omit<DailyRow, 'newUsers'>>([
              { $match: utc7Match(r.from, r.to) },
              {
                $project: {
                  day: { $dateToString: { format: '%Y-%m-%d', date: '$created_at', timezone: TZ } },
                  event_name: 1,
                  aid: '$parameters.audience_id',
                  sid: '$parameters.session_id',
                  action: '$parameters.action_name',
                  duration: '$parameters.duration',
                },
              },
              {
                $group: {
                  _id: '$day',
                  activeUsers: {
                    $addToSet: {
                      $cond: [{ $and: [isString('$aid'), { $ne: ['$aid', ''] }] }, '$aid', '$$REMOVE'],
                    },
                  },
                  sessions: {
                    $addToSet: {
                      $cond: [
                        {
                          $and: [
                            isString('$aid'),
                            { $ne: ['$aid', ''] },
                            isString('$sid'),
                            { $ne: ['$sid', ''] },
                          ],
                        },
                        { $concat: ['$aid', '|', '$sid'] },
                        '$$REMOVE',
                      ],
                    },
                  },
                  engagementSec: {
                    $sum: {
                      $cond: [
                        {
                          $and: [
                            { $eq: ['$event_name', EVENTS.audienceTrack] },
                            { $eq: ['$action', ACTIONS.end] },
                            { $isNumber: '$duration' },
                            { $gt: ['$duration', 0] },
                            { $lt: ['$duration', Infinity] },
                          ],
                        },
                        '$duration',
                        0,
                      ],
                    },
                  },
                  impressions: {
                    $sum: { $cond: [{ $eq: ['$event_name', EVENTS.adImpression] }, 1, 0] },
                  },
                },
              },
              {
                $project: {
                  _id: 0,
                  date: '$_id',
                  activeUsers: { $size: '$activeUsers' },
                  sessions: { $size: '$sessions' },
                  engagementSec: 1,
                  impressions: 1,
                },
              },
            ])
            .toArray(),
          col
            .aggregate<{ date: string; newUsers: number }>([
              {
                $match: {
                  event_name: EVENTS.audienceInfor,
                  'parameters.action_name': ACTIONS.firstOpen,
                  'parameters.audience_id': { $type: 'string', $ne: '' },
                  created_at: { $lt: endUtc },
                },
              },
              {
                $group: {
                  _id: '$parameters.audience_id',
                  firstAt: { $min: '$created_at' },
                },
              },
              { $match: { firstAt: { $gte: startUtc, $lt: endUtc } } },
              {
                $group: {
                  _id: { $dateToString: { format: '%Y-%m-%d', date: '$firstAt', timezone: TZ } },
                  newUsers: { $sum: 1 },
                },
              },
              { $project: { _id: 0, date: '$_id', newUsers: 1 } },
            ])
            .toArray(),
        ]);

        const byDate = new Map<string, DailyRow>();
        for (const doc of baseDocs) {
          byDate.set(doc.date, { ...doc, newUsers: 0 });
        }
        for (const doc of newUserDocs) {
          const existing = byDate.get(doc.date);
          if (existing) {
            existing.newUsers = doc.newUsers;
          } else {
            byDate.set(doc.date, {
              date: doc.date,
              activeUsers: 0,
              newUsers: doc.newUsers,
              engagementSec: 0,
              sessions: 0,
              impressions: 0,
            });
          }
        }
        return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
      });
    },

    async rangeDistinct(r: DateRange): Promise<RangeDistinct> {
      return run(async (col) => {
        const match = utc7Match(r.from, r.to);
        const [activeAgg, adPairs] = await Promise.all([
          col
            .aggregate<{ activeUsers: number }>([
              { $match: match },
              {
                $group: {
                  _id: null,
                  active: {
                    $addToSet: {
                      $cond: [
                        { $and: [isString('$parameters.audience_id'), { $ne: ['$parameters.audience_id', ''] }] },
                        '$parameters.audience_id',
                        '$$REMOVE',
                      ],
                    },
                  },
                },
              },
              { $project: { _id: 0, activeUsers: { $size: '$active' } } },
            ])
            .toArray(),
          col
            .aggregate<{ _id: { aid: string; fmt: string | null } }>([
              { $match: { ...match, event_name: EVENTS.adImpression } },
              {
                $match: {
                  'parameters.audience_id': { $type: 'string', $ne: '' },
                },
              },
              { $group: { _id: { aid: '$parameters.audience_id', fmt: '$parameters.ad_format' } } },
            ])
            .toArray(),
        ]);

        const activeUsers = activeAgg[0]?.activeUsers ?? 0;
        const adUsers = new Set<string>();
        const rewardedUsers = new Set<string>();
        for (const p of adPairs) {
          adUsers.add(p._id.aid);
          if (normalizeAdFormat(p._id.fmt) === 'rewarded') rewardedUsers.add(p._id.aid);
        }
        return {
          activeUsers,
          adUsers: adUsers.size,
          rewardedUsers: rewardedUsers.size,
          hasData: activeUsers > 0 || adUsers.size > 0,
        };
      });
    },

    async cohortDaily(r: DateRange): Promise<CohortRow[]> {
      return run(async (col) => {
        const { startUtc, endUtc } = utc7Range(r.from, r.to);
        const scanEndUtc = new Date(`${addDays(r.to, 8)}T00:00:00+07:00`);

        const cohortDocs = await col
          .aggregate<{ aid: string; cohortDate: string }>([
            {
              $match: {
                event_name: EVENTS.audienceInfor,
                'parameters.action_name': ACTIONS.firstOpen,
                'parameters.audience_id': { $type: 'string', $ne: '' },
                created_at: { $lt: endUtc },
              },
            },
            {
              $group: {
                _id: '$parameters.audience_id',
                firstAt: { $min: '$created_at' },
              },
            },
            { $match: { firstAt: { $gte: startUtc, $lt: endUtc } } },
            {
              $project: {
                _id: 0,
                aid: '$_id',
                cohortDate: { $dateToString: { format: '%Y-%m-%d', date: '$firstAt', timezone: TZ } },
              },
            },
          ])
          .toArray();

        if (cohortDocs.length === 0) return [];

        const userDays = new Map<string, Set<string>>();
        const cohortIds = cohortDocs.map((d) => d.aid);
        for (const ids of chunk(cohortIds, CHUNK_SIZE)) {
          const activeRows = await col
            .aggregate<{ _id: string; days: string[] }>([
              {
                $match: {
                  'parameters.audience_id': { $in: ids },
                  created_at: { $gte: startUtc, $lt: scanEndUtc },
                },
              },
              {
                $group: {
                  _id: '$parameters.audience_id',
                  days: { $addToSet: { $dateToString: { format: '%Y-%m-%d', date: '$created_at', timezone: TZ } } },
                },
              },
            ])
            .toArray();
          for (const row of activeRows) {
            userDays.set(row._id, new Set(row.days));
          }
        }

        const byCohort = new Map<string, { cohortSize: number; returned: number[] }>();
        for (const { aid, cohortDate } of cohortDocs) {
          let row = byCohort.get(cohortDate);
          if (!row) {
            row = { cohortSize: 0, returned: Array<number>(8).fill(0) };
            byCohort.set(cohortDate, row);
          }
          row.cohortSize++;
          const daySet = userDays.get(aid);
          if (daySet) {
            for (let n = 0; n <= 7; n++) {
              if (daySet.has(addDays(cohortDate, n))) row.returned[n]!++;
            }
          }
        }

        return [...byCohort.entries()]
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([cohortDate, v]) => ({ cohortDate, cohortSize: v.cohortSize, returned: v.returned }));
      });
    },

    async levelStats(r: DateRange, appVersion?: string): Promise<LevelBase> {
      return run(async (col) => {
        const { startUtc, endUtc } = utc7Range(r.from, r.to);
        const rangeMatch = utc7Match(r.from, r.to);
        const versionMatch: Document = appVersion ? { 'parameters.version': appVersion } : {};

        const [anyDoc, cohortDocs] = await Promise.all([
          col.findOne(rangeMatch, { projection: { _id: 1 } }),
          col
            .aggregate<{ _id: string }>([
              {
                $match: {
                  event_name: EVENTS.audienceInfor,
                  'parameters.action_name': ACTIONS.firstOpen,
                  'parameters.audience_id': { $type: 'string', $ne: '' },
                  created_at: { $lt: endUtc },
                },
              },
              { $sort: { created_at: 1, _id: 1 } },
              {
                $group: {
                  _id: '$parameters.audience_id',
                  firstAt: { $first: '$created_at' },
                  version: { $first: '$parameters.version' },
                },
              },
              {
                $match: {
                  firstAt: { $gte: startUtc, $lt: endUtc },
                  ...(appVersion ? { version: appVersion } : {}),
                },
              },
              { $project: { _id: 1 } },
            ])
            .toArray(),
        ]);

        const hasData = anyDoc !== null;
        const cohortIds = cohortDocs.map((d) => d._id);
        if (cohortIds.length === 0) {
          return { firstOpenUsers: 0, hasData, levels: [] };
        }

        const acc = new Map<
          number,
          { startUsers: Set<string>; startCount: number; winUsers: Set<string>; winCount: number }
        >();

        for (const ids of chunk(cohortIds, CHUNK_SIZE)) {
          const rows = await col
            .aggregate<{
              _id: { levelId: unknown; aid: string; action: string; type: unknown };
              count: number;
            }>([
              {
                $match: {
                  event_name: EVENTS.levelTrack,
                  'parameters.audience_id': { $in: ids },
                  created_at: { $gte: startUtc, $lt: endUtc },
                  ...versionMatch,
                  'parameters.action_name': { $in: [ACTIONS.start, ACTIONS.retry, ACTIONS.end] },
                },
              },
              {
                $group: {
                  _id: {
                    levelId: '$parameters.level_id',
                    aid: '$parameters.audience_id',
                    action: '$parameters.action_name',
                    type: '$parameters.action_type',
                  },
                  count: { $sum: 1 },
                },
              },
            ])
            .toArray();

          for (const row of rows) {
            const level = normalizeLevelId(row._id.levelId);
            if (level == null) continue;
            let entry = acc.get(level);
            if (!entry) {
              entry = { startUsers: new Set(), startCount: 0, winUsers: new Set(), winCount: 0 };
              acc.set(level, entry);
            }
            if (row._id.action === ACTIONS.start || row._id.action === ACTIONS.retry) {
              entry.startUsers.add(row._id.aid);
              entry.startCount += row.count;
            } else if (row._id.action === ACTIONS.end && row._id.type === ACTIONS.win) {
              entry.winUsers.add(row._id.aid);
              entry.winCount += row.count;
            }
          }
        }

        const levels: LevelBaseRow[] = [...acc.entries()]
          .sort(([a], [b]) => a - b)
          .map(([level, a]) => ({
            level,
            startUsers: a.startUsers.size,
            startCount: a.startCount,
            winUsers: a.winUsers.size,
            winCount: a.winCount,
          }));

        return { firstOpenUsers: cohortIds.length, hasData, levels };
      });
    },

    async close(): Promise<void> {
      connectPromise = null;
      if (client) {
        const c = client;
        client = null;
        await c.close();
      }
    },
  };
}
