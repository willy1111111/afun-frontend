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
 * Composition:
 *   1. Summary card — title + prize pool + countdown + my rank chip.
 *   2. Opt-in CTA when I'm not yet in the leaderboard.
 *   3. Top-50 leaderboard, my row sticky-highlighted in gold if present.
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

  const showOptInCta = isLoggedIn && myRank && !myRank.optedIn;

  return (
    <div className="tournaments tournament-detail">
      <button
        type="button"
        className="tournament-detail__back"
        onClick={() => navigate('/tournaments')}
      >
        ← {t('tournament.backToList')}
      </button>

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
            <span className="tournaments__hero-countdown-label">{t('tournament.ends')}</span>
            <CountdownTimer endAt={detail.endAt} />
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

      {/* 2. Opt-in CTA */}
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

      {/* 3. Leaderboard */}
      <section className="tournaments__section">
        <div className="tournament-detail__board-head">
          <h2 className="tournaments__section-title">{t('tournament.leaderboard')}</h2>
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
                prizeCents={e.prizeCents}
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
