import { addDays, isIsoDate } from '@trainaway/contract';
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';

// ---------- Khoảng ngày (F-08, 05): ghi lên URL ?from=&to= ----------

export type Preset = '7d' | '14d' | '30d' | 'thisMonth' | 'lastMonth' | 'custom';
export const PRESETS: { id: Preset; label: string }[] = [
  { id: '7d', label: '7 ngày qua' },
  { id: '14d', label: '14 ngày qua' },
  { id: '30d', label: '30 ngày qua' },
  { id: 'thisMonth', label: 'Tháng này' },
  { id: 'lastMonth', label: 'Tháng trước' },
  { id: 'custom', label: 'Tùy chọn' },
];

export interface Range {
  from: string;
  to: string;
}

/** Khoảng ngày của một mốc chọn nhanh. Mọi mốc kết thúc hôm qua, vì hôm nay chưa có dữ liệu (A-02). */
export function presetRange(p: Exclude<Preset, 'custom'>, today: string): Range {
  const y = addDays(today, -1);
  switch (p) {
    case '7d':
      return { from: addDays(y, -6), to: y };
    case '14d':
      return { from: addDays(y, -13), to: y };
    case '30d':
      return { from: addDays(y, -29), to: y };
    case 'thisMonth':
      return { from: `${y.slice(0, 7)}-01`, to: y };
    case 'lastMonth': {
      const firstThis = `${y.slice(0, 7)}-01`;
      const lastPrev = addDays(firstThis, -1);
      return { from: `${lastPrev.slice(0, 7)}-01`, to: lastPrev };
    }
  }
}

export function detectPreset(r: Range, today: string): Preset {
  for (const p of PRESETS) {
    if (p.id === 'custom') continue;
    const pr = presetRange(p.id, today);
    if (pr.from === r.from && pr.to === r.to) return p.id;
  }
  return 'custom';
}

function readUrlRange(): Range | null {
  const q = new URLSearchParams(location.search);
  const from = q.get('from') ?? '';
  const to = q.get('to') ?? '';
  return isIsoDate(from) && isIsoDate(to) && from <= to ? { from, to } : null;
}

function writeUrlRange(r: Range) {
  const q = new URLSearchParams(location.search);
  q.set('from', r.from);
  q.set('to', r.to);
  history.replaceState(null, '', `${location.pathname}?${q}${location.hash}`);
}

export function useDateRange(today: string | null) {
  const [range, setRangeState] = useState<Range | null>(() => readUrlRange());

  useEffect(() => {
    if (!today) return;
    const r = range ?? presetRange('7d', today);
    if (!range) setRangeState(r);
    writeUrlRange(r);
  }, [today, range]);

  const setRange = useCallback((r: Range) => setRangeState(r), []);
  return [range, setRange] as const;
}

// ---------- Giao diện sáng/tối (D-01) ----------

const darkQuery = () => window.matchMedia('(prefers-color-scheme: dark)');

function subscribeTheme(cb: () => void) {
  const mq = darkQuery();
  mq.addEventListener('change', cb);
  const obs = new MutationObserver(cb);
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => {
    mq.removeEventListener('change', cb);
    obs.disconnect();
  };
}

function isDarkNow() {
  const t = document.documentElement.dataset.theme;
  return t ? t === 'dark' : darkQuery().matches;
}

export function useIsDark() {
  return useSyncExternalStore(subscribeTheme, isDarkNow);
}

export function toggleTheme() {
  const next = isDarkNow() ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  try {
    localStorage.setItem('theme', next);
  } catch {
    // bỏ qua: trình duyệt chặn localStorage thì chỉ không nhớ lựa chọn
  }
}

// ---------- Giảm chuyển động ----------
export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
