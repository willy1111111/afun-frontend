import React from 'react';
import './VipBenefitCard.scss';

export interface VipBenefit {
  key: string;
  label: string;
  /** Amount-ish display value, e.g. "₱150" or "5%". */
  value: string;
  /** When set, the card is clickable and the label is "Claim" / "Claimed" / "Locked". */
  state?: 'claimable' | 'claimed' | 'locked' | 'pending';
  caption?: string;
}

export interface VipBenefitCardProps {
  benefit: VipBenefit;
  onClaim?: (key: string) => void;
}

const STATE_LABEL: Record<NonNullable<VipBenefit['state']>, string> = {
  claimable: 'Claim',
  claimed: 'Claimed ✓',
  locked: 'Locked',
  pending: 'Claiming…',
};

export const VipBenefitCard: React.FC<VipBenefitCardProps> = ({ benefit, onClaim }) => {
  const { key, label, value, state, caption } = benefit;
  const isLocked = state === 'locked';
  const disabled = state !== 'claimable';
  return (
    <article className={`vip-benefit-card${isLocked ? ' is-locked' : ''}`}>
      <div className="vip-benefit-card__head">
        <span className="vip-benefit-card__label">{label}</span>
        <span className="vip-benefit-card__val">{value}</span>
      </div>
      {caption && <span className="vip-benefit-card__cap">{caption}</span>}
      {state && (
        <button
          type="button"
          className={`vip-benefit-card__btn vip-benefit-card__btn--${state}`}
          disabled={disabled}
          onClick={() => onClaim?.(key)}
        >
          {STATE_LABEL[state]}
        </button>
      )}
    </article>
  );
};

export default VipBenefitCard;
