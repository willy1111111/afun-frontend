import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useBrand } from '../../brand/BrandContext';
import api from '../../apis/services';
import { cachedGet, invalidate } from '../../apis/cache';
import BottomSheet from '../../components/BottomSheet';
import EmptyState from '../../components/EmptyState';
import PromoHero from '../../components/PromoHero';
import type { PromoHeroSlide } from '../../components/PromoHero';
import PromoGridCard from '../../components/PromoGridCard';
import type { PromoBadge } from '../../components/PromoGridCard';
import FaqCollapsible from '../../components/FaqCollapsible';
import Confetti from '../../components/Confetti';
import RecommendedGames from '../../components/RecommendedGames';
import { track } from '../../utils/track';
import {
  activityKeyFromCode,
  ACTIVITY_ROUTE,
  isActivityKey,
  type ActivityKey,
} from './adapters/registry';
import './Promo.scss';

/**
 * Promotions page (C-side) — rebuilt per Phase 3 brief.
 *
 * Sections:
 *  1. Rotating hero banner (3 slides, CSS gradients + sparkles)
 *  2. Category pill filter
 *  3. 2-column grid of PromoGridCard
 *  4. FAQ accordion (How it works)
 *  5. Footer support CTA strip
 *
 * Wiring:
 *  - `GET /activity/wap/list` feeds the grid.
 *  - Tapping a card opens a BottomSheet with full rules + "Claim" action.
 *  - Claim flow: optimistic UI → `POST /activity/wap/{type}/claim` → confetti
 *    + balance refresh on success; revert + surface error banner on failure.
 *  - Empty BE payload (wj02/demo02) → curated preview cards synthesised from
 *    the current tenant's `brand.welcomeBonus`.
 */

// ----- Types --------------------------------------------------------------

type PromoType = 'deposit' | 'cashback' | 'freespins' | 'tournament' | 'vip';

/**
 * `PromoDto` is intentionally permissive — the BE layers have varied
 * between snake_case (`activity_type`, `expired_time`, `sub_title`) and
 * camelCase (`activityType`, `expiredTime`, `subTitle`) depending on
 * whether the upstream DTO got a `rename_all = "camelCase"` attribute.
 * We now read both so the Promo page stays resilient if one side
 * regresses, and so this doesn't have to ship in lockstep with a BE
 * redeploy.
 */
interface PromoDto {
  id: string | number;
  title: string;
  description?: string;
  sub_title?: string;
  subTitle?: string;
  type?: string;
  activity_type?: number | string;
  activityType?: number | string;
  category?: string;
  imgUrl?: string;
  logo?: string;
  endAt?: string;
  expired_time?: number | string;
  expiredTime?: number | string;
  start_time?: number | string;
  startTime?: number | string;
  claimed?: boolean;
  claimable?: boolean;
  status?: number | string;
  rules?: string;
  activity_desc?: string;
  activityDesc?: string;
  /** Backend's own suggested claim endpoint slug, else we infer from type. */
  claimSlug?: string;
}

interface UiPromo {
  id: string | number;
  title: string;
  description: string;
  category: string;
  type: PromoType | 'other';
  gradient: string;
  imgUrl?: string;
  badge: PromoBadge;
  /** Absolute ms timestamp — derive secsLeft live so the sheet countdown is accurate. */
  endAtMs?: number;
  rules: string;
  claimSlug: string;
  isPreview: boolean;
  /**
   * V11 P1 — canonical activityKey. When set, clicking the card navigates
   * to the unified skeleton page (`/promo/:activityKey`) or the activity's
   * standalone page (e.g. `/vip`). Absent ⇒ legacy BottomSheet flow.
   */
  activityKey?: ActivityKey;
}

// ----- Static config ------------------------------------------------------

/** Filter keys — labels resolved at render time via i18n. */
const FILTER_KEYS = ['all', 'deposit', 'cashback', 'freespins', 'tournament', 'vip'] as const;
const FILTER_LABEL_KEY: Record<typeof FILTER_KEYS[number], string> = {
  all: 'promo.filterAll',
  deposit: 'promo.filterDeposit',
  cashback: 'promo.filterCashback',
  freespins: 'promo.filterFreespins',
  tournament: 'promo.filterTournament',
  vip: 'promo.filterVip',
};

const GRADIENTS: Record<string, string> = {
  deposit:    'linear-gradient(135deg, #FF6B35 0%, #FFD166 100%)',
  cashback:   'linear-gradient(135deg, #f59e0b 0%, #ef4444 100%)',
  freespins:  'linear-gradient(135deg, #6366f1 0%, #a78bfa 100%)',
  tournament: 'linear-gradient(135deg, #14b8a6 0%, #0284c7 100%)',
  vip:        'linear-gradient(135deg, #ec4899 0%, #8b5cf6 100%)',
  other:      'linear-gradient(135deg, #2dee88 0%, #0b9d4a 100%)',
};

const FAQ_ITEMS = [
  {
    q: 'How do I claim a promotion?',
    a: 'Tap any promo card to read its rules and wagering requirements, then tap Claim. Your bonus is credited instantly and you can start playing right away.',
  },
  {
    q: 'Can I claim more than one promotion at a time?',
    a: 'Yes — most promos stack. Exceptions are called out in the rules section (e.g. a first-deposit bonus cannot combine with another welcome offer).',
  },
  {
    q: 'What happens if I miss a time-limited promo?',
    a: 'Ongoing promos stay available indefinitely. Limited-time offers display a red countdown badge — once the timer hits zero the offer moves to the archive.',
  },
];

// ----- Helpers ------------------------------------------------------------

function inferType(raw: string | undefined): PromoType | 'other' {
  if (!raw) return 'other';
  const r = raw.toLowerCase();
  if (r.includes('deposit') || r === 'welcome' || r === 'reload' || r.includes('welcome')) return 'deposit';
  if (r.includes('cash') || r === 'rebate' || r.includes('rebate')) return 'cashback';
  if (r.includes('spin') || r === 'freespin' || r === 'freespins') return 'freespins';
  if (r.includes('tour') || r.includes('race')) return 'tournament';
  if (r.includes('vip')) return 'vip';
  return 'other';
}

/**
 * Map the BE's numeric `activity_type` (also emitted as `activityType`
 * under the newer camelCase serializer) to our string vocabulary. The
 * numeric encoding is owned by the merchant admin: 1=welcome/deposit,
 * 2=cashback/rebate, 3=freespins, 4=tournament, 5=vip. Unknown codes
 * fall through to string inference on the activity name.
 */
function activityTypeFromCode(code: number | string | undefined): PromoType | 'other' | undefined {
  if (code == null) return undefined;
  const n = typeof code === 'number' ? code : parseInt(String(code), 10);
  if (!isFinite(n)) return undefined;
  switch (n) {
    case 1: return 'deposit';
    case 2: return 'cashback';
    case 3: return 'freespins';
    case 4: return 'tournament';
    case 5: return 'vip';
    default: return undefined;
  }
}

function toBadge(p: PromoDto, endAtMs?: number): PromoBadge {
  if (p.claimed) return 'claimed';
  if (endAtMs != null) {
    const secsLeft = Math.floor((endAtMs - Date.now()) / 1000);
    if (secsLeft > 0 && secsLeft <= 86400) return 'ends-24h';
  }
  // Treat BE `status = 1` (active) as claimable when the explicit
  // `claimable` flag is absent. Everything else → ongoing.
  const statusN = typeof p.status === 'number'
    ? p.status
    : p.status ? parseInt(String(p.status), 10) : NaN;
  if (p.claimable === true || (p.claimable === undefined && statusN === 1)) {
    return 'claimable';
  }
  if (p.claimable !== false) return 'claimable';
  return 'ongoing';
}

function toUi(p: PromoDto): UiPromo {
  // Resolve type from (BE code) → (explicit string) → (name heuristic).
  const typeFromCode = activityTypeFromCode(p.activityType ?? p.activity_type);
  const typeFromStr = inferType(p.type || p.category);
  const t: PromoType | 'other' = typeFromCode ?? typeFromStr ?? 'other';

  // V11 P1 — map to canonical activityKey when we can. The BE's free-form
  // `type` string sometimes already matches (e.g. "first-deposit"); the
  // legacy numeric `activity_type` code (1=welcome/deposit …) is routed
  // via registry.ts. Unknowns stay undefined and fall into the old sheet.
  const rawKeyCandidates = [p.type, p.category]
    .filter((x): x is string => typeof x === 'string')
    .map(s => s.trim().toLowerCase().replace(/_/g, '-'));
  const keyFromStr = rawKeyCandidates.find(s => isActivityKey(s)) as ActivityKey | undefined;
  const keyFromCode = activityKeyFromCode(p.activityType ?? p.activity_type);
  const activityKey: ActivityKey | undefined = keyFromStr ?? keyFromCode ?? undefined;

  // BE may send `expired_time` (ms int), `expiredTime`, or legacy `endAt`
  // (string). Normalise to a ms number or undefined.
  const rawExp =
    p.expiredTime ?? p.expired_time ?? p.endAt;
  let endAtMs: number | undefined;
  if (rawExp != null) {
    const n = typeof rawExp === 'number' ? rawExp : Date.parse(String(rawExp));
    if (isFinite(n) && n > 0) endAtMs = n;
  }

  // Same merge for title/subtitle across snake/camel renames.
  const description =
    p.description ?? p.subTitle ?? p.sub_title ?? '';
  const rules =
    p.rules ?? p.activityDesc ?? p.activity_desc ?? description ?? '';

  // BE `logo: ""` empty string would make `<img src="">` request the
  // current page URL (→ 404 in the console even though nothing breaks).
  // Collapse empties to undefined so the component's placeholder path
  // kicks in instead of a broken fetch.
  const logoUrl = (p.imgUrl ?? p.logo ?? '').trim() || undefined;

  return {
    id: p.id,
    title: p.title,
    description,
    category: (p.category || (typeof t === 'string' ? t : 'Promo') || 'Promo').toString(),
    type: t,
    gradient: GRADIENTS[t],
    imgUrl: logoUrl,
    badge: toBadge(p, endAtMs),
    endAtMs,
    rules,
    claimSlug: p.claimSlug || t,
    isPreview: false,
    activityKey,
  };
}

function buildFallbackCards(welcomeBonus: string): UiPromo[] {
  // Curated preview cards synthesised from brand.welcomeBonus. These satisfy
  // §"fallback when /activity/wap/list returns empty" and are flagged so the
  // claim button only routes to the Deposit page (no fake POSTs).
  //
  // V11 P1 — each fallback card now carries the canonical activityKey so
  // clicking it routes to the unified skeleton page. The legacy
  // BottomSheet is only a fallback for cards without a resolvable key.
  return [
    {
      id: 'fb-welcome',
      title: `${welcomeBonus} Welcome Bonus`,
      description: 'Get up to ₱500 on your first top-up — bonus lands automatically.',
      category: 'First Deposit',
      type: 'deposit',
      gradient: GRADIENTS.deposit,
      badge: 'preview',
      rules: `Deposit any amount up to the cap and receive a 100% match up to ${welcomeBonus}. Wagering requirement: 20x bonus. Valid for 14 days after claim.`,
      claimSlug: 'deposit',
      isPreview: true,
      activityKey: 'first-deposit',
    },
    {
      id: 'fb-cashback',
      title: 'Weekly Cashback',
      description: 'Get up to 10% of your weekly net losses back every Monday.',
      category: 'Cashback',
      type: 'cashback',
      gradient: GRADIENTS.cashback,
      badge: 'preview',
      rules: 'Net losses from the previous week are calculated at 00:00 PHT every Monday. Minimum claimable ₱25. Paid directly to main wallet.',
      claimSlug: 'cashback',
      isPreview: true,
      activityKey: 'cashback',
    },
    {
      id: 'fb-tournament',
      title: 'Weekend Slot Race',
      description: 'Compete on eligible slots from Friday to Sunday — prize pool up to ₱3,000.',
      category: 'Tournament',
      type: 'tournament',
      gradient: GRADIENTS.tournament,
      badge: 'preview',
      rules: 'Entry opens Friday 12:00 PHT, closes Sunday 23:59. Leaderboard ranks by total bet; top 10 win the pool. Eligible: SLOTS category.',
      claimSlug: 'tournament',
      isPreview: true,
      activityKey: 'tournament',
    },
    {
      id: 'fb-signin',
      title: 'Daily Sign-In',
      description: 'Sign in every day for 7 days — rewards grow each day.',
      category: 'Sign-In',
      type: 'other',
      gradient: GRADIENTS.other,
      badge: 'preview',
      rules: 'Days 1–7 pay ₱50 / ₱75 / ₱100 / ₱120 / ₱150 / ₱200 / ₱500. Miss a day and your streak resets.',
      claimSlug: 'signin',
      isPreview: true,
      activityKey: 'sign-in',
    },
    {
      id: 'fb-vip',
      title: 'VIP Rewards',
      description: 'Climb VIP tiers and unlock weekly / monthly cash rewards.',
      category: 'VIP',
      type: 'vip',
      gradient: GRADIENTS.vip,
      badge: 'preview',
      rules: 'Every bet counts toward VIP progress. Weekly salary, monthly salary, and level-up bonuses scale with your tier.',
      claimSlug: 'vip',
      isPreview: true,
      activityKey: 'vip',
    },
    {
      id: 'fb-invite',
      title: 'Invite & Earn',
      description: 'Earn every time a friend signs up and deposits — tiered bonuses.',
      category: 'Referral',
      type: 'other',
      gradient: GRADIENTS.other,
      badge: 'preview',
      rules: 'Share your referral link to earn ₱20 per signup, ₱50 per first deposit, plus milestone bonuses at 5 / 10 friends.',
      claimSlug: 'invite',
      isPreview: true,
      activityKey: 'invite',
    },
  ];
}

function fmtCountdown(sec: number): string {
  if (sec <= 0) return '00:00:00';
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * PRD §10.2 — "Best for:" scene tag. Maps our internal `type` to a
 * user-legible audience line so each card answers "is this for me?"
 * at a glance. Returning empty string opts the card out.
 */
function bestForLabel(type: UiPromo['type']): string {
  switch (type) {
    case 'deposit':    return 'New players';
    case 'cashback':   return 'Daily return';
    case 'freespins':  return 'Slots fans';
    case 'tournament': return 'Competitive';
    case 'vip':        return 'VIP members';
    default:           return '';
  }
}

// ----- Page ---------------------------------------------------------------

export default function Promotions() {
  const nav = useNavigate();
  const brand = useBrand();
  const { t } = useTranslation();

  // V11 P2 Step 6 (take 2) — previously this page used useFetch which
  // had its own fetch path and bypassed the shared 60 s TTL cache. The
  // symptom user hit: entering /promo/first-deposit populated the
  // cache, going back to /promo still fired a fresh /list call via
  // useFetch, and then /promo/cashback's adapter call missed as well.
  // Route the list-page fetch through cachedGet so all three surfaces
  // (this page + first-deposit adapter + cashback adapter) share a
  // single in-flight promise and a single TTL entry.
  const [data, setData] = useState<PromoDto[] | { list?: PromoDto[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const refetch = useCallback(() => {
    // Drop the cache entry so we pay for a fresh fetch on the next run.
    invalidate('/activity/wap/list');
    setLoading(true);
    cachedGet('/activity/wap/list', () =>
      api.get<PromoDto[] | { list?: PromoDto[] }>('/activity/wap/list'),
    )
      .then((resp: any) => {
        setData((resp?.data ?? resp) as PromoDto[] | { list?: PromoDto[] });
        setError(null);
      })
      .catch((e: Error) => setError(e))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    cachedGet('/activity/wap/list', () =>
      api.get<PromoDto[] | { list?: PromoDto[] }>('/activity/wap/list'),
    )
      .then((resp: any) => {
        if (cancelled) return;
        setData((resp?.data ?? resp) as PromoDto[] | { list?: PromoDto[] });
        setError(null);
      })
      .catch((e: Error) => {
        if (!cancelled) setError(e);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const [filter, setFilter] = useState<string>('all');
  const [sheetPromo, setSheetPromo] = useState<UiPromo | null>(null);

  /**
   * V11 P1 — unified click handler. If the card has a resolved
   * `activityKey`, route to the canonical surface (skeleton page under
   * `/promo/:activityKey`, or the activity's standalone page per
   * `ACTIVITY_ROUTE`). Otherwise fall back to the legacy BottomSheet so
   * activities we haven't migrated still work.
   */
  const openPromo = useCallback(
    (p: UiPromo, source: { surface: string; section?: string; via?: string }) => {
      track('promo_click_card', {
        surface: source.surface,
        section: source.section,
        id: p.id,
        type: p.type,
        activityKey: p.activityKey,
        via: source.via,
      });
      if (p.activityKey) {
        const route = ACTIVITY_ROUTE[p.activityKey];
        if (route === 'skeleton') {
          nav(`/promo/${p.activityKey}`);
          return;
        }
        if (typeof route === 'string') {
          nav(route);
          return;
        }
      }
      // Legacy path: BE card with no activityKey resolution.
      setSheetPromo(p);
    },
    [nav],
  );
  // PRD §16 — one `promo_sheet_view` per open (not per render). The ref
  // tracks the last sheeted promo id; if it changes we fire.
  const sheetFiredRef = useRef<string | number | null>(null);
  useEffect(() => {
    if (!sheetPromo) { sheetFiredRef.current = null; return; }
    if (sheetFiredRef.current === sheetPromo.id) return;
    sheetFiredRef.current = sheetPromo.id;
    track('promo_sheet_view', { id: sheetPromo.id, type: sheetPromo.type });
  }, [sheetPromo]);
  const [claimState, setClaimState] = useState<Record<string, 'idle' | 'pending' | 'claimed' | 'error'>>({});
  const [claimError, setClaimError] = useState<string | null>(null);
  const [confettiTick, setConfettiTick] = useState(0);
  const [now, setNow] = useState(Date.now());

  // Tick once per second so countdown badges animate. Cheap because we only
  // render strings on the open sheet — the grid badge reads `now` lazily.
  const tickRef = useRef<number | null>(null);
  useEffect(() => {
    tickRef.current = window.setInterval(() => setNow(Date.now()), 1000);
    return () => { if (tickRef.current) window.clearInterval(tickRef.current); };
  }, []);

  // Normalise BE shape (array OR { list: [] }) → UiPromo[], with fallback.
  const rawPromos: PromoDto[] = useMemo(() => {
    if (!data) return [];
    if (Array.isArray(data)) return data;
    return (data as any)?.list ?? [];
  }, [data]);

  const promos: UiPromo[] = useMemo(() => {
    if (rawPromos.length > 0) return rawPromos.map(toUi);
    // Empty-tenant fallback (wj02 / demo02).
    return buildFallbackCards(brand.welcomeBonus);
  }, [rawPromos, brand.welcomeBonus]);

  // PRD §16 — impression events once the promo list resolves.
  //
  // MUST sit below `promos` because the dep array `[promos]` is
  // evaluated inline at render time. An earlier version put this
  // useEffect above the `const promos = useMemo(...)` declaration,
  // which — under the minifier's aggressive const-before-use
  // checking — threw `Cannot access 'p' before initialization` and
  // whited out the entire Promotions page. Only hoist above if the
  // reference can be made lazy (e.g. wrapped in a callback).
  const viewFiredRef = useRef(false);
  useEffect(() => {
    if (viewFiredRef.current) return;
    if (!promos.length) return;
    viewFiredRef.current = true;
    const claimableCount = promos.filter(
      p => p.badge === 'claimable' || p.badge === 'ends-24h',
    ).length;
    track('promo_view', { total: promos.length, claimable: claimableCount });
    if (claimableCount > 0) track('promo_view_claimable', { count: claimableCount });
  }, [promos]);

  // PRD §9.3 — pick ONE hero activity instead of rotating 3 equal slides.
  // Priority: expiring-soon > claimable > first non-claimed > first entry.
  // The real `PromoBadge` enum is
  //   'claimable' | 'claimed' | 'ongoing' | 'ends-24h' | 'preview'
  // — an earlier version of this code used the invented literals `'claim'`
  // / `'new'` (which never matched), so the "pick claimable" branch fell
  // through and everything bucketed into `play-unlock` below.
  const heroActivity = useMemo<UiPromo | null>(() => {
    if (!promos.length) return null;
    const endingSoon = promos.find(p => p.badge === 'ends-24h');
    if (endingSoon) return endingSoon;
    const claimable = promos.find(p => p.badge === 'claimable');
    if (claimable) return claimable;
    const unclaimed = promos.find(p => p.badge !== 'claimed');
    return unclaimed ?? promos[0];
  }, [promos]);
  const heroSlides: PromoHeroSlide[] = useMemo(() => {
    if (!heroActivity) return [];
    return [{
      id: heroActivity.id,
      eyebrow: heroActivity.category,
      title: heroActivity.title,
      subtitle: heroActivity.description,
      ctaLabel: heroActivity.badge === 'claimed' ? 'View' : 'Claim now',
      gradient: heroActivity.gradient,
      onClick: () => openPromo(heroActivity, { surface: 'hero' }),
    }];
  }, [heroActivity, openPromo]);

  const filtered = useMemo(() => {
    if (filter === 'all') return promos;
    return promos.filter(p => p.type === filter);
  }, [promos, filter]);

  // PRD §9.5 — 3-tier grouping, by activity SEMANTICS, not by API badge.
  //
  //   Claim now       — pure-grant promos (deposit / welcome / reload /
  //                     ends-24h). You top up once → reward lands.
  //   Play to unlock  — promos that require gameplay to materialise
  //                     (cashback, rebate, freespins, tournaments). The
  //                     bonus only accrues as you play.
  //   VIP & Ongoing   — VIP tiers + anything the user has already
  //                     claimed this cycle (kept reachable, de-emphasised).
  //
  // Earlier revisions tier-tagged by `badge === 'claimable'`, which
  // collapses on the wj02 tenant — everything's `status = 1` → every
  // card became "Claim now" and `play-unlock` rendered empty. Using
  // activity TYPE as the primary signal matches the user's mental
  // model ("do I need to play first or not?") and guarantees the three
  // sections reflect real differences in what the user has to do next.
  const groupedSections = useMemo(() => {
    const claimNow: UiPromo[] = [];
    const playUnlock: UiPromo[] = [];
    const vipOngoing: UiPromo[] = [];
    for (const p of filtered) {
      if (p.type === 'vip' || p.badge === 'claimed') {
        vipOngoing.push(p);
      } else if (
        // Grant-on-completion types: you have to play or bet first.
        p.type === 'cashback' ||
        p.type === 'freespins' ||
        p.type === 'tournament'
      ) {
        playUnlock.push(p);
      } else if (
        // Grant-on-deposit or imminent-expiry types go in the top tier.
        p.type === 'deposit' ||
        p.badge === 'ends-24h' ||
        p.badge === 'claimable'
      ) {
        claimNow.push(p);
      } else {
        // Everything else (type='other', badge='ongoing'/'preview')
        // defaults to play-unlock rather than claim-now so generic
        // ongoing promos don't inflate the claim-now bucket.
        playUnlock.push(p);
      }
    }
    return [
      { key: 'claim-now',    title: 'Claim now',         items: claimNow },
      { key: 'play-unlock',  title: 'Play to unlock',    items: playUnlock },
      { key: 'vip-ongoing',  title: 'VIP & Ongoing',     items: vipOngoing },
    ].filter(s => s.items.length > 0);
  }, [filtered]);

  // ----- Claim wiring -----------------------------------------------------

  const handleClaim = useCallback(
    async (p: UiPromo) => {
      if (p.isPreview) {
        // Preview cards just bounce to the relevant CTA surface.
        setSheetPromo(null);
        if (p.claimSlug === 'deposit') nav('/deposit');
        else if (p.claimSlug === 'invite') nav('/invite');
        else nav('/vip');
        return;
      }
      const key = String(p.id);
      // Optimistic: flip to claimed immediately, revert if BE rejects.
      setClaimState(s => ({ ...s, [key]: 'pending' }));
      setClaimError(null);
      try {
        const resp: any = await api.post(`/activity/wap/${p.claimSlug}/claim`, { id: p.id });
        if (resp && typeof resp.code === 'number' && resp.code !== 0 && resp.code !== 200) {
          throw new Error(resp.message || `code=${resp.code}`);
        }
        setClaimState(s => ({ ...s, [key]: 'claimed' }));
        setConfettiTick(t => t + 1);
        // Trigger a balance refresh — BalancePill observes the 'afun:balance'
        // custom event. If no one listens it's a no-op.
        window.dispatchEvent(new CustomEvent('afun:balance'));
      } catch (e: any) {
        setClaimState(s => ({ ...s, [key]: 'error' }));
        setClaimError(e?.message || t('promo.claimFailed'));
      }
    },
    [nav, t],
  );

  // Apply optimistic state into the displayed promos.
  const displayed = useMemo(
    () => filtered.map(p => {
      const state = claimState[String(p.id)];
      if (state === 'claimed') return { ...p, badge: 'claimed' as PromoBadge };
      return p;
    }),
    [filtered, claimState],
  );

  // ----- Render -----------------------------------------------------------

  return (
    <div className="promo-page">
      <header className="promo-page__header">
        <h1 className="promo-page__title">{t('promo.title')}</h1>
        <p className="promo-page__lede">
          {t('promo.lede')}
        </p>
      </header>

      {heroSlides.length > 0 && <PromoHero slides={heroSlides} />}

      {/* PRD §9.4 — Recommended for this offer strip. Pinned right under
          the hero so "which promo is for me → what do I actually play"
          becomes one scroll, not two pages. Activity type threads through
          to the recommendation engine so the pool is contextual. */}
      {heroActivity && (
        <RecommendedGames
          activityType={heroActivity.type}
          surface="promo_list"
          title="Recommended for this offer"
          testid="promo-recommended"
        />
      )}

      <nav className="promo-page__filters" aria-label={t('promo.title')}>
        {FILTER_KEYS.map(key => (
          <button
            key={key}
            type="button"
            className={`promo-page__filter${filter === key ? ' is-active' : ''}`}
            onClick={() => setFilter(key)}
            aria-pressed={filter === key}
          >
            {t(FILTER_LABEL_KEY[key])}
          </button>
        ))}
      </nav>

      {loading && (
        <div className="promo-page__grid">
          {[0, 1, 2, 3].map(i => (
            <div key={i} className="promo-page__skeleton" aria-hidden />
          ))}
        </div>
      )}

      {error && !loading && (
        <EmptyState
          title={t('promo.couldntLoad')}
          subtitle={t('promo.checkConnection')}
          glyph="⚠️"
          cta={{ label: t('common.retry'), onClick: refetch }}
        />
      )}

      {!loading && !error && displayed.length === 0 && (
        <EmptyState
          title={t('promo.noActive')}
          subtitle={t('promo.checkBack')}
          glyph="🎁"
          cta={{ label: t('promo.browseGames'), onClick: () => nav('/casino') }}
        />
      )}

      {!loading && !error && displayed.length > 0 && (
        // PRD §9.5 — 3-tier grouping replaces the old flat grid. Claim
        // now → Play to unlock → VIP & Ongoing. `groupedSections` is
        // pre-filtered and excludes empty sections so short tenants
        // don't render orphaned headers. The displayed.map stayed the
        // shape we emit per card (optimistic state), so we flow it
        // through per-section via a quick id map.
        (() => {
          const byId = new Map(displayed.map(p => [String(p.id), p]));
          return (
            <div className="promo-page__sections" data-testid="promo-sections">
              {groupedSections.map(sec => (
                <section
                  key={sec.key}
                  className={`promo-page__section promo-page__section--${sec.key}`}
                  data-testid={`promo-section-${sec.key}`}
                  aria-label={sec.title}
                >
                  <header className="promo-page__section-header">
                    <h3 className="promo-page__section-title">{sec.title}</h3>
                    <span className="promo-page__section-count">{sec.items.length}</span>
                  </header>
                  <div className="promo-page__grid">
                    {sec.items.map(raw => {
                      const p = byId.get(String(raw.id)) ?? raw;
                      // PRD §10.2 — "Best for:" scene tag. Derived from
                      // promo type so it never lies about what the promo
                      // actually targets.
                      const bestFor = bestForLabel(p.type);
                      return (
                        <PromoGridCard
                          key={p.id}
                          id={p.id}
                          title={p.title}
                          description={bestFor ? `Best for: ${bestFor} · ${p.description}` : p.description}
                          category={p.category}
                          badge={p.badge}
                          gradient={p.gradient}
                          imgUrl={p.imgUrl}
                          onClick={() => openPromo(p, { surface: 'list', section: sec.key })}
                          onClaim={() => openPromo(p, { surface: 'list', section: sec.key, via: 'cta' })}
                          ctaLabel={
                            sec.key === 'claim-now'   ? 'Claim now' :
                            sec.key === 'play-unlock' ? 'Play to unlock' :
                            p.badge === 'claimed'     ? 'View details' :
                            (p.isPreview ? t('promo.learnMore') : t('promo.claim'))
                          }
                        />
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          );
        })()
      )}

      <div className="promo-page__faq-wrap">
        <FaqCollapsible title={t('promo.howItWorks')} items={FAQ_ITEMS} />
      </div>

      <section className="promo-page__cta-strip">
        <div>
          <h4>{t('promo.gotQuestions')}</h4>
          <p>{t('promo.supportOnline')}</p>
        </div>
        <button
          type="button"
          className="promo-page__cta-strip-btn"
          onClick={() => nav('/support')}
        >
          {t('promo.contactSupport')}
        </button>
      </section>

      <BottomSheet
        open={!!sheetPromo}
        onClose={() => { setSheetPromo(null); setClaimError(null); }}
        title={sheetPromo?.title}
        snapPoints={['auto']}
      >
        {sheetPromo && (() => {
          const key = String(sheetPromo.id);
          const state = claimState[key] ?? 'idle';
          const effectiveBadge = state === 'claimed' ? 'claimed' : sheetPromo.badge;
          const ctaDisabled = state === 'pending' || effectiveBadge === 'claimed';
          const ctaLabel = sheetPromo.isPreview
            ? t('promo.learnMore')
            : state === 'pending' ? t('promo.claiming')
            : state === 'claimed' || effectiveBadge === 'claimed' ? t('promo.claimedCheck')
            : t('promo.claimName', { name: sheetPromo.title });
          // `now` (Date.now() tick) re-renders this block once a second so
          // the countdown text is live. We derive seconds-left fresh each
          // frame from the promo's absolute endAt timestamp.
          const secsLeft = sheetPromo.endAtMs != null
            ? Math.max(0, Math.floor((sheetPromo.endAtMs - now) / 1000))
            : undefined;
          return (
            <div className="promo-sheet">
              <div className="promo-sheet__hero" style={{ background: sheetPromo.gradient }}>
                <span className="promo-sheet__cat">{sheetPromo.category}</span>
                <span className="promo-sheet__title">{sheetPromo.title}</span>
                {sheetPromo.isPreview && <span className="promo-sheet__preview">{t('promo.preview')}</span>}
              </div>
              {secsLeft !== undefined && secsLeft > 0 && (
                <div className="promo-sheet__countdown">
                  <span>{t('promo.endsIn')}</span>
                  <b>{fmtCountdown(secsLeft)}</b>
                </div>
              )}
              <section className="promo-sheet__section">
                <h5>{t('promo.overview')}</h5>
                <p>{sheetPromo.description}</p>
              </section>
              <section className="promo-sheet__section">
                <h5>{t('promo.rules')}</h5>
                <p>{sheetPromo.rules || t('promo.seeHelp')}</p>
              </section>
              {claimError && (
                <div className="promo-sheet__err" role="alert">{claimError}</div>
              )}
              <button
                type="button"
                className="promo-sheet__cta"
                disabled={ctaDisabled}
                onClick={() => handleClaim(sheetPromo)}
              >
                {ctaLabel}
              </button>
            </div>
          );
        })()}

        {/* PRD §11 — Best games for this offer. 3 tiles in grid variant
            under the rules section so the sheet doesn't end on a rules
            wall. Same recommendation engine as the page strip, scoped
            to the active promo's type. `surface="promo_sheet"` segments
            the analytics. */}
        {sheetPromo && (
          <RecommendedGames
            activityType={sheetPromo.type}
            surface="promo_sheet"
            title="Best games for this offer"
            variant="grid"
            limit={3}
            testid="promo-sheet-recommended"
          />
        )}
      </BottomSheet>

      <Confetti trigger={confettiTick} />
    </div>
  );
}
