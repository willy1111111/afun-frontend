import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

import { useFetch } from '../../hooks/useFetch';
import CountdownTimer from '../../components/CountdownTimer';
import TournamentCard from '../../components/TournamentCard';
import EmptyState from '../../components/EmptyState';

import { formatPesos, isActive, mapSummary, type TournamentSummary } from './tournaments.data';
import './Tournaments.scss';

/**
 * Tournaments landing (`/tournaments`).
 *
 *   1. Hero — active tournament with countdown + top-3 podium preview.
 *   2. Upcoming section — ≤3 cards.
 *   3. Past results — deferred (no endpoint yet; copy marks it coming-soon).
 */
export default function Tournaments() {
  const navigate = useNavigate();
  const { t } = useTranslation();

  const listRaw = useFetch<any>('/activity/wap/tournament/list', { method: 'GET' });
  const list = useMemo<TournamentSummary[]>(() => {
    const raw = Array.isArray(listRaw.data) ? listRaw.data : [];
    return raw.map(mapSummary);
  }, [listRaw.data]);

  const { active, upcoming } = useMemo(() => {
    const now = Date.now();
    const actives = list.filter(tt => isActive(tt, now));
    const ups = list.filter(tt => tt.startAt > now);
    // Hero takes the soonest-ending active (most urgent); fallback to first upcoming.
    actives.sort((a, b) => a.endAt - b.endAt);
    ups.sort((a, b) => a.startAt - b.startAt);
    return { active: actives[0] ?? null, upcoming: ups.slice(0, 3) };
  }, [list]);

  const goDetail = (id: number) => navigate(`/tournaments/${id}`);

  return (
    <div className="tournaments">
      <header className="tournaments__header">
        <h1 className="tournaments__title">{t('tournament.pageTitle')}</h1>
        <p className="tournaments__subtitle">{t('tournament.pageSubtitle')}</p>
      </header>

      {/* 1. Hero */}
      {listRaw.loading ? (
        <section className="tournaments__hero-skeleton" aria-busy="true" />
      ) : active ? (
        <TournamentHero tournament={active} onEnter={() => goDetail(active.id)} />
      ) : (
        <section className="tournaments__empty">
          <EmptyState
            title={t('tournament.noActive')}
            subtitle={t('tournament.checkBackSoon')}
            glyph="🏆"
          />
        </section>
      )}

      {/* 2. Upcoming */}
      {upcoming.length > 0 && (
        <section className="tournaments__section">
          <h2 className="tournaments__section-title">{t('tournament.upcoming')}</h2>
          <div className="tournaments__list">
            {upcoming.map(tt => (
              <TournamentCard
                key={tt.id}
                tournament={tt}
                ctaLabel={t('tournament.view')}
                variant="upcoming"
                onClick={() => goDetail(tt.id)}
              />
            ))}
          </div>
        </section>
      )}

      {/* 3. My past results — placeholder. No dedicated endpoint; live
          integration would fetch `/activity/wap/tournament/history`. */}
      <section className="tournaments__section tournaments__section--muted">
        <h2 className="tournaments__section-title">{t('tournament.myPastResults')}</h2>
        <EmptyState
          compact
          title={t('tournament.noHistory')}
          subtitle={t('tournament.noHistorySub')}
          glyph="📜"
        />
      </section>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Hero — composed inline so it can use the full-width layout and share
// leaderboard-preview state without prop-drilling.
// ---------------------------------------------------------------------------

interface HeroProps {
  tournament: TournamentSummary;
  onEnter: () => void;
}

function TournamentHero({ tournament, onEnter }: HeroProps) {
  const { t } = useTranslation();
  // Prefetch top-3 for the podium preview. Falls back to placeholders if the
  // detail call fails — the hero still works without a leaderboard.
  const detail = useFetch<any>(`/activity/wap/tournament/${tournament.id}`, { method: 'GET' });
  const top3 = useMemo(() => {
    const board: any[] = Array.isArray(detail.data?.leaderboard) ? detail.data.leaderboard : [];
    return board.slice(0, 3).map((e: any) => ({
      rank: Number(e?.rank ?? 0),
      account: String(e?.account ?? ''),
      prizeCents: Number(e?.prize_cents ?? e?.prizeCents ?? 0),
    }));
  }, [detail.data]);

  const ratios: number[] = Array.isArray(tournament.payoutRatios) ? tournament.payoutRatios : [];
  const prizeFor = (rank: number) =>
    ratios[rank - 1] ? Math.round(tournament.prizePoolCents * ratios[rank - 1]) : 0;

  return (
    <section className="tournaments__hero">
      <div className="tournaments__hero-top">
        <div>
          <div className="tournaments__hero-name">{tournament.name}</div>
          {tournament.subtitle ? (
            <div className="tournaments__hero-subtitle">{tournament.subtitle}</div>
          ) : null}
        </div>
        <div className="tournaments__hero-countdown">
          <span className="tournaments__hero-countdown-label">{t('tournament.ends')}</span>
          <CountdownTimer endAt={tournament.endAt} />
        </div>
      </div>

      <div className="tournaments__hero-pool">
        <span className="tournaments__hero-pool-label">{t('tournament.prizePool')}</span>
        <span className="tournaments__hero-pool-value">
          {formatPesos(tournament.prizePoolCents)}
        </span>
      </div>

      {/* Podium — top-3. If the leaderboard hasn't loaded yet, we still show
          the prize-for-rank amounts so the card doesn't collapse. */}
      <div className="tournaments__podium" role="list">
        {[1, 2, 3].map(rank => {
          const entry = top3.find(e => e.rank === rank);
          const tone = rank === 1 ? 'gold' : rank === 2 ? 'silver' : 'bronze';
          return (
            <div
              key={rank}
              className={`tournaments__podium-slot tournaments__podium-slot--${tone}`}
              role="listitem"
            >
              <div className="tournaments__podium-medal" aria-hidden>
                {rank === 1 ? '🥇' : rank === 2 ? '🥈' : '🥉'}
              </div>
              <div className="tournaments__podium-account">
                {entry?.account ? entry.account : '—'}
              </div>
              <div className="tournaments__podium-prize">
                {formatPesos(prizeFor(rank))}
              </div>
            </div>
          );
        })}
      </div>

      <div className="tournaments__hero-ctas">
        <button type="button" className="tournaments__cta tournaments__cta--primary" onClick={onEnter}>
          {t('tournament.enterCta')}
        </button>
        <button type="button" className="tournaments__cta tournaments__cta--ghost" onClick={onEnter}>
          {t('tournament.viewLeaderboard')}
        </button>
      </div>
    </section>
  );
}
