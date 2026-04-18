import React, { useCallback, useEffect, useRef, useState } from 'react';
import './SortSelect.scss';

export interface SortOption<V extends string> {
  value: V;
  label: string;
}

export interface SortSelectProps<V extends string> {
  value: V;
  options: ReadonlyArray<SortOption<V>>;
  onChange: (v: V) => void;
  label?: string;
}

/**
 * Tiny dropdown with a native-feeling mobile fallback. We avoid `<select>`
 * because we need a styled, emoji-friendly trigger that matches the chip
 * aesthetic — but we still expose a full `role="listbox"` menu for a11y.
 *
 * Keyboard:
 *   - Enter/Space on the trigger toggles.
 *   - Escape or outside click closes.
 *   - Arrow keys are handled by native focus (tab order) — intentionally
 *     simple; a richer combobox would be overkill for a 3-option sort.
 */
export function SortSelect<V extends string>({
  value,
  options,
  onChange,
  label = 'Sort',
}: SortSelectProps<V>) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent | TouchEvent) => {
      if (!rootRef.current) return;
      if (!rootRef.current.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('touchstart', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('touchstart', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, close]);

  const current = options.find(o => o.value === value) ?? options[0];

  return (
    <div className={`sort-select${open ? ' sort-select--open' : ''}`} ref={rootRef}>
      <button
        type="button"
        className="sort-select__trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${label}: ${current?.label ?? ''}`}
        onClick={() => setOpen(v => !v)}
      >
        <span className="sort-select__hint">{label}</span>
        <span className="sort-select__value">{current?.label}</span>
        <span className="sort-select__caret" aria-hidden>▾</span>
      </button>
      {open && (
        <ul className="sort-select__menu" role="listbox" aria-label={label}>
          {options.map(o => (
            <li key={o.value}>
              <button
                type="button"
                role="option"
                aria-selected={o.value === value}
                className={`sort-select__opt${o.value === value ? ' sort-select__opt--active' : ''}`}
                onClick={() => { onChange(o.value); close(); }}
              >
                {o.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default SortSelect;
