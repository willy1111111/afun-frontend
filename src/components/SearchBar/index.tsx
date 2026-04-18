import React, { useEffect, useRef, useState } from 'react';
import './SearchBar.scss';

export interface SearchBarProps {
  /** Initial + controlled value (URL-synced in the page that owns it). */
  value: string;
  /** Debounced change. `debounceMs` controls delay (default 200). */
  onChange: (v: string) => void;
  placeholder?: string;
  debounceMs?: number;
  /** Optional aria-label override. */
  ariaLabel?: string;
}

/**
 * Debounced search input. Kept intentionally minimal — the existing
 * `Input.tsx` primitive is tightly coupled to form labels + error slots,
 * which we don't need here. We reuse the same visual language (rounded
 * pill, subtle background) but drop the label.
 *
 * The debounce lives inside the component so page-level state only changes
 * at the debounce boundary; this keeps the URL `?q=` param from thrashing
 * history on every keystroke.
 */
export const SearchBar: React.FC<SearchBarProps> = ({
  value,
  onChange,
  placeholder = 'Search games...',
  debounceMs = 200,
  ariaLabel,
}) => {
  const [local, setLocal] = useState(value);
  const timerRef = useRef<number | null>(null);

  // Keep local in sync if parent resets (e.g. navigating to a new category).
  useEffect(() => {
    setLocal(value);
  }, [value]);

  const emit = (v: string) => {
    setLocal(v);
    if (timerRef.current != null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      onChange(v);
    }, debounceMs);
  };

  useEffect(() => () => {
    if (timerRef.current != null) window.clearTimeout(timerRef.current);
  }, []);

  const clear = () => {
    setLocal('');
    if (timerRef.current != null) window.clearTimeout(timerRef.current);
    onChange('');
  };

  return (
    <label className="search-bar" aria-label={ariaLabel ?? placeholder}>
      <svg className="search-bar__icon" width="16" height="16" viewBox="0 0 24 24"
        fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
        <circle cx="11" cy="11" r="8" />
        <path d="m21 21-4.3-4.3" />
      </svg>
      <input
        className="search-bar__input"
        type="search"
        inputMode="search"
        autoCorrect="off"
        autoCapitalize="off"
        placeholder={placeholder}
        value={local}
        onChange={e => emit(e.target.value)}
      />
      {local && (
        <button
          type="button"
          className="search-bar__clear"
          onClick={clear}
          aria-label="Clear search"
        >
          ×
        </button>
      )}
    </label>
  );
};

export default SearchBar;
