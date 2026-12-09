// Ngày dạng chuỗi `YYYY-MM-DD`. Mọi phép tính dùng UTC nên không phụ thuộc múi giờ của máy chạy.

const DAY_MS = 86_400_000;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function isIsoDate(s: string): boolean {
  if (!ISO_DATE.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

function toMs(date: string): number {
  return Date.parse(`${date}T00:00:00Z`);
}

export function addDays(date: string, n: number): string {
  return new Date(toMs(date) + n * DAY_MS).toISOString().slice(0, 10);
}

/** Số ngày từ `a` tới `b` (b − a). */
export function diffDays(a: string, b: string): number {
  return Math.round((toMs(b) - toMs(a)) / DAY_MS);
}

/** Mọi ngày trong `[from, to]`, gồm cả hai đầu. */
export function eachDay(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

/** Số ngày lịch trong khoảng (N trong 02-metrics). */
export function dayCount(from: string, to: string): number {
  return diffDays(from, to) + 1;
}
