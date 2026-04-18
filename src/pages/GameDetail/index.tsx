import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../../apis/services';
import GameGrid, { type GameSection, type GameVo } from '../../components/GameGrid';
import StatRow from '../../components/StatRow';
import EmptyState from '../../components/EmptyState';
import { SkeletonText } from '../../components/Skeleton';
import { GamepadIcon, ZapIcon, DollarIcon } from '../../components/Icons';
import { coerceList, mapGame, type RawGame, type GameListShape } from '../Home/home.data';
import FavoriteButton from '../../components/FavoriteButton';
import { track } from '../../utils/track';
import { recordLaunch } from '../../utils/firstPlay';
import './GameDetail.scss';

/**
 * First-play PRD §10.3 — show a "Still loading" fallback after this many ms.
 * Spec allows 6-8s; we use 7s to sit between those bounds.
 */
const LAUNCH_STALL_MS = 7000;

/**
 * Game detail page (brief §P1).
 *
 * Replaces the old direct-launch flow on tile tap. Users land here from any
 * GameTile short-press; PLAY button explicitly performs the launch hop. The
 * route is registered as `/game/:id`.
 *
 * Backend surface:
 *   - `POST /game/wap/queryGames { gameName }`     — catalog detail lookup
 *   - `POST /game/wap/queryGames { platformNo }`   — related games (same vendor)
 *   - `POST /game/wap/queryGames { typeNo }`       — similar games (same type)
 *   - `POST /game/wap/launch`                      — auth'd launch URL hop
 *
 * Fallback behavior: the catalog endpoint often omits description/RTP/type.
 * We fill with sane defaults: RTP = 96.5%, description interpolates vendor,
 * and the stats row uses a seeded-random so the numbers stay stable for a
 * given game between renders.
 */

interface RawGameDetail extends RawGame {
  description?: string;
  desc?: string;
  intro?: string;
  rtp?: number | string;
  volatility?: string;
  releaseDate?: string;
}

interface QueryGamesResponse {
  list?: RawGameDetail[];
  rows?: RawGameDetail[];
  records?: RawGameDetail[];
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Seeded 32-bit hash → deterministic "random" number for stats. */
function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function seededStats(id: string): { plays: string; payout: string } {
  const h = hashSeed(id);
  // Plays this week: 3–280k range; payouts: 0.3–14M range.
  const plays = 3 + (h % 278);
  const payout = (0.3 + ((h >> 8) % 137) / 10).toFixed(1);
  return {
    plays: `${plays.toLocaleString('en-US')}k`,
    payout: `\u20B1${payout}M`,
  };
}

function isMobileUA(): boolean {
  return typeof navigator !== 'undefined'
    && /android|iphone|ipad|mobile/i.test(navigator.userAgent);
}

function coerceDetailList(v: QueryGamesResponse | RawGameDetail[] | null | undefined): RawGameDetail[] {
  if (!v) return [];
  if (Array.isArray(v)) return v;
  return v.list ?? v.rows ?? v.records ?? [];
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function GameDetail() {
  const { id: rawId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const gameId = rawId ?? '';

  const [detail, setDetail] = useState<RawGameDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [related, setRelated] = useState<GameVo[]>([]);
  const [similar, setSimilar] = useState<GameVo[]>([]);
  const [launching, setLaunching] = useState(false);
  const [launchError, setLaunchError] = useState<string | null>(null);
  // First-play §10.3: flips true when the launch has been pending > 7s so the
  // overlay can show the "Still loading — Try again / Back to lobby" escape
  // hatch instead of letting the user think the app is frozen.
  const [launchStalled, setLaunchStalled] = useState(false);

  // ---- Detail fetch ------------------------------------------------------
  useEffect(() => {
    if (!gameId) return;
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    // Try direct detail endpoint first; fall back to queryGames when absent.
    (async () => {
      try {
        const r = await api.post<RawGameDetail | QueryGamesResponse>(
          '/game/wap/queryGames',
          { gameId, pageNo: 1, pageSize: 1 },
        );
        const list = coerceDetailList(r?.data as QueryGamesResponse);
        const first = list[0] ?? (r?.data as RawGameDetail | undefined);
        if (!cancelled) {
          if (first && (first.gameId || first.id || first.gameName)) {
            setDetail(first);
          } else {
            // Graceful: a synthetic stub from id so render still happens.
            setDetail({ gameId, gameName: 'Game', logo: '', platformName: '' });
            setLoadError('Game details are limited.');
          }
        }
      } catch (e) {
        if (!cancelled) {
          setDetail({ gameId, gameName: 'Game', logo: '', platformName: '' });
          setLoadError(e instanceof Error ? e.message : 'Could not load game');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [gameId]);

  // ---- Related (same vendor) + Similar (same type) ----------------------
  useEffect(() => {
    if (!detail) return;
    const vendorCode = detail.platformNo || detail.vendorCode;
    const typeNo = detail.typeNo;
    const myId = String(detail.gameId ?? detail.id ?? gameId);
    let cancelled = false;

    if (vendorCode) {
      api.post<QueryGamesResponse | RawGame[]>('/game/wap/queryGames', {
        platformNo: vendorCode, pageNo: 1, pageSize: 12,
      })
        .then(r => {
          if (cancelled) return;
          const list = coerceList(r?.data as GameListShape)
            .filter(g => String(g.gameId ?? g.id) !== myId)
            .map(g => mapGame(g))
            .slice(0, 6);
          setRelated(list);
        })
        .catch(() => { if (!cancelled) setRelated([]); });
    }
    if (typeNo) {
      api.post<QueryGamesResponse | RawGame[]>('/game/wap/queryGames', {
        typeNo, pageNo: 1, pageSize: 18,
      })
        .then(r => {
          if (cancelled) return;
          const list = coerceList(r?.data as GameListShape)
            .filter(g => String(g.gameId ?? g.id) !== myId
              && (g.platformNo || g.vendorCode) !== vendorCode)
            .map(g => mapGame(g))
            .slice(0, 9);
          setSimilar(list);
        })
        .catch(() => { if (!cancelled) setSimilar([]); });
    }
    return () => { cancelled = true; };
  }, [detail, gameId]);

  // ---- Launch ------------------------------------------------------------
  //
  // First-play PRD §10: the launch must produce immediate visible feedback
  // ("Launching your game..." overlay), a stall fallback at ~7s, and a
  // failure page that isn't a technical error dump. Analytics fire at every
  // hop (start/success/fail/stall) so we can see the funnel.
  const stallTimerRef = useRef<number | null>(null);
  const clearStallTimer = () => {
    if (stallTimerRef.current != null) {
      window.clearTimeout(stallTimerRef.current);
      stallTimerRef.current = null;
    }
  };
  // Always clear the pending stall timer on unmount to avoid a stale setState.
  useEffect(() => () => clearStallTimer(), []);

  const launch = useCallback(async (opts: { demo?: boolean } = {}) => {
    if (!detail) return;
    const token = window.localStorage.getItem('afun_token');
    if (!token && !opts.demo) { navigate('/login'); return; }
    if (opts.demo) {
      // Demo-mode stub — BE route unconfirmed; show a friendly notice.
      // TODO(game-demo): wire to `/game/wap/launchDemo` when available.
      setLaunchError('Demo mode is coming soon — stay tuned!');
      return;
    }

    const platformNo = detail.platformNo || detail.vendorCode;
    const gameCode = detail.gameId ?? detail.id ?? gameId;
    const gameName = detail.gameName || 'Game';

    track('game_launch_start', { game_id: gameCode, platform: platformNo, game_name: gameName });
    setLaunching(true);
    setLaunchError(null);
    setLaunchStalled(false);
    // Arm the §10.3 stall fallback. If the API hasn't resolved in 7s we
    // surface the Try again / Back to lobby escape hatch inside the
    // overlay without aborting the inflight request.
    clearStallTimer();
    stallTimerRef.current = window.setTimeout(() => {
      setLaunchStalled(true);
      track('game_launch_stall', { game_id: gameCode });
    }, LAUNCH_STALL_MS);

    // Sentinel value — the failure card reads `launchError` only as a
    // trigger; its string value never reaches the UI. Raw exception text
    // (e.g. the SyntaxError from `resp.json()` when the BE returns a
    // plain "Failed to ..." body instead of JSON) is captured in the
    // analytics payload and the devtools console, keeping the front of
    // house free of technical noise. See the fallback card's <p> below.
    const FAIL_SENTINEL = 'launch_failed';
    try {
      const r = await api.post<any>(
        '/game/wap/launch',
        { gameId: gameCode, gameCode, platformNo },
      );
      // V10: BE 对该 endpoint 实际返回的是 `{data: "https://..."}`（data 字段
      // 直接是 URL 字符串，不是 `{gameUrl: "..."}` 对象）。兼容两种形态：
      //   - data: string  → 直接作为 URL
      //   - data: { gameUrl | url | redirectUrl }  → 读取对应字段
      const url =
        typeof r?.data === 'string' ? r.data :
        r?.data?.gameUrl ?? r?.data?.url ?? r?.data?.redirectUrl;
      if (!url) {
        setLaunchError(FAIL_SENTINEL);
        // eslint-disable-next-line no-console
        console.warn('[game.launch] no url in response:', r);
        track('game_launch_fail', {
          game_id: gameCode,
          reason: r?.message || 'no_url',
          code: r?.code,
        });
        return;
      }
      track('game_launch_success', { game_id: gameCode, platform: platformNo });

      // First-play PRD §12 — snapshot the pre-launch balance + game
      // identity so the FirstPlayFeedback banner on Home / BetHistory
      // can compute a delta when the user returns. We must AWAIT the
      // write: on mobile the immediate `window.location.href = url`
      // navigates away and any pending microtask (including the
      // sessionStorage.setItem inside recordLaunch) is torn down with
      // the current document, so fire-and-forget would lose the record.
      // The overlay is still up during this wait — user sees the
      // spinner, not a dead button.
      try {
        const br = await api.get<any>('/member/balance');
        const bd = br?.data ?? {};
        const bal = Number(bd.availableAmount ?? bd.balance ?? bd.available ?? 0);
        if (isFinite(bal)) {
          recordLaunch({
            gameId: String(gameCode),
            gameName: String(gameName),
            balanceBefore: bal,
          });
        }
      } catch { /* non-fatal — skip feedback record, still launch */ }

      if (isMobileUA()) window.location.href = url;
      else window.open(url, '_blank', 'noopener,noreferrer');
    } catch (e) {
      const rawMsg = e instanceof Error ? e.message : String(e);
      setLaunchError(FAIL_SENTINEL);
      // eslint-disable-next-line no-console
      console.warn('[game.launch] threw:', rawMsg);
      track('game_launch_fail', { game_id: gameCode, reason: rawMsg });
    } finally {
      clearStallTimer();
      setLaunching(false);
    }
  }, [detail, gameId, navigate]);

  // Overlay action: dismiss the in-flight launch and let the user retry or
  // bail. We can't truly cancel the fetch (no AbortController on the api
  // wrapper), so we simply close the overlay — a late response then finds
  // `launching=false` and is a no-op (the setState just sets the same
  // off-state). The URL jump inside the then-branch still fires if the
  // response actually lands, which is the desired "it worked after all"
  // outcome.
  const dismissLaunchOverlay = useCallback(() => {
    clearStallTimer();
    setLaunching(false);
    setLaunchStalled(false);
  }, []);

  const retryLaunch = useCallback(() => {
    dismissLaunchOverlay();
    setLaunchError(null);
    // Queue a microtask so the overlay unmount commits before the next one
    // mounts — avoids a flash of the old stalled copy.
    queueMicrotask(() => launch());
  }, [dismissLaunchOverlay, launch]);

  const backToLobby = useCallback(() => {
    dismissLaunchOverlay();
    setLaunchError(null);
    navigate('/casino');
  }, [dismissLaunchOverlay, navigate]);

  // ---- Derived view-model -----------------------------------------------
  const view = useMemo(() => {
    if (!detail) return null;
    const title = String(detail.gameName ?? detail.name ?? 'Untitled');
    const vendor = String(detail.platformName ?? detail.vendor ?? 'Provider');
    const logo = String(detail.logo ?? detail.imgUrl ?? detail.picUrl ?? '');
    const rtp = typeof detail.rtp === 'number'
      ? detail.rtp
      : detail.rtp
        ? Number(detail.rtp) || 96.5
        : 96.5;
    const volatility = detail.volatility || 'Medium';
    const description = detail.description || detail.desc || detail.intro
      || `An exciting game from ${vendor}. Enjoy now!`;
    const badge: 'HOT' | 'NEW' | null =
      detail.isNew ? 'NEW' : (detail.isHot || detail.hot) ? 'HOT' : null;
    return { title, vendor, logo, rtp, volatility, description, badge };
  }, [detail]);

  const stats = useMemo(() => seededStats(gameId), [gameId]);

  // ---- Render ------------------------------------------------------------
  if (loading && !detail) {
    return (
      <div className="game-detail">
        <div className="game-detail__hero game-detail__hero--skel" aria-busy="true" />
        <div className="game-detail__body">
          <SkeletonText size="lg" width="55%" />
          <SkeletonText size="md" width="35%" />
          <SkeletonText size="md" width="100%" />
        </div>
      </div>
    );
  }

  if (!view) {
    return (
      <div className="game-detail">
        <EmptyState
          title="Game not found"
          subtitle={loadError || 'That game doesn’t seem to exist.'}
          glyph="🎰"
          cta={{ label: 'Back to casino', onClick: () => navigate('/casino') }}
        />
      </div>
    );
  }

  const onTileLaunch = (g: GameVo) => navigate(`/game/${g.id}`);

  const relatedSection: GameSection = {
    key: 'related',
    title: `More from ${view.vendor}`,
    games: related,
    loading: related.length === 0,
    emptyLabel: 'No other games from this provider yet.',
  };
  const similarSection: GameSection = {
    key: 'similar',
    title: 'Similar games',
    games: similar,
    loading: similar.length === 0,
    emptyLabel: 'No similar games yet.',
  };

  return (
    <div className="game-detail">
      <button
        type="button"
        className="game-detail__back"
        onClick={() => navigate(-1)}
        aria-label="Back"
      >
        <span aria-hidden>&#8592;</span>
      </button>

      <section className="game-detail__hero">
        {view.logo ? (
          <img
            className="game-detail__hero-img"
            src={view.logo}
            alt={view.title}
            loading="eager"
            onError={e => { (e.currentTarget as HTMLImageElement).style.visibility = 'hidden'; }}
          />
        ) : (
          <div className="game-detail__hero-fallback" aria-hidden />
        )}
        <div className="game-detail__hero-overlay" />
      </section>

      <section className="game-detail__body">
        <div className="game-detail__headline">
          <h1 className="game-detail__title">{view.title}</h1>
          <div className="game-detail__meta">
            <span className="game-detail__vendor">{view.vendor}</span>
            <span className="game-detail__rtp" title="Return to player">
              RTP <strong>{view.rtp.toFixed(1)}%</strong>
            </span>
            {view.badge && (
              <span className={`game-detail__chip game-detail__chip--${view.badge.toLowerCase()}`}>
                {view.badge === 'NEW' ? 'New' : 'Hot'}
              </span>
            )}
            {detail && (
              <FavoriteButton
                gameNo={String(detail.gameId ?? detail.id ?? gameId)}
                platformNo={detail.platformNo || detail.vendorCode}
                gameName={detail.gameName || view.title}
                logo={detail.logo || view.logo}
                size="lg"
              />
            )}
          </div>
        </div>

        <div className="game-detail__actions">
          <button
            type="button"
            className="game-detail__play"
            onClick={() => launch()}
            disabled={launching}
          >
            {launching ? 'Launching...' : 'PLAY'}
          </button>
          <button
            type="button"
            className="game-detail__demo"
            onClick={() => launch({ demo: true })}
            disabled={launching}
          >
            Try Demo
          </button>
        </div>

        {/* First-play PRD §11 — failure fallback card.
            IMPORTANT: the copy displayed here is a fixed, non-technical
            string. Raw exception text (SyntaxError, network detail, 4xx
            bodies) MUST NOT leak to the UI — an earlier version put
            `launchError` directly into the paragraph and a
            `resp.json() → Unexpected token 'F'...` message slipped through
            to real users on `/game/:id`. That level of detail belongs in
            analytics (`game_launch_fail`) and the devtools console, not
            in a card the player reads. `launchError` here is only used as
            a boolean trigger. */}
        {launchError && !launching && (
          <div className="game-launch-fail" role="alert">
            <div className="game-launch-fail__icon" aria-hidden>⚠️</div>
            <h3 className="game-launch-fail__title">
              We couldn’t start the game
            </h3>
            <p className="game-launch-fail__msg">
              Something went wrong on our side. Please try again in a moment.
            </p>
            <div className="game-launch-fail__actions">
              <button
                type="button"
                className="game-launch-fail__primary"
                onClick={() => { setLaunchError(null); launch(); }}
              >
                Try again
              </button>
              <button
                type="button"
                className="game-launch-fail__ghost"
                onClick={() => navigate('/casino')}
              >
                Back to lobby
              </button>
            </div>
            <button
              type="button"
              className="game-launch-fail__link"
              onClick={() => navigate('/profile')}
            >
              Go to wallet
            </button>
          </div>
        )}

        <p className="game-detail__desc">{view.description}</p>

        <div className="game-detail__stats">
          <StatRow
            icon={<GamepadIcon />}
            label="Plays this week"
            value={stats.plays}
          />
          <StatRow
            icon={<DollarIcon />}
            label="Paid out"
            value={stats.payout}
            tint="success"
          />
          <StatRow
            icon={<ZapIcon />}
            label="Volatility"
            value={view.volatility}
          />
        </div>

        {related.length > 0 && (
          <GameGrid
            sections={[relatedSection]}
            onLaunch={onTileLaunch}
          />
        )}
        {similar.length > 0 && (
          <GameGrid
            sections={[similarSection]}
            onLaunch={onTileLaunch}
          />
        )}
      </section>

      {/* First-play PRD §10 — launch transition overlay. Appears while the
          /game/wap/launch call is pending so the user has an immediate
          "something is happening" signal instead of a silent button delay.
          After LAUNCH_STALL_MS the copy switches to the escape hatch so the
          user can retry or bail out — required by spec §10.3 to prevent the
          "did I tap it?" confusion. */}
      {launching && (
        <div
          className="game-launch-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="gl-overlay-title"
        >
          <div className="game-launch-overlay__card">
            <div className="game-launch-overlay__thumbwrap" aria-hidden>
              {view.logo ? (
                <img
                  className="game-launch-overlay__thumb"
                  src={view.logo}
                  alt=""
                  loading="eager"
                />
              ) : (
                <div className="game-launch-overlay__thumb-ph">🎮</div>
              )}
              <div className="game-launch-overlay__pulse" />
            </div>

            <h2 id="gl-overlay-title" className="game-launch-overlay__title">
              {launchStalled ? 'Still loading' : 'Launching your game...'}
            </h2>
            <p className="game-launch-overlay__sub">
              {launchStalled
                ? 'The game is taking longer than expected.'
                : 'You’ll be inside in a few seconds.'}
            </p>

            <div className="game-launch-overlay__spinner" aria-hidden>
              <span /><span /><span />
            </div>

            {launchStalled && (
              <div className="game-launch-overlay__actions">
                <button
                  type="button"
                  className="game-launch-overlay__primary"
                  onClick={retryLaunch}
                >
                  Try again
                </button>
                <button
                  type="button"
                  className="game-launch-overlay__ghost"
                  onClick={backToLobby}
                >
                  Back to lobby
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
