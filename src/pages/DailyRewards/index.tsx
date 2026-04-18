import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

import { useFetch } from '../../hooks/useFetch';
import api from '../../apis/services';
import { Toast } from '../../components/Overlay';
import Confetti from '../../components/Confetti';
import EmptyState from '../../components/EmptyState';
import CheckinStrip, { type CheckinDay } from '../../components/CheckinStrip';
import WheelWidget from '../../components/WheelWidget';
// V11 P1 Step 5 — reuse the shared activity-skeleton bits for the
// secondary sections (FAQ + footer links) so the Daily-Rewards page
// picks up the same font / radius / button tones as /promo/*. The
// bespoke widgets (CheckinStrip, WheelWidget) stay — they're the whole
// point of this page and have no equivalent in the skeleton library.
import { PromoRules, PromoFooterLinks } from '../../components/promo';
import { track } from '../../utils/track';

import type {
  SigningInfoResp, SigningSignResp,
  WheelStatusResp, WheelSpinResp, WheelSegment,
} from './types';

import './DailyRewards.scss';

/**
 * DailyRewards — full-page retention hook combining the 7-day check-in
 * streak with the daily wheel. Both halves are driven by the same
 * backend tenant (bbw_activity_*) and enforce one-claim-per-day
 * idempotency; the UI mirrors that with a single Confetti burst on
 * either claim + a balance event so AppHeader's pill count-up fires.
 */

const CENTS_TO_PHP = (c: number) => (c / 100).toLocaleString(undefined, { maximumFractionDigits: 2 });

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export default function DailyRewards() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const reducedMotion = prefersReducedMotion();
  const token = typeof window !== 'undefined' ? window.localStorage.getItem('afun_token') : null;

  // -------------------------- state -----------------------------------
  const [checkinPending, setCheckinPending] = useState(false);
  const [spinPending, setSpinPending] = useState(false);
  const [landingIdx, setLandingIdx] = useState<number | null>(null);
  const [lastSpinPrize, setLastSpinPrize] = useState<WheelSpinResp | null>(null);
  const [confettiTrigger, setConfettiTrigger] = useState(0);
  const [lastReward, setLastReward] = useState<string | null>(null);

  // -------------------------- fetches ---------------------------------
  const signing = useFetch<SigningInfoResp>(
    token ? '/activity/wap/signing/status' : null,
    { method: 'GET' },
  );
  const wheel = useFetch<WheelStatusResp>(
    token ? '/activity/wap/wheel/status' : null,
    { method: 'GET' },
  );

  // -------------------------- derived ---------------------------------
  const checkinDays: CheckinDay[] = useMemo(() => {
    const data = signing.data;
    if (!data) return [];
    const cycleLen = data.config?.days ?? 7;
    const streakDay = data.cycle?.signingDayNum ?? 0;
    const nextToClaim = data.todaySigned ? streakDay : streakDay + 1;

    return Array.from({ length: cycleLen }).map((_, i) => {
      const dayNum = i + 1;
      const detail = data.details.find(d => d.dayNum === dayNum);
      const cents = detail?.normalAward ?? 0;
      const label = cents > 0 ? `₱${CENTS_TO_PHP(cents)}` : '—';
      let state: CheckinDay['state'] = 'future';
      if (dayNum < nextToClaim) state = 'claimed';
      else if (dayNum === nextToClaim && !data.todaySigned) state = 'today';
      else if (dayNum <= streakDay && data.todaySigned) state = 'claimed';
      return { dayNum, label, state };
    });
  }, [signing.data]);

  const canCheckin = !!signing.data && !signing.data.todaySigned;
  const streakDay = (signing.data?.cycle?.signingDayNum ?? 0) + (canCheckin ? 1 : 0);

  // Retention-polish PRD §10.2 — "Day X of Y" is the most important piece
  // of information on this page. Derive it once so the top summary, the
  // today-main-card, and the tomorrow-preview stay in sync. `currentDay`
  // is the one the user cares about *right now* (today's slot). If
  // they've already claimed today we still call it "Day N"; the
  // CheckinStrip already handles the claimed-state visual.
  const cycleLen = signing.data?.config?.days ?? 7;
  const currentDay = Math.max(1, Math.min(streakDay || 1, cycleLen));
  const todayDetail = signing.data?.details?.find(d => d.dayNum === currentDay);
  const tomorrowDay = currentDay + 1;
  const tomorrowDetail = tomorrowDay <= cycleLen
    ? signing.data?.details?.find(d => d.dayNum === tomorrowDay)
    : undefined;
  const todayAwardCents = todayDetail?.normalAward ?? 0;
  const tomorrowAwardCents = tomorrowDetail?.normalAward ?? 0;

  // PRD §12 — daily_rewards_view must carry current_day. Fire once per
  // mount (ref-guarded against StrictMode). Waits for the signing
  // response so `current_day` isn't always 1 from the default fallback.
  const viewFiredRef = useRef(false);
  useEffect(() => {
    if (viewFiredRef.current) return;
    if (!signing.data) return;
    viewFiredRef.current = true;
    track('daily_rewards_view', {
      current_day: currentDay,
      cycle_length: cycleLen,
      can_claim: canCheckin,
    });
  }, [signing.data, currentDay, cycleLen, canCheckin]);

  // PRD §12 — impression event for the tomorrow-preview block. Fires
  // once per mount when the block actually has data to render.
  const tomorrowFiredRef = useRef(false);
  useEffect(() => {
    if (tomorrowFiredRef.current) return;
    if (!tomorrowDetail) return;
    tomorrowFiredRef.current = true;
    track('daily_rewards_tomorrow_preview_view', {
      current_day: currentDay,
      tomorrow_day: tomorrowDay,
      tomorrow_award: tomorrowAwardCents,
    });
  }, [tomorrowDetail, currentDay, tomorrowDay, tomorrowAwardCents]);

  const segments: WheelSegment[] = useMemo(
    () => wheel.data?.segments ?? [],
    [wheel.data],
  );
  const canSpin = !!wheel.data && wheel.data.canSpin;

  // -------------------------- actions ---------------------------------
  const handleCheckin = useCallback(async () => {
    if (!canCheckin || checkinPending) return;
    // PRD §12 — user intent to claim, fired BEFORE the network call so
    // abandoned / failed claims still show up in the funnel.
    track('daily_rewards_click_claim', {
      current_day: currentDay,
      source: 'main_card',
    });
    setCheckinPending(true);
    try {
      const resp = await api.post<SigningSignResp>('/activity/wap/signing/claim', {});
      if (resp.code !== 0 && resp.code !== 200) {
        Toast.error(resp.message || t('daily.claimFailed'));
        return;
      }
      const cents = resp.data?.awardAmount ?? 0;
      const label = `₱${CENTS_TO_PHP(cents)}`;
      setLastReward(label);
      Toast.success(t('daily.won', { prize: label }));
      setConfettiTrigger(x => x + 1);
      // PRD §12 — claim success event. `reward_type` is normalised to
      // 'signing' here; the wheel path emits its own event in the wheel
      // handler so analytics can separate the two surfaces.
      track('daily_rewards_claim_success', {
        reward_type: 'signing',
        current_day: currentDay,
        amount_cents: cents,
      });
      if (cents > 0) {
        window.dispatchEvent(new CustomEvent('afun:balance', { detail: { delta: cents / 100 } }));
      }
      signing.refetch();
    } catch (err) {
      Toast.error((err as Error)?.message || t('daily.claimFailed'));
    } finally {
      setCheckinPending(false);
    }
  }, [canCheckin, checkinPending, signing, t]);

  const handleSpin = useCallback(async () => {
    if (!canSpin || spinPending) return;
    setSpinPending(true);
    try {
      const resp = await api.post<WheelSpinResp>('/activity/wap/wheel/spin', {});
      if (resp.code !== 0 && resp.code !== 200) {
        Toast.error(resp.message || t('daily.spinFailed'));
        return;
      }
      const data = resp.data;
      if (!data) {
        Toast.error(t('daily.spinFailed'));
        return;
      }
      setLastSpinPrize(data);
      setLandingIdx(data.segmentIdx);
      if (data.alreadySpun) {
        // Concurrent-tab race — show a friendly already-spun message.
        Toast.info(t('daily.alreadySpun'));
      }
    } catch (err) {
      Toast.error((err as Error)?.message || t('daily.spinFailed'));
    } finally {
      setSpinPending(false);
    }
  }, [canSpin, spinPending, t]);

  /** Settle callback from WheelWidget — fires after the spin animation. */
  const handleWheelSettle = useCallback(() => {
    const data = lastSpinPrize;
    if (!data) return;

    // Empty slot is the one state we do NOT confetti.
    const isCash = data.prizeType === 1 || data.prizeType === 2;
    const isEmpty = data.prizeType === 0;

    if (isCash) {
      const label = `₱${CENTS_TO_PHP(data.prizeAmount)}`;
      setLastReward(label);
      Toast.success(t('daily.won', { prize: label }));
      setConfettiTrigger(x => x + 1);
      window.dispatchEvent(new CustomEvent('afun:balance', { detail: { delta: data.prizeAmount / 100 } }));
    } else if (data.prizeType === 3) {
      Toast.success(t('daily.wonFreeSpins', { count: data.prizeAmount }));
      setConfettiTrigger(x => x + 1);
    } else if (data.prizeType === 4) {
      Toast.info(t('daily.luckySpinAgain'));
    } else if (isEmpty) {
      Toast.info(t('daily.emptySlot'));
    }
    wheel.refetch();
  }, [lastSpinPrize, t, wheel]);

  // -------------------------- render ----------------------------------
  if (!token) {
    return (
      <div className="daily-rewards">
        <EmptyState
          title={t('daily.loginRequired')}
          subtitle={t('daily.loginRequiredSub')}
          glyph="🎁"
          cta={{ label: t('common.login'), onClick: () => navigate('/login') }}
        />
      </div>
    );
  }

  const loading = signing.loading || wheel.loading;
  const loadError = signing.error && wheel.error;

  // Retention-polish PRD §10.2 — sub copy states the streak relation
  // in words, not just dots. If the user already claimed today, push
  // them toward tomorrow; if they haven't, tell them it's their chance.
  const summarySub = canCheckin
    ? 'Today\u2019s reward is waiting. Claim to keep your streak going.'
    : tomorrowDetail
      ? `Come back tomorrow for Day ${tomorrowDay}`
      : 'You\u2019ve completed this cycle. Keep playing for more.';

  // Today main card claim-button state per §10.3. "Reward claimed" when
  // already claimed today, "Claim today's reward" when ready, "Play to
  // unlock" as the deposit-or-play prerequisite fallback.
  const todayClaimLabel = canCheckin
    ? (todayAwardCents > 0
        ? `Claim ₱${CENTS_TO_PHP(todayAwardCents)}`
        : 'Claim today\u2019s reward')
    : 'Reward claimed today';

  return (
    <div className="daily-rewards">
      <header className="daily-rewards__header">
        <div className="daily-rewards__title">{t('daily.title')}</div>
        <div className="daily-rewards__subtitle">{t('daily.subtitle')}</div>
      </header>

      {/* Retention-polish PRD §10.2 — top summary.
          Rendered UNCONDITIONALLY so the testid and the page skeleton
          exist even when the upstream `/activity/wap/signing/status`
          returns 500 (BE entity mismatch on the wj02 tenant today).
          Without data we show a neutral "Daily rewards" label so the
          page never lies about a streak number we don't actually know. */}
      <section
        className="daily-rewards__summary"
        data-testid="daily-rewards-summary"
        data-current-day={signing.data ? currentDay : 0}
        data-cycle={signing.data ? cycleLen : 0}
        data-has-data={signing.data ? 'true' : 'false'}
        aria-label="Streak progress"
      >
        {signing.data ? (
          <>
            <div className="daily-rewards__summary-day">
              Day {currentDay} of {cycleLen}
            </div>
            <p className="daily-rewards__summary-sub">{summarySub}</p>
          </>
        ) : (
          <>
            <div className="daily-rewards__summary-day">Daily rewards</div>
            <p className="daily-rewards__summary-sub">
              {signing.loading
                ? 'Loading your streak\u2026'
                : 'Come back daily to grow your rewards.'}
            </p>
          </>
        )}
      </section>

      {/* Retention-polish PRD §10.3 — Today main card.
          Also unconditional so the testid is observable. When we have
          no data the CTA goes to a disabled "Rewards unavailable"
          state and the amount is a placeholder — never a false ₱0. */}
      <section
        className={`daily-rewards__today${canCheckin ? '' : ' daily-rewards__today--claimed'}`}
        data-testid="daily-rewards-today"
        data-has-data={signing.data ? 'true' : 'false'}
        aria-label="Today's reward"
      >
        <div className="daily-rewards__today-label">Today{'\u2019'}s reward</div>
        <div className="daily-rewards__today-amount">
          {signing.data && todayAwardCents > 0
            ? `₱${CENTS_TO_PHP(todayAwardCents)}`
            : '—'}
        </div>
        <button
          type="button"
          className="daily-rewards__today-cta"
          disabled={!signing.data || !canCheckin || checkinPending}
          onClick={handleCheckin}
        >
          {!signing.data
            ? (signing.loading ? 'Loading\u2026' : 'Rewards unavailable')
            : checkinPending
              ? 'Claiming\u2026'
              : todayClaimLabel}
        </button>
      </section>

      {loadError && (
        <EmptyState
          title={t('daily.loadFailed')}
          subtitle={(signing.error || wheel.error)?.message}
          glyph="⚠️"
          onRetry={() => { signing.refetch(); wheel.refetch(); }}
        />
      )}

      {/* Check-in section */}
      <section className="daily-rewards__card">
        <div className="daily-rewards__card-title">{t('daily.streakTitle')}</div>
        {loading && !signing.data ? (
          <div className="daily-rewards__skeleton" />
        ) : signing.data ? (
          <CheckinStrip
            days={checkinDays}
            cycleLength={signing.data.config?.days ?? 7}
            streakDay={streakDay}
            canClaim={canCheckin}
            pending={checkinPending}
            onClaim={handleCheckin}
          />
        ) : (
          <EmptyState compact title={t('daily.streakUnavailable')} glyph="📅" />
        )}
      </section>

      {/* Wheel section */}
      <section className="daily-rewards__card">
        <div className="daily-rewards__card-title">{t('daily.spinWheel')}</div>
        {loading && !wheel.data ? (
          <div className="daily-rewards__skeleton" />
        ) : segments.length > 0 ? (
          <WheelWidget
            segments={segments}
            landingIdx={landingIdx}
            onSpin={handleSpin}
            onSettle={handleWheelSettle}
            disabled={!canSpin || spinPending}
            reducedMotion={reducedMotion}
            hint={
              !canSpin && wheel.data?.lastSegmentIdx != null
                ? t('daily.spinNext')
                : canSpin
                  ? t('daily.spinHint')
                  : t('daily.alreadySpun')
            }
            buttonLabel={t('daily.spinCta')}
          />
        ) : (
          <EmptyState compact title={t('daily.wheelUnavailable')} glyph="🎡" />
        )}
        {lastReward && (
          <div className="daily-rewards__reward-flash" role="status">
            {t('daily.justWon', { prize: lastReward })}
          </div>
        )}

        {/* V11 P2 Step 2 — today's spin record.
            Per the execution plan §Step 2, the wheel main-link must
            satisfy "记录可见" (the user can see the record of their
            play). Today's result is already returned embedded in
            /activity/wap/wheel/status as last_*; we surface it in a
            persistent card so the Toast is no longer the only time the
            user sees what they won. The card hides itself while the
            user can still spin (there's no "today's result" yet). */}
        {!canSpin && wheel.data?.lastSpunAt != null && (
          <div className="daily-rewards__last-spin" data-testid="daily-rewards-last-spin">
            <div className="daily-rewards__last-spin-label">Today&rsquo;s spin</div>
            <div className="daily-rewards__last-spin-prize">
              {(() => {
                const t = wheel.data!.lastPrizeType ?? 0;
                const a = wheel.data!.lastPrizeAmount ?? 0;
                if (t === 1 || t === 2) return `₱${CENTS_TO_PHP(a)}`;
                if (t === 3) return `${a} free spin${a === 1 ? '' : 's'}`;
                if (t === 4) return 'Spin again — used';
                return 'No reward this round';
              })()}
            </div>
            <div className="daily-rewards__last-spin-time">
              {(() => {
                const ts = wheel.data!.lastSpunAt!;
                try {
                  return `Spun at ${new Date(ts).toLocaleString('en-PH', {
                    hour: 'numeric',
                    minute: '2-digit',
                  })}`;
                } catch {
                  return 'Spun earlier today';
                }
              })()}
              {wheel.data?.nextSpinAt ? (() => {
                try {
                  const next = new Date(wheel.data.nextSpinAt);
                  return ` · Next spin ${next.toLocaleString('en-PH', {
                    month: 'short',
                    day: 'numeric',
                    hour: 'numeric',
                    minute: '2-digit',
                  })}`;
                } catch {
                  return '';
                }
              })() : ''}
            </div>
          </div>
        )}
      </section>

      {/* Retention-polish PRD §10.5 — tomorrow preview. "Most important
          new addition" per spec; makes the D1 retention promise literal
          instead of implicit. Only renders when we actually have a
          tomorrow in the cycle (last day of cycle → no preview). */}
      {tomorrowDetail && (
        <section
          className="daily-rewards__tomorrow"
          data-testid="daily-rewards-tomorrow"
          data-tomorrow-day={tomorrowDay}
          aria-label="Tomorrow's reward preview"
        >
          <div className="daily-rewards__tomorrow-label">Come back tomorrow for</div>
          <div className="daily-rewards__tomorrow-body">
            <span className="daily-rewards__tomorrow-day">Day {tomorrowDay}</span>
            <span className="daily-rewards__tomorrow-amount">
              {tomorrowAwardCents > 0
                ? `₱${CENTS_TO_PHP(tomorrowAwardCents)}`
                : 'Reward'}
            </span>
          </div>
          {tomorrowAwardCents > todayAwardCents && todayAwardCents > 0 && (
            <div className="daily-rewards__tomorrow-hint">
              Tomorrow's reward is bigger than today's.
            </div>
          )}
        </section>
      )}

      {/* V11 P1 Step 5 — shared FAQ section, same look-and-feel as
          `/promo/*`. Copy is DailyRewards-specific (sign-in cadence,
          wheel rules) but the component itself is the skeleton's
          PromoRules, so it inherits radius/spacing/divider tokens. */}
      <section className="daily-rewards__card">
        <PromoRules
          title="How it works"
          rules={[
            {
              q: 'How do I earn my daily sign-in reward?',
              a: 'Open Daily Rewards once per calendar day and tap the Claim button. Each claim advances your streak; miss a day and the streak resets to Day 1.',
            },
            {
              q: 'Why is the wheel sometimes locked?',
              a: 'You can spin the wheel once per day. Come back after 00:00 PHT for your next free spin, or claim another reward today to unlock an extra spin during active campaigns.',
            },
            {
              q: 'Where do my rewards go?',
              a: 'Cash rewards are credited to your main wallet instantly. Free-spin rewards unlock inside the corresponding game; check the game lobby to use them.',
            },
          ]}
        />
      </section>

      {/* V11 P1 Step 5 — shared FooterLinks. Replaces the bespoke
          "Play now / Back to home" button row so the continuation
          pattern matches /promo/* exactly. Analytics still fire via
          the wrapper below. */}
      <section
        className="daily-rewards__footer"
        data-testid="daily-rewards-footer"
        onClickCapture={(e) => {
          // Piggy-back on the shared component to retain the
          // daily_rewards_click_play event that existed before this
          // refactor. We inspect the click target's label; if it's a
          // casino-bound link we track it.
          const el = e.target as HTMLElement | null;
          const label = (el?.textContent ?? '').trim().toLowerCase();
          if (label === 'play now') {
            track('daily_rewards_click_play', { current_day: currentDay });
          }
        }}
      >
        <PromoFooterLinks
          links={[
            { label: 'Play now', to: '/casino' },
            { label: 'Back to home', to: '/' },
          ]}
        />
      </section>

      <Confetti trigger={confettiTrigger} count={48} />
    </div>
  );
}
