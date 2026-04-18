import React from 'react';
import './TournamentCard.scss';
import CountdownTimer from '../CountdownTimer';
import { formatPesos, isUpcoming, type TournamentSummary } from '../../pages/Tournaments/tournaments.data';

export interface TournamentCardProps {
  tournament: TournamentSummary;
  /** "Enter" | "View" button label — parent chooses based on context. */
  ctaLabel: string;
  onClick: () => void;
  /** Optional override for the card's mode: active vs upcoming styling. */
  variant?: 'active' | 'upcoming';
}

/**
 * Medium tournament card for listing views. Larger hero card on the
 * Tournaments page is composed inline there — this one is the reusable
 * "below the hero" tile.
 */
export const TournamentCard: React.FC<TournamentCardProps> = ({
  tournament,
  ctaLabel,
  onClick,
  variant,
}) => {
  const upcoming = variant === 'upcoming' || isUpcoming(tournament);
  const className = ['tournament-card', upcoming && 'tournament-card--upcoming']
    .filter(Boolean)
    .join(' ');

  return (
    <button type="button" className={className} onClick={onClick}>
      <div className="tournament-card__logo" aria-hidden>
        {tournament.logo ? (
          <img
            src={tournament.logo}
            alt=""
            onError={e => {
              (e.currentTarget as HTMLImageElement).style.display = 'none';
            }}
          />
        ) : (
          <span className="tournament-card__logo-glyph">🏆</span>
        )}
      </div>
      <div className="tournament-card__body">
        <div className="tournament-card__name">{tournament.name}</div>
        {tournament.subtitle ? (
          <div className="tournament-card__subtitle">{tournament.subtitle}</div>
        ) : null}
        <div className="tournament-card__meta">
          <span className="tournament-card__pool">{formatPesos(tournament.prizePoolCents)}</span>
          <span aria-hidden>·</span>
          <CountdownTimer
            endAt={upcoming ? tournament.startAt : tournament.endAt}
            className="tournament-card__timer"
          />
        </div>
      </div>
      <span className="tournament-card__cta" aria-hidden>
        {ctaLabel} <span className="tournament-card__cta-arrow">→</span>
      </span>
    </button>
  );
};

export default TournamentCard;
