import React, { useCallback, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

import { useFetch } from '../../hooks/useFetch';
import api from '../../apis/services';
import CountdownTimer from '../../components/CountdownTimer';
import LeaderboardRow from '../../components/LeaderboardRow';
import EmptyState from '../../components/EmptyState';

import {
  formatPesos,
  mapDetail,
  mapMyRank,
  type TournamentDetail,
  type MyRank,
} from './tournaments.data';

import './Tournaments.scss';
import './TournamentDetail.scss';

/**
 * Tournament leaderboard page (`/tournaments/:id`).
 *
 * V11 P1 Step 3 backfill — previously rendered summary + opt-in CTA +
 * leaderboard only. Now adds the three pieces the execution plan calls
 * out: full prize breakdown (all paying ranks, not just top-3 podium),
 * ended-state handling (ban opt-in, swap banner, surface a claim CTA),
 * and a rules panel summarising the qualifying metric & filters.
 *
 * Composition (in render order):
 *   0. Ended banner              ← Step 3 new
 *   1. Summary card — title + prize pool + countdown + my rank chip
 *   2. Rules panel               ← Step 3 new
 *   3. Prize breakdown table     ← Step 3 new
 *   4. Active-tournament opt-in CTA  (hidden when ended)
 *   5. Ended-tournament claim CTA    ← Step 3 new (hidden until ended)
 *   6. Top-50 leaderboard, my row highlighted
 */
export default function TournamentDetailPage() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { id: rawId } = useParams<{ id: string }>();
  const id = Number(rawId);
  const isLoggedIn = typeof window !== 'undefined' && !!window.localStorage.getItem('afun_token');

  const detailRaw = useFetch<any>(id ? `/activity/wap/tournament/${id}` : null, { method: 'GET' });
  const detail = useMemo<TournamentDetail | null>(
    () => (detailRaw.data ? mapDetail(detailRaw.data) : null),
    [detailRaw.data],
  );

  // my-rank requires auth; skip entirely when not logged in.
  const myRankRaw = useFetch<any>(
    id && isLoggedIn ? `/activity/wap/tournament/${id}/my-rank` : null,
    { method: 'GET' },
  );
  const myRank = useMemo<MyRank | null>(
    () => (myRankRaw.data ? mapMyRank(myRankRaw.data) : null),
    [myRankRaw.data],
  );

  const [optingIn, setOptingIn] = useState(false);
  const [optError, setOptError] = useState<string | null>(null);
  const [claiming, setClaiming] = useState(false);
  const [claimState, setClaimState] = useState<'idle' | 'pending' | 'processed'>('idle');
  const [claimMessage, setClaimMessage] = useState<string | null>(null);

  const handleOptIn = useCallback(async () => {
    if (!id) return;
    if (!isLoggedIn) {
      navigate('/login');
      return;
    }
    setOptingIn(true);
    setOptError(null);
    try {
      const r = await api.post(`/activity/wap/tournament/${id}/opt-in`, {});
      if (r?.code && r.code !== 0 && r.code !== 200) {
        setOptError(r.message || t('tournament.optInFailed'));
      } else {
        // Refetch rank + detail so the new row shows up + my highlight appears.
        myRankRaw.refetch();
        detailRaw.refetch();
      }
    } catch (e) {
      setOptError(e instanceof Error ? e.message : String(e));
    } finally {
      setOptingIn(false);
    }
  }, [id, isLoggedIn, navigate, t, myRankRaw, detailRaw]);

  /**
   * Ended-tournament claim flow. BE `receiveReward/{id}` currently returns
   * `R::ok(None)` from a stub handler (`routes_wap_ext2::g_path_get`).
   * Once the real handler lands we treat non-null data as success; until
   * then, a null/empty data payload is surfaced as "Reward is being
   * processed" so we never fake a successful claim.
   */
  const handleClaim = useCallback(async () => {
    if (!id) return;
    if (!isLoggedIn) {
      navigate('/login');
      return;
    }
    setClaiming(true);
    setClaimMessage(null);
    try {
      const r: any = await api.get(`/activity/wap/tournament/receiveReward/${id}`);
      if (r?.code && r.code !== 0 && r.code !== 200) {
        setClaimMessage(r.message || 'Claim failed. Please try again later.');
        return;
      }
      if (r?.data == null) {
        // Stub response — BE handler pending real implementation.
        setClaimState('processed');
        setClaimMessage(
          'Your reward is being processed. We will credit your wallet as soon as payout is finalised.',
        );
      } else {
        setClaimState('processed');
        const amountCents =
          typeof r.data?.prize_cents === 'number'
            ? r.data.prize_cents
            : typeof r.data?.amount === 'number'
              ? r.data.amount
              : null;
        setClaimMessage(
          amountCents != null
            ? `Claimed ${formatPesos(amountCents)} — credited to your main wallet.`
            : 'Reward claimed.',
        );
        myRankRaw.refetch();
      }
    } catch (e) {
      setClaimMessage(e instanceof Error ? e.message : String(e));
    } finally {
      setClaiming(false);
    }
  }, [id, isLoggedIn, navigate, myRankRaw]);

  if (!id || Number.isNaN(id)) {
    return (
      <div className="tournaments">
        <EmptyState title={t('tournament.notFound')} glyph="🏆" />
      </div>
    );
  }

  if (detailRaw.loading && !detail) {
    return (
      <div className="tournaments">
        <div className="tournaments__hero-skeleton" aria-busy="true" />
      </div>
    );
  }

  if (!detail) {
    return (
      <div className="tournaments">
        <EmptyState
          title={t('tournament.notFound')}
          subtitle={detailRaw.error?.message ?? t('tournament.checkBackSoon')}
          glyph="🏆"
        />
      </div>
    );
  }

  // ── Derived state ──────────────────────────────────────────────────

  const now = Date.now();
  const isEnded = detail.endAt > 0 && detail.endAt <= now;
  const isPending = detail.startAt > now;

  const payoutRatios = Array.isArray(detail.payoutRatios) ? detail.payoutRatios : [];
  /** Prize amount (cents) for a given 1-indexed rank — falls back to 0. */
  const prizeForRank = (rank: number): number => {
    const ratio = payoutRatios[rank - 1];
    return ratio ? Math.round(detail.prizePoolCents * ratio) : 0;
  };

  const payingRanks = payoutRatios
    .map((ratio, i) => ({ rank: i + 1, prizeCents: Math.round(detail.prizePoolCents * ratio) }))
    .filter((r) => r.prizeCents > 0);

  /**
   * Show the opt-in CTA only while the tournament is running and the
   * user has not already opted in. Hide completely once ended.
   */
  const showOptInCta = !isEnded && isLoggedIn && myRank && !myRank.optedIn;

  /**
   * Show the claim CTA only for ended tournaments where the user earned
   * a prize (prize_cents > 0). Logged-out users see a sign-in nudge.
   * Users who opted in but didn't place get a neutral "better luck next
   * time" message instead of a dangling button.
   */
  const userOptedIn = !!myRank?.optedIn;
  const userPrizeCents = myRank?.prizeCents ?? 0;
  const showClaimCta = isEnded && isLoggedIn && userOptedIn && userPrizeCents > 0;
  const showNoPrizeNote = isEnded && isLoggedIn && userOptedIn && userPrizeCents === 0;

  // Qualifying-bet metric → human string.
  const metricLabel = (() => {
    switch (detail.metric) {
      case 'total_wager':    return 'Total wager on qualifying games';
      case 'net_profit':     return 'Net profit on qualifying games';
      case 'total_win':      return 'Total winnings on qualifying games';
      default:               return detail.metric || '—';
    }
  })();

  return (
    <div className="tournaments tournament-detail">
      <button
        type="button"
        className="tournament-detail__back"
        onClick={() => navigate('/tournaments')}
      >
        ← {t('tournament.backToList')}
      </button>

      {/* 0. Ended banner — top-of-page advisory so the user never wonders
          why the opt-in button is missing or why the leaderboard is
          frozen. */}
      {isEnded && (
        <div className="tournament-detail__ended-banner" role="status">
          🏁 This tournament ended {new Date(detail.endAt).toLocaleString('en-PH', {
            month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
          })}. Final standings below.
        </div>
      )}

      {/* 1. Summary card */}
      <section className="tournaments__hero">
        <div className="tournaments__hero-top">
          <div>
            <div className="tournaments__hero-name">{detail.name}</div>
            {detail.subtitle ? (
              <div className="tournaments__hero-subtitle">{detail.subtitle}</div>
            ) : null}
          </div>
          <div className="tournaments__hero-countdown">
            <span className="tournaments__hero-countdown-label">
              {isEnded ? 'Ended' : isPending ? 'Starts in' : t('tournament.ends')}
            </span>
            {isEnded ? (
              <span className="tournament-detail__ended-chip">Finished</span>
            ) : (
              <CountdownTimer endAt={isPending ? detail.startAt : detail.endAt} />
            )}
          </div>
        </div>
        <div className="tournaments__hero-pool">
          <span className="tournaments__hero-pool-label">{t('tournament.prizePool')}</span>
          <span className="tournaments__hero-pool-value">
            {formatPesos(detail.prizePoolCents)}
          </span>
        </div>

        {/* My-rank chip. Visible once logged-in AND rank service has replied;
            renders either the rank line or the opt-in nudge. */}
        {isLoggedIn && myRank && myRank.optedIn && myRank.rank ? (
          <div className="tournament-detail__me">
            <span className="tournament-detail__me-label">{t('tournament.myRank')}</span>
            <span className="tournament-detail__me-rank">#{myRank.rank}</span>
            <span aria-hidden>·</span>
            <span className="tournament-detail__me-score">
              {formatPesos(myRank.scoreCents)}
            </span>
            {myRank.prizeCents && myRank.prizeCents > 0 ? (
              <>
                <span aria-hidden>·</span>
                <span className="tournament-detail__me-prize">
                  {formatPesos(myRank.prizeCents)}
                </span>
              </>
            ) : null}
          </div>
        ) : null}
      </section>

      {/* 2. Rules panel — surfaces qualifying metric and game filters so
          the user knows which bets actually count toward ranking. */}
      <section className="tournaments__section tournament-detail__rules">
        <h2 className="tournaments__section-title">Rules</h2>
        <dl className="tournament-detail__rules-grid">
          <dt>Qualifying metric</dt>
          <dd>{metricLabel}</dd>
          {detail.typeFilter ? (
            <>
              <dt>Eligible game category</dt>
              <dd>{String(detail.typeFilter).toUpperCase()}</dd>
            </>
          ) : null}
          {detail.vendorFilter ? (
            <>
              <dt>Eligible vendor</dt>
              <dd>{String(detail.vendorFilter).toUpperCase()}</dd>
            </>
          ) : null}
          <dt>Paying positions</dt>
          <dd>{payingRanks.length > 0 ? `Top ${payingRanks.length}` : 'Announced at settlement'}</dd>
        </dl>
      </section>

      {/* 3. Prize breakdown — one row per paying rank. Derived from
          payout_ratios × prize_pool_cents so numbers always agree with
          the leaderboard's own prize column. */}
      {payingRanks.length > 0 && (
        <section className="tournaments__section tournament-detail__prizes">
          <h2 className="tournaments__section-title">Prize breakdown</h2>
          <div className="tournament-detail__prize-grid">
            {payingRanks.map(({ rank, prizeCents }) => {
              const medal = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : null;
              return (
                <div
                  key={rank}
                  className={`tournament-detail__prize-row${rank <= 3 ? ' tournament-detail__prize-row--top' : ''}`}
                >
                  <span className="tournament-detail__prize-rank">
                    {medal ? <span aria-hidden>{medal}</span> : null}
                    <span>#{rank}</span>
                  </span>
                  <span className="tournament-detail__prize-amount">
                    {formatPesos(prizeCents)}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 4. Opt-in CTA — only while still running */}
      {showOptInCta ? (
        <section className="tournament-detail__optin">
          <p className="tournament-detail__optin-copy">{t('tournament.optInCopy')}</p>
          <button
            type="button"
            className="tournaments__cta tournaments__cta--primary"
            onClick={handleOptIn}
            disabled={optingIn}
          >
            {optingIn ? t('common.loading') : t('tournament.enterCta')}
          </button>
          {optError ? <div className="tournament-detail__error">{optError}</div> : null}
        </section>
      ) : null}

      {/* 5. Claim CTA — only for ended tournaments with a winning entry */}
      {showClaimCta ? (
        <section className="tournament-detail__optin tournament-detail__claim">
          <p className="tournament-detail__optin-copy">
            Congratulations — you placed #{myRank?.rank} and earned{' '}
            <strong>{formatPesos(userPrizeCents)}</strong>.
          </p>
          <button
            type="button"
            className="tournaments__cta tournaments__cta--primary"
            onClick={handleClaim}
            disabled={claiming || claimState === 'processed'}
          >
            {claiming
              ? 'Claiming…'
              : claimState === 'processed'
                ? 'Reward processed'
                : 'Claim reward'}
          </button>
          {claimMessage ? (
            <div
              className={
                claimState === 'processed'
                  ? 'tournament-detail__claim-ok'
                  : 'tournament-detail__error'
              }
              role="status"
            >
              {claimMessage}
            </div>
          ) : null}
        </section>
      ) : null}

      {/* No-prize advisory for ended tournaments where the user opted
          in but didn't place. Keeps the page honest instead of showing
          a dangling claim button. */}
      {showNoPrizeNote ? (
        <section className="tournament-detail__optin tournament-detail__noprize">
          <p className="tournament-detail__optin-copy">
            This tournament has ended. You didn't place in the paying ranks this time — better luck next race!
          </p>
        </section>
      ) : null}

      {/* 6. Leaderboard */}
      <section className="tournaments__section">
        <div className="tournament-detail__board-head">
          <h2 className="tournaments__section-title">
            {isEnded ? 'Final standings' : t('tournament.leaderboard')}
          </h2>
          <span className="tournament-detail__entries">
            {t('tournament.entriesCount', { count: detail.entriesCount })}
          </span>
        </div>

        {detail.leaderboard.length === 0 ? (
          <EmptyState
            compact
            title={t('tournament.emptyBoard')}
            subtitle={t('tournament.emptyBoardSub')}
            glyph="🏁"
          />
        ) : (
          <div className="tournament-detail__board" role="table">
            {detail.leaderboard.map(e => (
              <LeaderboardRow
                key={`${e.rank}-${e.customerId}`}
                rank={e.rank}
                account={e.account}
                scoreCents={e.scoreCents}
                prizeCents={e.prizeCents ?? prizeForRank(e.rank)}
                isMe={!!myRank?.rank && myRank.rank === e.rank && myRank.optedIn}
                scoreLabel={t('tournament.score')}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
