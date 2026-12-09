// Bộ chọn ngày tùy biến đồng bộ giao diện với .ctl và .select-pop (05).
// Làm việc trên chuỗi YYYY-MM-DD (UTC) qua @trainaway/contract, hiển thị DD/MM/YYYY.

import { addDays, isIsoDate } from '@trainaway/contract';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { tableDate } from '../lib/format';

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] as const;
const MONTHS = ['Th1', 'Th2', 'Th3', 'Th4', 'Th5', 'Th6', 'Th7', 'Th8', 'Th9', 'Th10', 'Th11', 'Th12'] as const;

const pad2 = (n: number) => String(n).padStart(2, '0');
const ymKey = (y: number, m: number) => `${y}-${pad2(m)}`;

function parseYm(iso: string): { year: number; month: number } {
  return { year: Number(iso.slice(0, 4)), month: Number(iso.slice(5, 7)) };
}

function monthBounds(year: number, month: number) {
  const start = `${ymKey(year, month)}-01`;
  const nextMonth = month === 12 ? `${year + 1}-01-01` : `${ymKey(year, month + 1)}-01`;
  return { start, end: addDays(nextMonth, -1) };
}

function shiftMonth(year: number, month: number, delta: number): { year: number; month: number } {
  const total = year * 12 + (month - 1) + delta;
  return { year: Math.floor(total / 12), month: (total % 12) + 1 };
}

function monthGridStart(year: number, month: number): string {
  const first = `${ymKey(year, month)}-01`;
  const dow = new Date(`${first}T00:00:00Z`).getUTCDay(); // 0=CN..6=T7
  return addDays(first, -((dow + 6) % 7));
}

function clampDate(iso: string, min?: string, max?: string): string {
  if (min && iso < min) return min;
  if (max && iso > max) return max;
  return iso;
}

export function DatePicker({
  value,
  onChange,
  'aria-label': ariaLabel,
  min,
  max,
  today,
  disabled,
}: {
  value: string;
  onChange: (value: string) => void;
  'aria-label': string;
  min?: string;
  max?: string;
  today?: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<'days' | 'months'>('days');
  const [view, setView] = useState<{ year: number; month: number }>(() =>
    parseYm(isIsoDate(value) ? value : today && isIsoDate(today) ? today : '2026-01-01'),
  );
  const [focusedDate, setFocusedDate] = useState(value);
  const [placement, setPlacement] = useState<{ right: boolean; up: boolean; shiftX: number }>({
    right: false,
    up: false,
    shiftX: 0,
  });

  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);

  const dialogId = useId();
  const titleId = useId();

  const isDisabledDay = (iso: string) => (!!min && iso < min) || (!!max && iso > max);

  const openPicker = () => {
    if (disabled) return;
    const base = isIsoDate(value) ? value : clampDate(today ?? '2026-01-01', min, max);
    setView(parseYm(base));
    setFocusedDate(base);
    setMode('days');
    setPlacement({ right: false, up: false, shiftX: 0 });
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  useLayoutEffect(() => {
    if (!open || !wrapRef.current || !popRef.current) return;
    const wrapRect = wrapRef.current.getBoundingClientRect();
    const popRect = popRef.current.getBoundingClientRect();
    const right = wrapRect.left + popRect.width > window.innerWidth - 8 && wrapRect.right - popRect.width >= 8;
    const shiftX =
      !right && wrapRect.left + popRect.width > window.innerWidth - 8
        ? Math.max(8 - wrapRect.left, window.innerWidth - 8 - (wrapRect.left + popRect.width))
        : 0;
    const up =
      wrapRect.bottom + 4 + popRect.height > window.innerHeight - 8 &&
      wrapRect.top - 4 - popRect.height >= 8;
    setPlacement({ right, up, shiftX });
  }, [open, mode]);

  useEffect(() => {
    if (!open || mode !== 'days' || !popRef.current) return;
    const btn = popRef.current.querySelector<HTMLButtonElement>(`button[data-date="${focusedDate}"]`);
    btn?.focus();
  }, [open, mode, focusedDate]);

  const selectDate = (iso: string) => {
    if (isDisabledDay(iso)) return;
    if (iso !== value) onChange(iso);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const moveFocus = (nextIso: string) => {
    const clamped = clampDate(nextIso, min, max);
    if (isDisabledDay(clamped)) return;
    setFocusedDate(clamped);
    setView(parseYm(clamped));
  };

  const prevView = shiftMonth(view.year, view.month, -1);
  const nextView = shiftMonth(view.year, view.month, 1);
  const prevDisabled = mode === 'days' ? !!min && monthBounds(prevView.year, prevView.month).end < min : !!min && `${view.year - 1}-12-31` < min;
  const nextDisabled = mode === 'days' ? !!max && monthBounds(nextView.year, nextView.month).start > max : !!max && `${view.year + 1}-01-01` > max;

  const gridStart = monthGridStart(view.year, view.month);
  const activeYm = ymKey(view.year, view.month);
  const days = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
  const focusTarget = days.includes(focusedDate) ? focusedDate : clampDate(`${activeYm}-01`, min, max);

  const onPopKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
      return;
    }
    if (mode !== 'days') return;
    const deltaMap: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (e.key in deltaMap) {
      e.preventDefault();
      moveFocus(addDays(focusedDate, deltaMap[e.key]!));
    } else if (e.key === 'PageUp') {
      e.preventDefault();
      const target = shiftMonth(view.year, view.month, -1);
      const day = Math.min(Number(focusedDate.slice(8, 10)), Number(monthBounds(target.year, target.month).end.slice(8, 10)));
      moveFocus(`${ymKey(target.year, target.month)}-${pad2(day)}`);
    } else if (e.key === 'PageDown') {
      e.preventDefault();
      const target = shiftMonth(view.year, view.month, 1);
      const day = Math.min(Number(focusedDate.slice(8, 10)), Number(monthBounds(target.year, target.month).end.slice(8, 10)));
      moveFocus(`${ymKey(target.year, target.month)}-${pad2(day)}`);
    }
  };

  return (
    <div ref={wrapRef} className="date-wrap">
      <button
        ref={triggerRef}
        type="button"
        className="ctl date-trigger"
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? dialogId : undefined}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : openPicker())}
        onKeyDown={(e) => {
          if (!open && e.key === 'ArrowDown') {
            e.preventDefault();
            openPicker();
          }
        }}
      >
        <span className="num">{isIsoDate(value) ? tableDate(value) : 'DD/MM/YYYY'}</span>
        <Calendar size={14} className="date-icon" aria-hidden />
      </button>

      {open && (
        <div
          ref={popRef}
          id={dialogId}
          role="dialog"
          aria-modal="false"
          aria-labelledby={titleId}
          className={`date-pop${placement.right ? ' is-right' : ''}${placement.up ? ' is-up' : ''}`}
          style={placement.shiftX ? { transform: `translateX(${placement.shiftX}px)` } : undefined}
          onKeyDown={onPopKeyDown}
        >
          <div className="date-head">
            <button
              type="button"
              className="date-nav"
              aria-label={mode === 'days' ? 'Tháng trước' : 'Năm trước'}
              disabled={prevDisabled}
              onClick={() =>
                setView((v) => (mode === 'days' ? shiftMonth(v.year, v.month, -1) : { year: v.year - 1, month: v.month }))
              }
            >
              <ChevronLeft size={16} aria-hidden />
            </button>
            <button
              id={titleId}
              type="button"
              className="date-title"
              aria-label={mode === 'days' ? `Tháng ${view.month}, ${view.year}, bấm để chọn nhanh tháng` : `Năm ${view.year}`}
              onClick={() => setMode((m) => (m === 'days' ? 'months' : 'days'))}
            >
              {mode === 'days' ? `Tháng ${view.month}, ${view.year}` : `Năm ${view.year}`}
            </button>
            <button
              type="button"
              className="date-nav"
              aria-label={mode === 'days' ? 'Tháng sau' : 'Năm sau'}
              disabled={nextDisabled}
              onClick={() =>
                setView((v) => (mode === 'days' ? shiftMonth(v.year, v.month, 1) : { year: v.year + 1, month: v.month }))
              }
            >
              <ChevronRight size={16} aria-hidden />
            </button>
          </div>

          {mode === 'days' ? (
            <div className="date-grid" role="grid" aria-labelledby={titleId}>
              {WEEKDAYS.map((w) => (
                <div key={w} className="date-wd" role="columnheader">
                  {w}
                </div>
              ))}
              {days.map((iso) => {
                const inMonth = iso.slice(0, 7) === activeYm;
                const off = isDisabledDay(iso);
                const selected = iso === value;
                const isToday = !!today && iso === today;
                const isFocused = iso === focusTarget;
                return (
                  <button
                    key={iso}
                    type="button"
                    data-date={iso}
                    tabIndex={isFocused ? 0 : -1}
                    disabled={off}
                    aria-label={tableDate(iso)}
                    aria-selected={selected}
                    aria-current={isToday ? 'date' : undefined}
                    className={`date-day num${inMonth ? '' : ' is-out'}${selected ? ' is-selected' : ''}${isToday ? ' is-today' : ''}`}
                    onClick={() => selectDate(iso)}
                  >
                    {Number(iso.slice(8, 10))}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="date-months" role="grid" aria-label={`Chọn tháng năm ${view.year}`}>
              {MONTHS.map((label, idx) => {
                const m = idx + 1;
                const bounds = monthBounds(view.year, m);
                const off = (!!min && bounds.end < min) || (!!max && bounds.start > max);
                const current = m === view.month;
                return (
                  <button
                    key={label}
                    type="button"
                    disabled={off}
                    aria-selected={current}
                    className={`date-month${current ? ' is-selected' : ''}`}
                    onClick={() => {
                      const nextFocus = clampDate(`${ymKey(view.year, m)}-01`, min, max);
                      setView({ year: view.year, month: m });
                      setFocusedDate(nextFocus);
                      setMode('days');
                    }}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
