import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

import api from '../../apis/services';
import { useFetch } from '../../hooks/useFetch';
import { track } from '../../utils/track';
import Confetti from '../../components/Confetti';
import {
  coerceList, mapGame,
  type GameListShape,
} from '../Home/home.data';
import type { GameVo } from '../../components/GameGrid';

import './PaymentSuccess.scss';

const GAME_PLACEHOLDER = '/images/placeholder-game.svg';

/**
 * First-deposit reward status shape.
 *
 * `/activity/wap/first-deposit/status` is still a stub on V1 — the UI
 * tolerates 404/501/empty payloads by falling back to the "already counted"
 * copy so the success page never leaves the user wondering.
 */
interface FirstDepositStatus {
  /** True when the *current* deposit crossed the first-deposit threshold. */
  unlocked?: boolean;
  /** True once any prior deposit has already triggered the bonus. */
  alreadyClaimed?: boolean;
  /** Total reward amount (PHP, no decimals) the user will receive. */
  rewardAmount?: number;
  /** Total-to-date deposit for the active first-deposit window. */
  currentAmount?: number;
  /** Minimum deposit amount required to unlock. */
  goalAmount?: number;
}

interface VipInfoShape {
  availableCashback?: number;
  weeklyBonus?: number;
  cashback?: number;
}

/**
 * Deposit-success landing page (PRD §11).
 *
 * Reached via `/payment/success?orderNo=XXX&amount=YYY&currency=PHP` either
 * directly after a mock deposit or redirected from the gateway. Renders
 * under the app Layout (has AppHeader + BottomNav) so balance count-up and
 * wallet sheet are wired through shared chrome.
 *
 * Flow per §11.2:
 *   A  Success state — icon + title + balance count-up + ref line.
 *   B  Rewards card  — first-deposit unlock / progress / already-counted.
 *   C  Primary CTA   — `Start playing now` → /casino.
 *   D  Secondary CTA — `Back to wallet`.
 *   E  3 hand-picked games to short-circuit "what do I play?".
 */
export default function PaymentSuccess() {
  const nav = useNavigate();
  const { t } = useTranslation();
  const [sp] = useSearchParams();

  // Query-param driven — tolerate missing values so the page never crashes
  // when reached from gateway redirects that strip params.
  const orderNo = sp.get('orderNo') || sp.get('txn') || '';
  const amountParam = Number(sp.get('amount') || 0);
  const amount = isFinite(amountParam) && amountParam > 0 ? amountParam : 0;

  // Auth gate — logged-out users get a compact fallback card (Welcome guest
  // parity) instead of a broken experience. Read once to avoid re-renders
  // thrashing the count-up animation.
  const isLoggedIn = useMemo(() => {
    try { return !!window.localStorage.getItem('afun_token'); }
    catch { return false; }
  }, []);

  // Fire balance refresh so AppHeader BalancePill animates too — this is the
  // cross-chrome signal (not our local count-up). Dispatched once on mount.
  useEffect(() => {
    if (!isLoggedIn) return;
    window.dispatchEvent(new CustomEvent('afun:balance', { detail: { delta: amount } }));
  }, [isLoggedIn, amount]);

  // §13: one view event per mount. Use a ref to guard against React 18
  // strict mode double-invoke — analytics should log exactly once.
  const viewedRef = useRef(false);
  useEffect(() => {
    if (viewedRef.current) return;
    viewedRef.current = true;
    track('deposit_success_view', { orderNo, amount, loggedIn: isLoggedIn });
  }, [orderNo, amount, isLoggedIn]);

  // --- New balance (from /member/balance). Feeds count-up. ---
  const [balance, setBalance] = useState<number | null>(null);
  useEffect(() => {
    if (!isLoggedIn) return;
    let cancelled = false;
    api.get<any>('/member/balance').then(r => {
      if (cancelled) return;
      const d = r?.data ?? {};
      const amt = Number(d.availableAmount ?? d.balance ?? d.available ?? 0);
      if (isFinite(amt)) setBalance(amt);
    }).catch(() => { /* fallback to amount-only display */ });
    return () => { cancelled = true; };
  }, [isLoggedIn]);

  // --- First-deposit status. Endpoint may 404 — `useFetch` will surface
  // that as an error and we gracefully fall through to "already counted". ---
  const firstDepositReq = useFetch<FirstDepositStatus>(
    isLoggedIn ? '/activity/wap/first-deposit/status' : null,
  );
  const vipInfoReq = useFetch<VipInfoShape>(
    isLoggedIn ? '/activity/wap/vip/info' : null,
  );

  // --- Recommended games (§11.2 E). 3 cards only per §12 constraint. ---
  const gamesReq = useFetch<GameListShape>(
    isLoggedIn ? '/game/wap/queryGames' : null,
    { method: 'POST', body: { pageNo: 1, pageSize: 3 } },
  );
  const games = useMemo<GameVo[]>(() => {
    const raw = coerceList(gamesReq.data);
    return raw.slice(0, 3).map(g => mapGame(g));
  }, [gamesReq.data]);

  // --- Balance count-up animation (respects prefers-reduced-motion) ---
  const [displayBalance, setDisplayBalance] = useState<number>(0);
  useEffect(() => {
    if (balance == null) return;
    const reduce = typeof window !== 'undefined'
      && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce) { setDisplayBalance(balance); return; }

    const from = Math.max(0, balance - amount); // start near the pre-deposit value
    const to = balance;
    const DUR = 900;
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const t2 = Math.min(1, (now - start) / DUR);
      const eased = 1 - Math.pow(1 - t2, 4); // ease-out-quart
      setDisplayBalance(from + (to - from) * eased);
      if (t2 < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [balance, amount]);

  // --- Reward card decision tree ---
  // Priority:
  //   1. unlocked flag + rewardAmount → "unlocked"
  //   2. currentAmount < goalAmount   → "progress"
  //   3. alreadyClaimed / endpoint failed / no data → "already counted"
  const rewardState = useMemo(() => {
    const d = firstDepositReq.data;
    if (!d) return 'already' as const;
    if (d.unlocked && d.rewardAmount && d.rewardAmount > 0) return 'unlocked' as const;
    if (typeof d.currentAmount === 'number' && typeof d.goalAmount === 'number'
        && d.goalAmount > 0 && d.currentAmount < d.goalAmount) return 'progress' as const;
    return 'already' as const;
  }, [firstDepositReq.data]);

  // Fire reward-view once we know the final state — per §13, fire exactly
  // once per mount regardless of the state (unlocked / progress / already).
  const rewardViewedRef = useRef(false);
  useEffect(() => {
    if (rewardViewedRef.current) return;
    // Wait for either a resolved response or confirmed error before firing.
    if (firstDepositReq.loading) return;
    rewardViewedRef.current = true;
    track('deposit_success_reward_view', {
      state: rewardState,
      rewardAmount: firstDepositReq.data?.rewardAmount,
    });
  }, [firstDepositReq.loading, rewardState, firstDepositReq.data]);

  // --- Rewards list (top 3 available) for §11.2 B tail. ---
  const availableRewards = useMemo<string[]>(() => {
    const v = vipInfoReq.data;
    const out: string[] = [];
    if (!v) return out;
    const cb = Number(v.availableCashback ?? v.cashback ?? 0);
    if (cb > 0) out.push(t('depositSuccess.rewardCashback'));
    const wk = Number(v.weeklyBonus ?? 0);
    if (wk > 0) out.push(t('depositSuccess.rewardWeekly'));
    return out.slice(0, 3);
  }, [vipInfoReq.data, t]);

  // --- CTA handlers ---
  const goPlay = () => {
    track('deposit_success_click_play', { orderNo });
    // First-play PRD §16 — dual-logged so the first-play funnel can
    // include PaymentSuccess as an explicit entry source without losing
    // the deposit-level metric.
    track('first_play_click_start', { source: 'payment_success', orderNo });
    nav('/casino');
  };
  const goWallet = () => {
    track('deposit_success_click_wallet', { orderNo });
    // Wallet sheet lives in Layout — tapping the balance pill opens it.
    // Since we can't trigger the sheet from a child route without prop
    // drilling, navigate to the profile/wallet fallback instead.
    nav('/profile');
  };
  const goGame = (g: GameVo) => {
    track('deposit_success_click_game_tile', {
      game_id: g.id, game_no: g.gameNo, orderNo,
    });
    nav(`/game/${encodeURIComponent(g.id)}`);
  };

  // --- Guest fallback ---
  if (!isLoggedIn) {
    return (
      <div className="ps-shell ps-shell--guest">
        <section className="ps-guest-card">
          <div className="ps-guest-card__icon" aria-hidden>🔒</div>
          <h1 className="ps-guest-card__title">
            {t('depositSuccess.guestTitle')}
          </h1>
          <p className="ps-guest-card__subtitle">
            {t('depositSuccess.guestSubtitle')}
          </p>
          <Link to="/login" className="ps-btn ps-btn--primary">
            {t('depositSuccess.guestCtaLogin')}
          </Link>
        </section>
      </div>
    );
  }

  const balanceToShow = balance != null ? displayBalance : amount;
  const formattedBalance = balanceToShow.toLocaleString('en-PH', {
    minimumFractionDigits: 2, maximumFractionDigits: 2,
  });

  return (
    <div className="ps-shell">
      {/* ---------- A. Success state ---------- */}
      <section className="ps-hero">
        {/* 20-particle burst per §12 — softer than register's 30. */}
        <Confetti trigger={1} count={20} />
        <div className="ps-check" aria-hidden>
          <svg viewBox="0 0 48 48">
            <polyline points="12,25 21,34 36,16" />
          </svg>
        </div>
        <h1 className="ps-title">{t('depositSuccess.title')}</h1>
        <p className="ps-subtitle" aria-live="polite">
          {t('depositSuccess.subtitle', { amount: formattedBalance })}
        </p>
        {orderNo && (
          <p className="ps-ref">
            {t('depositSuccess.refLabel', { orderNo })}
          </p>
        )}
      </section>

      {/* ---------- B. Rewards card ---------- */}
      <section className="ps-reward" aria-label={t('depositSuccess.rewardCardTitle')}>
        <span className="ps-reward__sparkles" aria-hidden>✦ ✦</span>

        {rewardState === 'unlocked' && (
          <div className="ps-reward__row ps-reward__row--hero">
            <span className="ps-reward__emoji" aria-hidden>🎉</span>
            <span className="ps-reward__text">
              {t('depositSuccess.rewardUnlocked', {
                amount: Number(firstDepositReq.data?.rewardAmount || 0)
                  .toLocaleString('en-PH'),
              })}
            </span>
          </div>
        )}

        {rewardState === 'progress' && (
          <>
            <div className="ps-reward__row">
              <span className="ps-reward__emoji" aria-hidden>🎯</span>
              <span className="ps-reward__text">
                {t('depositSuccess.rewardProgress', {
                  current: Number(firstDepositReq.data?.currentAmount || 0)
                    .toLocaleString('en-PH'),
                  goal: Number(firstDepositReq.data?.goalAmount || 0)
                    .toLocaleString('en-PH'),
                })}
              </span>
            </div>
            <div
              className="ps-reward__progress"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={firstDepositReq.data?.goalAmount || 1}
              aria-valuenow={firstDepositReq.data?.currentAmount || 0}
            >
              <span
                className="ps-reward__progress-bar"
                style={{
                  width: `${Math.min(100, 100 * (
                    (firstDepositReq.data?.currentAmount || 0)
                    / (firstDepositReq.data?.goalAmount || 1)
                  )).toFixed(1)}%`,
                }}
              />
            </div>
          </>
        )}

        {rewardState === 'already' && (
          <div className="ps-reward__row">
            <span className="ps-reward__emoji" aria-hidden>✅</span>
            <span className="ps-reward__text">
              {t('depositSuccess.rewardAlready')}
            </span>
          </div>
        )}

        {availableRewards.length > 0 && (
          <ul className="ps-reward__list">
            {availableRewards.map((r, i) => (
              <li key={`${r}-${i}`}>{r}</li>
            ))}
          </ul>
        )}
      </section>

      {/* ---------- C + D. Actions ---------- */}
      <section className="ps-actions">
        <button
          type="button"
          className="ps-btn ps-btn--primary"
          onClick={goPlay}
        >
          {t('depositSuccess.ctaPlay')}
        </button>
        <button
          type="button"
          className="ps-btn ps-btn--ghost"
          onClick={goWallet}
        >
          {t('depositSuccess.ctaWallet')}
        </button>
      </section>

      {/* ---------- E. Recommended games ---------- */}
      <section className="ps-games" aria-labelledby="ps-games-h">
        <h2 id="ps-games-h" className="ps-games__title">
          {t('depositSuccess.gamesTitle')}
        </h2>
        <p className="ps-games__hint">{t('depositSuccess.gamesHint')}</p>

        {gamesReq.loading || games.length === 0 ? (
          <div className="ps-games__skeleton" aria-hidden>
            <div /><div /><div />
          </div>
        ) : (
          <div className="ps-games__grid">
            {games.map(g => (
              <button
                key={g.id}
                type="button"
                className="ps-game"
                onClick={() => goGame(g)}
                aria-label={`${g.title} — ${g.vendor}`}
              >
                <div className="ps-game__imgwrap">
                  {g.badge && (
                    <span className={`ps-game__badge ps-game__badge--${g.badge.toLowerCase()}`}>
                      {g.badge === 'HOT'
                        ? t('depositSuccess.badgeHot')
                        : t('depositSuccess.badgeNew')}
                    </span>
                  )}
                  {g.imgUrl ? (
                    <img
                      className="ps-game__img"
                      src={g.imgUrl}
                      alt=""
                      loading="lazy"
                      onError={e => {
                        const el = e.currentTarget as HTMLImageElement;
                        if (el.src.indexOf(GAME_PLACEHOLDER) === -1) {
                          el.src = GAME_PLACEHOLDER;
                        }
                      }}
                    />
                  ) : (
                    <div className="ps-game__placeholder" aria-hidden>🎮</div>
                  )}
                </div>
                <div className="ps-game__meta">
                  <span className="ps-game__title">{g.title}</span>
                  <span className="ps-game__vendor">{g.vendor}</span>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
