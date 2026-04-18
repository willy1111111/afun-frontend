import React from 'react';
import type { PromoHero as PromoHeroProps } from './types';

/**
 * V11 P0-4 §A · Hero section.
 *
 * Title + optional hero image (falls back to brand gradient) + reward
 * headline + optional period label. Deliberately dumb; rendering rules
 * only. Copy comes from the adapter.
 *
 * NOTE: This component shares a name with the legacy
 * `src/components/PromoHero/` carousel used by the old /promo list page.
 * They do not clash because this one lives under `components/promo/`
 * and is re-exported via the barrel, so imports are explicit:
 *   `import { PromoHero } from '@/components/promo';` (new)
 *   `import PromoHero from '@/components/PromoHero';`  (old)
 */
export default function PromoHero({ title, heroImage, rewardHeadline, periodLabel, badge }: PromoHeroProps) {
  return (
    <header className="skel-hero" data-testid="skel-hero">
      {heroImage && (
        <div
          className="skel-hero__bg-img"
          style={{ backgroundImage: `url(${heroImage})` }}
          aria-hidden
        />
      )}
      <div style={{ position: 'relative' }}>
        {badge && <span className="skel-hero__badge">{badge}</span>}
        <h1 className="skel-hero__title">{title}</h1>
        <div className="skel-hero__reward">{rewardHeadline}</div>
        {periodLabel && <div className="skel-hero__period">{periodLabel}</div>}
      </div>
    </header>
  );
}
