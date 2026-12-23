// Dữ liệu thô của chế độ mock, theo đúng cấu trúc `train_away.event` chuẩn Firebase trên MongoDB.

import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dateVNFromDate } from '../../rules';

export interface MongoEventDoc {
  event_name: string;
  event_date?: string;
  created_at: string;
  user_pseudo_id: string;
  ga_session_id?: string | null;
  app_version: string;
  event_params?: {
    action_name?: string | null;
    action_type?: string | null;
    duration?: number | null;
    ad_format?: string | null;
    level_id?: string | number | null;
    value?: number | null;
  };
}

/** Một event đã chuẩn hóa ngày UTC+7 trong bộ nhớ mock. */
export interface RawEvent {
  tsMs: number;
  day: string;
  name: string;
  user: string;
  version: string;
  sessionId: string | null;
  actionName: string | null;
  actionType: string | null;
  durationSec: number | null;
  adFormat: string | null;
  levelId: string | number | null;
}

export interface MockDataset {
  events: RawEvent[];
}

export function toRawEvent(doc: MongoEventDoc): RawEvent {
  const tsMs = Date.parse(doc.created_at);
  const params = doc.event_params ?? {};
  return {
    tsMs,
    day: dateVNFromDate(new Date(tsMs)),
    name: doc.event_name,
    user: doc.user_pseudo_id,
    version: doc.app_version,
    sessionId: doc.ga_session_id ?? null,
    actionName: params.action_name ?? null,
    actionType: params.action_type ?? null,
    durationSec: typeof params.duration === 'number' ? params.duration : null,
    adFormat: params.ad_format ?? null,
    levelId: params.level_id ?? null,
  };
}

export function parseEventsJson(text: string): RawEvent[] {
  const docs = JSON.parse(text) as MongoEventDoc[];
  return docs.map(toRawEvent);
}

/** Tìm thư mục samples/ bằng cách đi ngược lên từ file này (chạy được cả từ src lẫn dist). */
function findSamplesDir(): string {
  let dir = dirname(fileURLToPath(import.meta.url));
  for (let i = 0; i < 8; i++) {
    const candidate = join(dir, 'samples');
    if (existsSync(join(candidate, 'sample_fake_events.json'))) return candidate;
    dir = dirname(dir);
  }
  throw new Error('Không tìm thấy thư mục samples/');
}

export function loadSamples(dir: string = findSamplesDir()): MockDataset {
  const text = readFileSync(join(dir, 'sample_fake_events.json'), 'utf8');
  return { events: parseEventsJson(text) };
}
