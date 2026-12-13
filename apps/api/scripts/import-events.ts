import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  BSON,
  MongoBulkWriteError,
  MongoClient,
  type Document,
  type IndexDescription,
} from 'mongodb';

const DEFAULT_FILE_PATH = 'c:\\Users\\ADMIN\\Downloads\\train_away.event.json';
const COLLECTION_NAME = 'event';
const BATCH_SIZE = 1000;

function loadEnvLocal(): void {
  const scriptDir = path.dirname(fileURLToPath(import.meta.url));
  const envPath = path.resolve(scriptDir, '../.env.local');
  if (!fs.existsSync(envPath)) return;

  const content = fs.readFileSync(envPath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;

    const eqIdx = line.indexOf('=');
    if (eqIdx <= 0) continue;

    const key = line.slice(0, eqIdx).trim();
    let value = line.slice(eqIdx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

function isDuplicateKeyOnlyError(err: MongoBulkWriteError): boolean {
  const errors = Array.isArray(err.writeErrors) ? err.writeErrors : [err.writeErrors];
  return errors.length > 0 && errors.every((item) => item.code === 11000);
}

async function main(): Promise<void> {
  loadEnvLocal();

  const uri = process.env.MONGODB_URI || process.env.MONGODB_RAW_URI;
  if (!uri) {
    throw new Error('Missing MONGODB_URI in environment or apps/api/.env.local');
  }

  const dbName = process.env.MONGODB_DB || process.env.MONGODB_RAW_DB || 'train_away';
  const filePath = process.argv[2] ?? DEFAULT_FILE_PATH;

  if (!fs.existsSync(filePath)) {
    throw new Error(`Input file not found: ${filePath}`);
  }

  console.log(`Reading Extended JSON file: ${filePath}`);
  const rawContent = fs.readFileSync(filePath, 'utf8');
  const parsed: unknown = JSON.parse(rawContent);
  if (!Array.isArray(parsed)) {
    throw new Error('Expected root JSON array of event documents');
  }

  const total = parsed.length;
  console.log(`Loaded ${total} raw documents. Connecting to db="${dbName}", collection="${COLLECTION_NAME}"...`);

  const client = new MongoClient(uri, { maxPoolSize: 8 });
  const startedAt = Date.now();

  try {
    await client.connect();
    const collection = client.db(dbName).collection(COLLECTION_NAME);

    let inserted = 0;
    let skipped = 0;

    for (let offset = 0; offset < total; offset += BATCH_SIZE) {
      const slice = parsed.slice(offset, offset + BATCH_SIZE);
      const batch = slice.map(
        (doc) => BSON.EJSON.deserialize(doc as Record<string, unknown>, { relaxed: false }) as Document,
      );

      try {
        const res = await collection.insertMany(batch, { ordered: false });
        inserted += res.insertedCount;
      } catch (err) {
        if (err instanceof MongoBulkWriteError && isDuplicateKeyOnlyError(err)) {
          const dupCount = Array.isArray(err.writeErrors) ? err.writeErrors.length : 1;
          inserted += err.result.insertedCount;
          skipped += dupCount;
        } else {
          throw err;
        }
      }

      const processed = Math.min(offset + slice.length, total);
      if (processed % 10000 === 0 || processed === total) {
        const elapsedSec = ((Date.now() - startedAt) / 1000).toFixed(1);
        console.log(
          `Progress: ${processed}/${total} (inserted=${inserted}, skipped=${skipped}, elapsed=${elapsedSec}s)`,
        );
      }
    }

    console.log('Creating secondary indexes...');
    const indexes: IndexDescription[] = [
      { key: { mongo_date: 1, event_name: 1 }, name: 'idx_mongo_date_event_name' },
      { key: { event_name: 1, created_at: 1 }, name: 'idx_event_name_created_at' },
      { key: { 'parameters.audience_id': 1, created_at: 1 }, name: 'idx_audience_id_created_at' },
      { key: { event_id: 1 }, name: 'uniq_event_id', unique: true },
    ];
    const createdIndexNames = await collection.createIndexes(indexes);

    const totalSec = ((Date.now() - startedAt) / 1000).toFixed(1);
    console.log(
      `Done in ${totalSec}s. Summary: total=${total}, inserted=${inserted}, skipped=${skipped}, indexes=${createdIndexNames.join(', ')}`,
    );
  } finally {
    await client.close();
  }
}

main().catch((err) => {
  console.error('Import failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
