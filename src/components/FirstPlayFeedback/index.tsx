import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../apis/services';
import { track } from '../../utils/track';
import {
  peekPending, clearPending, markFirstPlayDone,
  type PendingPlay,
} from '../../utils/firstPlay';
import './FirstPlayFeedback.scss';

/**
 * First-play PRD §12 — post-launch result banner.
 *
 * Renders at the top of Home and BetHistory when a `pending_play` record
 * exists in sessionStorage (written by GameDetail right before the launch
 * URL opens). It fetches the current wallet balance, compares against the
 * pre-launch snapshot, and surfaces one of three outcomes:
 *
 *   - Positive delta → "You won ₱X" (green accent, celebratory)
 *   - Negative delta → "Bet settled · -₱X" (neutral, informational)
 *   - Zero delta (≥ 60s since launch) → "Welcome back · no bet registered"
 *
 * All three variants expose a `View bet record` primary action that jumps
 * to /bet-history, satisfying §12.3's "where to check the result" bullet.
 * Dismissible with the X — dismissal clears the sessionStorage key so
 * the banner doesn't re-render on navigation.
 *
 * Intentionally a lightweight bottom-of-layout banner rather than a
 * fullscreen modal: PRD §12.2 allows "toast / bottom overlay / result
 * card" and the user's mental state on return is "what just happened",
 * not "block me with a modal". Consistent with how the 3-dot launch
 * overlay chose in-place over route push.
 */
export default function FirstPlayFeedback() {
  const nav = useNavigate();
  const [pending, setPending] = useState<PendingPlay | null>(null);
  const [balanceAfter, setBalanceAfter] = useState<number | null>(null);
  // `dismissed` lets us animate the exit before unmounting the DOM. The
  // parent page always renders the component — it decides internally
  // whether to show anything.
  const [dismissed, setDismissed] = useState(false);

  // Snapshot the pending record on mount (not on every render) so the
  // banner doesn't flicker if GameDetail writes a *new* record while
  // this one is visible. User has to dismiss the current one first.
  useEffect(() => {
    const p = peekPending();
    if (!p) return;
    setPending(p);
    // Fetch the fresh balance so we can compute delta. Wallet endpoint
    // returns availableAmount in PHP (see rustbc-member get_wallet), no
    // cents conversion needed.
    api.get<any>('/member/balance')
      .then(r => {
        const d = r?.data ?? {};
        const amt = Number(d.availableAmount ?? d.balance ?? d.available ?? 0);
        if (isFinite(amt)) setBalanceAfter(amt);
      })
      .catch(() => { /* leave null — we'll fall through to "unable to compare" copy */ });
  }, []);

  // Fire the §16 `first_bet_result_view` event exactly once the banner
  // has enough data to actually render (pending + a balance reading).
  const firedRef = React.useRef(false);
  useEffect(() => {
    if (firedRef.current) return;
    if (!pending || balanceAfter == null) return;
    firedRef.current = true;
    const delta = balanceAfter - pending.balanceBefore;
    track('first_bet_result_view', {
      game_id: pending.gameId,
      delta,
      elapsed_ms: Date.now() - pending.launchedAt,
    });
    // PRD §8.2.B checklist recognition — a non-zero delta proves the user
    // actually placed a bet (the third-party game touched the wallet).
    // Flip the persistent "has played" flag so Home's checklist advances
    // `Play a hot game` from NEXT STEP → DONE on the next mount. Only
    // fires for win/loss branches — the `none` branch by definition had
    // no bet activity.
    if (Math.abs(delta) >= 0.005) {
      markFirstPlayDone();
      track('first_bet_success', { game_id: pending.gameId, delta });
      // Let Home pick it up immediately without a page reload.
      window.dispatchEvent(new CustomEvent('afun:first_played'));
    }
  }, [pending, balanceAfter]);

  // ------- View-model derivation ---------------------------------------
  const view = useMemo(() => {
    if (!pending) return null;
    // Require a fresh balance reading to show a confident delta. If the
    // fetch failed leave the banner invisible — avoids misleading copy.
    if (balanceAfter == null) return null;
    const delta = Math.round((balanceAfter - pending.balanceBefore) * 100) / 100;
    const elapsed = Date.now() - pending.launchedAt;
    // Zero-delta branch only kicks in after 60s — under that the user
    // probably bounced off the launch overlay, not "returned from play".
    if (Math.abs(delta) < 0.005) {
      if (elapsed < 60 * 1000) return null;
      return { variant: 'none' as const, delta: 0, name: pending.gameName };
    }
    return {
      variant: delta > 0 ? ('win' as const) : ('loss' as const),
      delta,
      name: pending.gameName,
    };
  }, [pending, balanceAfter]);

  if (!view || dismissed) return null;

  const onViewRecord = () => {
    track('first_bet_record_click', {
      game_id: pending?.gameId,
      variant: view.variant,
    });
    clearPending();
    setDismissed(true);
    nav('/bet-history');
  };
  const onDismiss = () => {
    track('first_bet_result_dismiss', { variant: view.variant });
    clearPending();
    setDismissed(true);
  };

  const abs = Math.abs(view.delta).toLocaleString('en-PH', {
    minimumFractionDigits: 2, maximumFractionDigits: 2,
  });

  return (
    <aside
      className={`first-play-fb first-play-fb--${view.variant}`}
      role="status"
      aria-live="polite"
    >
      <div className="first-play-fb__body">
        <span className="first-play-fb__icon" aria-hidden>
          {view.variant === 'win' ? '🎉' : view.variant === 'loss' ? '🎮' : '👋'}
        </span>
        <div className="first-play-fb__text">
          <strong className="first-play-fb__title">
            {view.variant === 'win'   && `You won ₱${abs}`}
            {view.variant === 'loss'  && `Bet settled · -₱${abs}`}
            {view.variant === 'none'  && 'Welcome back'}
          </strong>
          <span className="first-play-fb__sub">
            {view.variant === 'none'
              ? `You returned before placing a bet on ${view.name}.`
              : `From ${view.name}. Tap to review your record.`}
          </span>
        </div>
      </div>
      <div className="first-play-fb__actions">
        <button
          type="button"
          className="first-play-fb__primary"
          onClick={onViewRecord}
        >
          View bet record
        </button>
        <button
          type="button"
          className="first-play-fb__close"
          aria-label="Dismiss"
          onClick={onDismiss}
        >
          ×
        </button>
      </div>
    </aside>
  );
}
