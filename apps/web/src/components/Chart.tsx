// Biểu đồ dùng chung (ECharts) theo 05: một hoặc hai biểu đồ xếp chồng chung trục X (Q-35),
// nét đứt cho LevelPlay đối chiếu, điểm "tạm tính" rỗng ruột (BR-04), ngắt đường ở ngày không có dữ liệu (R-02),
// tooltip có đường dóng dọc và giá trị mọi chuỗi, nút "Xem bảng" để đọc số dạng bảng.

import type { Num } from '@trainaway/contract';
import { BarChart, LineChart } from 'echarts/charts';
import { AxisPointerComponent, GridComponent, LegendComponent, TooltipComponent } from 'echarts/components';
import * as echarts from 'echarts/core';
import { CanvasRenderer } from 'echarts/renderers';
import { Table2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { prefersReducedMotion, useIsDark } from '../hooks';
import { chartDate, DASH, tableDate } from '../lib/format';
import { EMPTY_TEXT } from './ui';

echarts.use([LineChart, BarChart, GridComponent, TooltipComponent, LegendComponent, AxisPointerComponent, CanvasRenderer]);

/** Màu theo thực thể (05, Màu dữ liệu). */
export const COLORS = {
  blue: { light: '#257de0', dark: '#338ced' },
  orange: { light: '#f47230', dark: '#e76624' },
  teal: { light: '#00b894', dark: '#00a888' },
  green: { light: '#008a17', dark: '#0aac23' },
  red: { light: '#ec4647', dark: '#eb6263' },
  purple: { light: '#6a4ce2', dark: '#9887ef' },
} as const;
export type ColorKey = keyof typeof COLORS;

export interface ChartSeries {
  id: string;
  name: string;
  values: Num[];
  color: ColorKey;
  type?: 'line' | 'bar';
  dashed?: boolean;
}

export interface Panel {
  series: ChartSeries[];
  fmt: (v: Num) => string;
  axisFmt?: (v: number) => string;
}

export type XAxis = { kind: 'date'; dates: string[] } | { kind: 'level'; levels: number[] };

interface Props {
  x: XAxis;
  panels: Panel[];
  height: number;
  label: string;
  provisionalFrom?: string;
  /** Ghi chú cạnh chú giải, ví dụ "LevelPlay: không tải được". */
  legendNote?: string;
}

const cssVar = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

export function Chart({ x, panels, height, label, provisionalFrom, legendNote }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const chart = useRef<echarts.ECharts | null>(null);
  const dark = useIsDark();
  const [showTable, setShowTable] = useState(false);

  const labels = x.kind === 'date' ? x.dates.map(chartDate) : x.levels.map(String);
  const fullLabel = (i: number) => (x.kind === 'date' ? tableDate(x.dates[i]!) : `Level ${x.levels[i]}`);
  const isProvisional = (i: number) => x.kind === 'date' && !!provisionalFrom && x.dates[i]! >= provisionalFrom;
  const allSeries = panels.flatMap((p) => p.series.map((s) => ({ s, p })));
  const empty = allSeries.every(({ s }) => s.values.every((v) => v == null));
  const multi = allSeries.length > 1;

  const option = useMemo(() => {
    const mode = dark ? 'dark' : 'light';
    const ink2 = cssVar('--ink-2');
    const grid = cssVar('--grid');
    const axis = cssVar('--axis');
    const card = cssVar('--bg-card');
    const n = panels.length;
    const top = multi ? 32 : 12;
    const gap = 24;
    const bottom = 28;
    const avail = height - top - bottom - gap * (n - 1);
    const each = avail / n;
    // Chỗ cho nhãn cuối đường (endLabel), ước lượng 7px mỗi ký tự ở cỡ chữ 12px.
    const labelRoom = 16 + 7 * Math.max(0, ...allSeries.filter(({ s }) => s.type !== 'bar').map(({ s }) => s.name.length));

    return {
      animation: !prefersReducedMotion(),
      backgroundColor: 'transparent',
      textStyle: { color: ink2, fontFamily: cssVar('--font') },
      legend: multi
        ? {
            top: 0,
            left: 0,
            itemWidth: 18,
            itemHeight: 8,
            textStyle: { color: ink2, fontSize: 12 },
            data: allSeries.map(({ s }) => s.name),
          }
        : undefined,
      axisPointer: { link: [{ xAxisIndex: 'all' }] },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'line', lineStyle: { color: axis } },
        backgroundColor: card,
        borderColor: axis,
        textStyle: { color: cssVar('--ink'), fontSize: 12 },
        formatter: (params: { dataIndex: number }[] | { dataIndex: number }) => {
          const i = (Array.isArray(params) ? params[0] : params)?.dataIndex ?? 0;
          const head = `<b>${fullLabel(i)}</b>${isProvisional(i) ? ' · Tạm tính' : ''}`;
          const rows = allSeries.map(({ s, p }) => {
            const v = s.values[i];
            const color = COLORS[s.color][mode];
            return `<div style="display:flex;gap:8px;align-items:center"><span style="width:10px;height:10px;border-radius:2px;background:${color};display:inline-block"></span>${s.name}<span style="margin-left:auto;padding-left:12px;font-variant-numeric:tabular-nums">${v == null ? DASH : p.fmt(v)}</span></div>`;
          });
          return [head, ...rows].join('');
        },
      },
      grid: panels.map((_, k) => ({
        left: 64,
        right: multi ? labelRoom : 16,
        top: top + k * (each + gap),
        height: each,
      })),
      xAxis: panels.map((_, k) => ({
        type: 'category',
        gridIndex: k,
        data: labels,
        boundaryGap: panels[k]!.series.some((s) => s.type === 'bar'),
        axisLine: { lineStyle: { color: axis } },
        axisTick: { show: false },
        axisLabel: { show: k === n - 1, color: ink2, fontSize: 12, hideOverlap: true },
      })),
      yAxis: panels.map((p, k) => ({
        type: 'value',
        gridIndex: k,
        splitNumber: 3,
        axisLabel: { color: ink2, fontSize: 12, formatter: p.axisFmt ?? ((v: number) => p.fmt(v)) },
        splitLine: { lineStyle: { color: grid, width: 1 } },
      })),
      series: panels.flatMap((p, k) =>
        p.series.map((s) => {
          const color = COLORS[s.color][mode];
          if (s.type === 'bar') {
            return {
              id: s.id,
              name: s.name,
              type: 'bar',
              xAxisIndex: k,
              yAxisIndex: k,
              data: s.values,
              barCategoryGap: '20%',
              itemStyle: { color, borderRadius: [4, 4, 0, 0] },
            };
          }
          return {
            id: s.id,
            name: s.name,
            type: 'line',
            xAxisIndex: k,
            yAxisIndex: k,
            connectNulls: false,
            showSymbol: true,
            data: s.values.map((v, i) =>
              isProvisional(i) ? { value: v, symbol: 'emptyCircle', symbolSize: 8 } : { value: v, symbolSize: 0 },
            ),
            lineStyle: { color, width: 2, type: s.dashed ? [6, 4] : 'solid' },
            itemStyle: { color, borderColor: color, borderWidth: 2 },
            emphasis: { disabled: true },
            endLabel: multi ? { show: true, formatter: s.name, color, fontSize: 12 } : undefined,
          };
        }),
      ),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dark, height, JSON.stringify(panels.map((p) => p.series)), JSON.stringify(x), provisionalFrom]);

  useEffect(() => {
    if (!ref.current) return;
    const c = echarts.init(ref.current);
    chart.current = c;
    const ro = new ResizeObserver(() => c.resize());
    ro.observe(ref.current);
    return () => {
      ro.disconnect();
      c.dispose();
      chart.current = null;
    };
  }, []);

  useEffect(() => {
    chart.current?.setOption(option as echarts.EChartsCoreOption, true);
  }, [option]);

  return (
    <div>
      {legendNote && <div className="legend-note">{legendNote}</div>}
      <div className="chart-wrap">
        <div ref={ref} style={{ height }} role="img" aria-label={label} />
        {empty && <div className="chart-empty">{EMPTY_TEXT}</div>}
      </div>
      <button type="button" className="btn small" onClick={() => setShowTable((v) => !v)} aria-expanded={showTable}>
        <Table2 size={14} aria-hidden /> {showTable ? 'Ẩn bảng' : 'Xem bảng'}
      </button>
      {showTable && (
        <div className="data-view table-scroll">
          <table className="data">
            <caption className="small muted" style={{ textAlign: 'left', padding: 4 }}>
              {label}
            </caption>
            <thead>
              <tr>
                <th className="left">{x.kind === 'date' ? 'Ngày' : 'Level'}</th>
                {allSeries.map(({ s }) => (
                  <th key={s.id}>{s.name}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {labels.map((_, i) => (
                <tr key={i}>
                  <td className="left">
                    {fullLabel(i)}
                    {isProvisional(i) ? ' (tạm tính)' : ''}
                  </td>
                  {allSeries.map(({ s, p }) => (
                    <td key={s.id}>{s.values[i] == null ? DASH : p.fmt(s.values[i]!)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
