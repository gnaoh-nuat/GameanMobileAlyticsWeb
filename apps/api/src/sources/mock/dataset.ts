// Dữ liệu thô của chế độ mock, cùng hình dạng với các file trong samples/.

import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dateVN } from '../../rules';

/** Một dòng của `events_*` đã làm phẳng (như samples/sample_fake_bq_events.csv). */
export interface RawEvent {
  ts: number; // event_timestamp, micro giây UTC
  day: string; // ngày UTC+7 (BR-01), tính sẵn khi nạp
  name: string;
  user: string;
  platform: string;
  version: string;
  country: string | null;
  sessionId: string | null;
  engMsec: number | null;
  adFormat: string | null;
  level: number | null;
  success: number | null;
  valueUsd: number | null;
  trafficSource: string | null; // traffic_source.name
}

/** Một phần tử `data[]` của LevelPlay Reporting API v1. */
export interface RawLpRow {
  date: string;
  revenue: number;
  impressions: number;
  clicks: number;
  sessions: number;
  engagedSessions: number;
  activeUsers: number;
}

/** CampaignBasicStats (+ GeoStats khi có quốc gia) + Campaign + Customer. */
export interface RawAdsRow {
  date: string;
  campaignId: string;
  campaignName: string;
  countryCriterionId: number | null;
  costMicros: number;
  conversions: number;
  conversionsValue: number;
  currency: string;
}

export interface MockDataset {
  events: RawEvent[];
  lp: RawLpRow[];
  ads: RawAdsRow[];
}

// ---- Đọc samples/ ----

function parseCsv(text: string): Record<string, string>[] {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim() !== '');
  const header = lines[0]!.split(',');
  return lines.slice(1).map((line) => {
    const cells = line.split(',');
    return Object.fromEntries(header.map((h, i) => [h, cells[i] ?? '']));
  });
}

const str = (s: string | undefined) => (s ? s : null);
const num = (s: string | undefined) => (s ? Number(s) : null);

export function makeEvent(e: Omit<RawEvent, 'day'>): RawEvent {
  return { ...e, day: dateVN(e.ts) };
}

export function parseEventsCsv(text: string): RawEvent[] {
  return parseCsv(text).map((r) =>
    makeEvent({
      ts: Number(r.event_timestamp),
      name: r.event_name!,
      user: r.user_pseudo_id!,
      platform: r.platform!,
      version: r.app_info_version!,
      country: str(r.geo_country),
      sessionId: str(r.ga_session_id),
      engMsec: num(r.engagement_time_msec),
      adFormat: str(r.ad_format),
      level: num(r.level),
      success: num(r.success),
      valueUsd: num(r.event_value_in_usd),
      trafficSource: str(r.traffic_source_name),
    }),
  );
}

export function parseLevelPlayJson(text: string): RawLpRow[] {
  const body = JSON.parse(text) as { data: Record<string, number | string>[] };
  return body.data.map((d) => ({
    date: String(d.date),
    revenue: Number(d.revenue),
    impressions: Number(d.impressions),
    clicks: Number(d.clicks),
    sessions: Number(d.sessions),
    engagedSessions: Number(d.engagedSessions),
    activeUsers: Number(d.activeUsers),
  }));
}

export function parseAdsCsv(text: string): RawAdsRow[] {
  return parseCsv(text).map((r) => ({
    date: r.segments_date!,
    campaignId: r.campaign_id!,
    campaignName: r.campaign_name!,
    countryCriterionId: num(r.geographic_view_country_criterion_id),
    costMicros: Number(r.metrics_cost_micros),
    conversions: Number(r.metrics_conversions),
    conversionsValue: Number(r.metrics_conversions_value),
    currency: r.customer_currency_code!,
  }));
}

/** Tìm thư mục samples/ bằng cách đi ngược lên từ file này (chạy được cả từ src lẫn dist). */
function findSamplesDir(): string {
  let dir = dirname(fileURLToPath(import.meta.url));
  for (let i = 0; i < 8; i++) {
    const candidate = join(dir, 'samples');
    if (existsSync(join(candidate, 'sample_fake_bq_events.csv'))) return candidate;
    dir = dirname(dir);
  }
  throw new Error('Không tìm thấy thư mục samples/');
}

export function loadSamples(dir: string = findSamplesDir()): MockDataset {
  const read = (f: string) => readFileSync(join(dir, f), 'utf8');
  return {
    events: parseEventsCsv(read('sample_fake_bq_events.csv')),
    lp: parseLevelPlayJson(read('sample_fake_levelplay_report.json')),
    ads: parseAdsCsv(read('sample_fake_google_ads_campaign_stats.csv')),
  };
}
