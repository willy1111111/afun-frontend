import type { BannerItem } from '../../components/BannerCarousel';
import type { ChipItem } from '../../components/CategoryChipRail';
import type { GameVo } from '../../components/GameGrid';
import { normalizeType } from '../../utils/gameTypeNormalize';

// ---------------------------------------------------------------------------
// Backend shapes — narrow local interfaces. Pulled out of `index.tsx` to
// keep the page component within the 500-line repo rule; every shape lives
// exactly where the fetch site expects it and nothing leaks elsewhere.
// ---------------------------------------------------------------------------

export interface RawGame {
  id?: number | string;
  gameId?: number | string;
  /** Provider game number (e.g. "PP_1001"); used as the favorites key. */
  gameNo?: string;
  gameName?: string;
  name?: string;
  logo?: string;
  imgUrl?: string;
  picUrl?: string;
  platformName?: string;
  platformNo?: string;
  vendor?: string;
  vendorCode?: string;
  typeNo?: string;
  typeName?: string;
  category?: string;
  isHot?: boolean | number;
  isNew?: boolean | number;
  hot?: boolean;
}

export interface RawBanner {
  id?: number | string;
  bannerId?: number | string;
  pic?: string | null;
  picUrl?: string | null;
  imgUrl?: string | null;
  img?: string | null;
  linkAdr?: string | null;
  link?: string | null;
  linkUrl?: string | null;
  title?: string | null;
  name?: string | null;
  banner_name?: string | null;
}

export interface RawGameType {
  typeId?: number;
  typeNo?: string;
  typeName?: string;
  name?: string;
  code?: string;
}

export interface RawPromo {
  id?: number | string;
  title?: string;
  name?: string;
  subtitle?: string;
  summary?: string;
  picUrl?: string;
  imgUrl?: string;
  linkUrl?: string;
  url?: string;
  tag?: string;
}

export interface RawVip {
  level?: number;
  levelName?: string;
  currentExp?: number;
  nextLevelExp?: number;
  xp?: number;
  nextXp?: number;
}

export interface GameListResponse {
  list?: RawGame[];
  rows?: RawGame[];
  records?: RawGame[];
}

export type GameListShape = RawGame[] | GameListResponse | null | undefined;

export interface PromoVo {
  id: string;
  title: string;
  subtitle?: string;
  imgUrl?: string;
  linkUrl?: string;
  tag?: string;
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

// Chip strip per spec §6.1. Order is product-critical — matches BC.Game
// reference baseline. `all` is the default view.
export const CHIPS: ChipItem[] = [
  { key: 'all',    label: 'Hot',    icon: '🔥' },
  { key: 'SLOTS',  label: 'Slots',  icon: '🎰' },
  { key: 'LIVE',   label: 'Live',   icon: '🎥' },
  { key: 'TABLE',  label: 'Table',  icon: '🃏' },
  { key: 'FISH',   label: 'Fish',   icon: '🐟' },
  { key: 'ARCADE', label: 'Arcade', icon: '🕹️' },
  { key: 'POKER',  label: 'Poker',  icon: '♣️' },
  { key: 'BINGO',  label: 'Bingo',  icon: '🎱' },
];

export const SECTION_ICONS: Record<string, string> = {
  hot: '🔥', new: '✨', slots: '🎰', live: '🎥',
  table: '🃏', fish: '🐟', arcade: '🕹️', poker: '♣️', bingo: '🎱',
};

// ---------------------------------------------------------------------------
// Normalizers — map messy server payloads into view-models.
// ---------------------------------------------------------------------------

export function coerceList(v: GameListShape): RawGame[] {
  if (!v) return [];
  if (Array.isArray(v)) return v;
  return v.list ?? v.rows ?? v.records ?? [];
}

export function mapGame(g: RawGame, fallbackVendor = ''): GameVo {
  const id = String(
    g.gameId ?? g.id
    ?? `${g.platformNo ?? fallbackVendor}-${g.gameName ?? g.name ?? Math.random()}`,
  );
  const title = String(g.gameName ?? g.name ?? 'Untitled');
  const vendor = String(g.platformName ?? g.vendor ?? fallbackVendor ?? '');
  const vendorCode = String(g.platformNo ?? g.vendorCode ?? '');
  const imgUrl = String(g.logo ?? g.imgUrl ?? g.picUrl ?? '');
  const category = g.typeNo
    ? normalizeType(g.typeNo)
    : g.category ? normalizeType(g.category) : undefined;
  const badge: GameVo['badge'] =
    g.isNew ? 'NEW'
    : (g.isHot || g.hot) ? 'HOT'
    : undefined;
  // Favorites are keyed by provider `gameNo`; numeric `id` is a local PK.
  // Fall back to the display id when the source list omits game_no (legacy
  // `/queryHotGameList` shape) — the backend `upsert` is still idempotent.
  const gameNo = g.gameNo ?? (typeof g.id === 'string' ? g.id : undefined);
  return { id, gameNo, title, vendor, vendorCode, imgUrl, category, badge };
}

export function mapBanner(b: RawBanner, idx: number): BannerItem {
  const id = b.bannerId ?? b.id ?? `b-${idx}`;
  // Keep banners even when pic is null — BE uploads are optional and the
  // tenant admin ships title-only banners frequently. The carousel
  // renders a branded gradient placeholder for those; filtering them
  // out silently drops the linkAdr+title the admin did configure.
  const imgUrl = b.pic ?? b.picUrl ?? b.imgUrl ?? b.img ?? '';
  const linkUrl = b.linkAdr ?? b.link ?? b.linkUrl ?? undefined;
  const alt = b.title ?? b.name ?? b.banner_name ?? '';
  return { id, imgUrl: imgUrl ?? '', linkUrl: linkUrl ?? undefined, alt: alt ?? '' };
}

export function mapPromo(p: RawPromo): PromoVo {
  return {
    id: String(p.id ?? Math.random()),
    title: String(p.title ?? p.name ?? 'Promotion'),
    subtitle: p.subtitle ?? p.summary,
    imgUrl: p.picUrl ?? p.imgUrl,
    linkUrl: p.linkUrl ?? p.url,
    tag: p.tag,
  };
}

// ---------------------------------------------------------------------------
// Tenant-aware fallback banners — rendered when the backend returns 0 rows
// (spec §6.1: never leave rails blank).
// ---------------------------------------------------------------------------

export function buildHouseBanners(brandName: string, welcomeBonus: string): BannerItem[] {
  return [
    {
      id: 'house-welcome',
      imgUrl: '',
      linkUrl: '/register',
      alt: `Welcome bonus ${welcomeBonus} at ${brandName}`,
    },
    {
      id: 'house-refer',
      imgUrl: '',
      linkUrl: '/invite',
      alt: 'Invite friends and earn commission',
    },
  ];
}

// ---------------------------------------------------------------------------
// Chip merging — respect server ordering but keep the 8-chip spec baseline.
// ---------------------------------------------------------------------------

export function mergeChips(serverTypes: RawGameType[]): ChipItem[] {
  if (!serverTypes.length) return CHIPS;
  const merged: ChipItem[] = [CHIPS[0]];
  for (const t of serverTypes) {
    const canonical = normalizeType(t.typeNo ?? t.code ?? t.typeName);
    if (merged.some(m => m.key === canonical)) continue;
    const preset = CHIPS.find(c => c.key === canonical);
    merged.push(preset ?? {
      key: canonical,
      label: t.typeName ?? t.name ?? canonical,
      icon: SECTION_ICONS[canonical.toLowerCase()],
    });
  }
  for (const c of CHIPS.slice(1)) {
    if (!merged.some(m => m.key === c.key)) merged.push(c);
  }
  return merged;
}

export function chipLabelFor(key: string, chips: ChipItem[]): string {
  return chips.find(c => c.key === key)?.label ?? key;
}
