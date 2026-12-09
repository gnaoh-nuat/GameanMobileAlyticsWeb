// Hợp đồng JSON giữa apps/api và apps/web (06, mục API nội bộ).
// Số là số thô, chưa làm tròn. `null` = không có dữ liệu ("—"); `0` là số 0 thật (R-01, R-02).
// Tỷ lệ phần trăm trả về dạng tỷ số (0.1883 = 18.83%). Thời gian tính bằng giây.

import type { Sources } from './errors';

export type Num = number | null;

export interface Point {
  date: string;
  value: Num;
}

export interface Series {
  id: string;
  points: Point[];
}

export interface BaseResponse {
  updatedAt: string;
  /** Ngày đầu tiên còn "tạm tính" (BR-04). */
  provisionalFrom: string;
  sources: Sources;
}

export interface DailyTotal {
  daily: Num;
  total: Num;
}

// ---- /api/meta ----
export interface MetaResponse {
  updatedAt: string;
  /** "Hôm nay" theo UTC+7 của backend; mặc định khoảng ngày kết thúc hôm qua. */
  today: string;
  appVersions: string[];
  dataSource: 'mock' | 'live';
}

// ---- /api/acquisition (F-01) ----
export interface AcquisitionResponse extends BaseResponse {
  kpi: { active: DailyTotal; newUsers: DailyTotal; uninstall: DailyTotal };
  /** active_bq, active_lp (chỉ khi LevelPlay ok), new_users, uninstall */
  series: Series[];
}

// ---- /api/levelplay (F-02, ngày UTC) ----
export interface LevelPlayRow {
  date: string;
  revenue: Num;
  impressions: Num;
  ecpm: Num;
  clicks: Num;
  ctr: Num;
  sessions: Num;
  engagedSessions: Num;
  impPerSession: Num;
  impPerEngagedSession: Num;
  revenuePerActiveUser: Num;
  sessionsPerActiveUser: Num;
  impPerActiveUser: Num;
  activeUsers: Num;
}
export interface LevelPlayResponse extends BaseResponse {
  rows: LevelPlayRow[];
  total: LevelPlayRow;
}

// ---- /api/ua-filters, /api/ua-cohort (F-04, F-05) ----
export interface UaFiltersResponse {
  campaigns: { id: string; name: string }[];
  countries: string[];
}
export interface RoasCell {
  roas: Num;
  retention: Num;
}
export interface UaRow {
  date: string;
  spent: Num;
  installs: Num;
  cpi: Num;
  googleAdsRoas: Num;
  /** D0 … D7 */
  d: RoasCell[];
}
export interface UaCohortResponse extends BaseResponse {
  currency: 'VND';
  rows: UaRow[];
}

// ---- /api/engagement (F-06) ----
export interface EngagementResponse extends BaseResponse {
  kpi: { engagementTime: Num; sessionTime: Num; sessionsPerUser: Num };
  /** engagement_time, session_time, sessions_per_user */
  series: Series[];
}

// ---- /api/retention (F-07) ----
export interface RetentionResponse extends BaseResponse {
  kpi: { d1: Num; d3: Num; d7: Num };
  /** d1, d3, d7 theo ngày cohort */
  series: Series[];
}

// ---- /api/ad (F-09) ----
export interface AdResponse extends BaseResponse {
  kpi: { impressions: Num; optIn: Num; impPerDau: Num; frequency: Num };
  /** impressions_bq, impressions_lp (chỉ khi LevelPlay ok), imp_per_dau */
  series: Series[];
}

// ---- /api/level/overview, /api/level/detail (F-10, F-11) ----
export interface LevelRow {
  level: number;
  startUsers: number; // M-37
  winUsers: number; // M-39
  retain: Num; // M-40
  delta: Num; // M-41
  playPerUser: Num; // M-42
  dropStartToWin: Num; // M-43
  winRate: Num; // M-44
  pRate: Num; // M-45
  rewardUserRate: Num; // M-46
  rewardPerUser: Num; // M-47
  interUserRate: Num; // M-48
  interPerUser: Num; // M-49
  adRevenue: Num; // M-50 (USD)
  ecpm: Num; // M-51 (USD)
  revenuePerUser: Num; // M-52 (USD)
  reviveUserRate: Num; // M-53
  avgRevive: Num; // M-54
  totalIap: number; // M-55
  totalReward: number; // M-56
}
export interface LevelOverviewResponse extends BaseResponse {
  hasLevelData: boolean;
  firstOpenUsers: Num; // M-36
  startLevel1: Num; // M-37(1)
  dropBeforeLevel1: { count: Num; rate: Num }; // M-38
  levels: LevelRow[];
}
export interface LevelDetailResponse extends BaseResponse {
  hasLevelData: boolean;
  totalRows: number;
  levels: LevelRow[];
}
