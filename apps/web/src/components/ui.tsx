import { ERROR_MESSAGES, SOURCE_LABELS, type SourceName } from '@trainaway/contract';
import { AlertTriangle, Info as InfoIcon, RotateCw } from 'lucide-react';
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { ApiError } from '../api';
import { def, type MetricId } from '../content/metrics';

/** Nút (i): mở khi hover hoặc focus bàn phím, Esc để đóng (05, F-08b). */
export function Info({ metric, text }: { metric?: MetricId; text?: string }) {
  const [open, setOpen] = useState(false);
  const [shiftX, setShiftX] = useState(0);
  const popRef = useRef<HTMLSpanElement>(null);
  const id = useId();
  const content = text ?? (metric ? def(metric) : '');
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);
  useLayoutEffect(() => {
    if (!open || !popRef.current) {
      setShiftX(0);
      return;
    }
    const r = popRef.current.getBoundingClientRect();
    if (r.right > window.innerWidth - 8) setShiftX(window.innerWidth - 8 - r.right);
    else if (r.left < 8) setShiftX(8 - r.left);
  }, [open]);
  return (
    <span className="info" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button
        type="button"
        className="info-btn"
        aria-label="Giải thích chỉ số"
        aria-describedby={open ? id : undefined}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
      >
        <InfoIcon size={14} aria-hidden />
      </button>
      {open && (
        <span
          ref={popRef}
          role="tooltip"
          id={id}
          className="info-pop"
          style={shiftX ? { transform: `translateX(${shiftX}px)` } : undefined}
        >
          {content}
        </span>
      )}
    </span>
  );
}

export function Skeleton({ w = '100%', h = 16 }: { w?: number | string; h?: number }) {
  return <div className="skeleton" style={{ width: w, height: h }} aria-hidden />;
}

export function Kpi({
  label,
  metric,
  value,
  note,
  loading,
}: {
  label: string;
  metric?: MetricId;
  value: string;
  note?: string;
  loading?: boolean;
}) {
  return (
    <div className="card">
      <div className="kpi-label">
        {label}
        {metric && <Info metric={metric} />}
      </div>
      {loading ? <Skeleton w={80} h={28} /> : <div className="kpi-value">{value}</div>}
      {note && <div className="kpi-note">{note}</div>}
    </div>
  );
}

/** Banner lỗi trong khối (05): icon ⚠ màu critical + chữ + nút Thử lại. */
export function ErrorBanner({ error, fallback, onRetry }: { error: ApiError; fallback: SourceName; onRetry: () => void }) {
  const source = SOURCE_LABELS[error.source ?? fallback];
  return (
    <div className="error-banner" role="alert">
      <AlertTriangle size={18} aria-hidden />
      <span>
        Không tải được dữ liệu từ {source}. {ERROR_MESSAGES[error.code]}
      </span>
      <button type="button" className="btn" onClick={onRetry} style={{ marginLeft: 'auto' }}>
        <RotateCw size={14} aria-hidden /> Thử lại
      </button>
    </div>
  );
}

export const EMPTY_TEXT = 'Không có dữ liệu trong khoảng ngày này';

/** Khung của một khối: tiêu đề + (i) + nội dung (05). */
export function Block({
  id,
  title,
  info,
  badge,
  right,
  children,
}: {
  id: string;
  title: string;
  info: string;
  badge?: ReactNode;
  right?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="block" id={id} aria-labelledby={`${id}-title`}>
      <div className="block-head">
        <h2 id={`${id}-title`}>{title}</h2>
        <Info text={info} />
        {badge}
        {right && <div className="right">{right}</div>}
      </div>
      {children}
    </section>
  );
}
