import type { DateRange } from '@trainaway/contract';
import type { AdsFilter, GoogleAdsSource, LevelPlaySource, LpDailyRow, UaDailyRow } from '../types';
import type { RawAdsRow, RawLpRow } from './dataset';

/** LevelPlay giả: trả nguyên các số gốc của API theo ngày UTC (BR-02). */
export function createMockLevelPlay(rows: RawLpRow[]): LevelPlaySource {
  return {
    async daily(r: DateRange): Promise<LpDailyRow[]> {
      return rows.filter((x) => x.date >= r.from && x.date <= r.to).map((x) => ({ ...x }));
    },
  };
}

/** Google Ads DTS giả. Có dòng 0 cho mọi ngày nguồn có dữ liệu, kể cả khi bộ lọc không khớp (M-23: "0đ nếu không chi"). */
export function createMockGoogleAds(rows: RawAdsRow[]): GoogleAdsSource {
  const covered = [...new Set(rows.map((x) => x.date))].sort();
  return {
    async daily(r: DateRange, f: AdsFilter): Promise<UaDailyRow[]> {
      const out = new Map<string, UaDailyRow>();
      for (const d of covered) {
        if (d >= r.from && d <= r.to) out.set(d, { date: d, costMicros: 0, conversions: 0, conversionsValue: 0 });
      }
      for (const x of rows) {
        const row = out.get(x.date);
        if (!row) continue;
        if (f.campaignIds && !f.campaignIds.includes(x.campaignId)) continue;
        if (f.countryCriterionIds && !(x.countryCriterionId != null && f.countryCriterionIds.includes(x.countryCriterionId)))
          continue;
        row.costMicros += x.costMicros;
        row.conversions += x.conversions;
        row.conversionsValue += x.conversionsValue;
      }
      return [...out.values()];
    },

    async filters() {
      const campaigns = new Map<string, string>();
      const countries = new Set<number>();
      for (const x of rows) {
        campaigns.set(x.campaignId, x.campaignName);
        if (x.countryCriterionId != null) countries.add(x.countryCriterionId);
      }
      return {
        campaigns: [...campaigns.entries()].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name)),
        countryCriterionIds: [...countries].sort((a, b) => a - b),
      };
    },

    async currency() {
      return rows[0]?.currency ?? 'VND';
    },
  };
}
