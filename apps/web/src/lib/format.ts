// Định dạng hiển thị theo docs/02-metrics.md (Định dạng hiển thị, R-01, R-04, Q-13).
// Mọi hàm nhận `null`/không hữu hạn thì trả "—" (F-08c).

export const DASH = '—';
export type Fmt = 'int' | 'dec2' | 'pct' | 'usd' | 'vnd' | 'duration' | 'pp';

const ok = (v: number | null | undefined): v is number => v != null && Number.isFinite(v);
const intFmt = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const dec2Fmt = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const usdFmt = new Intl.NumberFormat('en-US', { minimumFractionDigits: 4, maximumFractionDigits: 4 });

/** 1,114 */
export const formatInt = (v: number | null | undefined) => (ok(v) ? intFmt.format(v) : DASH);
/** 0.06 */
export const formatDec2 = (v: number | null | undefined) => (ok(v) ? dec2Fmt.format(v) : DASH);
/** Tỷ số 0.1883 → 18.83% */
export const formatPct = (v: number | null | undefined) => (ok(v) ? `${dec2Fmt.format(v * 100)}%` : DASH);
/** Điểm phần trăm (M-41): −0.5683 → −56.83% */
export const formatPp = (v: number | null | undefined) =>
  ok(v) ? `${v < 0 ? '−' : ''}${dec2Fmt.format(Math.abs(v * 100))}%` : DASH;
/** $8.3333 */
export const formatUsd = (v: number | null | undefined) =>
  ok(v) ? `${v < 0 ? '-' : ''}$${usdFmt.format(Math.abs(v))}` : DASH;
/** 472,260đ */
export const formatVnd = (v: number | null | undefined) => (ok(v) ? `${intFmt.format(v)}đ` : DASH);

function hms(totalSeconds: number) {
  const s = Math.round(totalSeconds);
  return [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map((x) => String(x).padStart(2, '0'));
}
/** 65 giây → 00:01:05 (F-06a) */
export const formatDuration = (v: number | null | undefined) => (ok(v) ? hms(v).join(':') : DASH);
/** Trục Y biểu đồ thời gian: MM:SS (F-06b) */
export const formatMMSS = (v: number | null | undefined) => {
  if (!ok(v)) return DASH;
  const s = Math.round(v);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

export function format(v: number | null | undefined, fmt: Fmt): string {
  switch (fmt) {
    case 'int':
      return formatInt(v);
    case 'dec2':
      return formatDec2(v);
    case 'pct':
      return formatPct(v);
    case 'pp':
      return formatPp(v);
    case 'usd':
      return formatUsd(v);
    case 'vnd':
      return formatVnd(v);
    case 'duration':
      return formatDuration(v);
  }
}

/** Ngày trong biểu đồ: DD/MM */
export const chartDate = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
/** Ngày trong bảng: DD/MM/YYYY */
export const tableDate = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
/** Thời điểm cập nhật "2026-11-08T09:05:00+07:00" → 08/11/2026 09:05 (giờ UTC+7, 05) */
export const updatedAtText = (s: string) => `${tableDate(s.slice(0, 10))} ${s.slice(11, 16)}`;
