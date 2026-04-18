import React from 'react';
import type { PromoTier } from './types';

/**
 * V11 P0-4 §D1 · Tier / reward table.
 *
 * Two-column rows: condition on the left, reward on the right.
 * Tiers with `highlighted:true` get the accent border so users can see
 * which tier applies to them right now (the adapter decides).
 */
export default function PromoTierTable({ tiers, title = 'Reward tiers' }: { tiers: PromoTier[]; title?: string }) {
  if (!tiers.length) return null;
  return (
    <section className="skel-tier" data-testid="skel-tier" aria-label={title}>
      <h3 className="skel-tier__title">{title}</h3>
      {tiers.map((t, i) => (
        <div
          key={i}
          className={`skel-tier__row${t.highlighted ? ' skel-tier__row--hl' : ''}`}
        >
          <span className="skel-tier__cond">{t.condition}</span>
          <span className="skel-tier__reward">{t.reward}</span>
        </div>
      ))}
    </section>
  );
}
