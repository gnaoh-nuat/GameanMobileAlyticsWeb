// Custom Select thay cho native <select> để menu xổ xuống đồng bộ với theme sáng/tối (.ctl).

import { Check, ChevronDown } from 'lucide-react';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';

export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
}

export function Select<T extends string = string>({
  value,
  options,
  onChange,
  'aria-label': ariaLabel,
  className,
  disabled,
}: {
  value: T;
  options: readonly SelectOption<T>[];
  onChange: (value: T) => void;
  'aria-label'?: string;
  className?: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [placement, setPlacement] = useState<{ right: boolean; up: boolean; shiftX: number }>({
    right: false,
    up: false,
    shiftX: 0,
  });

  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLUListElement>(null);

  const triggerId = useId();
  const listboxId = useId();

  const selectedIndex = options.findIndex((o) => o.value === value);
  const selectedLabel = selectedIndex >= 0 ? options[selectedIndex]!.label : '';

  const openMenu = (initialIndex?: number) => {
    if (disabled || options.length === 0) return;
    const idx = initialIndex ?? (selectedIndex >= 0 ? selectedIndex : 0);
    setActiveIndex(Math.max(0, Math.min(idx, options.length - 1)));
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
  }, [open]);

  useEffect(() => {
    if (!open || !popRef.current) return;
    const activeEl = popRef.current.children[activeIndex] as HTMLElement | undefined;
    activeEl?.scrollIntoView({ block: 'nearest' });
  }, [open, activeIndex]);

  const commit = (index: number) => {
    const opt = options[index];
    if (!opt) return;
    if (opt.value !== value) onChange(opt.value);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled || options.length === 0) return;
    if (!open) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        openMenu();
      }
      return;
    }

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setActiveIndex((i) => Math.min(options.length - 1, i + 1));
        break;
      case 'ArrowUp':
        e.preventDefault();
        setActiveIndex((i) => Math.max(0, i - 1));
        break;
      case 'Home':
        e.preventDefault();
        setActiveIndex(0);
        break;
      case 'End':
        e.preventDefault();
        setActiveIndex(options.length - 1);
        break;
      case 'Enter':
      case ' ':
        e.preventDefault();
        commit(activeIndex);
        break;
      case 'Escape':
        e.preventDefault();
        setOpen(false);
        break;
      case 'Tab':
        setOpen(false);
        break;
    }
  };

  const activeId = open && options[activeIndex] ? `${listboxId}-opt-${activeIndex}` : undefined;

  return (
    <div ref={wrapRef} className={className ? `select-wrap ${className}` : 'select-wrap'}>
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        role="combobox"
        className="ctl select-btn"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-activedescendant={activeId}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={onKeyDown}
      >
        <span className="select-label">{selectedLabel}</span>
        <ChevronDown size={14} className="select-chevron" aria-hidden />
      </button>
      {open && (
        <ul
          ref={popRef}
          id={listboxId}
          role="listbox"
          aria-labelledby={triggerId}
          className={`select-pop${placement.right ? ' is-right' : ''}${placement.up ? ' is-up' : ''}`}
          style={placement.shiftX ? { transform: `translateX(${placement.shiftX}px)` } : undefined}
        >
          {options.map((opt, idx) => {
            const selected = opt.value === value;
            const active = idx === activeIndex;
            return (
              <li key={opt.value} role="presentation">
                <button
                  type="button"
                  id={`${listboxId}-opt-${idx}`}
                  role="option"
                  aria-selected={selected}
                  data-active={active ? 'true' : undefined}
                  className="select-opt"
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => commit(idx)}
                >
                  <span>{opt.label}</span>
                  {selected && <Check size={14} className="select-check" aria-hidden />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
