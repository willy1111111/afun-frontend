import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import CategoryChipRail, { type ChipItem } from '../../components/CategoryChipRail';
import GameGrid, { type GameSection, type GameVo } from '../../components/GameGrid';
import CasinoHeroCard from '../../components/CasinoHeroCard';
import EmptyState from '../../components/EmptyState';
import { useFetch } from '../../hooks/useFetch';
import { track } from '../../utils/track';

import {
  CATEGORIES, type CategoryMeta,
  loadCatalog, type CatalogShape, type RawPlatform,
  mapGamesPayload,
} from './casino.data';
import { normalizeType } from '../../utils/gameTypeNormalize';
import {
  coerceList, mapGame,
  type GameListShape, type RawGameType,
} from '../Home/home.data';

import './Casino.scss';

const STARTER_PLACEHOLDER = '/images/placeholder-game.svg';

/**
 * First-play PRD §9.2A — Starter picks badges. Fixed rotation across the
 * 6-tile grid so every first-time user sees the same "why this one" framing
 * without needing per-game BE metadata (which isn't exposed on this endpoint).
 * Beginner-friendly → Fast wins → Hot is a ladder from safe → exciting.
 */
const STARTER_BADGES = [
  'Beginner-friendly',
  'Beginner-friendly',
  'Fast wins',
  'Fast wins',
  'Hot',
  'Hot',
] as const;

const SWIM_LANE_LIMIT = 6;

type ChipKey = 'HOT' | 'NEW' | 'ALL';

/**
 * Casino landing — `/casino`.
 *
 * Three visual tiers (spec §10, A9):
 *   1. Top hero strip  — 3 big cards: Slots / Live / Table.
 *   2. Filter chip bar — Hot / New / All Categories (sticky).
 *   3. Swim-lanes      — one horizontal-ish row per category with "See all →".
 *
 * The page only fetches the catalog (types + platforms) once — each
 * swim-lane does its own lightweight `queryGames` call for its first page.
 * That's N+1 network calls which is fine: they're parallel, tiny (30 rows),
 * and the sessionStorage cache on catalog absorbs re-entries.
 */
export default function Casino() {
  const navigate = useNavigate();
  const [chip, setChip] = useState<ChipKey>('HOT');
  const [catalog, setCatalog] = useState<CatalogShape | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadCatalog().then(c => { if (!cancelled) setCatalog(c); });
    return () => { cancelled = true; };
  }, []);

  const countByType = useMemo<Record<string, number>>(() => {
    const out: Record<string, number> = {};
    const types: RawGameType[] = Array.isArray(catalog?.types) ? catalog!.types! : [];
    const platforms: RawPlatform[] = Array.isArray(catalog?.platforms) ? catalog!.platforms! : [];
    // Prefer `t_game_type.gameCount` when present; fall back to counting
    // platforms scoped to that type. Either can be 0 on empty tenants.
    for (const t of types) {
      const key = normalizeType(t.typeNo ?? t.code ?? t.typeName);
      const c = (t as unknown as { gameCount?: number; count?: number }).gameCount
              ?? (t as unknown as { gameCount?: number; count?: number }).count
              ?? 0;
      out[key] = (out[key] ?? 0) + Number(c);
    }
    if (Object.values(out).every(v => v === 0) && platforms.length) {
      for (const p of platforms) {
        const key = normalizeType(p.typeNo);
        out[key] = (out[key] ?? 0) + Number(p.gameCount ?? p.count ?? 0);
      }
    }
    return out;
  }, [catalog]);

  const heroCategories: CategoryMeta[] = useMemo(
    () => CATEGORIES.filter(c => ['slots', 'live', 'table'].includes(c.slug)),
    [],
  );

  const chipItems: ChipItem[] = useMemo(() => [
    { key: 'HOT', label: 'Hot',           icon: '🔥' },
    { key: 'NEW', label: 'New',           icon: '✨' },
    { key: 'ALL', label: 'All Categories', icon: '🎯' },
  ], []);

  // Short-press now routes to the game detail page (see /pages/GameDetail).
  // The old direct-launch path via `launchGameById` is retained on the detail
  // page's PLAY button.
  const onLaunch = useCallback((g: GameVo) => {
    navigate(`/game/${encodeURIComponent(g.id)}`);
  }, [navigate]);

  // First-play PRD §9.2A — Starter picks: 6 fixed-count beginner-friendly
  // tiles above the chip rail so a freshly-deposited user lands on a
  // decision-ready shortlist instead of scrolling through every category.
  //
  // Two-source fallback: `queryHotGameList` is preferred (it's curated) but
  // returns `[]` on tenants without hot-list seeding (wj02 is one of them
  // today). When that happens we fall back to `queryGames` — every tenant
  // with any game catalog returns rows there. Without this fallback the
  // Starter block silently renders its empty state and the whole Casino →
  // GameDetail funnel dead-ends before it starts.
  const hotReq = useFetch<GameListShape>(
    '/game/wap/home/p/queryHotGameList',
    { method: 'GET' },
  );
  const genericReq = useFetch<GameListShape>(
    '/game/wap/queryGames',
    { method: 'POST', body: { pageNo: 1, pageSize: 12 } },
  );
  const starterLoading = hotReq.loading || (coerceList(hotReq.data).length === 0 && genericReq.loading);
  const starterGames = useMemo<GameVo[]>(() => {
    const hot = coerceList(hotReq.data);
    const source = hot.length > 0 ? hot : coerceList(genericReq.data);
    return source.slice(0, 6).map(g => mapGame(g, 'Hot'));
  }, [hotReq.data, genericReq.data]);
  // Fire a single `first_play_entry_view` when the casino lands with
  // starter picks visible — this is the actual entry moment for the
  // first-play funnel as defined in PRD §16.
  const starterTrackedRef = useRef(false);
  useEffect(() => {
    if (starterTrackedRef.current || starterGames.length === 0) return;
    starterTrackedRef.current = true;
    track('first_play_entry_view', { source: 'casino', count: starterGames.length });
  }, [starterGames.length]);
  const onStarterTap = useCallback((g: GameVo, idx: number) => {
    track('first_play_click_game', {
      game_id: g.id,
      game_no: g.gameNo,
      slot: idx,
      badge: STARTER_BADGES[idx] ?? null,
    });
    navigate(`/game/${encodeURIComponent(g.id)}`);
  }, [navigate]);

  const onSeeAll = useCallback((s: GameSection) => {
    if (s.seeAllHref) navigate(s.seeAllHref);
  }, [navigate]);

  return (
    <div className="casino-landing">
      {/* --------- Hero strip --------- */}
      <section className="casino-landing__heroes" aria-label="Top game categories">
        {heroCategories.map(c => (
          <CasinoHeroCard
            key={c.slug}
            tone={c.slug as 'slots' | 'live' | 'table'}
            title={c.label}
            icon={c.icon}
            count={countByType[c.type] ?? 0}
            subtitle={c.tagline}
            onClick={() => navigate(`/casino/${c.slug}`)}
          />
        ))}
      </section>

      {/* --------- First-play PRD §9.2A — Starter picks ---------
          6 hand-picked beginner-friendly tiles. Sits above the category
          chip rail so a freshly-deposited user can pick *something* in one
          tap without scrolling through every category swim-lane first. */}
      <section className="casino-starter" aria-labelledby="casino-starter-h">
        <h2 id="casino-starter-h" className="casino-starter__title">
          Starter picks
        </h2>
        <p className="casino-starter__hint">
          Beginner-friendly games — tap to play now.
        </p>
        {starterLoading && starterGames.length === 0 ? (
          <div className="casino-starter__skeleton" aria-hidden>
            {Array.from({ length: 6 }, (_, i) => <div key={i} />)}
          </div>
        ) : starterGames.length === 0 ? (
          // Soft empty — PRD §9.2C says empty categories must not feel like
          // a system error. This is that same principle applied here.
          <p className="casino-starter__empty">
            More games are coming soon. Try our category picks below.
          </p>
        ) : (
          <div className="casino-starter__grid">
            {starterGames.map((g, idx) => (
              <button
                key={g.id}
                type="button"
                className="casino-starter__tile"
                onClick={() => onStarterTap(g, idx)}
                aria-label={`${g.title} — ${g.vendor}`}
              >
                <div className="casino-starter__imgwrap">
                  <span
                    className={`casino-starter__badge casino-starter__badge--${(STARTER_BADGES[idx] || 'Hot').toLowerCase().replace(/[^a-z]+/g, '-')}`}
                  >
                    {STARTER_BADGES[idx] ?? 'Hot'}
                  </span>
                  {g.imgUrl ? (
                    <img
                      className="casino-starter__img"
                      src={g.imgUrl}
                      alt=""
                      loading="lazy"
                      onError={e => {
                        const el = e.currentTarget as HTMLImageElement;
                        if (el.src.indexOf(STARTER_PLACEHOLDER) === -1) {
                          el.src = STARTER_PLACEHOLDER;
                        }
                      }}
                    />
                  ) : (
                    <div className="casino-starter__ph" aria-hidden>🎮</div>
                  )}
                </div>
                <div className="casino-starter__meta">
                  <span className="casino-starter__game-title">{g.title}</span>
                  <span className="casino-starter__vendor">{g.vendor}</span>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* --------- Sticky filter chip bar --------- */}
      <div className="casino-landing__chipbar">
        <CategoryChipRail
          categories={chipItems}
          activeKey={chip}
          onChange={k => setChip(k as ChipKey)}
        />
      </div>

      {/* --------- Swim-lanes, one per category --------- */}
      <section className="casino-landing__lanes">
        {CATEGORIES.map(cat => (
          <CasinoSwimLane
            key={cat.slug}
            category={cat}
            chip={chip}
            onLaunch={onLaunch}
            onSeeAll={onSeeAll}
          />
        ))}
      </section>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Swim-lane — one category, one row of up to SWIM_LANE_LIMIT tiles. Kept
// inline because it's purely an implementation detail of this landing page
// (unlike VendorChipRail etc. which are reused elsewhere).
// ---------------------------------------------------------------------------

interface LaneProps {
  category: CategoryMeta;
  chip: ChipKey;
  onLaunch: (g: GameVo) => void;
  onSeeAll: (s: GameSection) => void;
}

const CasinoSwimLane: React.FC<LaneProps> = ({ category, chip, onLaunch, onSeeAll }) => {
  const body = useMemo(() => {
    const base: Record<string, unknown> = {
      typeNo: category.type,
      pageNo: 1,
      pageSize: SWIM_LANE_LIMIT * 2,
    };
    // Chip hints — backend doesn't officially support these yet, but
    // attaches them for future use. Safe to ignore on the server.
    if (chip === 'HOT') base.sort = 'hot';
    if (chip === 'NEW') base.sort = 'new';
    return base;
  }, [category.type, chip]);

  const { data, loading, error, refetch } =
    useFetch<GameListShape>('/game/wap/queryGames', {
      method: 'POST', body, deps: [category.type, chip],
    });

  const games = useMemo(() => {
    let all = mapGamesPayload(data);
    if (chip === 'HOT') all = all.filter(g => g.badge === 'HOT').length ? all.filter(g => g.badge === 'HOT') : all;
    if (chip === 'NEW') all = all.filter(g => g.badge === 'NEW').length ? all.filter(g => g.badge === 'NEW') : all;
    return all.slice(0, SWIM_LANE_LIMIT);
  }, [data, chip]);

  const section: GameSection = {
    key: `lane-${category.slug}`,
    title: category.label,
    icon: category.icon,
    games,
    loading,
    seeAllHref: `/casino/${category.slug}`,
    emptyLabel: `No ${category.label} games yet — check back soon`,
  };

  if (error && games.length === 0) {
    return (
      <div className="casino-landing__lane-error">
        <EmptyState
          compact
          title={`${category.label} unavailable`}
          subtitle="We couldn’t load this category."
          onRetry={refetch}
        />
      </div>
    );
  }

  return (
    <GameGrid
      sections={[section]}
      onLaunch={onLaunch}
      onSeeAll={onSeeAll}
    />
  );
};
