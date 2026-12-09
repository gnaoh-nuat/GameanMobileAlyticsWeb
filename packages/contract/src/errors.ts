/** Bốn loại lỗi duy nhất được trả về trình duyệt (06, 05). */
export const ERROR_CODES = ['quota', 'network', 'config', 'unknown'] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

export type SourceName = 'bigquery' | 'levelplay' | 'googleads';
export type SourceStatus = 'ok' | `error:${ErrorCode}`;
export type Sources = Partial<Record<SourceName, SourceStatus>>;

/** Lỗi tham số (HTTP 400). */
export const BAD_REQUEST_CODES = [
  'invalid_date',
  'range_inverted',
  'range_too_long',
  'invalid_param',
] as const;
export type BadRequestCode = (typeof BAD_REQUEST_CODES)[number];

/** Thân phản hồi khi lỗi. HTTP 400 với `bad_request`, HTTP 503 khi nguồn chính của khối lỗi. */
export type ErrorBody =
  | { error: 'bad_request'; code: BadRequestCode }
  | { error: ErrorCode; source?: SourceName; sources?: Sources };

/** Câu hiển thị cho từng loại lỗi (05). */
export const ERROR_MESSAGES: Record<ErrorCode, string> = {
  quota: 'Hết hạn mức gọi API',
  network: 'Mất kết nối',
  config: 'Lỗi cấu hình nguồn dữ liệu',
  unknown: 'Lỗi không xác định',
};

export const SOURCE_LABELS: Record<SourceName, string> = {
  bigquery: 'BigQuery',
  levelplay: 'LevelPlay',
  googleads: 'Google Ads',
};
