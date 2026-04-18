import React from 'react';
import './StatRow.scss';

export interface StatRowProps {
  /** Small left-side glyph, emoji or SVG element. */
  icon?: React.ReactNode;
  /** Short label, e.g. "Plays this week". */
  label: string;
  /** Primary value — monospaced/tabular-nums when numeric. */
  value: React.ReactNode;
  /** Optional tint for the value (e.g. 'success' for payouts). */
  tint?: 'default' | 'success' | 'error' | 'warning';
  /** Optional caption below the value. */
  caption?: string;
  className?: string;
}

/**
 * Compact icon + label + value row, used by game-detail stats and the profile
 * "quick numbers" card. Keeps numeric alignment consistent via `tabular-nums`.
 */
export const StatRow: React.FC<StatRowProps> = ({
  icon, label, value, tint = 'default', caption, className,
}) => (
  <div className={`stat-row stat-row--${tint}${className ? ` ${className}` : ''}`}>
    {icon && <span className="stat-row__icon" aria-hidden>{icon}</span>}
    <div className="stat-row__text">
      <span className="stat-row__label">{label}</span>
      <span className="stat-row__value">{value}</span>
      {caption && <span className="stat-row__caption">{caption}</span>}
    </div>
  </div>
);

export default StatRow;
