import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import './BannerCarousel.scss';

export interface BannerItem {
  id: string | number;
  imgUrl: string;
  linkUrl?: string;
  /** Optional alt text; falls back to "Promotional banner". */
  alt?: string;
}

export interface BannerCarouselProps {
  banners: BannerItem[];
  /** Default 4000ms per spec §6.1. */
  intervalMs?: number;
  autoplay?: boolean;
  /** Rendered when banners.length === 0. Controlled by caller. */
  fallback?: React.ReactNode;
  onBannerClick?: (b: BannerItem) => void;
}

/**
 * Auto-advancing hero carousel. Contracts (spec §6.1):
 *
 *  - 4s auto-advance when `autoplay` is true AND user is not interacting.
 *  - Pause on pointer-down / focus-within.
 *  - `prefers-reduced-motion: reduce` disables autoplay entirely (a11y rule
 *    from spec §9 "Lighthouse + reduced-motion").
 *  - Tap → navigate to `linkUrl` via `onBannerClick`; dots jump to index.
 *  - Images mark the first as `loading="eager"` so LCP is the hero — later
 *    slides are `lazy`.
 */
export const BannerCarousel: React.FC<BannerCarouselProps> = ({
  banners,
  intervalMs = 4000,
  autoplay = true,
  fallback,
  onBannerClick,
}) => {
  const [idx, setIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const prefersReducedMotion = useReducedMotion();

  const effectiveBanners = banners;
  const count = effectiveBanners.length;

  useEffect(() => {
    if (!autoplay || prefersReducedMotion || paused || count <= 1) return;
    const t = window.setInterval(() => {
      setIdx(i => (i + 1) % count);
    }, intervalMs);
    return () => window.clearInterval(t);
  }, [autoplay, prefersReducedMotion, paused, count, intervalMs]);

  // Reset index if the banner list shrinks below current index (e.g. auth
  // changes swap the list).
  useEffect(() => {
    if (idx >= count && count > 0) setIdx(0);
  }, [idx, count]);

  const pause = useCallback(() => setPaused(true), []);
  const resume = useCallback(() => setPaused(false), []);

  if (count === 0) return <>{fallback}</>;

  return (
    <div
      className="banner-carousel"
      onPointerDown={pause}
      onPointerUp={resume}
      onPointerCancel={resume}
      onFocus={pause}
      onBlur={resume}
    >
      <div
        className="banner-carousel__track"
        style={{ transform: `translateX(-${idx * 100}%)` }}
      >
        {effectiveBanners.map((b, i) => (
          <button
            key={b.id}
            className={'banner-carousel__slide' + (b.imgUrl ? '' : ' banner-carousel__slide--fallback')}
            type="button"
            onClick={() => onBannerClick?.(b)}
            aria-label={b.alt || 'Promotional banner'}
            tabIndex={i === idx ? 0 : -1}
          >
            {b.imgUrl ? (
              <img
                className="banner-carousel__img"
                src={b.imgUrl}
                alt={b.alt || ''}
                loading={i === 0 ? 'eager' : 'lazy'}
                // fetchPriority high on first slide hints LCP to the browser.
                // @ts-expect-error: React <18.3 hasn't added this to JSX types
                fetchpriority={i === 0 ? 'high' : 'auto'}
                draggable={false}
                onError={e => {
                  (e.currentTarget as HTMLImageElement).style.visibility = 'hidden';
                }}
              />
            ) : (
              // Gradient fallback for pic-less banners — keeps title + CTA
              // visible so the tenant admin's configured link_adr is still
              // clickable without requiring an image upload.
              <div className="banner-carousel__fallback">
                <div className="banner-carousel__fallback-title">{b.alt || 'Promotion'}</div>
                {b.linkUrl && <div className="banner-carousel__fallback-cta">Tap to view →</div>}
              </div>
            )}
          </button>
        ))}
      </div>

      {count > 1 && (
        <div className="banner-carousel__dots" role="tablist" aria-label="Banner slides">
          {effectiveBanners.map((b, i) => (
            <button
              key={b.id}
              type="button"
              role="tab"
              aria-selected={i === idx}
              aria-label={`Go to slide ${i + 1}`}
              className={`banner-carousel__dot${i === idx ? ' is-active' : ''}`}
              onClick={() => setIdx(i)}
            />
          ))}
        </div>
      )}
    </div>
  );
};

/** Hook: true when user has `prefers-reduced-motion: reduce` active. */
function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const cb = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener?.('change', cb);
    return () => mq.removeEventListener?.('change', cb);
  }, []);
  return reduced;
}

export default BannerCarousel;
