import React from 'react';
import './VIPTeaser.scss';

export interface VIPInfoVo {
  tier: number | string;
  tierLabel?: string;
  currentXp: number;
  nextXp: number;
  /** Optional prose for the progress line — falls back to auto-gen. */
  hint?: string;
}

export interface VIPTeaserProps {
  info: VIPInfoVo | null;
  onClick: () => void;
  /** When true, renders nothing — used when BE is not ready for a tenant. */
  hidden?: boolean;
}

/**
 * One-card VIP teaser (spec §6.1 item 7).
 *
 * Visibility rule: hidden when `info == null` OR `hidden === true`. We do
 * NOT render a skeleton for this block because wj02/demo02 have no VIP
 * data and a permanent skeleton would be misleading.
 */
export const VIPTeaser: React.FC<VIPTeaserProps> = ({ info, onClick, hidden }) => {
  if (hidden || !info) return null;

  const pct = info.nextXp > 0 ? Math.min(100, Math.max(0, (info.currentXp / info.nextXp) * 100)) : 0;
  const tierText = info.tierLabel || `Tier ${info.tier}`;
  const hint = info.hint || `${fmt(info.currentXp)} / ${fmt(info.nextXp)} wagered to next tier`;

  return (
    <button
      type="button"
      className="vip-teaser"
      onClick={onClick}
      aria-label={`VIP ${tierText} progress — tap for details`}
    >
      <div className="vip-teaser__badge" aria-hidden>👑</div>
      <div className="vip-teaser__body">
        <div className="vip-teaser__row">
          <span className="vip-teaser__title">VIP {tierText}</span>
          <span className="vip-teaser__cta">Details <span aria-hidden>→</span></span>
        </div>
        <div className="vip-teaser__hint">{hint}</div>
        <div
          className="vip-teaser__bar"
          role="progressbar"
          aria-valuenow={Math.round(pct)}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div className="vip-teaser__fill" style={{ width: `${pct}%` }} />
        </div>
      </div>
    </button>
  );
};

function fmt(n: number): string {
  if (!isFinite(n)) return '0';
  return n.toLocaleString('en-US', { maximumFractionDigits: 0 });
}

export default VIPTeaser;
