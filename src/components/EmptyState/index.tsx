import React from 'react';
import './EmptyState.scss';

export interface EmptyStateProps {
  title: string;
  subtitle?: string;
  /** Emoji or short glyph. Kept text-based to avoid another SVG import. */
  glyph?: string;
  cta?: { label: string; onClick: () => void };
  /** `compact` variant drops padding for inline use inside a grid cell. */
  compact?: boolean;
  /** Optional "Retry" callback surfaced beside the CTA on error. */
  onRetry?: () => void;
}

/**
 * Universal empty / error placeholder. Spec §6.1 demands a friendly visual
 * instead of a dead gray box whenever a section returns zero rows.
 */
export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  subtitle,
  glyph = '🎰',
  cta,
  compact,
  onRetry,
}) => (
  <div className={`empty-state${compact ? ' empty-state--compact' : ''}`} role="status">
    <div className="empty-state__glyph" aria-hidden>{glyph}</div>
    <div className="empty-state__title">{title}</div>
    {subtitle && <div className="empty-state__subtitle">{subtitle}</div>}
    {(cta || onRetry) && (
      <div className="empty-state__actions">
        {cta && (
          <button className="empty-state__cta" type="button" onClick={cta.onClick}>
            {cta.label}
          </button>
        )}
        {onRetry && (
          <button className="empty-state__retry" type="button" onClick={onRetry}>
            Retry
          </button>
        )}
      </div>
    )}
  </div>
);

export default EmptyState;
