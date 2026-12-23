import { createHash } from 'node:crypto';
import type { IndexDescription } from 'mongodb';

/**
 * Nhóm event phân tích cốt lõi đồng bộ từ BigQuery GA4 vào MongoDB (Phương án A).
 * Giữ gọn dung lượng MongoDB Atlas Free 512 MB trong khi đủ dữ liệu cho cả 5 khối FE
 * và các phân tích IAP / currency / booster mở rộng.
 */
export const CORE_SYNC_EVENTS = [
  'first_open',
  'session_start',
  'audience_track',
  'level_track',
  'ad_impression',
  'ad_track',
  'user_engagement',
  'iap_track',
  'soft_currency',
  'booster_track_out_level',
] as const;

export interface FirebaseMongoEventDoc {
  event_id: string;
  event_date: string;
  created_at: Date;
  event_name: string;
  user_pseudo_id: string;
  ga_session_id: string | null;
  app_version: string;
  app_id: string;
  source: 'firebase_bq' | 'legacy_migrated';
  event_params: Record<string, unknown>;
}

export interface BigQueryEventParam {
  key: string;
  value?: {
    string_value?: string | null;
    int_value?: string | number | null;
    float_value?: number | null;
    double_value?: number | null;
  } | null;
}

export interface BigQueryRawRow {
  event_date: string;
  event_timestamp: string | number;
  event_name: string;
  user_pseudo_id: string;
  event_bundle_sequence_id?: string | number | null;
  app_info?: {
    id?: string | null;
    version?: string | null;
  } | null;
  event_params?: BigQueryEventParam[] | null;
}

export interface LegacyMongoDoc {
  _id?: unknown;
  event_id?: unknown;
  event_name?: unknown;
  created_at?: unknown;
  mongo_date?: unknown;
  parameters?: Record<string, unknown> | null;
}

/** 4 index chuẩn cho `train_away.event` theo schema Firebase. */
export const EVENT_INDEXES: IndexDescription[] = [
  { key: { event_id: 1 }, name: 'uniq_event_id', unique: true },
  { key: { event_date: 1, event_name: 1 }, name: 'idx_event_date_event_name' },
  { key: { event_name: 1, created_at: 1 }, name: 'idx_event_name_created_at' },
  { key: { user_pseudo_id: 1, created_at: 1 }, name: 'idx_user_pseudo_id_created_at' },
];

/** Giải nén mảng `event_params` của BigQuery GA4 thành object phẳng. */
export function unpackEventParams(params?: BigQueryEventParam[] | null): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (!Array.isArray(params)) return out;
  for (const item of params) {
    if (!item || typeof item.key !== 'string' || !item.key) continue;
    const v = item.value;
    if (!v) continue;
    if (v.string_value !== undefined && v.string_value !== null) {
      out[item.key] = v.string_value;
    } else if (v.int_value !== undefined && v.int_value !== null) {
      const n = typeof v.int_value === 'number' ? v.int_value : Number(v.int_value);
      out[item.key] = Number.isSafeInteger(n) ? n : String(v.int_value);
    } else if (v.double_value !== undefined && v.double_value !== null) {
      out[item.key] = v.double_value;
    } else if (v.float_value !== undefined && v.float_value !== null) {
      out[item.key] = v.float_value;
    }
  }
  return out;
}

/** Sinh `event_id` ổn định (SHA-256) để chạy sync lại nhiều lần không sinh trùng. */
export function buildEventId(parts: {
  event_date: string;
  event_timestamp: string | number;
  user_pseudo_id: string;
  event_name: string;
  event_bundle_sequence_id?: string | number | null;
  occurrenceIdx?: number;
}): string {
  const raw = [
    parts.event_date,
    String(parts.event_timestamp),
    parts.user_pseudo_id,
    parts.event_name,
    String(parts.event_bundle_sequence_id ?? ''),
    String(parts.occurrenceIdx ?? 0),
  ].join('|');
  return `bq_${createHash('sha256').update(raw).digest('hex').slice(0, 32)}`;
}

function asNonEmptyString(v: unknown): string {
  if (typeof v === 'string') return v.trim();
  if (typeof v === 'number' && Number.isFinite(v)) return String(v);
  return '';
}

/** Chuyển 1 dòng BigQuery GA4 (`events_YYYYMMDD`) sang document MongoDB chuẩn Firebase. */
export function transformBigQueryRow(row: BigQueryRawRow, occurrenceIdx = 0): FirebaseMongoEventDoc {
  const unpacked = unpackEventParams(row.event_params);
  const rawSession = unpacked.ga_session_id;
  const gaSessionId = asNonEmptyString(rawSession) || null;
  delete unpacked.ga_session_id;

  const eventDate = String(row.event_date).trim();
  const tsMicros = typeof row.event_timestamp === 'number' ? row.event_timestamp : Number(row.event_timestamp);
  const createdAt = new Date(Math.floor(tsMicros / 1000));
  const userPseudoId = asNonEmptyString(row.user_pseudo_id);
  const appVersion = asNonEmptyString(row.app_info?.version) || asNonEmptyString(unpacked.version);
  const appId = asNonEmptyString(row.app_info?.id);

  return {
    event_id: buildEventId({
      event_date: eventDate,
      event_timestamp: row.event_timestamp,
      user_pseudo_id: userPseudoId,
      event_name: row.event_name,
      event_bundle_sequence_id: row.event_bundle_sequence_id,
      occurrenceIdx,
    }),
    event_date: eventDate,
    created_at: createdAt,
    event_name: row.event_name,
    user_pseudo_id: userPseudoId,
    ga_session_id: gaSessionId,
    app_version: appVersion,
    app_id: appId,
    source: 'firebase_bq',
    event_params: unpacked,
  };
}

/** Chuyển 1 document MongoDB schema cũ (`audience_infor`, `mongo_date`, `parameters`) sang chuẩn Firebase. */
export function transformLegacyMongoDoc(doc: LegacyMongoDoc): FirebaseMongoEventDoc {
  const params = doc.parameters && typeof doc.parameters === 'object' ? { ...doc.parameters } : {};
  const createdAt =
    doc.created_at instanceof Date
      ? doc.created_at
      : new Date(typeof doc.created_at === 'string' || typeof doc.created_at === 'number' ? doc.created_at : 0);

  const eventDate =
    typeof doc.mongo_date === 'string' && /^\d{8}$/.test(doc.mongo_date)
      ? doc.mongo_date
      : createdAt.toISOString().slice(0, 10).replace(/-/g, '');

  const rawEventName = typeof doc.event_name === 'string' ? doc.event_name : '';
  const eventName =
    rawEventName === 'audience_infor' && params.action_name === 'first_open' ? 'first_open' : rawEventName;

  const userPseudoId = asNonEmptyString(params.audience_id);
  const gaSessionId = asNonEmptyString(params.session_id) || null;
  const appVersion = asNonEmptyString(params.version);

  const existingId = asNonEmptyString(doc.event_id);
  const eventId =
    existingId ||
    `leg_${createHash('sha256')
      .update(`${String(doc._id ?? '')}|${eventDate}|${createdAt.getTime()}|${rawEventName}`)
      .digest('hex')
      .slice(0, 32)}`;

  return {
    event_id: eventId,
    event_date: eventDate,
    created_at: createdAt,
    event_name: eventName,
    user_pseudo_id: userPseudoId,
    ga_session_id: gaSessionId,
    app_version: appVersion,
    app_id: 'legacy',
    source: 'legacy_migrated',
    event_params: params,
  };
}
