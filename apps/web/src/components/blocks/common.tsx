import type { BaseResponse, Num, Series, SourceName } from '@trainaway/contract';
import type { ReactNode } from 'react';
import type { ApiState } from '../../api';
import type { Range } from '../../hooks';
import { ErrorBanner, Skeleton } from '../ui';

export interface BlockProps {
  range: Range;
}

export const rangeParams = (r: Range) => ({ from: r.from, to: r.to });

/** Giá trị của một chuỗi theo đúng danh sách ngày; ngày thiếu = null (R-02). */
export function valuesFor(series: Series[], id: string, dates: string[]): Num[] {
  const s = series.find((x) => x.id === id);
  if (!s) return dates.map(() => null);
  const m = new Map(s.points.map((p) => [p.date, p.value]));
  return dates.map((d) => m.get(d) ?? null);
}

export const hasSeries = (series: Series[], id: string) => series.some((s) => s.id === id);

/** LevelPlay là nguồn phụ: lỗi thì ẩn đường đối chiếu và ghi chú ở chú giải (05, khối 1 và 6). */
export const lpNote = (res: BaseResponse) =>
  res.sources.levelplay?.startsWith('error') ? 'LevelPlay: không tải được' : undefined;

/** Hiển thị skeleton khi đang tải, banner khi lỗi, nội dung khi có dữ liệu. */
export function Load<T>({
  state,
  source,
  onRetry,
  skeleton,
  children,
}: {
  state: ApiState<T>;
  source: SourceName;
  onRetry: () => void;
  skeleton: ReactNode;
  children: (data: T) => ReactNode;
}) {
  if (state.status === 'error') return <ErrorBanner error={state.error} fallback={source} onRetry={onRetry} />;
  if (state.status === 'loading' || !state.data) return <>{skeleton}</>;
  return <>{children(state.data)}</>;
}

export function ChartSkeleton({ h }: { h: number }) {
  return <Skeleton h={h} />;
}

export function SourceLine({ text }: { text: string }) {
  return <div className="kpi-note">Nguồn: {text}</div>;
}
