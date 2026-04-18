import React from 'react';
import './PromoCard.scss';

export interface PromoCardVo {
  id: string | number;
  title: string;
  subtitle?: string;
  imgUrl?: string;
  linkUrl?: string;
  /** Optional tag — e.g. "HOT", "NEW", "BONUS". */
  tag?: string;
}

export interface PromoCardProps {
  promo: PromoCardVo;
  onClick?: (p: PromoCardVo) => void;
}

export const PromoCard: React.FC<PromoCardProps> = ({ promo, onClick }) => (
  <button
    type="button"
    className="promo-card"
    onClick={() => onClick?.(promo)}
    aria-label={promo.title}
  >
    <div className="promo-card__media">
      {promo.imgUrl ? (
        <img
          className="promo-card__img"
          src={promo.imgUrl}
          alt=""
          loading="lazy"
          onError={e => {
            (e.currentTarget as HTMLImageElement).style.display = 'none';
          }}
        />
      ) : (
        <div className="promo-card__fallback" aria-hidden>🎁</div>
      )}
      {promo.tag && <span className="promo-card__tag">{promo.tag}</span>}
    </div>
    <div className="promo-card__body">
      <span className="promo-card__title">{promo.title}</span>
      {promo.subtitle && <span className="promo-card__subtitle">{promo.subtitle}</span>}
    </div>
  </button>
);

export interface PromoCardsRowProps {
  promos: PromoCardVo[];
  onSelect?: (p: PromoCardVo) => void;
}

export const PromoCardsRow: React.FC<PromoCardsRowProps> = ({ promos, onSelect }) => {
  if (!promos.length) return null;
  return (
    <div className="promo-cards-row">
      {promos.slice(0, 4).map(p => (
        <PromoCard key={p.id} promo={p} onClick={onSelect} />
      ))}
    </div>
  );
};

export default PromoCardsRow;
