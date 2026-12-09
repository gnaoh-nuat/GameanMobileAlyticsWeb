import { z } from 'zod';
import { dayCount, isIsoDate } from './dates';
import type { BadRequestCode } from './errors';

/** Khoảng ngày tối đa (06, chống quét quá nhiều dữ liệu). */
export const MAX_RANGE_DAYS = 366;

export interface DateRange {
  from: string;
  to: string;
}

export type ParseResult<T> = { ok: true; value: T } | { ok: false; code: BadRequestCode };

export function parseDateRange(q: Record<string, unknown>): ParseResult<DateRange> {
  const from = typeof q.from === 'string' ? q.from : '';
  const to = typeof q.to === 'string' ? q.to : '';
  if (!isIsoDate(from) || !isIsoDate(to)) return { ok: false, code: 'invalid_date' };
  if (from > to) return { ok: false, code: 'range_inverted' };
  if (dayCount(from, to) > MAX_RANGE_DAYS) return { ok: false, code: 'range_too_long' };
  return { ok: true, value: { from, to } };
}

const csvList = z
  .string()
  .optional()
  .transform((s) => (s ? s.split(',').map((x) => x.trim()).filter(Boolean) : []));

/** Bộ lọc khối UA Cohort (F-05). `days` = số ngày lùi lại từ `to` (Q-22). */
export const uaQuerySchema = z.object({
  campaignIds: csvList.pipe(z.array(z.string().regex(/^\d{1,20}$/))),
  countries: csvList.pipe(z.array(z.string().regex(/^[A-Z]{2}$/))),
  days: z.coerce.number().int().min(1).max(MAX_RANGE_DAYS).default(7),
});
export type UaQuery = z.infer<typeof uaQuerySchema>;

/** Bộ lọc khối Level (F-10, F-11). */
export const levelQuerySchema = z.object({
  appVersion: z
    .string()
    .regex(/^[0-9A-Za-z.\-_]{1,32}$/)
    .optional(),
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(1).max(1000).optional(),
});
export type LevelQuery = z.infer<typeof levelQuerySchema>;
