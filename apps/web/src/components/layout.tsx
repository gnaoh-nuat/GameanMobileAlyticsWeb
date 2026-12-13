// Header (F-08: một bộ chọn khoảng ngày chung, "Cập nhật: …", đổi sáng/tối) và menu bên trái (05).

import { addDays, dayCount, MAX_RANGE_DAYS } from '@trainaway/contract';
import { BarChart3, Clock, Layers, Moon, Repeat, Sun, TrainFront, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { detectPreset, prefersReducedMotion, presetRange, PRESETS, toggleTheme, useIsDark, type Preset, type Range } from '../hooks';
import { updatedAtText } from '../lib/format';
import { DatePicker } from './DatePicker';
import { Select } from './Select';

export const SECTIONS = [
  { id: 'acquisition', label: 'Acquisition', icon: Users },
  { id: 'engagement', label: 'Engagement', icon: Clock },
  { id: 'retention', label: 'Retention', icon: Repeat },
  { id: 'ad', label: 'Ad', icon: BarChart3 },
  { id: 'level', label: 'Level', icon: Layers },
] as const;

function DateRangePicker({ range, today, onChange }: { range: Range; today: string; onChange: (r: Range) => void }) {
  const [preset, setPreset] = useState<Preset>(() => detectPreset(range, today));
  const [draft, setDraft] = useState(range);
  useEffect(() => setDraft(range), [range]);

  const max = addDays(today, -1);
  const valid = draft.from <= draft.to && draft.to <= max && dayCount(draft.from, draft.to) <= MAX_RANGE_DAYS;

  return (
    <div className="field date-picker">
      <label className="field">
        <span className="muted small">Khoảng ngày</span>
        <Select
          value={preset}
          options={PRESETS.map((p) => ({ value: p.id, label: p.label }))}
          onChange={(p) => {
            setPreset(p);
            if (p !== 'custom') onChange(presetRange(p, today));
          }}
        />
      </label>
      <span className="date-inputs">
        <DatePicker
          aria-label="Từ ngày"
          value={draft.from}
          max={draft.to}
          today={today}
          disabled={preset !== 'custom'}
          onChange={(from) => setDraft({ ...draft, from })}
        />
        <span aria-hidden>–</span>
        <DatePicker
          aria-label="Đến ngày"
          value={draft.to}
          min={draft.from}
          max={max}
          today={today}
          disabled={preset !== 'custom'}
          onChange={(to) => setDraft({ ...draft, to })}
        />
      </span>
      {preset === 'custom' && (
        <button type="button" className="btn btn-primary" disabled={!valid} onClick={() => onChange(draft)}>
          Áp dụng
        </button>
      )}
    </div>
  );
}

export function Header({
  range,
  today,
  updatedAt,
  onRange,
}: {
  range: Range | null;
  today: string | null;
  updatedAt: string | null;
  onRange: (r: Range) => void;
}) {
  const dark = useIsDark();
  return (
    <header className="header">
      <h1>
        <TrainFront size={20} className="brand-icon" aria-hidden />
        TrainAway Analytics
      </h1>
      {range && today && <DateRangePicker range={range} today={today} onChange={onRange} />}
      <span className="spacer" />
      <div className="header-meta">
        <span className="muted small">Cập nhật: {updatedAt ? updatedAtText(updatedAt) : '—'}</span>
        <button
          type="button"
          className="btn"
          onClick={toggleTheme}
          aria-label={dark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
        >
          {dark ? <Sun size={16} aria-hidden /> : <Moon size={16} aria-hidden />}
        </button>
      </div>
    </header>
  );
}

/** `ready`: các khối đã có trên trang, cần quan sát lại để tô đậm mục đang xem. */
export function SideNav({ ready }: { ready: boolean }) {
  const [current, setCurrent] = useState<string>(() => location.hash.slice(1) || SECTIONS[0].id);

  useEffect(() => {
    if (!ready) return;
    // Mục đang xem = khối cuối cùng có mép trên đã cuộn qua dưới header (64px) + một khoảng đệm.
    const onScroll = () => {
      let cur: string = SECTIONS[0].id;
      for (const s of SECTIONS) {
        const el = document.getElementById(s.id);
        if (el && el.getBoundingClientRect().top <= 120) cur = s.id;
      }
      setCurrent(cur);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [ready]);

  return (
    <nav className="sidenav" aria-label="Các khối">
      {SECTIONS.map(({ id, label, icon: Icon }) => (
        <a
          key={id}
          href={`#${id}`}
          aria-current={current === id ? 'true' : undefined}
          title={label}
          onClick={(e) => {
            e.preventDefault();
            document.getElementById(id)?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
            history.replaceState(null, '', `${location.pathname}${location.search}#${id}`);
            setCurrent(id);
          }}
        >
          <Icon size={18} aria-hidden />
          <span className="nav-label">{label}</span>
          <span className="nav-dot" aria-hidden />
        </a>
      ))}
    </nav>
  );
}
