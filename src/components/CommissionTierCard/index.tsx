import React from 'react';
import './CommissionTierCard.scss';

export interface CommissionTier {
  level: number;
  /** Percentage as a number, e.g. 7 → rendered "7%". */
  pct: number;
  description?: string;
}

export interface CommissionTierCardProps {
  tiers: CommissionTier[];
  /** Currency symbol for the "per invitee" caption; defaults to ₱. */
  currencySymbol?: string;
}

/**
 * Three-level commission tier explainer (BC.Game-style).
 *
 * We render the tiers as a grid of pill-shaped rows with decreasing width,
 * visually echoing the diminishing returns of deeper referral levels.
 */
export const CommissionTierCard: React.FC<CommissionTierCardProps> = ({ tiers }) => {
  const max = Math.max(...tiers.map(t => t.pct), 1);
  return (
    <div className="com-tier-card">
      <header className="com-tier-card__head">
        <span className="com-tier-card__title">Commission Tiers</span>
        <span className="com-tier-card__hint">Earn from invitees' wagers</span>
      </header>
      <ol className="com-tier-card__list">
        {tiers.map(t => {
          const width = Math.max(30, (t.pct / max) * 100);
          return (
            <li key={t.level} className={`com-tier-card__row com-tier-card__row--l${t.level}`}>
              <div className="com-tier-card__bar" style={{ width: `${width}%` }}>
                <span className="com-tier-card__lv">L{t.level}</span>
                <span className="com-tier-card__pct">{t.pct}%</span>
              </div>
              {t.description && <span className="com-tier-card__desc">{t.description}</span>}
            </li>
          );
        })}
      </ol>
    </div>
  );
};

export default CommissionTierCard;
