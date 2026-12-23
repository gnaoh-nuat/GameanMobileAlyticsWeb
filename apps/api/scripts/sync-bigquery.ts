import { BigQuery } from '@google-cloud/bigquery';
import { addDays, eachDay } from '@trainaway/contract';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { MongoClient, type AnyBulkWriteOperation, type Document } from 'mongodb';
import { todayVN } from '../src/rules';
import {
  CORE_SYNC_EVENTS,
  EVENT_INDEXES,
  transformBigQueryRow,
  type BigQueryRawRow,
} from './bq-transform';

const BATCH_SIZE = 1_000;

function loadEnvLocal() {
  const candidates = [resolve('.env.local'), resolve('apps/api/.env.local')];
  for (const p of candidates) {
    if (!existsSync(p)) continue;
    for (const rawLine of readFileSync(p, 'utf8').split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eq = line.indexOf('=');
      if (eq <= 0) continue;
      const key = line.slice(0, eq).trim();
      let val = line.slice(eq + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (process.env[key] === undefined) process.env[key] = val;
    }
    break;
  }
}

interface CliArgs {
  dates: string[];
  dryRun: boolean;
  allEvents: boolean;
  help: boolean;
}

function isYmd(s: string): boolean {
  return /^\d{8}$/.test(s);
}

function ymdToIso(ymd: string): string {
  return `${ymd.slice(0, 4)}-${ymd.slice(4, 6)}-${ymd.slice(6, 8)}`;
}

function isoToYmd(iso: string): string {
  return iso.replace(/-/g, '');
}

function parseArgs(argv: string[]): CliArgs {
  let singleDate: string | undefined;
  let from: string | undefined;
  let to: string | undefined;
  let dryRun = false;
  let allEvents = false;
  let help = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') help = true;
    else if (arg === '--dry-run') dryRun = true;
    else if (arg === '--all-events') allEvents = true;
    else if (arg === '--date') singleDate = argv[++i];
    else if (arg === '--from') from = argv[++i];
    else if (arg === '--to') to = argv[++i];
    else throw new Error(`Tham số không hợp lệ: ${arg}`);
  }

  if (help) return { dates: [], dryRun, allEvents, help: true };

  if (singleDate) {
    if (!isYmd(singleDate)) throw new Error(`--date phải có dạng YYYYMMDD, nhận: ${singleDate}`);
    return { dates: [singleDate], dryRun, allEvents, help: false };
  }

  if (from || to) {
    if (!from || !to || !isYmd(from) || !isYmd(to) || from > to) {
      throw new Error('--from và --to phải có dạng YYYYMMDD và from <= to');
    }
    const dates = [...eachDay(ymdToIso(from), ymdToIso(to))].map(isoToYmd);
    return { dates, dryRun, allEvents, help: false };
  }

  // Mặc định đồng bộ 2 ngày gần nhất (hôm kia + hôm qua theo UTC+7) để bắt kịp bảng daily export trễ múi giờ US.
  const today = todayVN();
  return {
    dates: [isoToYmd(addDays(today, -2)), isoToYmd(addDays(today, -1))],
    dryRun,
    allEvents,
    help: false,
  };
}

function createBigQueryClient(projectId: string): BigQuery {
  const rawJson = process.env.GCP_SA_KEY_JSON?.trim();
  if (rawJson) {
    const credentials = JSON.parse(rawJson) as { client_email?: string; private_key?: string };
    return new BigQuery({ projectId, credentials });
  }
  return new BigQuery({ projectId });
}

function isNotFoundError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = (err as { code?: unknown }).code;
  const msg = (err as { message?: unknown }).message;
  return code === 404 || (typeof msg === 'string' && msg.includes('Not found'));
}

async function main() {
  loadEnvLocal();
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log(
      [
        'Cách dùng: npm run sync:bq -w @trainaway/api -- [tùy chọn]',
        '  --date YYYYMMDD        Đồng bộ 1 ngày cụ thể',
        '  --from YYYYMMDD --to YYYYMMDD  Đồng bộ dải ngày (backfill)',
        '  --dry-run              Chỉ đọc & biến đổi BigQuery, không ghi MongoDB',
        '  --all-events           Đồng bộ mọi event (mặc định chỉ đồng bộ 10 event cốt lõi)',
      ].join('\n'),
    );
    return;
  }

  const projectId = process.env.BQ_PROJECT_ID || 'train-away-dev';
  const datasetId = process.env.BQ_DATASET || 'analytics_567613942';
  const appId = process.env.BQ_APP_ID || 'com.CDIT.Train_Away';
  const mongoUri = process.env.MONGODB_URI || process.env.MONGODB_RAW_URI || '';
  const mongoDb = process.env.MONGODB_DB || process.env.MONGODB_RAW_DB || 'train_away';
  const mongoCol = process.env.MONGODB_COLLECTION || 'event';

  if (!args.dryRun && !mongoUri) {
    throw new Error('Thiếu MONGODB_URI hoặc MONGODB_RAW_URI để ghi dữ liệu vào MongoDB');
  }

  const bq = createBigQueryClient(projectId);
  let mongoClient: MongoClient | null = null;
  let col: ReturnType<ReturnType<MongoClient['db']>['collection']> | null = null;

  try {
    if (!args.dryRun) {
      mongoClient = new MongoClient(mongoUri, { serverSelectionTimeoutMS: 10_000 });
      await mongoClient.connect();
      col = mongoClient.db(mongoDb).collection(mongoCol);
      await col.createIndexes(EVENT_INDEXES);
    }

    let totalRead = 0;
    let totalUpserted = 0;
    let totalExisting = 0;

    for (const ymd of args.dates) {
      const tableName = `events_${ymd}`;
      let exists = false;
      try {
        [exists] = await bq.dataset(datasetId).table(tableName).exists();
      } catch (err) {
        if (isNotFoundError(err)) {
          console.log(`[skip] Dataset ${projectId}.${datasetId} chưa được tạo trên BigQuery.`);
          return;
        }
        throw err;
      }

      if (!exists) {
        console.log(`[skip] Bảng ${projectId}.${datasetId}.${tableName} chưa tồn tại.`);
        continue;
      }

      const eventFilter = args.allEvents ? '' : 'AND event_name IN UNNEST(@events)';
      const sql = `
        SELECT
          event_date,
          event_timestamp,
          event_name,
          user_pseudo_id,
          event_bundle_sequence_id,
          app_info,
          event_params
        FROM \`${projectId}.${datasetId}.${tableName}\`
        WHERE app_info.id = @appId
          ${eventFilter}
        ORDER BY event_timestamp, user_pseudo_id, event_name, event_bundle_sequence_id
      `;

      const params: Record<string, unknown> = { appId };
      if (!args.allEvents) params.events = [...CORE_SYNC_EVENTS];

      const [rows] = await bq.query({ query: sql, params });
      const seenKey = new Map<string, number>();
      const ops: AnyBulkWriteOperation<Document>[] = [];
      let dayUpserted = 0;
      let dayExisting = 0;

      const flush = async () => {
        if (!col || ops.length === 0) return;
        const res = await col.bulkWrite(ops, { ordered: false });
        dayUpserted += res.upsertedCount;
        dayExisting += ops.length - res.upsertedCount;
        ops.length = 0;
      };

      for (const raw of rows as BigQueryRawRow[]) {
        const key = `${raw.event_date}|${raw.event_timestamp}|${raw.user_pseudo_id}|${raw.event_name}|${raw.event_bundle_sequence_id ?? ''}`;
        const idx = seenKey.get(key) ?? 0;
        seenKey.set(key, idx + 1);
        const doc = transformBigQueryRow(raw, idx);

        if (!args.dryRun) {
          ops.push({
            updateOne: {
              filter: { event_id: doc.event_id },
              update: { $setOnInsert: doc },
              upsert: true,
            },
          });
          if (ops.length >= BATCH_SIZE) await flush();
        }
      }
      await flush();

      totalRead += rows.length;
      totalUpserted += dayUpserted;
      totalExisting += dayExisting;
      console.log(
        `[${args.dryRun ? 'dry-run' : 'synced'}] ${tableName}: read=${rows.length}, upserted=${dayUpserted}, skippedExisting=${dayExisting}`,
      );
    }

    console.log(
      `Hoàn tất sync BigQuery -> MongoDB (${args.dryRun ? 'dry-run' : 'live'}): dates=${args.dates.join(',')}, read=${totalRead}, upserted=${totalUpserted}, skippedExisting=${totalExisting}`,
    );
  } finally {
    await mongoClient?.close();
  }
}

main().catch((err) => {
  console.error('Lỗi sync BigQuery:', err instanceof Error ? err.message : err);
  process.exit(1);
});
