import { addDays } from '@trainaway/contract';
import adFormatTable from '../../data/lookups/ad-format.json' with { type: 'json' };
import countryTable from '../../data/lookups/country-name-to-iso.json' with { type: 'json' };
import geoTable from '../../data/lookups/geo-target-to-iso.json' with { type: 'json' };

// ---- BR-01: ngày theo UTC+7 ----
const VN_OFFSET_MS = 7 * 3_600_000;

/** Ngày UTC+7 của một `event_timestamp` (micro giây, UTC). Không dùng `event_date`. */
export function dateVN(tsMicros: number): string {
  return new Date(Math.floor(tsMicros / 1000) + VN_OFFSET_MS).toISOString().slice(0, 10);
}

/** Ngày hôm nay theo UTC+7. */
export function todayVN(now: Date = new Date()): string {
  return new Date(now.getTime() + VN_OFFSET_MS).toISOString().slice(0, 10);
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

// ---- BR-08: quy quốc gia về ISO alpha-2 ----
const countryNames = countryTable as Record<string, string>;
const geoTargets = geoTable as Record<string, string>;

export function countryNameToIso(name: string | null | undefined): string | null {
  if (!name || name === '_note') return null;
  return countryNames[name] ?? null;
}

export function isoToCountryNames(iso: string): string[] {
  return Object.entries(countryNames)
    .filter(([k, v]) => k !== '_note' && v === iso)
    .map(([k]) => k);
}

export function geoTargetToIso(id: number | null | undefined): string | null {
  if (id == null) return null;
  return geoTargets[String(id)] ?? null;
}

export function isoToGeoTargets(iso: string): number[] {
  return Object.entries(geoTargets)
    .filter(([k, v]) => k !== '_note' && v === iso)
    .map(([k]) => Number(k));
}
