import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { MongoClient } from 'mongodb';
import { EVENT_INDEXES, transformLegacyMongoDoc, type LegacyMongoDoc } from './bq-transform';

const BACKUP_COL = 'event_legacy';
const TEMP_COL = 'event_v2';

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

async function main() {
  loadEnvLocal();
  const dryRun = process.argv.includes('--dry-run');
  const forceFromBackup = process.argv.includes('--from-backup');

  const uri = process.env.MONGODB_URI || process.env.MONGODB_RAW_URI || '';
  const dbName = process.env.MONGODB_DB || process.env.MONGODB_RAW_DB || 'train_away';
  const targetColName = process.env.MONGODB_COLLECTION || 'event';

  if (!uri) throw new Error('Thiếu MONGODB_URI hoặc MONGODB_RAW_URI');

  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10_000 });
  await client.connect();
  try {
    const db = client.db(dbName);
    const colNames = new Set((await db.listCollections().toArray()).map((c) => c.name));
    const targetCol = db.collection(targetColName);

    const sample = await targetCol.findOne({});
    const alreadyMigrated = Boolean(sample && typeof sample.user_pseudo_id === 'string' && 'event_date' in sample);
    if (alreadyMigrated && !forceFromBackup) {
      console.log(`Collection ${dbName}.${targetColName} đã ở schema Firebase rồi. Dùng --from-backup nếu muốn chạy lại từ ${BACKUP_COL}.`);
      return;
    }

    const sourceColName = forceFromBackup && colNames.has(BACKUP_COL) ? BACKUP_COL : targetColName;
    const sourceCol = db.collection(sourceColName);
    const totalCount = await sourceCol.countDocuments({});
    const [legacyFirstOpen, legacyAudTrack, legacyAdImp, legacyLevel, legacyUsers] = await Promise.all([
      sourceCol.countDocuments({ event_name: 'audience_infor', 'parameters.action_name': 'first_open' }),
      sourceCol.countDocuments({ event_name: 'audience_track' }),
      sourceCol.countDocuments({ event_name: 'ad_impression' }),
      sourceCol.countDocuments({ event_name: 'level_track' }),
      sourceCol.distinct('parameters.audience_id'),
    ]);

    console.log(`Nguồn migrate: ${dbName}.${sourceColName}`);
    console.log(
      `Thống kê gốc: total=${totalCount}, first_open=${legacyFirstOpen}, audience_track=${legacyAudTrack}, ad_impression=${legacyAdImp}, level_track=${legacyLevel}, distinctUsers=${legacyUsers.length}`,
    );

    if (dryRun) {
      const preview = (await sourceCol.find({}).limit(3).toArray()).map((d) =>
        transformLegacyMongoDoc(d as LegacyMongoDoc),
      );
      console.log('[dry-run] Mẫu 1 document sau chuyển đổi:');
      console.log(JSON.stringify(preview[0], null, 2));
      console.log('[dry-run] Không có thay đổi nào được ghi vào MongoDB.');
      return;
    }

    // Bước 1: Backup nguyên trạng sang event_legacy bằng server-side $out (tạo mới nếu chưa có hoặc chưa đủ bản ghi)
    const existingBackupCount = colNames.has(BACKUP_COL)
      ? await db.collection(BACKUP_COL).countDocuments({})
      : -1;
    if (existingBackupCount !== totalCount) {
      console.log(`Đang backup ${totalCount} documents sang ${dbName}.${BACKUP_COL} (server-side $out)...`);
      await sourceCol.aggregate([{ $out: BACKUP_COL }]).toArray();
      const backupCount = await db.collection(BACKUP_COL).countDocuments({});
      if (backupCount !== totalCount) {
        throw new Error(`Backup thất bại: mong đợi ${totalCount}, thực tế ${backupCount}`);
      }
      console.log(`Đã backup thành công ${backupCount} documents vào ${BACKUP_COL}.`);
    } else {
      console.log(`Backup ${BACKUP_COL} đã đầy đủ (${existingBackupCount} docs), giữ nguyên bản backup này.`);
    }

    // Bước 2: Chuyển đổi server-side từ event_legacy sang bảng tạm event_v2
    const backupReadCol = db.collection(BACKUP_COL);
    const tempCol = db.collection(TEMP_COL);

    console.log(`Đang chuyển đổi dữ liệu sang ${dbName}.${TEMP_COL} theo schema Firebase (server-side $out)...`);
    await backupReadCol
      .aggregate([
        {
          $project: {
            _id: 0,
            event_id: { $ifNull: ['$event_id', { $toString: '$_id' }] },
            event_date: {
              $cond: [
                { $and: [{ $eq: [{ $type: '$mongo_date' }, 'string'] }, { $ne: ['$mongo_date', ''] }] },
                '$mongo_date',
                { $dateToString: { format: '%Y%m%d', date: '$created_at', timezone: 'UTC' } },
              ],
            },
            created_at: '$created_at',
            event_name: {
              $cond: [
                {
                  $and: [
                    { $eq: ['$event_name', 'audience_infor'] },
                    { $eq: ['$parameters.action_name', 'first_open'] },
                  ],
                },
                'first_open',
                '$event_name',
              ],
            },
            user_pseudo_id: { $ifNull: ['$parameters.audience_id', ''] },
            ga_session_id: {
              $cond: [
                {
                  $and: [
                    { $eq: [{ $type: '$parameters.session_id' }, 'string'] },
                    { $ne: ['$parameters.session_id', ''] },
                  ],
                },
                '$parameters.session_id',
                null,
              ],
            },
            app_version: { $ifNull: ['$parameters.version', ''] },
            app_id: { $literal: 'legacy' },
            source: { $literal: 'legacy_migrated' },
            event_params: { $ifNull: ['$parameters', {}] },
          },
        },
        { $out: TEMP_COL },
      ])
      .toArray();

    // Bước 3: Tạo 4 index chuẩn Firebase trên event_v2
    console.log(`Đang tạo ${EVENT_INDEXES.length} index trên ${TEMP_COL}...`);
    await tempCol.createIndexes(EVENT_INDEXES);

    // Bước 4: Đối chiếu số lượng trước khi swap
    const [v2Total, v2FirstOpen, v2AudTrack, v2AdImp, v2Level, v2Users] = await Promise.all([
      tempCol.countDocuments({}),
      tempCol.countDocuments({ event_name: 'first_open' }),
      tempCol.countDocuments({ event_name: 'audience_track' }),
      tempCol.countDocuments({ event_name: 'ad_impression' }),
      tempCol.countDocuments({ event_name: 'level_track' }),
      tempCol.distinct('user_pseudo_id'),
    ]);

    console.log(
      `Thống kê ${TEMP_COL}: total=${v2Total}, first_open=${v2FirstOpen}, audience_track=${v2AudTrack}, ad_impression=${v2AdImp}, level_track=${v2Level}, distinctUsers=${v2Users.length}`,
    );

    if (
      v2Total !== totalCount ||
      v2FirstOpen !== legacyFirstOpen ||
      v2AudTrack !== legacyAudTrack ||
      v2AdImp !== legacyAdImp ||
      v2Level !== legacyLevel ||
      v2Users.length !== legacyUsers.length
    ) {
      throw new Error(`Đối chiếu thất bại — giữ nguyên ${targetColName} và ${TEMP_COL} để kiểm tra!`);
    }

    // Bước 5: Swap atomic event_v2 -> event
    console.log(`Đang swap ${TEMP_COL} -> ${targetColName}...`);
    await tempCol.rename(targetColName, { dropTarget: true });
    console.log(`Hoàn tất migrate ${v2Total} documents sang schema Firebase (backup an toàn tại ${BACKUP_COL}).`);
  } finally {
    await client.close();
  }
}

main().catch((err) => {
  console.error('Lỗi migrate MongoDB:', err instanceof Error ? err.message : err);
  process.exit(1);
});
