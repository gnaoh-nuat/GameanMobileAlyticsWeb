// Biểu đồ dùng chung (ECharts) theo 05: một hoặc hai biểu đồ xếp chồng chung trục X (Q-35),
// điểm "tạm tính" rỗng ruột (BR-04), ngắt đường ở ngày không có dữ liệu (R-02),
// tooltip có đường dóng dọc và giá trị mọi chuỗi.

import type { Num } from '@trainaway/contract';
import { BarChart, LineChart } from 'echarts/charts';
import { AxisPointerComponent, GridComponent, LegendComponent, TooltipComponent } from 'echarts/components';
import * as echarts from 'echarts/core';
import { CanvasRenderer } from 'echarts/renderers';
import { useEffect, useMemo, useRef, useState } from 'react';
import { prefersReducedMotion, useIsDark } from '../hooks';
import { chartDate, DASH, tableDate } from '../lib/format';
import { EMPTY_TEXT } from './ui';

echarts.use([LineChart, BarChart, GridComponent, TooltipComponent, LegendComponent, AxisPointerComponent, CanvasRenderer]);

/** Màu theo thực thể — Warm Paper & Terracotta editorial palette (05). */
export const COLORS = {
  blue: { light: '#366087', dark: '#6d9dc7' },
  orange: { light: '#c85a32', dark: '#e0754d' },
  teal: { light: '#4d7c6f', dark: '#6eb09e' },
  green: { light: '#1e6f5c', dark: '#3ba389' },
  red: { light: '#b83b32', dark: '#e06c64' },
  purple: { light: '#7b5a8a', dark: '#b08ec0' },
} as const;
export type ColorKey = keyof typeof COLORS;

function hexAlpha(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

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
  /** Hiện nhãn tên ở cuối đường khi có nhiều chuỗi (mặc định: true). */
  endLabels?: boolean;
  /** Luôn hiện hàng chú giải (ngay cả khi chỉ có 1 chuỗi). */
  showLegend?: boolean;
  /** Giữ khoảng trống hàng chú giải ngay cả khi chỉ có 1 chuỗi để thẳng hàng giữa các thẻ. */
  reserveLegend?: boolean;
  /** Hiện lưới dọc mờ theo trục X. */
  verticalGrid?: boolean;
}

const cssVar = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

let measureCtx: CanvasRenderingContext2D | null | undefined;
function textWidthPx(text: string, font: string): number {
  if (measureCtx === undefined) {
    measureCtx = typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d') : null;
  }
  if (!measureCtx) return text.length * 7.2;
  measureCtx.font = `12px ${font}`;
  return measureCtx.measureText(text).width;
}

function computeLeftPad(panels: Panel[], font: string): number {
  let maxPx = 16;
  for (const p of panels) {
    const nums = p.series.flatMap((s) => s.values).filter((v): v is number => v != null && Number.isFinite(v));
    const rawMax = nums.length ? Math.max(0, ...nums) : 1;
    const rawMin = nums.length ? Math.min(0, ...nums) : 0;
    const ceilVal =
      rawMax > 0 && rawMax <= 1 ? Math.min(1, rawMax * 1.2) : rawMax > 1 ? Math.ceil(rawMax * 1.2) : 1;
    const fmt = p.axisFmt ?? ((v: number) => p.fmt(v));
    for (const v of [0, rawMin, rawMax, ceilVal]) {
      maxPx = Math.max(maxPx, textWidthPx(fmt(v), font));
    }
  }
  return Math.max(32, Math.ceil(maxPx) + 12);
}

export function Chart({
  x,
  panels,
  height,
  label,
  provisionalFrom,
  endLabels = true,
  showLegend = false,
  reserveLegend = false,
  verticalGrid = false,
}: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const chart = useRef<echarts.ECharts | null>(null);
  const dark = useIsDark();
  const [width, setWidth] = useState(0);

  const labels = x.kind === 'date' ? x.dates.map(chartDate) : x.levels.map(String);
  const fullLabel = (i: number) => (x.kind === 'date' ? tableDate(x.dates[i]!) : `Level ${x.levels[i]}`);
  const isProvisional = (i: number) => x.kind === 'date' && !!provisionalFrom && x.dates[i]! >= provisionalFrom;
  const allSeries = panels.flatMap((p) => p.series.map((s) => ({ s, p })));
  const empty = allSeries.every(({ s }) => s.values.every((v) => v == null));
  const multi = allSeries.length > 1;

  const option = useMemo(() => {
    const mode = dark ? 'dark' : 'light';
    const font = cssVar('--font');
    const ink2 = cssVar('--ink-2');
    const grid = cssVar('--grid');
    const axis = cssVar('--axis');
    const border = cssVar('--border');
    const card = cssVar('--bg-card');
    const n = panels.length;
    const top = 12;
    const gap = 24;
    const bottom = 28;
    const avail = height - top - bottom - gap * (n - 1);
    const each = avail / n;
    const labelRoom = 16 + 7 * Math.max(0, ...allSeries.filter(({ s }) => s.type !== 'bar').map(({ s }) => s.name.length));
    const showEndLabel = endLabels && multi && (width === 0 || labelRoom <= width * 0.28);
    const leftPad = computeLeftPad(panels, font);

    return {
      animation: !prefersReducedMotion(),
      backgroundColor: 'transparent',
      textStyle: { color: ink2, fontFamily: font },
      axisPointer: { link: [{ xAxisIndex: 'all' }] },
      tooltip: {
        trigger: 'axis',
        confine: true,
        axisPointer: { type: 'line', lineStyle: { color: axis, type: 'dashed' } },
        backgroundColor: card,
        borderColor: border || axis,
        borderWidth: 1,
        padding: [10, 12],
        extraCssText: 'border-radius: 8px; box-shadow: 0 8px 24px rgba(31, 27, 22, 0.14);',
        textStyle: { color: cssVar('--ink'), fontSize: 12, fontFamily: font },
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
        left: leftPad,
        right: showEndLabel ? labelRoom : 16,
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
        splitLine: verticalGrid ? { show: true, lineStyle: { color: grid, width: 1 } } : undefined,
      })),
      yAxis: panels.map((p, k) => ({
        type: 'value',
        gridIndex: k,
        splitNumber: 3,
        axisLabel: { color: ink2, fontSize: 12, formatter: p.axisFmt ?? ((v: number) => p.fmt(v)) },
        splitLine: { lineStyle: { color: grid, width: 1, type: 'dashed' } },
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
              barCategoryGap: '24%',
              itemStyle: { color, borderRadius: [5, 5, 0, 0] },
            };
          }
          const singleLinePanel = p.series.length === 1;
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
            lineStyle: { color, width: 2.25, type: s.dashed ? [6, 4] : 'solid' },
            itemStyle: { color, borderColor: color, borderWidth: 2 },
            areaStyle: singleLinePanel
              ? {
                  color: {
                    type: 'linear',
                    x: 0,
                    y: 0,
                    x2: 0,
                    y2: 1,
                    colorStops: [
                      { offset: 0, color: hexAlpha(color, dark ? 0.2 : 0.14) },
                      { offset: 1, color: hexAlpha(color, 0) },
                    ],
                  },
                }
              : undefined,
            emphasis: { disabled: true },
            endLabel: showEndLabel ? { show: true, formatter: s.name, color, fontSize: 12 } : undefined,
          };
        }),
      ),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dark, height, width, endLabels, verticalGrid, JSON.stringify(panels.map((p) => p.series)), JSON.stringify(x), provisionalFrom]);

  useEffect(() => {
    if (!ref.current) return;
    const c = echarts.init(ref.current);
    chart.current = c;
    setWidth(ref.current.clientWidth);
    const ro = new ResizeObserver((entries) => {
      const w = Math.round(entries[0]?.contentRect.width ?? ref.current?.clientWidth ?? 0);
      setWidth((prev) => (prev === w ? prev : w));
      c.resize();
    });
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

  const mode = dark ? 'dark' : 'light';
  const showLegendItems = multi || showLegend;
  const showLegendRow = showLegendItems || reserveLegend;

  return (
    <div className="chart-block">
      {showLegendRow && (
        <div className="chart-legend">
          {showLegendItems &&
            allSeries.map(({ s }) => {
              const color = COLORS[s.color][mode];
              return (
                <span key={s.id} className="chart-legend-item">
                  {s.type === 'bar' ? (
                    <span className="chart-legend-bar" style={{ background: color }} aria-hidden />
                  ) : (
                    <svg width="20" height="10" viewBox="0 0 20 10" aria-hidden>
                      <line
                        x1="0"
                        y1="5"
                        x2="20"
                        y2="5"
                        stroke={color}
                        strokeWidth="2"
                        strokeDasharray={s.dashed ? '5 3' : undefined}
                      />
                    </svg>
                  )}
                  <span>{s.name}</span>
                </span>
              );
            })}
        </div>
      )}
      <div className="chart-wrap">
        <div ref={ref} style={{ height }} role="img" aria-label={label} />
        {empty && <div className="chart-empty">{EMPTY_TEXT}</div>}
      </div>
    </div>
  );
}
