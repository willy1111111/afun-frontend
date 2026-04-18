import React from 'react';
import './PromoGridCard.scss';

export type PromoBadge = 'claimable' | 'claimed' | 'ongoing' | 'ends-24h' | 'preview';

export interface PromoGridCardProps {
  id: string | number;
  title: string;
  description: string;
  category: string;
  badge?: PromoBadge;
  /** CSS gradient string used as card background when no image. */
  gradient: string;
  imgUrl?: string;
  ctaLabel?: string;
  disabled?: boolean;
  onClick?: () => void;
  onClaim?: () => void;
  /** Seconds until end — when < 24h the card shows a countdown. */
  endsInSec?: number;
}

const BADGE_TEXT: Record<PromoBadge, string> = {
  claimable: 'Claimable',
  claimed: 'Claimed',
  ongoing: 'Ongoing',
  'ends-24h': 'Ends in 24h',
  preview: 'Preview',
};

/**
 * Grid card for the Promotions page. 2-col on ≤390px phones, full-bleed
 * gradient as the image fallback, compact badge row and claim CTA.
 */
export const PromoGridCard: React.FC<PromoGridCardProps> = ({
  title,
  description,
  category,
  badge,
  gradient,
  imgUrl,
  ctaLabel = 'Claim',
  disabled,
  onClick,
  onClaim,
}) => {
  const isClaimed = badge === 'claimed';
  const effectiveDisabled = disabled || isClaimed;
  const btnLabel = isClaimed ? 'Claimed ✓' : ctaLabel;

  return (
    <article
      className={`promo-grid-card${isClaimed ? ' is-claimed' : ''}${badge === 'preview' ? ' is-preview' : ''}`}
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick?.(); } }}
      aria-label={title}
    >
      <div className="promo-grid-card__media" style={{ background: gradient }}>
        {imgUrl && <img className="promo-grid-card__img" src={imgUrl} alt="" loading="lazy" />}
        <span className="promo-grid-card__cat">{category}</span>
        {badge && (
          <span className={`promo-grid-card__badge promo-grid-card__badge--${badge}`}>
            {BADGE_TEXT[badge]}
          </span>
        )}
      </div>
      <div className="promo-grid-card__body">
        <h4 className="promo-grid-card__title">{title}</h4>
        <p className="promo-grid-card__desc">{description}</p>
        <button
          type="button"
          className="promo-grid-card__cta"
          disabled={effectiveDisabled}
          onClick={e => { e.stopPropagation(); onClaim?.(); }}
        >
          {btnLabel}
        </button>
      </div>
    </article>
  );
};

export default PromoGridCard;
