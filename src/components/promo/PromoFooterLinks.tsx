import React from 'react';
import { useNavigate } from 'react-router-dom';
import type { PromoFooterLink } from './types';

/**
 * V11 P0-4 §F · Footer continuation links.
 *
 * Buttons for "where next" — typically Deposit / Casino / Home. Falls
 * back to a single Home link so every activity page has at least one
 * way forward.
 */
export default function PromoFooterLinks({ links }: { links: PromoFooterLink[] }) {
  const nav = useNavigate();
  const list = links.length > 0 ? links : [{ label: 'Back to home', to: '/' }];
  return (
    <nav className="skel-footer" data-testid="skel-footer" aria-label="Continue to">
      {list.map((l, i) => (
        <button
          key={i}
          type="button"
          className="skel-footer__link"
          onClick={() => {
            if (l.to.startsWith('http')) window.location.href = l.to;
            else nav(l.to);
          }}
        >
          {l.label}
        </button>
      ))}
    </nav>
  );
}
