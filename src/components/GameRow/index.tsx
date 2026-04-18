import React from 'react';
import GameTile from '../GameTile';
import type { GameVo } from '../GameTile/types';
import './GameRow.scss';

export interface GameRowProps {
  /** Row heading shown above the rail. */
  title: string;
  /** Optional short glyph next to the title ("🔥", "❤️"). */
  icon?: string;
  games: GameVo[];
  onLaunch: (g: GameVo) => void;
  onPreview?: (g: GameVo) => void;
  /** When set, renders a "See all" CTA that invokes this callback. */
  onSeeAll?: () => void;
  /** Propagates heart-toggle so parent can update its optimistic list. */
  onFavoriteChange?: (game: GameVo, next: boolean) => void;
}

/**
 * Horizontal-scroll rail of game tiles (BC.Game's "Recently played" + "My
 * favorites" pattern). Each tile is a fixed-width slot so the scroll
 * snaps predictably on both touch (snap-center) and mouse-wheel on desktop.
 *
 * Separate from `GameGrid` on purpose — the grid is a 3-col mobile stack
 * that doesn't scroll; these two rows _must_ scroll so the section stays a
 * single line regardless of how many favorites the user has.
 */
export const GameRow: React.FC<GameRowProps> = ({
  title,
  icon,
  games,
  onLaunch,
  onPreview,
  onSeeAll,
  onFavoriteChange,
}) => {
  if (!games.length) return null;
  return (
    <section className="game-row" aria-label={title}>
      <header className="game-row__header">
        <h2 className="game-row__title">
          {icon && <span className="game-row__icon" aria-hidden>{icon}</span>}
          {title}
          <span className="game-row__count" aria-hidden>{games.length}</span>
        </h2>
        {onSeeAll && (
          <button type="button" className="game-row__seeall" onClick={onSeeAll}>
            See all <span aria-hidden>→</span>
          </button>
        )}
      </header>
      <div className="game-row__scroller" role="list">
        {games.map((g) => (
          <div key={g.id} className="game-row__slot" role="listitem">
            <GameTile
              game={g}
              onLaunch={onLaunch}
              onPreview={onPreview}
              onFavoriteChange={onFavoriteChange}
            />
          </div>
        ))}
      </div>
    </section>
  );
};

export default GameRow;
