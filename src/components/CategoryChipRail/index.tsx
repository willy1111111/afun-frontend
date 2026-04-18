import React, { useEffect, useRef } from 'react';
import './CategoryChipRail.scss';

export interface ChipItem {
  key: string;
  label: string;
  /** Optional count badge — hidden when 0/undefined. */
  count?: number;
  /** Optional left-side emoji/glyph. */
  icon?: string;
}

export interface CategoryChipRailProps {
  categories: ChipItem[];
  activeKey: string;
  onChange: (key: string) => void;
}

/**
 * Horizontal chip rail (spec §6.1). Scrolls active chip into view when it
 * changes so keyboard tabbing / external route sync doesn't hide the chip
 * off-screen.
 */
export const CategoryChipRail: React.FC<CategoryChipRailProps> = ({
  categories,
  activeKey,
  onChange,
}) => {
  const railRef = useRef<HTMLDivElement | null>(null);
  const activeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const el = activeRef.current;
    if (!el) return;
    // Smooth scroll keeps the chip in view without yanking vertical scroll.
    el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  }, [activeKey]);

  return (
    <div className="chip-rail" ref={railRef} role="tablist" aria-label="Game categories">
      {categories.map(c => {
        const active = c.key === activeKey;
        return (
          <button
            key={c.key}
            ref={active ? activeRef : undefined}
            type="button"
            role="tab"
            aria-selected={active}
            className={`chip${active ? ' chip--active' : ''}`}
            onClick={() => onChange(c.key)}
          >
            {c.icon && <span className="chip__icon" aria-hidden>{c.icon}</span>}
            <span className="chip__label">{c.label}</span>
            {typeof c.count === 'number' && c.count > 0 && (
              <span className="chip__count">{c.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
};

export default CategoryChipRail;
