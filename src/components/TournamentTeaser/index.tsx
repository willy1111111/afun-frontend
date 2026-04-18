import React from 'react';
import { useTranslation } from 'react-i18next';
import './TournamentTeaser.scss';
import CountdownTimer from '../CountdownTimer';
import { formatPesos, type TournamentSummary } from '../../pages/Tournaments/tournaments.data';

export interface TournamentTeaserProps {
  tournament: TournamentSummary | null;
  onClick: () => void;
  /** Force-hide (e.g. when API not ready). */
  hidden?: boolean;
}

/**
 * Home-page teaser for the current active tournament. Hidden when no
 * tournament is available — per the spec we never render a placeholder.
 */
export const TournamentTeaser: React.FC<TournamentTeaserProps> = ({
  tournament,
  onClick,
  hidden,
}) => {
  const { t } = useTranslation();
  if (hidden || !tournament) return null;

  return (
    <button
      type="button"
      className="tournament-teaser"
      onClick={onClick}
      aria-label={`${tournament.name} — ${t('tournament.enterCta')}`}
    >
      <div className="tournament-teaser__badge" aria-hidden>🏆</div>
      <div className="tournament-teaser__body">
        <div className="tournament-teaser__row">
          <span className="tournament-teaser__name">{tournament.name}</span>
          <span className="tournament-teaser__cta">
            {t('tournament.join')} <span aria-hidden>→</span>
          </span>
        </div>
        <div className="tournament-teaser__meta">
          <span className="tournament-teaser__pool">
            {formatPesos(tournament.prizePoolCents)}
          </span>
          <span className="tournament-teaser__dot" aria-hidden>·</span>
          <span className="tournament-teaser__ends">
            <span className="tournament-teaser__ends-label">{t('tournament.ends')}</span>{' '}
            <CountdownTimer endAt={tournament.endAt} className="tournament-teaser__timer" />
          </span>
        </div>
      </div>
    </button>
  );
};

export default TournamentTeaser;
