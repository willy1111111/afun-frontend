import React from 'react';
import './QuickActionRow.scss';

export interface QuickAction {
  key: string;
  label: string;
  /** Render-prop style icon so callers pass JSX (Deposit/Invite/... already export). */
  icon: React.ReactNode;
  onClick: () => void;
  /** Optional visual accent — maps to CSS variable. */
  tint?: 'brand' | 'gold' | 'blue' | 'violet';
  /** Disable with reason for the aria-label tooltip. */
  disabled?: boolean;
  disabledReason?: string;
}

export interface QuickActionRowProps {
  actions: QuickAction[];
}

/**
 * Four-up circular action row (spec §6.1). Rendered directly under the
 * hero banner; touch targets ≥44px to meet the a11y target.
 */
export const QuickActionRow: React.FC<QuickActionRowProps> = ({ actions }) => (
  <div className="quick-action-row" role="group" aria-label="Quick actions">
    {actions.map(a => (
      <button
        key={a.key}
        type="button"
        className={`quick-action${a.disabled ? ' quick-action--disabled' : ''}`}
        onClick={a.disabled ? undefined : a.onClick}
        disabled={a.disabled}
        aria-label={a.disabled ? `${a.label} (${a.disabledReason || 'Unavailable'})` : a.label}
        data-tint={a.tint || 'brand'}
      >
        <span className="quick-action__circle" aria-hidden>
          {a.icon}
        </span>
        <span className="quick-action__label">{a.label}</span>
      </button>
    ))}
  </div>
);

export default QuickActionRow;
