// Ranh giới giữa nguồn dữ liệu (mock | live MongoDB) và lớp chỉ số.
// Adapter chỉ trả "số gốc"; mọi tỷ lệ và quy tắc "—" tính trong src/metrics, dùng chung cho mọi nguồn.

import type { DateRange, ErrorCode, SourceName } from '@trainaway/contract';

export interface SourceMetadata {
  /** "Hôm nay" theo UTC+7; ở live = ngày sau ngày mới nhất trong MongoDB để mặc định hiển thị 7 ngày có dữ liệu. */
  today: string;
  /** Thời điểm cập nhật mới nhất theo UTC+7 (`YYYY-MM-DDTHH:mm:ss+07:00`). */
  updatedAt: string;
  appVersions: string[];
}

/** Một dòng theo ngày UTC+7 từ `train_away.event`. Chỉ trả ngày có ít nhất 1 event. */
export interface DailyRow {
  date: string;
  activeUsers: number; // M-01
  newUsers: number; // M-05
  engagementSec: number; // tổng duration (giây) từ audience_track(end) (M-28, M-29)
  sessions: number; // số cặp distinct (user_pseudo_id, ga_session_id) (M-30)
  impressions: number; // M-32
}

/** Các số đếm distinct trên cả khoảng, không cộng dồn được theo ngày. */
export interface RangeDistinct {
  activeUsers: number; // M-04
  adUsers: number; // mẫu số M-35
  rewardedUsers: number; // tử số Opt-in trên thẻ KPI (M-34)
  hasData: boolean;
}

/** Cohort theo ngày `first_open` UTC+7. Chỉ số mảng `returned` là n = 0..7. */
export interface CohortRow {
  cohortDate: string;
  cohortSize: number; // M-05 của cohort
  returned: number[]; // user quay lại vào đúng ngày d+n
}

export interface LevelBaseRow {
  level: number;
  startUsers: number; // M-37
  startCount: number; // tổng lượt start/retry (tử số M-42, mẫu số M-44)
  winUsers: number; // M-39
  winCount: number; // tổng lượt win (tử số M-44)
}

export interface LevelBase {
  firstOpenUsers: number; // M-36
  hasData: boolean;
  levels: LevelBaseRow[];
}

export interface AnalyticsSource {
  metadata(): Promise<SourceMetadata>;
  dailyBase(r: DateRange): Promise<DailyRow[]>;
  rangeDistinct(r: DateRange): Promise<RangeDistinct>;
  cohortDaily(r: DateRange): Promise<CohortRow[]>;
  /** Cohort `first_open` trong khoảng; event level tính tới hết `r.to` (Q-40). */
  levelStats(r: DateRange, appVersion?: string): Promise<LevelBase>;
  close?(): Promise<void>;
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
