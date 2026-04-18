import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BottomSheet } from '../BottomSheet';
import { track } from '../../utils/track';
import {
  hasSeenWelcomeBack, markWelcomeBackSeen,
  hasPlayedBefore, type RetentionVariant,
} from '../../utils/firstPlay';
import './RetentionWelcomeSheet.scss';

interface RetentionWelcomeSheetProps {
  /**
   * Retention variant computed by the parent (Home). Pre-computed here
   * rather than re-read inside the component so multiple subtrees can
   * share a single snapshot and `markVisitedToday` stays owned by Home.
   */
  variant: RetentionVariant;
}

/**
 * Retention PRD §10 — welcome-back reward sheet.
 *
 * Triggers automatically on the first authenticated Home mount of a
 * session when:
 *   - the user has played before (hasPlayedBefore),
 *   - the retention variant is 'next-day' or 'break' (i.e. genuine
 *     re-visit, not same-day refresh),
 *   - this session hasn't shown the sheet yet (hasSeenWelcomeBack).
 *
 * Copy adapts by variant:
 *   - 'next-day' → celebratory "Keep your streak alive" framing
 *   - 'break'    → softer "Glad you're back" recall framing (§6.3)
 *
 * Two CTAs per §10.3: primary `Claim reward` → /daily-rewards,
 * secondary `Play now` → /casino. Both dismiss the sheet and mark
 * the session-seen flag so it doesn't re-pop on navigation.
 *
 * Parent mounts this component unconditionally; the self-gate logic
 * lives here so the wiring site (Home) stays declarative.
 */
export default function RetentionWelcomeSheet({ variant }: RetentionWelcomeSheetProps) {
  const nav = useNavigate();
  const [open, setOpen] = useState(false);

  // Decide on mount. The variant is pre-computed by Home (single source
  // of truth); this effect just decides whether to show the sheet for
  // THIS visit based on session state. `same-day` / `fresh` never pop —
  // those aren't genuine re-visits.
  useEffect(() => {
    if (!hasPlayedBefore()) return;
    if (hasSeenWelcomeBack()) return;
    if (variant !== 'next-day' && variant !== 'break') return;
    setOpen(true);
    markWelcomeBackSeen();
    // Retention PRD §12 — required to carry `variant` so the funnel
    // analytics can segment next-day vs break without sampling tricks.
    track('retention_welcome_view', { variant });
    track('streak_break_return', { variant });
  }, [variant]);

  // Retention-polish PRD §8.2 — the two variants must feel distinct on
  // icon + title + sub, not just copy. `next-day` keeps the streak
  // narrative (fire emoji + "keep going" framing). `break` uses the
  // wave emoji + soft welcome framing, per §8.3 never introducing
  // shame / loss language ("you missed..." is explicitly banned).
  const copy = useMemo(() => {
    if (variant === 'break') {
      return {
        icon: '👋',
        title: 'Glad you’re back',
        sub: 'Your daily reward is ready — pick up where you left off.',
      };
    }
    // 'next-day' — streak-friendly framing.
    return {
      icon: '🔥',
      title: 'Keep your streak alive',
      sub: 'Today’s reward is ready to claim.',
    };
  }, [variant]);

  const close = () => setOpen(false);

  const onClaim = () => {
    track('retention_click_claim_reward', { source: 'welcome_sheet', variant });
    track('retention_welcome_click_claim', { variant });
    close();
    nav('/daily-rewards');
  };
  const onPlay = () => {
    track('retention_click_play_again', { source: 'welcome_sheet', variant });
    track('retention_welcome_click_play', { variant });
    close();
    nav('/casino');
  };

  return (
    <BottomSheet
      open={open}
      onClose={close}
      title="Welcome back"
      snapPoints={['auto']}
    >
      <div
        className={`retention-welcome retention-welcome--${variant}`}
        data-testid="retention-welcome-sheet"
        data-variant={variant}
        role="region"
        aria-label="Welcome back sheet"
      >
        <div className="retention-welcome__icon" aria-hidden>{copy.icon}</div>
        <h2 className="retention-welcome__title">{copy.title}</h2>
        <p className="retention-welcome__sub">{copy.sub}</p>
        <div className="retention-welcome__actions">
          <button
            type="button"
            className="retention-welcome__primary"
            onClick={onClaim}
            data-testid="retention-welcome-claim"
          >
            Claim reward
          </button>
          <button
            type="button"
            className="retention-welcome__ghost"
            onClick={onPlay}
            data-testid="retention-welcome-play"
          >
            Play now
          </button>
        </div>
      </div>
    </BottomSheet>
  );
}
