import React, { useEffect, useRef } from 'react';
import './VendorChipRail.scss';

export interface VendorVo {
  /** Canonical vendor code returned by the API (e.g. `PP`, `JILI`). */
  code: string;
  /** Display name, falls back to `code` when the API omits it. */
  name: string;
  /** Count of games that belong to this vendor in the current category. */
  count: number;
}

export interface VendorChipRailProps {
  vendors: VendorVo[];
  /** `'ALL'` = no vendor filter. */
  active: string;
  onChange: (code: string) => void;
  /** Optional total count for the "All" chip label badge. */
  totalCount?: number;
}

/**
 * Horizontal scrollable rail of vendor pills (spec §10 / A9). Kept visually
 * distinct from `CategoryChipRail` — smaller pills, neutral background — so
 * stacking both rails above a grid doesn't feel like two competing tab bars.
 *
 * If `vendors.length === 0` the rail renders nothing (the caller is expected
 * to hide the section entirely; A9 spec: "empty → hidden").
 */
export const VendorChipRail: React.FC<VendorChipRailProps> = ({
  vendors,
  active,
  onChange,
  totalCount,
}) => {
  const activeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const el = activeRef.current;
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  }, [active]);

  if (vendors.length === 0) return null;

  return (
    <div className="vendor-rail" role="tablist" aria-label="Game providers">
      <button
        type="button"
        role="tab"
        aria-selected={active === 'ALL'}
        ref={active === 'ALL' ? activeRef : undefined}
        className={`vendor-chip${active === 'ALL' ? ' vendor-chip--active' : ''}`}
        onClick={() => onChange('ALL')}
      >
        <span className="vendor-chip__label">All</span>
        {typeof totalCount === 'number' && totalCount > 0 && (
          <span className="vendor-chip__count">{totalCount}</span>
        )}
      </button>
      {vendors.map(v => {
        const isActive = v.code === active;
        return (
          <button
            key={v.code}
            type="button"
            role="tab"
            aria-selected={isActive}
            ref={isActive ? activeRef : undefined}
            className={`vendor-chip${isActive ? ' vendor-chip--active' : ''}`}
            onClick={() => onChange(v.code)}
            title={v.name}
          >
            <span className="vendor-chip__label">{v.name}</span>
            {v.count > 0 && <span className="vendor-chip__count">{v.count}</span>}
          </button>
        );
      })}
    </div>
  );
};

export default VendorChipRail;
