import React from 'react';
import './CasinoHeroCard.scss';

export interface CasinoHeroCardProps {
  /** Short category code — drives the colorway gradient. */
  tone: 'slots' | 'live' | 'table' | 'fish' | 'arcade' | 'poker' | 'bingo';
  title: string;
  /** Emoji or compact glyph shown at top-right. */
  icon: string;
  /** Game count shown below the title. `0` is rendered explicitly. */
  count: number;
  /** Optional tagline — "Top vendors", "Dealer-led tables", etc. */
  subtitle?: string;
  onClick: () => void;
}

/**
 * Large gradient "enter the sub-lobby" card (spec §10, A9 landing).
 *
 * Kept presentational — no data fetching, no routing logic. Parent owns
 * the click (typically `navigate('/casino/slots')`).
 *
 * Rendering quirks:
 *   - `count === 0` still renders ("0 games · tap to reload") per spec —
 *     lets operators visibly confirm on empty tenants (wj02/demo02).
 *   - Gradient is driven by a `data-tone` attribute so the SCSS owns the
 *     color mapping and additions don't require touching this file.
 */
export const CasinoHeroCard: React.FC<CasinoHeroCardProps> = ({
  tone, title, icon, count, subtitle, onClick,
}) => (
  <button type="button" className="casino-hero" data-tone={tone} onClick={onClick}>
    <span className="casino-hero__icon" aria-hidden>{icon}</span>
    <span className="casino-hero__title">{title}</span>
    <span className="casino-hero__count">
      {count === 0 ? '0 games · tap to reload' : `${count.toLocaleString()} games`}
    </span>
    {subtitle && <span className="casino-hero__subtitle">{subtitle}</span>}
    <span className="casino-hero__cta" aria-hidden>Enter →</span>
  </button>
);

export default CasinoHeroCard;
