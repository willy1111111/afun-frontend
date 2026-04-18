import React, { useEffect, useRef, useState } from 'react';
import './PromoHero.scss';

export interface PromoHeroSlide {
  id: string | number;
  eyebrow?: string;
  title: string;
  subtitle?: string;
  ctaLabel?: string;
  gradient: string; // CSS gradient string
  onClick?: () => void;
}

export interface PromoHeroProps {
  slides: PromoHeroSlide[];
  intervalMs?: number;
}

/**
 * Marquee-style hero for promos. Pure CSS gradient slides with decorative
 * sparkles — no image assets so we never hit 404s on a blank CDN.
 */
export const PromoHero: React.FC<PromoHeroProps> = ({ slides, intervalMs = 4200 }) => {
  const [idx, setIdx] = useState(0);
  const timer = useRef<number | null>(null);
  const paused = useRef(false);

  useEffect(() => {
    if (slides.length <= 1) return;
    const tick = () => {
      if (!paused.current) setIdx(i => (i + 1) % slides.length);
      timer.current = window.setTimeout(tick, intervalMs);
    };
    timer.current = window.setTimeout(tick, intervalMs);
    return () => { if (timer.current) window.clearTimeout(timer.current); };
  }, [slides.length, intervalMs]);

  if (!slides.length) return null;

  return (
    <div
      className="promo-hero"
      onPointerDown={() => { paused.current = true; }}
      onPointerUp={() => { paused.current = false; }}
      onPointerLeave={() => { paused.current = false; }}
    >
      <div className="promo-hero__track" style={{ transform: `translateX(-${idx * 100}%)` }}>
        {slides.map(s => (
          <button
            key={s.id}
            type="button"
            className="promo-hero__slide"
            style={{ background: s.gradient }}
            onClick={s.onClick}
            aria-label={s.title}
          >
            <span className="promo-hero__sparkle promo-hero__sparkle--a" aria-hidden />
            <span className="promo-hero__sparkle promo-hero__sparkle--b" aria-hidden />
            <span className="promo-hero__sparkle promo-hero__sparkle--c" aria-hidden />
            <div className="promo-hero__body">
              {s.eyebrow && <span className="promo-hero__eyebrow">{s.eyebrow}</span>}
              <span className="promo-hero__title">{s.title}</span>
              {s.subtitle && <span className="promo-hero__subtitle">{s.subtitle}</span>}
              {s.ctaLabel && <span className="promo-hero__cta">{s.ctaLabel}</span>}
            </div>
          </button>
        ))}
      </div>
      {slides.length > 1 && (
        <div className="promo-hero__dots" role="tablist" aria-label="Slide indicators">
          {slides.map((_, i) => (
            <button
              key={i}
              className={`promo-hero__dot${i === idx ? ' is-active' : ''}`}
              onClick={() => setIdx(i)}
              role="tab"
              aria-selected={i === idx}
              aria-label={`Slide ${i + 1}`}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default PromoHero;
