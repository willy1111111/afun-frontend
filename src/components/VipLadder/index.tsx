import React from 'react';
import type { MedalTier } from '../VipMedallion';
import './VipLadder.scss';

export interface VipLadderTier {
  level: number;
  name: string;
  /** Medallion palette to hint rarity at a glance. */
  medal: MedalTier;
  depositThreshold: number;
  /** One-liner of the headline benefit for the tier. */
  benefitPreview: string;
  /** Currency symbol prefixed to threshold. */
  currencySymbol?: string;
}

export interface VipLadderProps {
  tiers: VipLadderTier[];
  currentLevel: number;
}

/**
 * Vertical timeline of VIP tiers. Past and current tiers render crisp;
 * locked future tiers are dimmed and get a lock glyph.
 */
export const VipLadder: React.FC<VipLadderProps> = ({ tiers, currentLevel }) => {
  return (
    <ol className="vip-ladder">
      {tiers.map(t => {
        const status =
          t.level < currentLevel ? 'done'
          : t.level === currentLevel ? 'current'
          : 'locked';
        return (
          <li key={t.level} className={`vip-ladder__row vip-ladder__row--${status} vip-ladder__row--${t.medal}`}>
            <div className="vip-ladder__spine" aria-hidden />
            <div className="vip-ladder__dot" aria-hidden>
              {status === 'locked' ? (
                <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="4" y="10" width="16" height="11" rx="2" />
                  <path d="M8 10V7a4 4 0 0 1 8 0v3" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="4 13 10 19 20 5" />
                </svg>
              )}
            </div>
            <div className="vip-ladder__card">
              <div className="vip-ladder__row-head">
                <span className="vip-ladder__lv">LV {t.level}</span>
                <span className="vip-ladder__name">{t.name}</span>
                {status === 'current' && <span className="vip-ladder__pill">You are here</span>}
              </div>
              <div className="vip-ladder__threshold">
                Deposit <b>{t.currencySymbol ?? '\u20B1'}{t.depositThreshold.toLocaleString('en-US')}</b>
              </div>
              <div className="vip-ladder__benefit">{t.benefitPreview}</div>
            </div>
          </li>
        );
      })}
    </ol>
  );
};

export default VipLadder;
