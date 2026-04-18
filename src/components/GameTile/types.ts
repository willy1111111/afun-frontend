/**
 * Unified game view-model consumed by GameTile / GameGrid. The Home and
 * Casino pages each hit different list endpoints whose shapes drift:
 *
 *   `/game/wap/home/p/queryHotGameList` → `{ gameId, gameName, logo, platformNo }`
 *   `/game/wap/queryGames`               → `{ id, name, imgUrl, vendor }`
 *
 * We normalize to `GameVo` at the fetch boundary so the tile is
 * render-agnostic. See `Home/index.tsx#mapGame`.
 */
export interface GameVo {
  id: string;
  /**
   * Provider game number (e.g. "PP_1001"). Preferred key for favorites /
   * recent tracking — `id` may be a numeric catalog PK or a synthetic
   * fallback. When omitted, favorites fall back to `id`.
   */
  gameNo?: string;
  title: string;
  vendor: string;
  vendorCode?: string;
  imgUrl: string;
  /** Canonical category — already normalized via `normalizeType`. */
  category?: string;
  /** Server-asserted badge. Keep the tight HOT/NEW/EXCL union from spec §5. */
  badge?: 'HOT' | 'NEW' | 'EXCL';
  isFavorite?: boolean;
  /** If available the tile can launch directly without a POST hop. */
  launchUrl?: string;
}

export interface GameSection {
  key: string;
  title: string;
  games: GameVo[];
  /** Optional route for the "See all →" link. */
  seeAllHref?: string;
  /** Optional small emoji prefix for the section header. */
  icon?: string;
  /**
   * When true, shows a skeleton grid instead of tiles even if `games` is
   * empty — used for the initial render pass.
   */
  loading?: boolean;
  /** User-visible empty-state copy. Defaults to a friendly generic. */
  emptyLabel?: string;
}
