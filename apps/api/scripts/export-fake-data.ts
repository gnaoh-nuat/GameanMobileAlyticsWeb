// Xuất dữ liệu giả (cùng seed với api mock) ra fixtures/fake/ theo đúng định dạng của samples/,
// để mở bằng Excel hoặc dùng làm dữ liệu test. Thư mục này không commit (.gitignore).
// Chạy: npm run fake:export -w @trainaway/api

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig } from '../src/config';
import { generateFakeDataset } from '../src/sources/mock/generate';

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'fixtures', 'fake');
mkdirSync(out, { recursive: true });

const cell = (v: unknown) => {
  if (v == null) return '';
  const s = String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const csv = (header: string[], rows: unknown[][]) => [header, ...rows].map((r) => r.map(cell).join(',')).join('\n') + '\n';

const today = loadConfig().today();
const ds = generateFakeDataset({ today });

writeFileSync(
  join(out, 'fake_bq_events.csv'),
  csv(
    ['event_date', 'event_timestamp', 'event_name', 'user_pseudo_id', 'platform', 'app_info_version', 'geo_country',
      'ga_session_id', 'engagement_time_msec', 'ad_format', 'level', 'success', 'event_value_in_usd', 'traffic_source_name'],
    ds.events.map((e) => [
      e.day.replace(/-/g, ''), e.ts, e.name, e.user, e.platform, e.version, e.country,
      e.sessionId, e.engMsec, e.adFormat, e.level, e.success, e.valueUsd, e.trafficSource,
    ]),
  ),
);
writeFileSync(
  join(out, 'fake_google_ads_campaign_stats.csv'),
  csv(
    ['segments_date', 'campaign_id', 'campaign_name', 'geographic_view_country_criterion_id', 'customer_currency_code',
      'metrics_cost_micros', 'metrics_conversions', 'metrics_conversions_value'],
    ds.ads.map((a) => [a.date, a.campaignId, a.campaignName, a.countryCriterionId, a.currency, a.costMicros, a.conversions, a.conversionsValue]),
  ),
);
writeFileSync(join(out, 'fake_levelplay_report.json'), JSON.stringify({ data: ds.lp }, null, 2) + '\n');

console.log(`Hôm nay (mock): ${today}. Đã ghi ${ds.events.length} event, ${ds.ads.length} dòng Google Ads, ${ds.lp.length} ngày LevelPlay vào ${out}`);
