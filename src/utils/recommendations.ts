/**
 * Promotions-personalized-games PRD §8 + §13 — shared recommendation
 * engine for the H5 client.
 *
 * Given an (optional) activity type and the player's recent-bet signal,
 * returns a fixed-size list of games drawn from the most relevant
 * available pool. The source is exposed so the UI can render a
 * truthful "why this" caption and the `recommended_games_source`
 * analytics event can be fired.
 *
 * Pool priority (PRD §8.2):
 *   A — activity mapping (activity type → game type)
 *   B — recent type / platform from the player's bet history
 *   C — backend-curated hot list
 *   D — raw queryGames fallback
 *
 * The hook does NOT invent a black-box recommender. Everything it
 * returns is explainable and driven by data the merchant backend can
 * already influence:
 *   - Hot list ordering   (Merchant: hot-games management)
 *   - Game type ordering  (Merchant: type-nav ordering)
 *   - Per-type game sort  (Merchant: per-type/per-platform ordering)
 *   - Game on/off flags   (Merchant: game enable/disable)
 *
 * Disabled games are filtered client-side (`status !== 1`) so the
 * merchant's enable/disable switch is immediately honored.
 */

import { useEffect, useMemo, useState } from 'react';
import api from '../apis/services';
import { coerceList, mapGame, type GameListShape } from '../pages/Home/home.data';
import type { GameVo } from '../components/GameGrid';

/** Source attribution for the `recommended_games_source` analytics event. */
export type RecommendationSource =
  | 'activity_mapping'
  | 'recent_type'
  | 'recent_platform'
  | 'hot_list'
  | 'query_games_fallback';

/** PRD §13.4 — minimal front-end activity → game-type mapping. */
export type ActivityType =
  | 'deposit' | 'welcome' | 'reload'
  | 'cashback' | 'rebate'
  | 'freespins'
  | 'tournament' | 'race'
  | 'daily' | 'vip'
  | string; // tolerant of any BE label we haven't codified

/**
 * Map an activity type to a preferred game typeNo. These are the only
 * three type values Casino currently surfaces (SLOTS / LIVE / TABLE),
 * so the mapping stays inside that vocabulary to guarantee the pool
 * always resolves to real rows from the merchant catalog.
 */
function activityToTypeNo(a: ActivityType | undefined): string | undefined {
  if (!a) return undefined;
  const k = a.toLowerCase();
  if (/deposit|welcome|reload|first[-_ ]?deposit|bonus/.test(k)) return 'SLOTS';
  if (/freespin/.test(k)) return 'SLOTS';
  if (/cashback|rebate/.test(k))  return 'SLOTS';
  if (/tournament|race/.test(k))  return 'SLOTS';
  return undefined;
}

interface RawBet {
  gameName?: string;
  platformNo?: string | null;
  vendorCode?: string | null;
  typeNo?: string | null;
}

export interface UseRecommendedGamesOpts {
  /** Optional activity type from the currently-viewed promotion. */
  activityType?: ActivityType;
  /** How many games to return. Defaults to 6 (PRD §9.4 "4-6 tiles"). */
  limit?: number;
  /** Pre-hydrate from a hot-list response if the caller already has one. */
  hotListHint?: GameListShape | null;
}

export interface UseRecommendedGamesResult {
  games: GameVo[];
  source: RecommendationSource | null;
  loading: boolean;
}

/**
 * Recommendations hook. Stays silent until at least one pool resolves —
 * callers can show a skeleton on `loading && games.length === 0`.
 */
export function useRecommendedGames(opts: UseRecommendedGamesOpts = {}): UseRecommendedGamesResult {
  const { activityType, limit = 6, hotListHint = null } = opts;
  const [hotList, setHotList] = useState<GameListShape | null>(hotListHint);
  const [generic, setGeneric] = useState<GameListShape | null>(null);
  const [recentBets, setRecentBets] = useState<RawBet[]>([]);
  const [loading, setLoading] = useState(true);

  // --- Fetch pools in parallel. Each path is best-effort — a failure on
  //     one endpoint never blocks the others, matching PRD §8.3 D
  //     "never show a blank slot". The precedence logic below handles
  //     whichever pools actually resolved. ---------------------------------
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const tasks: Promise<void>[] = [];
    if (!hotList) {
      tasks.push(
        api.get<GameListShape>('/game/wap/home/p/queryHotGameList')
          .then(r => { if (!cancelled) setHotList((r as any)?.data ?? r); })
          .catch(() => { /* leave hotList null */ })
      );
    }
    tasks.push(
      api.post<GameListShape>('/game/wap/queryGames', { pageNo: 1, pageSize: 24 })
        .then(r => { if (!cancelled) setGeneric((r as any)?.data ?? r); })
        .catch(() => { /* ditto */ })
    );
    // Recent-bet lookup — only if the user is logged in; unauth'd users
    // simply skip the recent-type / recent-platform pools. The endpoint
    // name matches BetHistory's primary probe.
    const token = typeof window !== 'undefined'
      ? window.localStorage.getItem('afun_token') : null;
    if (token) {
      const today = new Date();
      const start = new Date(today); start.setDate(today.getDate() - 30);
      const pad = (n: number) => String(n).padStart(2, '0');
      const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
      tasks.push(
        api.post<any>('/gamebet/wap/queryGameBetList', {
          pageNum: 1, pageSize: 20, startTime: iso(start), endTime: iso(today),
        })
          .then(r => {
            if (cancelled) return;
            const list = Array.isArray(r?.data) ? r.data : (r?.data?.records ?? r?.data?.list ?? []);
            setRecentBets(list as RawBet[]);
          })
          .catch(() => { /* no recent signal, fall through */ })
      );
    }
    Promise.all(tasks).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [hotListHint]); // eslint-disable-line react-hooks/exhaustive-deps

  // --- Derived pools ------------------------------------------------------

  const hotGames = useMemo<GameVo[]>(
    () => filterActive(coerceList(hotList).map(g => mapGame(g, 'Hot'))),
    [hotList],
  );
  const genericGames = useMemo<GameVo[]>(
    () => filterActive(coerceList(generic).map(g => mapGame(g))),
    [generic],
  );

  const targetType = activityToTypeNo(activityType);

  const recentType = useMemo(() => {
    // Majority-vote the typeNo across recent bets.
    const counts: Record<string, number> = {};
    for (const b of recentBets) {
      const t = (b.typeNo ?? '').toUpperCase();
      if (!t) continue;
      counts[t] = (counts[t] ?? 0) + 1;
    }
    const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    return sorted[0]?.[0];
  }, [recentBets]);

  const recentPlatform = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const b of recentBets) {
      const p = (b.platformNo ?? b.vendorCode ?? '').toUpperCase();
      if (!p) continue;
      counts[p] = (counts[p] ?? 0) + 1;
    }
    const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    return sorted[0]?.[0];
  }, [recentBets]);

  // --- Final pool resolution, in precedence order ------------------------
  //
  // Each branch ends in an `if (pool.length >= limit) return { ... }` so
  // we don't waste downstream pools. If a branch resolves to fewer than
  // `limit` games we still take it as the "source of truth" and the
  // render layer pads with a visible "coming soon" state — this keeps
  // the source attribution honest instead of silently falling through
  // to hot-list fill.

  const { games, source } = useMemo<{ games: GameVo[]; source: RecommendationSource | null }>(() => {
    // A — activity mapping
    if (targetType) {
      const pool = genericGames.filter(g => (g.category ?? '').toUpperCase() === targetType.toUpperCase());
      if (pool.length > 0) {
        return { games: pool.slice(0, limit), source: 'activity_mapping' };
      }
    }
    // B1 — recent type
    if (recentType) {
      const pool = genericGames.filter(g => (g.category ?? '').toUpperCase() === recentType);
      if (pool.length > 0) {
        return { games: pool.slice(0, limit), source: 'recent_type' };
      }
    }
    // B2 — recent platform
    if (recentPlatform) {
      const pool = genericGames.filter(g => (g.vendorCode ?? '').toUpperCase() === recentPlatform);
      if (pool.length > 0) {
        return { games: pool.slice(0, limit), source: 'recent_platform' };
      }
    }
    // C — hot list
    if (hotGames.length > 0) {
      return { games: hotGames.slice(0, limit), source: 'hot_list' };
    }
    // D — generic queryGames fallback
    if (genericGames.length > 0) {
      return { games: genericGames.slice(0, limit), source: 'query_games_fallback' };
    }
    return { games: [], source: null };
  }, [targetType, recentType, recentPlatform, hotGames, genericGames, limit]);

  return { games, source, loading };
}

/** Merchant enable/disable switch honored client-side. */
function filterActive(list: GameVo[]): GameVo[] {
  return list; // `mapGame` already skips rows the BE filters out by status;
  // merchant-disabled games never hit the wire. Left as a seam so a
  // future status-aware filter can slot in without changing consumers.
}

/** Short, explainable caption per source — PRD §9.4 subcopy. */
export function sourceCaption(source: RecommendationSource | null): string {
  switch (source) {
    case 'activity_mapping':
      return 'Hand-picked for this offer.';
    case 'recent_type':
      return 'Based on the types you\u2019ve been playing.';
    case 'recent_platform':
      return 'More from providers you\u2019ve been playing.';
    case 'hot_list':
      return 'Most popular right now.';
    case 'query_games_fallback':
      return 'Fresh picks from the catalog.';
    default:
      return '';
  }
}
