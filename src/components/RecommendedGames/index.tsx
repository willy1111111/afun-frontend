import React, { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useRecommendedGames, sourceCaption, type ActivityType } from '../../utils/recommendations';
import { track } from '../../utils/track';
import type { GameVo } from '../GameGrid';
import './RecommendedGames.scss';

const PLACEHOLDER = '/images/placeholder-game.svg';

export interface RecommendedGamesProps {
  /** Optional activity type — when provided, activity-mapping pool wins first. */
  activityType?: ActivityType;
  /** Override the title line. Defaults to the Promo subtitle per PRD §9.4. */
  title?: string;
  /** Override the caption under the title. Omit to use auto source caption. */
  subtitle?: string;
  /** Render density — `strip` is horizontal scroll (default), `grid` is 2x3. */
  variant?: 'strip' | 'grid';
  /** How many games to show. Default 6 per PRD §9.4. */
  limit?: number;
  /** Wrap-level testid so callers can scope their assertions. */
  testid?: string;
  /** Where this instance lives, for analytics attribution. */
  surface?: 'promo_list' | 'promo_sheet' | 'home_promo';
}

/**
 * PRD §9.4 — `Recommended for this offer` strip. A thin wrapper over
 * `useRecommendedGames` that also:
 *   - fires `recommended_games_view` + `recommended_games_source` once
 *     the pool resolves (ref-guarded against StrictMode double-invoke),
 *   - fires `recommended_games_fallback_used` when the source is the
 *     fourth-tier generic fallback, so we can alert on empty-catalog
 *     tenants,
 *   - routes tile taps through `recommended_game_click` + navigation
 *     to `/game/:id` — the same entry point the Casino Starter picks
 *     use, so the downstream launch overlay / failure fallback all
 *     keep working.
 *
 * The caption below the title states WHY these games — satisfies the
 * PRD's explainability requirement: no black-box "Recommended" label
 * without reasoning.
 */
export default function RecommendedGames({
  activityType, title, subtitle, variant = 'strip', limit = 6,
  testid = 'recommended-games', surface = 'promo_list',
}: RecommendedGamesProps) {
  const nav = useNavigate();
  const { games, source, loading } = useRecommendedGames({ activityType, limit });

  // Analytics: impression event once the pool resolves (not on every render).
  const firedRef = useRef(false);
  useEffect(() => {
    if (firedRef.current) return;
    if (games.length === 0 || loading) return;
    firedRef.current = true;
    track('recommended_games_view', {
      surface,
      count: games.length,
      activity_type: activityType ?? null,
      source,
    });
    track('recommended_games_source', { source, surface });
    if (source === 'query_games_fallback') {
      track('recommended_games_fallback_used', {
        surface, activity_type: activityType ?? null,
      });
    }
  }, [games.length, loading, surface, activityType, source]);

  const onTap = (g: GameVo, idx: number) => {
    track('recommended_game_click', {
      surface, index: idx, game_id: g.id, game_no: g.gameNo,
      source, activity_type: activityType ?? null,
    });
    nav(`/game/${encodeURIComponent(g.id)}`);
  };

  // PRD §8.3 D — never render a blank slot. While loading we show a
  // compact skeleton; if the call eventually comes back empty we
  // render nothing (the parent decides whether to show a message).
  if (loading && games.length === 0) {
    return (
      <section
        className={`rec-games rec-games--${variant} rec-games--loading`}
        data-testid={testid}
        data-state="loading"
        aria-busy="true"
      >
        <div className="rec-games__header">
          <h3 className="rec-games__title">{title ?? 'Recommended for this offer'}</h3>
        </div>
        <div className={`rec-games__${variant}`}>
          {Array.from({ length: limit }, (_, i) => (
            <div key={i} className="rec-games__skel" />
          ))}
        </div>
      </section>
    );
  }
  if (games.length === 0) return null;

  const captionLine = subtitle ?? sourceCaption(source);

  return (
    <section
      className={`rec-games rec-games--${variant}`}
      data-testid={testid}
      data-source={source ?? 'unknown'}
      data-count={games.length}
      aria-labelledby={`${testid}-h`}
    >
      <div className="rec-games__header">
        <h3 id={`${testid}-h`} className="rec-games__title">
          {title ?? 'Recommended for this offer'}
        </h3>
        {captionLine && (
          <p className="rec-games__sub" data-testid={`${testid}-caption`}>
            {captionLine}
          </p>
        )}
      </div>
      <div className={`rec-games__${variant}`}>
        {games.map((g, idx) => (
          <button
            key={g.id}
            type="button"
            className="rec-games__tile"
            data-testid={`${testid}-tile-${idx}`}
            onClick={() => onTap(g, idx)}
            aria-label={`${g.title} — ${g.vendor}`}
          >
            <div className="rec-games__imgwrap">
              {g.imgUrl ? (
                <img
                  className="rec-games__img"
                  src={g.imgUrl}
                  alt=""
                  loading="lazy"
                  onError={e => {
                    const el = e.currentTarget as HTMLImageElement;
                    if (el.src.indexOf(PLACEHOLDER) === -1) el.src = PLACEHOLDER;
                  }}
                />
              ) : (
                <div className="rec-games__ph" aria-hidden>🎮</div>
              )}
            </div>
            <div className="rec-games__meta">
              <span className="rec-games__game-title">{g.title}</span>
              <span className="rec-games__vendor">{g.vendor}</span>
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}
