import api from '../../apis/services';
import type { GameVo } from '../../components/GameGrid';
import type { VendorVo } from '../../components/VendorChipRail';
import {
  coerceList, mapGame,
  type GameListShape, type RawGame, type RawGameType,
} from '../Home/home.data';
import {
  normalizeType, typeLabel, type CanonicalGameType,
} from '../../utils/gameTypeNormalize';

// ---------------------------------------------------------------------------
// Sub-lobby metadata. Route segment ↔ canonical type ↔ display.
// Kept isolated so the landing page and category lobby stay consistent.
// ---------------------------------------------------------------------------

export interface CategoryMeta {
  /** URL segment — lowercase, no punctuation. */
  slug: 'slots' | 'live' | 'table' | 'fish' | 'arcade' | 'poker' | 'bingo';
  /** Canonical type used by `normalizeType` + backend `typeNo`. */
  type: CanonicalGameType;
  label: string;
  icon: string;
  /** Tagline used on the hero card. */
  tagline: string;
}

export const CATEGORIES: ReadonlyArray<CategoryMeta> = [
  { slug: 'slots',  type: 'SLOTS',  label: 'Slots',  icon: '🎰', tagline: 'Jackpots + daily drops' },
  { slug: 'live',   type: 'LIVE',   label: 'Live',   icon: '🎥', tagline: 'Real dealers, HD stream' },
  { slug: 'table',  type: 'TABLE',  label: 'Table',  icon: '🃏', tagline: 'Blackjack · Roulette · Baccarat' },
  { slug: 'fish',   type: 'FISH',   label: 'Fish',   icon: '🐟', tagline: 'Arcade shooters' },
  { slug: 'arcade', type: 'ARCADE', label: 'Arcade', icon: '🕹️', tagline: 'Quick-play favorites' },
  { slug: 'poker',  type: 'POKER',  label: 'Poker',  icon: '♣️', tagline: 'Cash tables + tournaments' },
  { slug: 'bingo',  type: 'BINGO',  label: 'Bingo',  icon: '🎱', tagline: 'Daily rooms + prize balls' },
];

export function categoryFromSlug(slug: string | undefined): CategoryMeta | null {
  if (!slug) return null;
  const s = slug.toLowerCase();
  return CATEGORIES.find(c => c.slug === s) ?? null;
}

export function categoryFromType(t: CanonicalGameType): CategoryMeta {
  // Always matches — CATEGORIES covers the full canonical union.
  return CATEGORIES.find(c => c.type === t) ?? CATEGORIES[0];
}

export { typeLabel };

// ---------------------------------------------------------------------------
// Catalog cache — `getCatalogTypesAndPlatforms` is cheap but the user bounces
// between sub-lobbies a lot. Spec §10: sessionStorage with 60s TTL.
// ---------------------------------------------------------------------------

export interface CatalogShape {
  types?: RawGameType[];
  platforms?: RawPlatform[];
}

export interface RawPlatform {
  platformNo?: string;
  code?: string;
  platformName?: string;
  name?: string;
  typeNo?: string;
  gameCount?: number;
  count?: number;
}

const CACHE_KEY = 'afun:catalog:v1';
const CACHE_TTL_MS = 60_000;

interface CacheEntry { at: number; data: CatalogShape }

export async function loadCatalog(force = false): Promise<CatalogShape> {
  if (typeof window !== 'undefined' && !force) {
    try {
      const raw = window.sessionStorage.getItem(CACHE_KEY);
      if (raw) {
        const parsed: CacheEntry = JSON.parse(raw);
        if (Date.now() - parsed.at < CACHE_TTL_MS) return parsed.data;
      }
    } catch { /* ignore parse/QuotaExceeded — fall through to fetch */ }
  }
  try {
    const r = await api.post<CatalogShape | RawGameType[]>(
      '/game/wap/getCatalogTypesAndPlatforms', {},
    );
    const data: CatalogShape = Array.isArray(r?.data)
      ? { types: r.data, platforms: [] }
      : (r?.data ?? { types: [], platforms: [] });
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.setItem(
          CACHE_KEY,
          JSON.stringify({ at: Date.now(), data } as CacheEntry),
        );
      } catch { /* storage full — ignore, we'll just refetch next nav */ }
    }
    return data;
  } catch {
    // Swallow network errors here — the landing page can still render the
    // static hero grid with 0-counts, and each sub-lobby does its own fetch.
    return { types: [], platforms: [] };
  }
}

// ---------------------------------------------------------------------------
// Vendor helpers.
// ---------------------------------------------------------------------------

/**
 * Extract the distinct vendor set from a list of games already fetched for
 * a category. We derive from the game payload rather than the catalog's
 * `platforms` endpoint so the counts reflect what's actually playable.
 */
export function vendorsFromGames(games: ReadonlyArray<GameVo>): VendorVo[] {
  const map = new Map<string, VendorVo>();
  for (const g of games) {
    const code = g.vendorCode || g.vendor || '';
    if (!code) continue;
    const cur = map.get(code);
    if (cur) cur.count += 1;
    else map.set(code, { code, name: g.vendor || code, count: 1 });
  }
  return Array.from(map.values()).sort((a, b) => b.count - a.count);
}

/**
 * Normalize the `queryGames` response into `GameVo`s. Reuses Home's mapper
 * so fields stay consistent; this wrapper just absorbs the
 * `list | rows | records` shape soup.
 */
export function mapGamesPayload(v: GameListShape): GameVo[] {
  return coerceList(v).map((g: RawGame) => mapGame(g));
}

// ---------------------------------------------------------------------------
// Sort helpers — client-side because the backend doesn't expose a `sort`
// param on `queryGames` yet (confirmed via master-spec §6.8). We compensate
// by sorting the current page; infinite-scroll just appends more rows.
// ---------------------------------------------------------------------------

export type SortKey = 'popular' | 'newest' | 'alpha';

export const SORT_OPTIONS: ReadonlyArray<{ value: SortKey; label: string }> = [
  { value: 'popular', label: 'Popular' },
  { value: 'newest',  label: 'Newest' },
  { value: 'alpha',   label: 'A–Z' },
];

export function sortGames(games: GameVo[], key: SortKey): GameVo[] {
  const arr = [...games];
  switch (key) {
    case 'alpha':
      return arr.sort((a, b) => a.title.localeCompare(b.title));
    case 'newest':
      // `NEW` badge floats to the top; preserves server order after that.
      return arr.sort((a, b) =>
        (b.badge === 'NEW' ? 1 : 0) - (a.badge === 'NEW' ? 1 : 0),
      );
    case 'popular':
    default:
      return arr.sort((a, b) =>
        (b.badge === 'HOT' ? 1 : 0) - (a.badge === 'HOT' ? 1 : 0),
      );
  }
}

// ---------------------------------------------------------------------------
// Launch helper — dedup logic used across landing + lobby. Mirrors the
// Home page path (spec §6.8) so behavior is identical wherever a tile is
// clicked.
// ---------------------------------------------------------------------------

export async function launchGameById(
  game: GameVo,
  navigate: (to: string) => void,
  onError: (msg: string) => void,
): Promise<void> {
  const token = typeof window !== 'undefined' ? window.localStorage.getItem('afun_token') : null;
  if (!token) { navigate('/login'); return; }
  try {
    const resp = await api.post<any>(
      '/game/wap/launch', { gameId: game.id, platformNo: game.vendorCode },
    );
    // V10: BE 实际返回 `{data: "https://..."}`（string），兼容 string 和 object 两种形态。
    const url =
      typeof resp?.data === 'string' ? resp.data :
      resp?.data?.gameUrl ?? resp?.data?.url ?? resp?.data?.redirectUrl;
    if (!url) { onError('Game is temporarily unavailable.'); return; }
    const isMobile = /android|iphone|ipad|mobile/i.test(
      typeof navigator !== 'undefined' ? navigator.userAgent : '',
    );
    if (isMobile) window.location.href = url;
    else window.open(url, '_blank', 'noopener,noreferrer');
  } catch {
    onError('Launch failed — please try again.');
  }
}
