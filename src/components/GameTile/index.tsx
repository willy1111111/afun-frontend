import React, { useCallback, useRef, useState } from 'react';
import type { GameVo } from './types';
import FavoriteButton from '../FavoriteButton';
import './GameTile.scss';

export interface GameTileProps {
  game: GameVo;
  /** Hint for `<img loading>` — the first visible row wants `eager`. */
  priority?: 'eager' | 'lazy';
  /** Short-tap handler (called with the game). */
  onLaunch: (g: GameVo) => void;
  /** Long-press handler; when omitted, long-press falls back to launch. */
  onPreview?: (g: GameVo) => void;
  /**
   * When true, hides the heart icon entirely (e.g. for tiles rendered inside
   * admin previews). Defaults to `true` — caller opts out explicitly.
   */
  showFavorite?: boolean;
  /** Propagates favorite-state flips to the parent list for optimistic sync. */
  onFavoriteChange?: (game: GameVo, next: boolean) => void;
}

const LONG_PRESS_MS = 500;
const PLACEHOLDER = '/images/placeholder-game.svg';

/**
 * 3:4 portrait game tile (spec §5/§6.1).
 *
 * Interactions:
 *   - Short tap (<500ms) fires `onLaunch`.
 *   - Long press (≥500ms, pointer-down without movement) fires `onPreview`.
 *   - Pointer-cancel / pointer-leave resets state so a mis-swipe doesn't
 *     accidentally open preview.
 *
 * Image handling:
 *   - `loading="lazy"` by default; pass `priority="eager"` for the first row.
 *   - `onError` falls back to a static SVG placeholder rather than the
 *     previous behavior of hiding the img (which produced a blank gray box).
 */
export const GameTile: React.FC<GameTileProps> = ({
  game,
  priority = 'lazy',
  onLaunch,
  onPreview,
  showFavorite = true,
  onFavoriteChange,
}) => {
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgError, setImgError] = useState(false);
  const pressTimer = useRef<number | null>(null);
  const pressTriggered = useRef(false);

  const clearTimer = useCallback(() => {
    if (pressTimer.current != null) {
      window.clearTimeout(pressTimer.current);
      pressTimer.current = null;
    }
  }, []);

  const onPointerDown = useCallback((e: React.PointerEvent) => {
    // Ignore secondary mouse buttons so right-clicks don't trigger preview.
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    pressTriggered.current = false;
    if (!onPreview) return;
    pressTimer.current = window.setTimeout(() => {
      pressTriggered.current = true;
      onPreview(game);
    }, LONG_PRESS_MS);
  }, [game, onPreview]);

  const onPointerUp = useCallback(() => {
    clearTimer();
    if (pressTriggered.current) return;
    onLaunch(game);
  }, [clearTimer, game, onLaunch]);

  const onPointerCancel = useCallback(() => {
    clearTimer();
    pressTriggered.current = false;
  }, [clearTimer]);

  const handleKey = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onLaunch(game);
    }
  }, [game, onLaunch]);

  return (
    <div
      role="button"
      tabIndex={0}
      className="game-tile"
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onPointerLeave={onPointerCancel}
      onKeyDown={handleKey}
      aria-label={`${game.title} by ${game.vendor}`}
    >
      <div className="game-tile__imgwrap">
        {!imgLoaded && !imgError && <div className="game-tile__skeleton" aria-hidden />}
        <img
          className={`game-tile__img${imgLoaded ? ' game-tile__img--loaded' : ''}`}
          src={imgError ? PLACEHOLDER : (game.imgUrl || PLACEHOLDER)}
          alt=""
          loading={priority}
          // @ts-expect-error: `fetchpriority` not yet in React JSX types
          fetchpriority={priority === 'eager' ? 'high' : 'auto'}
          draggable={false}
          onLoad={() => setImgLoaded(true)}
          onError={() => { setImgError(true); setImgLoaded(true); }}
        />
        {game.badge && (
          <span className={`game-tile__badge game-tile__badge--${game.badge.toLowerCase()}`}>
            {game.badge}
          </span>
        )}
        {showFavorite && (
          <FavoriteButton
            gameNo={game.gameNo || game.id}
            platformNo={game.vendorCode}
            gameName={game.title}
            logo={game.imgUrl}
            initial={!!game.isFavorite}
            onChange={(next) => onFavoriteChange?.(game, next)}
            size="md"
            // `--active` locks the heart visible on desktop when toggled on
            // so players can always see their favorites in the row.
            className={`game-tile__fav${game.isFavorite ? ' game-tile__fav--active' : ''}`}
          />
        )}
      </div>
      <div className="game-tile__meta">
        <span className="game-tile__title">{game.title}</span>
        <span className="game-tile__vendor">{game.vendor}</span>
      </div>
    </div>
  );
};

export default GameTile;
