import { eachDay, type DateRange, type Num, type Point, type Series } from '@trainaway/contract';

/** R-01: mẫu số bằng 0 hoặc thiếu dữ liệu thì trả `null` ("—"). */
export function safeDiv(a: Num | undefined, b: Num | undefined): Num {
  if (a == null || b == null || b === 0) return null;
  const v = a / b;
  return Number.isFinite(v) ? v : null;
}

/** Tổng các giá trị có dữ liệu; `null` nếu không có ngày nào có dữ liệu. */
export function sumOrNull(values: Num[]): Num {
  let any = false;
  let s = 0;
  for (const v of values) {
    if (v == null) continue;
    any = true;
    s += v;
  }
  return any ? s : null;
}

export function meanOrNull(values: Num[]): Num {
  const xs = values.filter((v): v is number => v != null);
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
}

/** Dựng chuỗi theo mọi ngày trong khoảng; ngày nguồn không có dòng thì `null` (R-02). */
export function seriesByDay<T extends { date: string }>(
  id: string,
  range: DateRange,
  rows: T[],
  pick: (row: T) => Num,
): Series {
  const byDate = new Map(rows.map((r) => [r.date, r]));
  const points: Point[] = eachDay(range.from, range.to).map((date) => {
    const row = byDate.get(date);
    return { date, value: row ? pick(row) : null };
  });
  return { id, points };
}

export const values = (s: Series): Num[] => s.points.map((p) => p.value);
