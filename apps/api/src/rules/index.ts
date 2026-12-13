import { addDays } from '@trainaway/contract';
import adFormatTable from '../../data/lookups/ad-format.json' with { type: 'json' };

// ---- BR-01: ngày theo UTC+7 ----
const VN_OFFSET_MS = 7 * 3_600_000;

/** Ngày UTC+7 của một `event_timestamp` (micro giây, UTC). */
export function dateVN(tsMicros: number): string {
  return new Date(Math.floor(tsMicros / 1000) + VN_OFFSET_MS).toISOString().slice(0, 10);
}

/** Ngày UTC+7 (`YYYY-MM-DD`) từ Date UTC. */
export function dateVNFromDate(d: Date): string {
  return new Date(d.getTime() + VN_OFFSET_MS).toISOString().slice(0, 10);
}

/** Thời điểm ISO kèm offset `+07:00` từ Date UTC. */
export function isoVNFromDate(d: Date): string {
  return `${new Date(d.getTime() + VN_OFFSET_MS).toISOString().slice(0, 19)}+07:00`;
}

/** Ngày hôm nay theo UTC+7. */
export function todayVN(now: Date = new Date()): string {
  return dateVNFromDate(now);
}

// ---- BR-04: 3 ngày gần nhất là "tạm tính" ----
export function provisionalFrom(today: string): string {
  return addDays(today, -3);
}

// ---- BR-11: chuẩn hóa loại quảng cáo ----
export type AdFormat = 'rewarded' | 'interstitial' | 'banner' | 'other';
const adFormats = adFormatTable as Record<string, string>;
const warned = new Set<string>();

export function normalizeAdFormat(raw: string | null | undefined, warn: (msg: string) => void = console.warn): AdFormat {
  const key = (raw ?? '').trim().toLowerCase();
  const hit = key === '_note' ? undefined : adFormats[key];
  if (hit === 'rewarded' || hit === 'interstitial' || hit === 'banner') return hit;
  if (!warned.has(key)) {
    warned.add(key);
    warn(`ad_format không có trong bảng tra, xếp vào "other": ${JSON.stringify(raw)}`);
  }
  return 'other';
}

// ---- BR-13: chuẩn hóa level_id trong MongoDB `level_track` ----
const NUMERIC_LEVEL = /^\d+$/;
const PREFIXED_LEVEL = /^lv_0*(\d+)$/i;

/**
 * Chuẩn hóa `parameters.level_id` về số thứ tự level bắt đầu từ 1:
 * - Chuỗi số (`"0"`, `"1"`, ... trên v1.8.0/v1.9.0 đang đánh chỉ số từ 0) -> `n + 1`
 * - Chuỗi cũ (`"Lv_0001"`, ...) -> `n`
 * - Giá trị rỗng hoặc không hợp lệ -> `null`
 */
export function normalizeLevelId(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isInteger(raw) && raw >= 0) return raw + 1;
  if (typeof raw !== 'string') return null;
  const s = raw.trim();
  if (!s) return null;
  if (NUMERIC_LEVEL.test(s)) return Number(s) + 1;
  const match = PREFIXED_LEVEL.exec(s);
  if (match) {
    const lv = Number(match[1]);
    return Number.isFinite(lv) && lv >= 1 ? lv : null;
  }
  return null;
}
