import React from 'react';
import GameTile from '../GameTile';
import type { GameSection, GameVo } from '../GameTile/types';
import EmptyState from '../EmptyState';
import './GameGrid.scss';

export interface GameGridProps {
  sections: GameSection[];
  onLaunch: (g: GameVo) => void;
  onPreview?: (g: GameVo) => void;
  onSeeAll?: (s: GameSection) => void;
  /** Skeleton count shown per section while `section.loading` is true. */
  skeletonCount?: number;
}

/**
 * Multi-section grid — each section has a header ("🔥 Hot", "New Releases")
 * + "See all →" CTA, then a 3-col mobile grid of tiles at 8px gutter.
 *
 * Sections handle their own loading + empty states so callers can stream
 * results in incrementally (e.g. Hot arrives first, per-vendor rails
 * populate later).
 */
export const GameGrid: React.FC<GameGridProps> = ({
  sections,
  onLaunch,
  onPreview,
  onSeeAll,
  skeletonCount = 6,
}) => (
  <div className="game-grid">
    {sections.map((s, sIdx) => (
      <section key={s.key} className="game-grid__section" aria-labelledby={`grid-title-${s.key}`}>
        <header className="game-grid__header">
          <h2 id={`grid-title-${s.key}`} className="game-grid__title">
            {s.icon && <span className="game-grid__title-icon" aria-hidden>{s.icon}</span>}
            {s.title}
          </h2>
          {s.seeAllHref && (
            <button
              type="button"
              className="game-grid__seeall"
              onClick={() => onSeeAll?.(s)}
            >
              See all <span aria-hidden>→</span>
            </button>
          )}
        </header>

        {s.loading && s.games.length === 0 ? (
          <div className="game-grid__tiles">
            {Array.from({ length: skeletonCount }).map((_, i) => (
              <div key={i} className="game-grid__skeleton" aria-hidden />
            ))}
          </div>
        ) : s.games.length === 0 ? (
          <EmptyState
            compact
            title={s.emptyLabel || 'No games here yet'}
            subtitle="Coming soon — check back shortly."
            glyph="🎰"
          />
        ) : (
          <div className="game-grid__tiles">
            {s.games.map((g, gIdx) => (
              <GameTile
                key={g.id}
                game={g}
                // Only the very first row of the very first section is eager,
                // matching the LCP hint on the banner.
                priority={sIdx === 0 && gIdx < 3 ? 'eager' : 'lazy'}
                onLaunch={onLaunch}
                onPreview={onPreview}
              />
            ))}
          </div>
        )}
      </section>
    ))}
  </div>
);

export default GameGrid;
export type { GameSection, GameVo } from '../GameTile/types';
