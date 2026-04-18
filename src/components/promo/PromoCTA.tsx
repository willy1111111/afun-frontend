import React, { useEffect, useState } from 'react';
import type { PromoCta, PromoAction } from './types';

interface Props extends PromoCta {
  onAction: (action: PromoAction, payload?: unknown) => void | Promise<void>;
  /** Rendered below the button after an action; `tone` picks color. */
  message?: { text: string; tone: 'ok' | 'err' };
}

function fmtHMS(secs: number): string {
  const s = Math.max(0, Math.floor(secs));
  const h = Math.floor(s / 3600).toString().padStart(2, '0');
  const m = Math.floor((s % 3600) / 60).toString().padStart(2, '0');
  const ss = (s % 60).toString().padStart(2, '0');
  return `${h}:${m}:${ss}`;
}

/**
 * V11 P0-4 §C · Main CTA.
 *
 * Big primary button. The skeleton never decides *what* the button does —
 * it calls `onAction(action, actionPayload)` and lets the adapter route.
 *
 * If `countdownTo` is set (unix ms), a tick-down label renders below the
 * button and auto-disables when it hits zero. This gives expiring
 * activities ("ends in 02:14:09") their urgency without baking a clock
 * into every adapter.
 */
export default function PromoCTA({
  label, action, actionPayload, disabled, countdownTo, onAction, message,
}: Props) {
  const [now, setNow] = useState(Date.now());
  const counting = typeof countdownTo === 'number' && countdownTo > now;

  useEffect(() => {
    if (typeof countdownTo !== 'number') return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [countdownTo]);

  const expired = typeof countdownTo === 'number' && countdownTo <= now;
  const finallyDisabled = !!disabled || expired;

  return (
    <section className="skel-cta" data-testid="skel-cta">
      <button
        type="button"
        className="skel-cta__btn"
        disabled={finallyDisabled}
        onClick={() => onAction(action, actionPayload)}
        data-action={action}
      >
        {label}
      </button>
      {counting && (
        <div className="skel-cta__countdown" aria-live="polite">
          Ends in {fmtHMS((countdownTo! - now) / 1000)}
        </div>
      )}
      {message && (
        <div
          role={message.tone === 'err' ? 'alert' : 'status'}
          className={`skel-cta__message${message.tone === 'ok' ? ' skel-cta__message--ok' : ''}`}
        >
          {message.text}
        </div>
      )}
    </section>
  );
}
