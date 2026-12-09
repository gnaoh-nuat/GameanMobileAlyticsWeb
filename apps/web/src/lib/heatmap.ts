// Heat map theo 05: mỗi cột chuẩn hóa riêng, 4 bậc đều nhau, một tông xanh; ô "—" không tô.

export type HeatLevel = 0 | 1 | 2 | 3 | 4;

export function columnRange(values: (number | null | undefined)[]): { min: number; max: number } | null {
  let min = Infinity;
  let max = -Infinity;
  for (const v of values) {
    if (v == null || !Number.isFinite(v)) continue;
    if (v < min) min = v;
    if (v > max) max = v;
  }
  return min === Infinity ? null : { min, max };
}

/** 0 = không tô; 1 = thấp nhất … 4 = cao nhất. */
export function heatLevel(v: number | null | undefined, range: { min: number; max: number } | null): HeatLevel {
  if (v == null || !Number.isFinite(v) || !range) return 0;
  if (range.max === range.min) return 1;
  const t = (v - range.min) / (range.max - range.min);
  return Math.min(4, Math.floor(t * 4) + 1) as HeatLevel;
}
