import React from 'react';
import './promo.scss';

/**
 * V11 P0-4 · Section layout shell.
 *
 * Dumb wrapper that applies the `.skel-page` class so all six skeleton
 * sections share one max-width / padding / background. Page-level
 * components compose it like:
 *
 *   <PromoLayout>
 *     <PromoHero ... />
 *     <PromoProgress ... />
 *     ...
 *   </PromoLayout>
 *
 * No business logic lives here.
 */
export default function PromoLayout({ children }: { children: React.ReactNode }) {
  return <div className="skel-page" data-testid="skel-page">{children}</div>;
}

/**
 * Loading placeholder sized to the six-section shape. Used while the
 * adapter's fetcher is still in flight.
 */
export function PromoSkeleton() {
  return (
    <div className="skel-page skel-loading" aria-busy="true">
      <div className="skel-placeholder skel-placeholder--hero" />
      <div className="skel-placeholder skel-placeholder--bar" />
      <div className="skel-placeholder skel-placeholder--btn" />
      <div className="skel-placeholder skel-placeholder--row" />
      <div className="skel-placeholder skel-placeholder--row" />
      <div className="skel-placeholder skel-placeholder--row" />
    </div>
  );
}

/**
 * Error state shown when the adapter throws / returns nothing. Offers
 * Retry + Back-to-home actions so the user has at least two ways out.
 */
export function PromoError({
  title = 'We couldn’t load this activity',
  subtitle = 'Please check your connection and try again.',
  onRetry,
  onBack,
}: {
  title?: string;
  subtitle?: string;
  onRetry?: () => void;
  onBack?: () => void;
}) {
  return (
    <div className="skel-page">
      <div className="skel-error" role="alert">
        <div className="skel-error__icon" aria-hidden>😕</div>
        <div className="skel-error__title">{title}</div>
        <div className="skel-error__sub">{subtitle}</div>
        <div className="skel-error__actions">
          {onRetry && (
            <button type="button" className="skel-error__btn skel-error__btn--primary" onClick={onRetry}>
              Retry
            </button>
          )}
          {onBack && (
            <button type="button" className="skel-error__btn" onClick={onBack}>
              Back to home
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
