import React from 'react';
import './VipMedallion.scss';

export type MedalTier = 'bronze' | 'silver' | 'gold' | 'diamond';

export interface VipMedallionProps {
  tier: MedalTier;
  level: number;
  /** 0 – 100 */
  progressPct: number;
  tierName: string;
  nextTierName?: string;
  /** Tokens/points current/target, tabular-nums formatted by caller. */
  pointsLabel?: string;
}

const GRAD: Record<MedalTier, string> = {
  bronze: 'var(--gradient-medal-bronze)',
  silver: 'var(--gradient-medal-silver)',
  gold: 'var(--gradient-medal-gold)',
  diamond: 'var(--gradient-medal-diamond)',
};

/**
 * Medallion with SVG progress ring around a shiny circular badge.
 * The ring is a stroke-dashoffset trick — no JS animation loops required.
 */
export const VipMedallion: React.FC<VipMedallionProps> = ({
  tier,
  level,
  progressPct,
  tierName,
  nextTierName,
  pointsLabel,
}) => {
  const pct = Math.max(0, Math.min(100, progressPct));
  const R = 58;
  const C = 2 * Math.PI * R;
  const dashOffset = C * (1 - pct / 100);

  return (
    <div className={`vip-med vip-med--${tier}`}>
      <div className="vip-med__ring-wrap">
        <svg className="vip-med__ring" viewBox="0 0 140 140" aria-hidden>
          <defs>
            <linearGradient id={`vip-ring-${tier}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FFD700" />
              <stop offset="100%" stopColor="#F7B500" />
            </linearGradient>
          </defs>
          <circle cx="70" cy="70" r={R} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="8" />
          <circle
            cx="70" cy="70" r={R}
            fill="none"
            stroke={`url(#vip-ring-${tier})`}
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={C}
            strokeDashoffset={dashOffset}
            transform="rotate(-90 70 70)"
          />
        </svg>
        <div className="vip-med__badge" style={{ background: GRAD[tier] }}>
          <span className="vip-med__level-num">{level}</span>
          <span className="vip-med__level-lbl">LV</span>
        </div>
      </div>
      <div className="vip-med__meta">
        <span className="vip-med__tier">{tierName}</span>
        {pointsLabel && <span className="vip-med__points">{pointsLabel}</span>}
        {nextTierName && (
          <span className="vip-med__next">
            <span className="vip-med__next-pct">{pct.toFixed(0)}%</span>
            <span className="vip-med__next-to">to {nextTierName}</span>
          </span>
        )}
      </div>
    </div>
  );
};

export default VipMedallion;
