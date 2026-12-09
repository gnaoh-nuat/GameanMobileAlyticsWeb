// Ranh giới giữa nguồn dữ liệu (mock | live) và lớp chỉ số.
// Adapter chỉ trả "số gốc", có hình dạng gần với các bảng trong `dashboard_agg` (06).
// Mọi tỷ lệ, quy tắc "—" và tiền tệ tính trong src/metrics, dùng chung cho mọi nguồn.

import type { DateRange, ErrorCode, SourceName } from '@trainaway/contract';

/** ~ dashboard_agg.daily_bq, một dòng mỗi ngày UTC+7. Chỉ trả ngày nguồn có dữ liệu. */
export interface DailyBqRow {
  date: string;
  activeUsers: number; // M-01
  newUsers: number; // M-05
  uninstallUsers: number; // M-08
  engagementMsec: number; // tổng engagement_time_msec (M-28)
  sessions: number; // số phiên distinct (M-30)
  sessionEngagementMsec: number; // tổng engagement_time_msec có ga_session_id (M-29)
  impressions: number; // M-32
}

/** Các số đếm distinct trên cả khoảng, không cộng dồn được (06). */
export interface RangeDistinct {
  activeUsers: number; // M-04
  adUsers: number; // mẫu số M-35
  rewardedUsers: number; // tử số Opt-in trên thẻ KPI (M-34)
  /** Có ít nhất 1 ngày trong khoảng có dữ liệu. */
  hasData: boolean;
}

/** ~ dashboard_agg.cohort_daily. Chỉ số mảng là n = 0..7. */
export interface CohortRow {
  cohortDate: string;
  cohortSize: number; // M-05 của cohort sau bộ lọc
  returned: number[]; // user có user_engagement đúng ngày d+n (BR-03)
  revenueUsd: number[]; // doanh thu QC + IAP lũy kế tới d+n (M-27)
}

/** Bộ lọc UA đã đổi sang cách ghi của Firebase (BR-08, BR-09). `null` = không lọc. */
export interface FirebaseUaFilter {
  campaignNames: string[] | null;
  countryNames: string[] | null;
}

export interface LevelBaseRow {
  level: number;
  startUsers: number;
  startCount: number;
  winUsers: number;
  winCount: number;
  iapUsers: number;
  iapCount: number;
  rewardedUsers: number;
  rewardedCount: number;
  interUsers: number;
  interCount: number;
  adImpressions: number;
  adRevenueUsd: number;
  reviveUsers: number;
  reviveCount: number;
}

export interface LevelBase {
  firstOpenUsers: number; // M-36
  hasData: boolean;
  levels: LevelBaseRow[];
}

/** ~ dashboard_agg.daily_lp, một dòng mỗi ngày UTC (BR-02). */
export interface LpDailyRow {
  date: string;
  revenue: number;
  impressions: number;
  clicks: number;
  sessions: number;
  engagedSessions: number;
  activeUsers: number;
}

/** ~ dashboard_agg.daily_ua sau khi cộng theo bộ lọc. Có dòng cho mọi ngày nguồn có dữ liệu (0 nếu không chi). */
export interface UaDailyRow {
  date: string;
  costMicros: number;
  conversions: number;
  conversionsValue: number;
}

export interface AdsFilter {
  campaignIds: string[] | null;
  countryCriterionIds: number[] | null;
}

export interface FirebaseSource {
  dailyBase(r: DateRange): Promise<DailyBqRow[]>;
  rangeDistinct(r: DateRange): Promise<RangeDistinct>;
  cohortDaily(r: DateRange, f: FirebaseUaFilter): Promise<CohortRow[]>;
  /** Cohort `first_open` trong khoảng; event tính tới hết `r.to` (Q-40). */
  levelStats(r: DateRange, appVersion?: string): Promise<LevelBase>;
  appVersions(): Promise<string[]>;
}

export interface LevelPlaySource {
  daily(r: DateRange): Promise<LpDailyRow[]>;
}

export interface GoogleAdsSource {
  daily(r: DateRange, f: AdsFilter): Promise<UaDailyRow[]>;
  filters(): Promise<{ campaigns: { id: string; name: string }[]; countryCriterionIds: number[] }>;
  /** `customer_currency_code` (BR-07). */
  currency(): Promise<string>;
}

export interface DataSources {
  firebase: FirebaseSource;
  levelplay: LevelPlaySource;
  googleads: GoogleAdsSource;
}

/** Lỗi nguồn đã quy về 4 loại (06). Chi tiết kỹ thuật chỉ ghi log ở server. */
export class SourceError extends Error {
  constructor(
    readonly code: ErrorCode,
    readonly source: SourceName,
    detail?: string,
  ) {
    super(detail ?? `${source}: ${code}`);
  }
}
