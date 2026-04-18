import React, {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

import { useBrand } from '../../brand/BrandContext';
import { useFetch } from '../../hooks/useFetch';
import api from '../../apis/services';
import { track } from '../../utils/track';

import BannerCarousel, { type BannerItem } from '../../components/BannerCarousel';
import CategoryChipRail from '../../components/CategoryChipRail';
import LiveWinTicker from '../../components/LiveWinTicker';
import FirstPlayFeedback from '../../components/FirstPlayFeedback';
import RetentionWelcomeSheet from '../../components/RetentionWelcomeSheet';
import {
  hasPlayedBefore, readRetentionVariant, markVisitedToday,
  type RetentionVariant,
} from '../../utils/firstPlay';
import GameGrid, { type GameSection, type GameVo } from '../../components/GameGrid';
import GameRow from '../../components/GameRow';
import EmptyState from '../../components/EmptyState';
import BottomSheet from '../../components/BottomSheet';

import {
  buildHouseBanners, chipLabelFor, CHIPS, coerceList, mapBanner, mapGame, mapPromo,
  mergeChips, SECTION_ICONS,
  type GameListShape, type RawBanner, type RawGame, type RawGameType,
  type RawPromo, type RawVip,
} from './home.data';

import './Home.scss';

// Code-split below-the-fold heavy sections per spec §6.1 performance rules.
const PromoCardsRow = lazy(() => import('../../components/PromoCard'));
const VIPTeaser = lazy(() => import('../../components/VIPTeaser'));
const SupportFAB = lazy(() => import('../../components/SupportFAB'));
// Daily Rewards widget — below Hero now (PRD §7 demotes content to let
// registration stay the single above-the-fold action).
const DailyRewardsCard = lazy(() => import('../../components/DailyRewardsCard'));
// Tournament teaser — below-the-fold (demoted from its old hero slot).
const TournamentTeaser = lazy(() => import('../../components/TournamentTeaser'));

const LAZY_OFFSET_PX = 200;
const STICKY_REVEAL_SCROLL_PX = 180;

type TaskStatus = 'pending' | 'current' | 'done';

function readToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem('afun_token');
}

// PRD §8.2A: Hero balance should count-up on change, matching AppHeader.
// 600ms ease-out-quart. Respects prefers-reduced-motion.
function useAnimatedNumber(target: number | null): number | null {
  const [display, setDisplay] = useState<number | null>(target);
  const rafRef = useRef<number | null>(null);
  useEffect(() => {
    if (target == null) { setDisplay(null); return; }
    const from = display ?? target;
    const to = target;
    if (from === to) { setDisplay(to); return; }
    const reduce = typeof window !== 'undefined'
      && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce) { setDisplay(to); return; }
    const start = performance.now();
    const DUR = 600;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / DUR);
      const eased = 1 - Math.pow(1 - t, 4);
      setDisplay(from + (to - from) * eased);
      if (t < 1) rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);
  return display;
}

export default function Home() {
  const navigate = useNavigate();
  const brand = useBrand();
  const { t } = useTranslation();

  // Auth state: recompute on render + listen to storage events so sign-in/out
  // in another tab refreshes the Hero without a hard reload.
  const [token, setToken] = useState<string | null>(() => readToken());
  useEffect(() => {
    const onStorage = () => setToken(readToken());
    window.addEventListener('storage', onStorage);
    window.addEventListener('afun:auth', onStorage);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('afun:auth', onStorage);
    };
  }, []);
  const isLoggedIn = !!token;

  const [activeChip, setActiveChip] = useState<string>('all');
  const [previewGame, setPreviewGame] = useState<GameVo | null>(null);
  const [supportsPromo, setSupportsPromo] = useState(false);
  const [supportsVip, setSupportsVip] = useState(false);
  const [showStickyCta, setShowStickyCta] = useState(false);
  const [hasDeposited, setHasDeposited] = useState<boolean | null>(null);
  const [balance, setBalance] = useState<number | null>(null);
  const [memberName, setMemberName] = useState<string | null>(null);
  // PRD §8.2.B — persistent "has placed a bet before" flag. Written by
  // FirstPlayFeedback on first win/loss delta; read here to flip the
  // checklist's `Play a hot game` step to DONE. `afun:first_played`
  // event bridges the in-tab case so the checklist updates without a
  // reload after the user's first bet returns.
  const [firstPlayed, setFirstPlayed] = useState<boolean>(() => hasPlayedBefore());
  useEffect(() => {
    const onEvt = () => setFirstPlayed(true);
    window.addEventListener('afun:first_played', onEvt);
    window.addEventListener('storage', onEvt); // cross-tab sync
    return () => {
      window.removeEventListener('afun:first_played', onEvt);
      window.removeEventListener('storage', onEvt);
    };
  }, []);

  // Retention-polish PRD §5 — retention variant snapshot. Computed once
  // per mount via a lazy initializer so the value is stable across the
  // component's lifetime (and across StrictMode double-invoke — the
  // split read/write utils make this safe). Home then owns the single
  // `markVisitedToday` write below, so subsequent mounts in the same
  // session get 'same-day' as expected.
  const [retentionVariant] = useState<RetentionVariant>(() => readRetentionVariant());
  // Advance the last-visit clock to today exactly once per Home mount.
  // A ref-guarded effect prevents StrictMode double-invoke from
  // running it twice, which would collapse the next `readRetentionVariant`
  // to 'same-day'.
  const visitMarkedRef = useRef(false);
  useEffect(() => {
    if (visitMarkedRef.current) return;
    visitMarkedRef.current = true;
    markVisitedToday();
  }, []);
  const gridSectionRef = useRef<HTMLDivElement | null>(null);
  // PRD §8.2A: animated balance count-up (matches AppHeader behaviour).
  const displayBalance = useAnimatedNumber(balance);

  // PRD §13: fire `home_view` once on mount.
  useEffect(() => {
    track('home_view', { loggedIn: isLoggedIn });
    // Retention PRD §13 — a separate event so retention funnel analytics
    // doesn't have to back-filter `home_view` by firstPlayed. Fires only
    // when the user has already placed a bet (the population retention
    // metrics care about) so acquisition noise stays out of the data set.
    if (hasPlayedBefore()) {
      track('retention_home_view', {});
      // Retention-polish §12 — card impression event. Fires once per mount
      // so card CTR can be computed against this denominator.
      track('retention_card_view', {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ----- Banners -----
  const banners = useFetch<RawBanner[]>('/activity/wap/banner/list', { method: 'GET' });
  const bannerItems = useMemo<BannerItem[]>(() => {
    const mapped = (banners.data ?? []).map(mapBanner);
    return mapped.length ? mapped : buildHouseBanners(brand.brandName, brand.welcomeBonus);
  }, [banners.data, brand.brandName, brand.welcomeBonus]);

  // ----- Chip rail -----
  const gameTypes = useFetch<RawGameType[] | { types?: RawGameType[] }>(
    '/game/wap/getCatalogTypesAndPlatforms',
    { method: 'POST', body: {} },
  );
  const chips = useMemo(() => {
    const raw = gameTypes.data;
    if (Array.isArray(raw)) return mergeChips(raw);
    if (raw && Array.isArray(raw.types)) return mergeChips(raw.types);
    return CHIPS;
  }, [gameTypes.data]);

  // ----- Hot + index games -----
  const indexBody = useMemo(
    () => ({ typeNo: activeChip === 'all' ? undefined : activeChip, pageNo: 1, pageSize: 60 }),
    [activeChip],
  );
  const indexGames = useFetch<GameListShape>(
    '/game/wap/queryGames',
    { method: 'POST', body: indexBody, deps: [activeChip] },
  );
  const hotGames = useFetch<GameListShape>(
    activeChip === 'all' ? '/game/wap/home/p/queryHotGameList' : null,
    { method: 'GET' },
  );

  const sections = useMemo<GameSection[]>(
    () => buildSections(
      activeChip,
      chips,
      indexGames.data,
      hotGames.data,
      indexGames.loading || (activeChip === 'all' && hotGames.loading),
      indexGames.error,
      t,
    ),
    [activeChip, chips, hotGames.data, hotGames.loading, indexGames.data, indexGames.error, indexGames.loading, t],
  );

  // ----- Starter picks (PRD §7.2C: 4-6 curated games in Hero funnel) -----
  const starterGames = useMemo<GameVo[]>(() => {
    const hot = coerceList(hotGames.data).map(g => mapGame(g, 'Hot'));
    const all = coerceList(indexGames.data).map(g => mapGame(g));
    const merged: GameVo[] = [];
    const seen = new Set<string>();
    for (const g of [...hot, ...all]) {
      if (seen.has(g.id)) continue;
      seen.add(g.id);
      merged.push(g);
      if (merged.length >= 6) break;
    }
    return merged;
  }, [hotGames.data, indexGames.data]);

  // ----- Promos (below-the-fold; kept but demoted per PRD §7.2D) -----
  const promos = useFetch<RawPromo[]>(
    supportsPromo ? '/activity/wap/list' : null,
    { method: 'GET' },
  );
  const promoItems = useMemo(
    () => (Array.isArray(promos.data) ? promos.data : []).map(mapPromo).slice(0, 2),
    [promos.data],
  );

  // ----- Active tournament teaser (below-the-fold now) -----
  const tournaments = useFetch<unknown>('/activity/wap/tournament/list', { method: 'GET' });
  const activeTournament = useMemo(() => {
    const now = Date.now();
    const raw = Array.isArray(tournaments.data) ? tournaments.data : [];
    const actives = raw
      .map((r: any) => ({
        id: Number(r?.id ?? 0),
        name: String(r?.name ?? ''),
        subtitle: r?.subtitle ?? null,
        logo: r?.logo ?? null,
        startAt: Number(r?.start_at ?? 0),
        endAt: Number(r?.end_at ?? 0),
        prizePoolCents: Number(r?.prize_pool_cents ?? 0),
        metric: String(r?.metric ?? ''),
        vendorFilter: r?.vendor_filter ?? null,
        typeFilter: r?.type_filter ?? null,
        status: Number(r?.status ?? 0),
        payoutRatios: Array.isArray(r?.payout_ratios) ? r.payout_ratios.map(Number) : null,
      }))
      .filter(tn => tn.status === 1 && tn.startAt <= now && tn.endAt > now);
    actives.sort((a, b) => a.endAt - b.endAt);
    return actives[0] ?? null;
  }, [tournaments.data]);

  // ----- Recently Played + My Favorites (demoted below fold) -----
  const recent = useFetch<unknown>(
    token ? '/member/recent/list?pageIndex=1&pageSize=10' : null,
    { method: 'GET' },
  );
  const favorites = useFetch<unknown>(
    token ? '/member/favorite/list?pageIndex=1&pageSize=10' : null,
    { method: 'GET' },
  );
  const recentItems = useMemo(() => coerceFavOrRecent(recent.data).map(mapFavRecent), [recent.data]);
  const favoriteItems = useMemo(
    () => coerceFavOrRecent(favorites.data).map((g) => ({ ...mapFavRecent(g), isFavorite: true })),
    [favorites.data],
  );

  const vip = useFetch<RawVip>(
    token && supportsVip ? '/member/userVipInfo' : null,
    { method: 'POST', body: {} },
  );
  const vipInfo = useMemo(() => {
    if (!vip.data) return null;
    const d = vip.data;
    return {
      tier: d.level ?? '—',
      tierLabel: d.levelName,
      currentXp: Number(d.currentExp ?? d.xp ?? 0),
      nextXp: Number(d.nextLevelExp ?? d.nextXp ?? 0),
    };
  }, [vip.data]);

  // ----- Balance + deposit state (drives Hero + task checklist when logged in) -----
  //
  // Deliberately the same shape as AppHeader.useBalance — no cancellation
  // guard, no refs. An earlier version of this block had a
  // `balanceCancelledRef` that the effect reset on mount and set to true on
  // unmount; under React 18 StrictMode double-invoke the reset happened
  // *after* the fetch promise had already captured the mid-cleanup `true`
  // value, so the resolve handler early-returned and the Hero state stuck
  // at null while the header pill (which had no such guard) updated fine.
  // Dropping the guard is safe — a stray late setState on an unmounted
  // Home component is a no-op React logs at most as a dev warning.
  const refreshBalance = useCallback(() => {
    if (!isLoggedIn) return;
    api.get<any>('/member/balance')
      .then(r => {
        const d = r?.data ?? {};
        const amt = Number(d.availableAmount ?? d.balance ?? d.available ?? 0);
        setBalance(isFinite(amt) ? amt : 0);
        const total = Number(d.totalDeposit ?? d.depositTotal ?? 0);
        setHasDeposited((isFinite(amt) && amt > 0) || total > 0);
      })
      .catch(() => {
        setBalance(null);
        setHasDeposited(false);
      });
  }, [isLoggedIn]);

  useEffect(() => {
    if (!isLoggedIn) {
      setBalance(null);
      setHasDeposited(null);
      setMemberName(null);
      return;
    }
    // Trigger the /member/balance path too (+1 source of truth, kept in
    // parity with AppHeader's pill so either endpoint landing first fills
    // the Hero). Also listens for `afun:balance` refresh events.
    refreshBalance();
    // Primary source of truth for the Hero status zone: /member/myInfo
    // returns BOTH the account name AND `availableAmount` in one round-trip.
    // Folding balance into the same fetch eliminates the race that left the
    // Hero at `₱--` while /member/balance either didn't resolve or lost the
    // setState under StrictMode double-invoke. When this response lands the
    // welcome copy *and* the balance flip together — user reported Welcome
    // back appearing, so this fetch is known-reliable.
    // Primary source of truth: /member/myInfo returns BOTH the account
    // name AND `availableAmount` in one round-trip. Folding balance into
    // the same fetch eliminates the strict-mode double-invoke race that
    // left the Hero at `₱--` while the header pill's parallel /balance
    // call sometimes lost its setState. `prev == null ? amt : prev` lets
    // /member/balance (if it also lands) stay authoritative — it's the
    // live source the `afun:balance` event refreshes.
    api.get<any>('/member/myInfo')
      .then(r => {
        const d = r?.data ?? {};
        const name = (d.nickname && String(d.nickname).trim())
          || (d.account && String(d.account).trim())
          || null;
        setMemberName(name);
        // myInfo serializes availableAmount/totalAmount as strings (Java
        // BigDecimal legacy). Number() handles both "1500" and 1500.
        const amt = Number(d.availableAmount ?? d.balance ?? 0);
        if (isFinite(amt)) {
          setBalance(prev => (prev == null ? amt : prev));
          const total = Number(d.totalAmount ?? d.depositTotal ?? 0);
          setHasDeposited(prev => (prev == null ? (amt > 0 || total > 0) : prev));
        }
      })
      .catch(() => { /* silent — fallback greeting works without name */ });
  }, [isLoggedIn, refreshBalance]);

  // PRD V2 §11.2B + AppHeader parity: refetch balance when deposit/withdraw
  // pages dispatch `afun:balance`. Keeps the Hero status zone in sync with
  // the header balance pill after a successful deposit without a page reload.
  useEffect(() => {
    if (!isLoggedIn) return;
    const onEvt = () => refreshBalance();
    window.addEventListener('afun:balance', onEvt);
    return () => window.removeEventListener('afun:balance', onEvt);
  }, [isLoggedIn, refreshBalance]);

  // ----- Below-the-fold activation via IntersectionObserver -----
  useEffect(() => {
    if (typeof window === 'undefined' || !('IntersectionObserver' in window)) {
      setSupportsPromo(true);
      setSupportsVip(true);
      return;
    }
    const sentinel = document.getElementById('home-below-fold-sentinel');
    if (!sentinel) return;
    const io = new IntersectionObserver(
      entries => {
        for (const e of entries) {
          if (e.isIntersecting) {
            setSupportsPromo(true);
            setSupportsVip(true);
            io.disconnect();
            break;
          }
        }
      },
      { rootMargin: `${LAZY_OFFSET_PX}px` },
    );
    io.observe(sentinel);
    return () => io.disconnect();
  }, []);

  // ----- Sticky CTA reveal (after user scrolls off Hero) -----
  useEffect(() => {
    const onScroll = () => setShowStickyCta(window.scrollY > STICKY_REVEAL_SCROLL_PX);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // ---------------------------------------------------------------------------
  // Handlers
  // ---------------------------------------------------------------------------

  const goRegister = useCallback((source: string) => {
    track('home_click_register', { source });
    navigate('/register');
  }, [navigate]);

  const goLogin = useCallback((source: string) => {
    track('home_click_login', { source });
    navigate('/login');
  }, [navigate]);

  const goDeposit = useCallback((source: string) => {
    track('home_click_deposit', { source });
    navigate('/deposit');
  }, [navigate]);

  const handleChipChange = useCallback((key: string) => {
    setActiveChip(key);
    gridSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const handleBannerClick = useCallback((b: BannerItem) => {
    if (!b.linkUrl) return;
    if (/^https?:\/\//i.test(b.linkUrl)) {
      window.open(b.linkUrl, '_blank', 'noopener,noreferrer');
    } else {
      navigate(b.linkUrl);
    }
  }, [navigate]);

  const launchGame = useCallback((game: GameVo, source: string = 'grid') => {
    track('home_click_game', { source, gameId: game.id, vendor: game.vendorCode });
    navigate(`/game/${encodeURIComponent(game.id)}`);
  }, [navigate]);

  const handlePreview = useCallback((game: GameVo) => setPreviewGame(game), []);
  const closePreview = useCallback(() => setPreviewGame(null), []);
  const handleSeeAll = useCallback((s: GameSection) => {
    if (s.seeAllHref) navigate(s.seeAllHref);
  }, [navigate]);

  // ----- Derived Hero / task copy -----
  const heroTitle = t('home.heroTitle', { bonus: brand.welcomeBonus });
  const tasks = useMemo(
    () => buildTasks(isLoggedIn, hasDeposited, firstPlayed),
    [isLoggedIn, hasDeposited, firstPlayed],
  );

  // PRD §8.2C: first-deposit hint only for logged-in users who haven't funded
  // yet (availableAmount === 0 / hasDeposited === false). Hidden for guests
  // and deposited users.
  const showFirstDepositHint = isLoggedIn && hasDeposited === false;
  // PRD §13: fire `home_deposit_hint_view` once when hint mounts.
  const hintTrackedRef = useRef(false);
  useEffect(() => {
    if (showFirstDepositHint && !hintTrackedRef.current) {
      hintTrackedRef.current = true;
      track('home_deposit_hint_view', { bonus: brand.welcomeBonus });
    }
  }, [showFirstDepositHint, brand.welcomeBonus]);
  const starterBadgeFor = useCallback((g: GameVo, idx: number): string => {
    if (g.badge === 'HOT') return t('home.badgeHot');
    if (g.badge === 'NEW') return t('home.badgeNew');
    return idx < 3 ? t('home.badgeNew') : t('home.badgePopular');
  }, [t]);

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  return (
    <div className="home">
      {/* ==================================================================
          A. Hero — single above-the-fold action (PRD §7.2A).
          - Logged-out: register CTA dominant, login secondary.
          - Logged-in:  balance snapshot + Play / Deposit (avoid re-prompting
                        registration to an already-signed-in user).
         ================================================================== */}
      <section className="home-hero" aria-labelledby="home-hero-title">
        <div className="home-hero__logo-row">
          <img
            src={brand.logoUrl || '/logo.svg'}
            alt={brand.brandName}
            className="home-hero__logo"
            width={44}
            height={44}
          />
          <span className="home-hero__brand-name">{brand.brandName}</span>
        </div>

        {!isLoggedIn ? (
          <>
            <h1 className="home-hero__title" id="home-hero-title">{heroTitle}</h1>
            <p className="home-hero__subtitle">{t('home.heroSubtitle')}</p>
            <button
              type="button"
              className="home-hero__cta-primary"
              onClick={() => goRegister('hero')}
            >
              {t('home.heroCtaRegister')}
            </button>
            <button
              type="button"
              className="home-hero__cta-secondary"
              onClick={() => goLogin('hero')}
            >
              {t('home.heroCtaLogin')}
            </button>
          </>
        ) : (
          <>
            {/* Status Zone (PRD §8.2A + Retention-polish §6.2/6.3):
                Title + subtitle + CTAs now branch on 4 states:
                  - Pre-first-bet          → "Welcome back, {account}" (acquisition)
                  - Post-first-bet same-day→ "Ready for another round?"
                  - Post-first-bet next-day→ "Keep your streak alive"
                  - Post-first-bet break   → "Glad you're back"        (soft welcome)
                No shame/loss framing per §8.3 — "you missed" etc are banned. */}
            <h1 className="home-hero__title" id="home-hero-title">
              {!firstPlayed
                ? (memberName
                    ? t('home.welcomeBack', { account: memberName })
                    : t('home.heroGreeting'))
                : retentionVariant === 'break'
                  ? t('home.retentionGreetingBreak', 'Glad you\u2019re back')
                  : retentionVariant === 'next-day'
                    ? t('home.retentionGreetingNextDay', 'Keep your streak alive')
                    : t('home.retentionGreetingSameDay', 'Ready for another round?')}
            </h1>
            {firstPlayed && (
              <p className="home-hero__retention-sub" data-testid="home-retention-sub">
                {retentionVariant === 'break'
                  ? 'Your daily reward is ready — pick up where you left off.'
                  : retentionVariant === 'next-day'
                    ? 'Today\u2019s reward is ready to claim. Keep the streak going.'
                    : 'Your rewards are still in motion. Jump back into a hot game.'}
              </p>
            )}
            <div className="home-hero__balance home-hero__balance--status">
              <span className="home-hero__balance-label">
                {t('home.statusTitleBalance')}
              </span>
              <span className="home-hero__balance-amount">
                {brand.currencySymbol}
                {displayBalance === null ? '--' : displayBalance.toLocaleString('en-PH', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </span>
            </div>

            {showFirstDepositHint && (
              <div
                className="home-hero__bonus-hint"
                role="note"
                aria-label={t('home.firstDepositHint')}
              >
                <span className="home-hero__bonus-hint-icon" aria-hidden>✨</span>
                <span className="home-hero__bonus-hint-text">
                  {t('home.firstDepositHint')}
                </span>
              </div>
            )}

            {hasDeposited === true ? (
              <>
                {/* Retention-polish PRD §6.4 — CTAs branch by variant:
                      same-day → Play again (primary) · View rewards (secondary)
                      next-day → Claim today's reward (primary) · Play again
                      break    → Claim your reward (primary) · Play now
                    Pre-first-bet users still see the acquisition pair
                    (Start playing / Deposit more). */}
                {(() => {
                  // Derive the CTA pair once so the click handlers can branch
                  // on the same value the labels use — no drift between copy
                  // and analytics reason codes.
                  const retentionPrimaryLabel =
                    retentionVariant === 'same-day'
                      ? t('home.heroCtaPlayAgain', 'Play again')
                      : retentionVariant === 'next-day'
                        ? t('home.heroCtaClaimToday', 'Claim today\u2019s reward')
                        : t('home.heroCtaClaimReward', 'Claim your reward');
                  const retentionSecondaryLabel =
                    retentionVariant === 'same-day'
                      ? t('home.heroCtaViewRewards', 'View rewards')
                      : retentionVariant === 'next-day'
                        ? t('home.heroCtaPlayAgain', 'Play again')
                        : t('home.heroCtaPlayNow', 'Play now');
                  // For same-day the primary is `Play`; every other retention
                  // state primary is `Claim`. Secondary is the inverse.
                  const primaryIsPlay =
                    !firstPlayed || retentionVariant === 'same-day';
                  const onPrimary = () => {
                    if (!firstPlayed) {
                      track('first_play_click_start', { source: 'home_hero' });
                      track('home_click_game', { source: 'hero-play' });
                      navigate('/casino');
                      return;
                    }
                    if (primaryIsPlay) {
                      track('retention_click_play_again', {
                        source: 'home_hero', variant: retentionVariant,
                      });
                      navigate('/casino');
                    } else {
                      track('retention_click_claim_reward', {
                        source: 'home_hero', variant: retentionVariant,
                      });
                      navigate('/daily-rewards');
                    }
                  };
                  const onSecondary = () => {
                    if (!firstPlayed) {
                      goDeposit('hero');
                      return;
                    }
                    // Secondary is Play for next-day / break, View rewards for same-day.
                    if (retentionVariant === 'same-day') {
                      track('retention_click_claim_reward', {
                        source: 'home_hero_secondary', variant: retentionVariant,
                      });
                      navigate('/daily-rewards');
                    } else {
                      track('retention_click_play_again', {
                        source: 'home_hero_secondary', variant: retentionVariant,
                      });
                      navigate('/casino');
                    }
                  };
                  return (
                    <>
                      <button
                        type="button"
                        className="home-hero__cta-primary"
                        data-testid="home-hero-cta-primary"
                        onClick={onPrimary}
                      >
                        {firstPlayed ? retentionPrimaryLabel : t('home.heroCtaPlay')}
                      </button>
                      <button
                        type="button"
                        className="home-hero__cta-secondary"
                        data-testid="home-hero-cta-secondary"
                        onClick={onSecondary}
                      >
                        {firstPlayed ? retentionSecondaryLabel : t('home.heroCtaDepositMore')}
                      </button>
                    </>
                  );
                })()}
              </>
            ) : (
              <button
                type="button"
                className="home-hero__cta-primary"
                onClick={() => goDeposit('hero')}
              >
                {t('home.heroCtaDeposit')}
              </button>
            )}
          </>
        )}

        <ul className="home-hero__trust" aria-label={t('home.heroSubtitle')}>
          <li><span aria-hidden>🚀</span>{t('home.trustFast')}</li>
          <li><span aria-hidden>🔒</span>{t('home.trustSecure')}</li>
          <li><span aria-hidden>🎮</span>{t('home.trustHot')}</li>
        </ul>
      </section>

      {/* First-play PRD §12 — result banner.
          The component self-gates on sessionStorage, so mounting it
          unconditionally is cheap: if there's no pending play record,
          it renders nothing. Sits right below the hero so a user
          returning from a game sees it at the top of the fold without
          scrolling. */}
      <FirstPlayFeedback />

      {/* Retention PRD §10 — welcome-back reward sheet.
          Variant is Home-owned (single snapshot per mount) to avoid
          double-reads collapsing it to 'same-day' under StrictMode. */}
      <RetentionWelcomeSheet variant={retentionVariant} />

      {/* ==================================================================
          B. New-player task checklist (PRD §8.2B).
          - NEXT STEP card is entirely clickable (role=button + tabIndex).
          - Keyboard: Enter/Space triggers the same action as the CTA.
          - DONE cards are passive (no CTA).
          - PENDING cards are visually locked (not clickable).
         ================================================================== */}
      {/* PRD §8.2C: optional first-deposit hint row above the checklist. */}
      {showFirstDepositHint && (
        <div className="home-deposit-hint" role="note">
          <span className="home-deposit-hint__icon" aria-hidden>✨</span>
          <span className="home-deposit-hint__text">{t('home.firstDepositHint')}</span>
        </div>
      )}

      {/* Retention PRD §7.3.C — once the user has placed their first bet,
          the new-player checklist (Create / Top up / Play) has served its
          purpose and starts to feel stale. Swap it for a retention cards
          row (Today's reward / Streak / Continue playing) that keeps
          momentum instead of reinforcing the acquisition narrative. */}
      {firstPlayed ? (
        <section
          className="home-retention"
          aria-labelledby="home-retention-title"
          data-testid="home-retention-cards"
        >
          <header className="home-retention__header">
            <h2 id="home-retention-title">{t('home.retentionTitle', 'Keep the streak going')}</h2>
            <p>{t('home.retentionSubtitle', 'Rewards reset daily. Come back tomorrow for more.')}</p>
          </header>
          {/* Retention-polish PRD §7.2 — card order is Reward → Play →
              Streak (was Reward → Streak → Play). "Today's reward" is
              the lowest-friction immediate action; "Play again" is the
              clearest business-value tap; "Keep your streak" is an
              explanatory motivator and rides in the #3 slot so it never
              outranks the two concrete actions. */}
          <ul className="home-retention__grid">
            {/* #1 — Today's reward (gold). PRD §7.4: "Claim now before the day resets." */}
            <li
              className="home-retention__card home-retention__card--reward"
              data-testid="home-retention-card-reward"
              role="button"
              tabIndex={0}
              onClick={() => {
                track('retention_card_click_reward', { slot: 1 });
                track('retention_click_claim_reward', { source: 'home_card' });
                navigate('/daily-rewards');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  track('retention_card_click_reward', { slot: 1 });
                  navigate('/daily-rewards');
                }
              }}
            >
              <span className="home-retention__icon" aria-hidden>🎁</span>
              <span className="home-retention__title">{t('home.retentionTodayTitle', 'Today\u2019s reward')}</span>
              <span className="home-retention__sub">{t('home.retentionTodaySub', 'Claim now before the day resets.')}</span>
            </li>
            {/* #2 — Play again (green). PRD §7.4: "Jump back into a hot game in one tap." */}
            <li
              className="home-retention__card home-retention__card--play"
              data-testid="home-retention-card-play"
              role="button"
              tabIndex={0}
              onClick={() => {
                track('retention_card_click_play', { slot: 2 });
                track('retention_click_play_again', { source: 'home_card' });
                navigate('/casino');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  track('retention_card_click_play', { slot: 2 });
                  navigate('/casino');
                }
              }}
            >
              <span className="home-retention__icon" aria-hidden>🎮</span>
              <span className="home-retention__title">{t('home.retentionPlayTitle', 'Play again')}</span>
              <span className="home-retention__sub">{t('home.retentionPlaySub', 'Jump back into a hot game in one tap.')}</span>
            </li>
            {/* #3 — Keep your streak (red/orange). PRD §7.4: "Come back daily to grow your rewards." */}
            <li
              className="home-retention__card home-retention__card--streak"
              data-testid="home-retention-card-streak"
              role="button"
              tabIndex={0}
              onClick={() => {
                track('retention_card_click_streak', { slot: 3 });
                track('streak_view', { source: 'home_card' });
                navigate('/daily-rewards');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  track('retention_card_click_streak', { slot: 3 });
                  navigate('/daily-rewards');
                }
              }}
            >
              <span className="home-retention__icon" aria-hidden>🔥</span>
              <span className="home-retention__title">{t('home.retentionStreakTitle', 'Keep your streak')}</span>
              <span className="home-retention__sub">{t('home.retentionStreakSub', 'Come back daily to grow your rewards.')}</span>
            </li>
          </ul>
        </section>
      ) : (
      <section className="home-tasks" aria-labelledby="home-tasks-title">
        <header className="home-tasks__header">
          <h2 id="home-tasks-title">{t('home.tasksTitle')}</h2>
          <p>{t('home.tasksSubtitle')}</p>
        </header>
        <ol className="home-tasks__list">
          {tasks.map((task, idx) => {
            const isCurrent = task.status === 'current';
            const triggerTask = (source: 'card' | 'cta') => {
              if (task.key === 'register') {
                goRegister(source === 'card' ? 'task-card' : 'task-cta');
              } else if (task.key === 'deposit') {
                track('home_click_checklist_deposit', { source });
                goDeposit(source === 'card' ? 'task-card' : 'task-cta');
              } else {
                track('home_click_checklist_play', { source });
                track('home_click_game', { source: 'task' });
                navigate('/casino');
              }
            };
            const cardProps = isCurrent
              ? {
                  role: 'button' as const,
                  tabIndex: 0,
                  onClick: () => triggerTask('card'),
                  onKeyDown: (e: React.KeyboardEvent<HTMLLIElement>) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      triggerTask('card');
                    }
                  },
                  'aria-label': `${t(task.titleKey)} — ${t(task.ctaKey)}`,
                }
              : {};
            const statusKey =
              task.status === 'done'
                ? 'home.checklistDone'
                : task.status === 'current'
                  ? 'home.checklistNextStep'
                  : 'home.checklistPending';
            return (
              <li
                key={task.key}
                className={`home-tasks__item home-tasks__item--${task.status}${isCurrent ? ' home-tasks__item--clickable' : ''}`}
                {...cardProps}
              >
                <div className="home-tasks__index" aria-hidden>
                  {task.status === 'done' ? '✓' : idx + 1}
                </div>
                <div className="home-tasks__body">
                  <div className="home-tasks__title-row">
                    <span className="home-tasks__title">{t(task.titleKey)}</span>
                    <span className={`home-tasks__status home-tasks__status--${task.status}`}>
                      {t(statusKey)}
                    </span>
                  </div>
                  <p className="home-tasks__sub">{t(task.subKey)}</p>
                </div>
                {task.status !== 'done' && (
                  <button
                    type="button"
                    className="home-tasks__cta"
                    disabled={task.status === 'pending'}
                    onClick={(e) => {
                      // Prevent the parent li's onClick from double-firing.
                      e.stopPropagation();
                      if (task.status === 'pending') return;
                      triggerTask('cta');
                    }}
                  >
                    {t(task.ctaKey)}
                  </button>
                )}
              </li>
            );
          })}
        </ol>
      </section>
      )}

      {/* ==================================================================
          C. Starter picks — 4-6 curated games (PRD §7.2C).
         ================================================================== */}
      {starterGames.length > 0 && (
        <section className="home-recommended" aria-labelledby="home-recommended-title">
          <header className="home-recommended__header">
            <h2 id="home-recommended-title">{t('home.recommendedTitle')}</h2>
            <p>{t('home.recommendedSubtitle')}</p>
          </header>
          <ul className="home-recommended__grid">
            {starterGames.map((g, idx) => (
              <li key={g.id}>
                <button
                  type="button"
                  className="home-recommended__card"
                  onClick={() => launchGame(g, 'recommended')}
                >
                  <div className="home-recommended__media">
                    {g.imgUrl ? (
                      <img
                        src={g.imgUrl}
                        alt=""
                        loading="lazy"
                        onError={e => {
                          (e.currentTarget as HTMLImageElement).src = '/images/placeholder-game.svg';
                        }}
                      />
                    ) : (
                      <div className="home-recommended__placeholder" aria-hidden>🎮</div>
                    )}
                    <span className="home-recommended__badge">{starterBadgeFor(g, idx)}</span>
                  </div>
                  <div className="home-recommended__title" title={g.title}>{g.title}</div>
                  {g.vendor && (
                    <div className="home-recommended__vendor">{g.vendor}</div>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Sentinel — activates below-the-fold lazy imports on first reveal. */}
      <div id="home-below-fold-sentinel" aria-hidden />

      {/* ==================================================================
          D. Demoted content — activity, full grid, daily rewards, vip, etc.
          Kept visible but pushed below the conversion funnel so the Hero
          retains the single-action discipline mandated by PRD §7.3.
         ================================================================== */}

      {/* Daily rewards card — cheap lazy fetch; hidden when logged-out or done. */}
      <Suspense fallback={null}>
        <section className="home__daily-rewards">
          <DailyRewardsCard />
        </section>
      </Suspense>

      {/* Tournament teaser — now below the fold. */}
      {activeTournament && (
        <section className="home__tournament-teaser">
          <Suspense fallback={null}>
            <TournamentTeaser
              tournament={activeTournament}
              onClick={() => navigate(`/tournaments/${activeTournament.id}`)}
            />
          </Suspense>
        </section>
      )}

      {/* Promos — demoted, max 2 cards (PRD §7.2D). */}
      <section className="home__promos">
        <header className="home__section-header">
          <h2>{t('home.promotions')}</h2>
          <button type="button" className="home__section-more" onClick={() => navigate('/promo')}>
            {t('common.seeAll')} <span aria-hidden>→</span>
          </button>
        </header>
        {!supportsPromo || promos.loading ? (
          <div className="home__promos-skeleton" aria-busy="true"><div /><div /></div>
        ) : promoItems.length === 0 ? (
          <EmptyState compact title={t('home.promosComingSoon')} subtitle={t('home.promosComingSoonSub')} glyph="🎁" />
        ) : (
          <Suspense fallback={<div className="home__promos-skeleton" aria-busy="true"><div /><div /></div>}>
            <PromoCardsRow
              promos={promoItems}
              onSelect={p => { if (p.linkUrl) navigate(p.linkUrl); else navigate('/promo'); }}
            />
          </Suspense>
        )}
      </section>

      {/* Chip rail + full grid — moved below promos; discovery lives here now. */}
      <section className="home__chips">
        <CategoryChipRail categories={chips} activeKey={activeChip} onChange={handleChipChange} />
      </section>

      <section className="home__ticker">
        <LiveWinTicker />
      </section>

      {indexGames.error && (
        <div className="home__error-banner" role="alert">
          <span>{t('home.couldntLoadGames')}</span>
          <button type="button" onClick={() => { indexGames.refetch(); hotGames.refetch(); }}>
            {t('common.retry')}
          </button>
        </div>
      )}

      {isLoggedIn && recentItems.length > 0 && (
        <GameRow
          title={t('home.recentlyPlayed')}
          icon="🔥"
          games={recentItems}
          onLaunch={(g) => launchGame(g, 'recent')}
          onPreview={handlePreview}
        />
      )}
      {isLoggedIn && favoriteItems.length > 0 && (
        <GameRow
          title={t('home.myFavorites')}
          icon="❤️"
          games={favoriteItems}
          onLaunch={(g) => launchGame(g, 'favorites')}
          onPreview={handlePreview}
          onSeeAll={() => navigate('/favorites')}
          onFavoriteChange={() => favorites.refetch()}
        />
      )}

      <section ref={gridSectionRef} className="home__grid">
        <GameGrid
          sections={sections}
          onLaunch={(g) => launchGame(g, 'grid')}
          onPreview={handlePreview}
          onSeeAll={handleSeeAll}
        />
      </section>

      {/* Banner carousel demoted below grid — still surfaces admin content. */}
      <section className="home__banner home__banner--below">
        {banners.loading && !bannerItems.length ? (
          <div className="home__banner-skeleton" aria-busy="true" />
        ) : (
          <BannerCarousel
            banners={bannerItems}
            intervalMs={4000}
            autoplay
            onBannerClick={handleBannerClick}
            fallback={<EmptyState title={t('home.welcome')} subtitle={t('home.bannersSetup')} glyph="🎉" />}
          />
        )}
      </section>

      {supportsVip && isLoggedIn && vipInfo && !vip.error && (
        <section className="home__vip">
          <Suspense fallback={null}>
            <VIPTeaser info={vipInfo} onClick={() => navigate('/vip')} />
          </Suspense>
        </section>
      )}

      {supportsVip && (
        <Suspense fallback={null}>
          <SupportFAB href={brand.csLink || undefined} />
        </Suspense>
      )}

      <div className="home__rg-footer" role="contentinfo">
        {t('home.playResponsibly')} <span aria-hidden>·</span>{' '}
        <button type="button" onClick={() => navigate('/support')}>{t('home.support')}</button>
      </div>

      <BottomSheet
        open={!!previewGame}
        onClose={closePreview}
        title={previewGame?.title || t('home.gamePreview')}
      >
        {previewGame && (
          <div className="home__preview">
            <div className="home__preview-hero">
              <img
                src={previewGame.imgUrl || '/images/placeholder-game.svg'}
                alt=""
                onError={e => { (e.currentTarget as HTMLImageElement).src = '/images/placeholder-game.svg'; }}
              />
            </div>
            <div className="home__preview-meta">
              <div className="home__preview-title">{previewGame.title}</div>
              <div className="home__preview-vendor">{previewGame.vendor}</div>
            </div>
            <button
              type="button"
              className="home__preview-cta"
              onClick={() => { const g = previewGame; closePreview(); launchGame(g, 'preview'); }}
            >
              {t('home.playNow')}
            </button>
          </div>
        )}
      </BottomSheet>

      {/* ==================================================================
          E. Sticky conversion CTA (PRD §7.2E).
          - Logged-out: reveal after scroll; pushes user back into register.
          - Logged-in + never deposited: nudge to deposit.
          - Hidden for deposited users (no value in re-prompting).
         ================================================================== */}
      {showStickyCta && (!isLoggedIn || hasDeposited === false) && (
        <div className="home-sticky-cta" role="region" aria-label={t('home.heroCtaRegister')}>
          <button
            type="button"
            className="home-sticky-cta__button"
            onClick={() => {
              if (!isLoggedIn) goRegister('sticky');
              else goDeposit('sticky');
            }}
          >
            {isLoggedIn ? t('home.stickyCtaDeposit') : t('home.stickyCtaRegister')}
          </button>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Task checklist builder
// ---------------------------------------------------------------------------

interface TaskDef {
  key: 'register' | 'deposit' | 'play';
  titleKey: string;
  subKey: string;
  ctaKey: string;
  status: TaskStatus;
}

function buildTasks(
  loggedIn: boolean,
  hasDeposited: boolean | null,
  firstPlayed: boolean,
): TaskDef[] {
  const registerStatus: TaskStatus = loggedIn ? 'done' : 'current';
  const depositStatus: TaskStatus = !loggedIn
    ? 'pending'
    : hasDeposited === true
      ? 'done'
      : 'current';
  // PRD §8.2.B — `Play a hot game` ladders through all three states:
  //   pending  — not logged in or no deposit yet (can't play)
  //   done     — a real bet has already been observed (firstPlayed flag)
  //   current  — deposited but still pre-first-bet (the NEXT STEP state)
  const playStatus: TaskStatus = !loggedIn
    ? 'pending'
    : firstPlayed
      ? 'done'
      : hasDeposited === true
        ? 'current'
        : 'pending';
  return [
    {
      key: 'register',
      titleKey: 'home.taskRegisterTitle',
      subKey: 'home.taskRegisterSub',
      ctaKey: 'home.taskRegisterCta',
      status: registerStatus,
    },
    {
      key: 'deposit',
      titleKey: 'home.taskDepositTitle',
      subKey: 'home.taskDepositSub',
      ctaKey: 'home.taskDepositCta',
      status: depositStatus,
    },
    {
      key: 'play',
      titleKey: 'home.taskPlayTitle',
      subKey: 'home.taskPlaySub',
      ctaKey: 'home.taskPlayCta',
      status: playStatus,
    },
  ];
}

// ---------------------------------------------------------------------------
// Section builder — unchanged; full grid lives below the fold now.
// ---------------------------------------------------------------------------

function buildSections(
  activeChip: string,
  chips: ReturnType<typeof mergeChips>,
  indexData: GameListShape,
  hotData: GameListShape,
  loading: boolean,
  error: Error | null,
  t: (key: string, opts?: Record<string, unknown>) => string,
): GameSection[] {
  const allGames: GameVo[] = coerceList(indexData).map(g => mapGame(g));
  const hot: GameVo[] = activeChip === 'all'
    ? coerceList(hotData).map(g => mapGame(g as RawGame, 'Hot'))
    : allGames.filter(g => g.badge === 'HOT').slice(0, 9);

  const hotIds = new Set(hot.map(g => g.id));
  const remaining = allGames.filter(g => !hotIds.has(g.id));

  const byVendor = new Map<string, GameVo[]>();
  for (const g of remaining) {
    const key = g.vendor || g.vendorCode || 'Other';
    const arr = byVendor.get(key) ?? [];
    arr.push(g);
    byVendor.set(key, arr);
  }
  const vendorSections: GameSection[] = Array.from(byVendor.entries())
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, 3)
    .map(([vendor, games]) => ({
      key: `vendor-${vendor}`,
      title: t('home.vendorGames', { vendor }),
      games: games.slice(0, 12),
      seeAllHref: `/casino?vendor=${encodeURIComponent(vendor)}`,
    }));

  if (error && allGames.length === 0 && hot.length === 0) {
    return [{
      key: 'error',
      title: t('home.allGames'),
      games: [],
      emptyLabel: t('home.couldntLoadGames'),
      loading: false,
    }];
  }

  const secs: GameSection[] = [];

  if (activeChip === 'all') {
    secs.push({
      key: 'hot',
      title: t('home.hotRightNow'),
      icon: SECTION_ICONS.hot,
      games: hot.slice(0, 12),
      seeAllHref: '/casino?sort=hot',
      loading,
      emptyLabel: t('home.noGamesSoon'),
    });
    const newOnes = allGames.filter(g => g.badge === 'NEW').slice(0, 9);
    if (newOnes.length) {
      secs.push({
        key: 'new',
        title: t('home.newReleases'),
        icon: SECTION_ICONS.new,
        games: newOnes,
        seeAllHref: '/casino?sort=new',
      });
    }
    secs.push(...vendorSections);
  } else {
    const catLabel = chipLabelFor(activeChip, chips);
    secs.push({
      key: `cat-${activeChip}`,
      title: catLabel,
      icon: SECTION_ICONS[activeChip.toLowerCase()],
      games: allGames.slice(0, 24),
      seeAllHref: `/casino/${activeChip.toLowerCase()}`,
      loading,
      emptyLabel: t('home.noCategorySoon', { category: catLabel }),
    });
  }
  return secs;
}

// ---------------------------------------------------------------------------
// Favorites + Recent helpers
// ---------------------------------------------------------------------------

interface RawFavOrRecent {
  gameNo?: string;
  platformNo?: string;
  gameName?: string;
  logo?: string;
}

function coerceFavOrRecent(v: unknown): RawFavOrRecent[] {
  if (!v) return [];
  if (Array.isArray(v)) return v as RawFavOrRecent[];
  const o = v as { data?: RawFavOrRecent[]; list?: RawFavOrRecent[] };
  return o.data ?? o.list ?? [];
}

function mapFavRecent(g: RawFavOrRecent): GameVo {
  const id = String(g.gameNo ?? Math.random());
  return {
    id,
    gameNo: g.gameNo,
    title: g.gameName || 'Game',
    vendor: g.platformNo || '',
    vendorCode: g.platformNo,
    imgUrl: g.logo || '',
  };
}
