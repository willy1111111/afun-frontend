import React from 'react';
import './LeaderboardRow.scss';
import { formatPesos, maskAccount } from '../../pages/Tournaments/tournaments.data';

export interface LeaderboardRowProps {
  rank: number;
  account?: string | null;
  /** Metric value in cents (wager / win, depending on tournament). */
  scoreCents: number;
  /** Prize for this rank in cents, if any. */
  prizeCents?: number | null;
  /** Highlight as the current user's row. */
  isMe?: boolean;
  /** Render the score with a custom label, e.g. "Wagered". */
  scoreLabel?: string;
}

/**
 * One leaderboard row. Top-3 get gold / silver / bronze chevrons; the rest
 * get a muted numeric chip. The `isMe` prop sticky-highlights the caller's
 * row on the leaderboard page.
 */
export const LeaderboardRow: React.FC<LeaderboardRowProps> = ({
  rank,
  account,
  scoreCents,
  prizeCents,
  isMe,
  scoreLabel,
}) => {
  const tone = rank === 1 ? 'gold' : rank === 2 ? 'silver' : rank === 3 ? 'bronze' : 'muted';
  const className = ['leaderboard-row', `leaderboard-row--${tone}`, isMe && 'leaderboard-row--me']
    .filter(Boolean)
    .join(' ');

  return (
    <div className={className} role="row">
      <div className="leaderboard-row__rank" role="cell" aria-label={`Rank ${rank}`}>
        {rank <= 3 ? (
          <span className="leaderboard-row__medal" aria-hidden>
            {rank === 1 ? '🥇' : rank === 2 ? '🥈' : '🥉'}
          </span>
        ) : (
          <span className="leaderboard-row__chip">#{rank}</span>
        )}
      </div>
      <div className="leaderboard-row__account" role="cell">
        <span className="leaderboard-row__name">{maskAccount(account)}</span>
        {isMe ? <span className="leaderboard-row__you">You</span> : null}
      </div>
      <div className="leaderboard-row__score" role="cell">
        {scoreLabel ? <span className="leaderboard-row__score-label">{scoreLabel}</span> : null}
        <span className="leaderboard-row__score-value">{formatPesos(scoreCents)}</span>
      </div>
      <div className="leaderboard-row__prize" role="cell">
        {prizeCents && prizeCents > 0 ? (
          <span className="leaderboard-row__prize-value">{formatPesos(prizeCents)}</span>
        ) : (
          <span className="leaderboard-row__prize-empty" aria-hidden>
            —
          </span>
        )}
      </div>
    </div>
  );
};

export default LeaderboardRow;
