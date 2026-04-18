import React from 'react';
import type { PromoRule } from './types';

/**
 * V11 P0-4 §D2 · FAQ / rules accordion.
 *
 * Native `<details>` so we inherit keyboard + screen-reader behaviour
 * for free. If `rules` is empty the component renders nothing — the
 * parent doesn't need to guard.
 */
export default function PromoRules({ rules, title = 'How it works' }: { rules: PromoRule[]; title?: string }) {
  if (!rules.length) return null;
  return (
    <section className="skel-rules" data-testid="skel-rules" aria-label={title}>
      <h3 className="skel-rules__title">{title}</h3>
      {rules.map((r, i) => (
        <details key={i} className="skel-rules__item">
          <summary className="skel-rules__q">
            <span>{r.q}</span>
            <span className="skel-rules__caret" aria-hidden>›</span>
          </summary>
          <div className="skel-rules__a">{r.a}</div>
        </details>
      ))}
    </section>
  );
}
