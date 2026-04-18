import { useEffect, useMemo, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

import api from '../../apis/services';
import { useBrand } from '../../brand/BrandContext';
import { useFetch } from '../../hooks/useFetch';
import { track } from '../../utils/track';
import Confetti from '../../components/Confetti';
import {
  coerceList, mapGame,
  type GameListShape,
} from '../Home/home.data';
import type { GameVo } from '../../components/GameGrid';

import './Welcome.scss';

const GAME_PLACEHOLDER = '/images/placeholder-game.svg';

/**
 * Standalone registration-success landing page (PRD §9.2).
 *
 * Independent route (`/welcome`) so users can:
 *   - land directly from the Register step-3 redirect
 *   - share / bookmark the URL
 *   - return to it after verification emails etc.
 *
 * 3-way state split (PRD §9.2):
 *   - A. Not logged in          → guest card (login / register)
 *   - B. Logged in, not deposited → tiered reward card + Deposit CTA
 *   - C. Logged in, deposited    → "Deposit complete" + Start playing CTA
 *
 * Renders outside the app Layout to keep the "post-signup moment" focused
 * on one primary action. Shares visual grammar with Register step 3.
 */
export default function Welcome() {
  const nav = useNavigate();
  const brand = useBrand();
  const { t } = useTranslation();

  // Cheap read — localStorage token is the only auth signal the rest of the
  // app uses (see `apis/services.ts`). We intentionally don't gate render on
  // this because PRD §9 wants the page to work when shared.
  const isLoggedIn = useMemo(() => {
    try { return !!window.localStorage.getItem('afun_token'); }
    catch { return false; }
  }, []);

  // Deposit state: null = loading / unknown, false = state B, true = state C.
  // Uses the same /member/balance heuristic as Home.tsx (balance>0 OR
  // totalDeposit>0). Failing the call lands us in state B which is the
  // safer default (still show first-deposit CTA).
  const [hasDeposited, setHasDeposited] = useState<boolean | null>(null);

  useEffect(() => {
    if (!isLoggedIn) { setHasDeposited(null); return; }
    let cancelled = false;
    api.get<any>('/member/balance')
      .then(r => {
        if (cancelled) return;
        const d = r?.data ?? {};
        const amt = Number(d.availableAmount ?? d.balance ?? d.available ?? 0);
        const total = Number(d.totalDeposit ?? d.depositTotal ?? 0);
        setHasDeposited((isFinite(amt) && amt > 0) || total > 0);
      })
      .catch(() => {
        if (cancelled) return;
        setHasDeposited(false);
      });
    return () => { cancelled = true; };
  }, [isLoggedIn]);

  // PRD §13: fire the view event once on mount. Second-render guarded by
  // React 18 strict mode is fine here — analytics is a log-style sink.
  useEffect(() => {
    track('welcome_view', { loggedIn: isLoggedIn });
  }, [isLoggedIn]);

  // PRD §9.2 E: 3 recommended games (both B and C render these).
  const gamesReq = useFetch<GameListShape>('/game/wap/queryGames', {
    method: 'POST',
    body: { pageNo: 1, pageSize: 3 },
  });

  const games = useMemo<GameVo[]>(() => {
    const raw = coerceList(gamesReq.data);
    return raw.slice(0, 3).map(g => mapGame(g));
  }, [gamesReq.data]);

  const goDeposit = () => {
    track('welcome_click_deposit');
    nav('/deposit');
  };

  const goCasino = () => {
    track('welcome_click_games');
    nav('/casino');
  };

  const goPlay = () => {
    track('welcome_click_play');
    nav('/casino');
  };

  const goWallet = () => {
    track('welcome_click_wallet');
    nav('/profile');
  };

  const goGame = (g: GameVo) => {
    track('welcome_click_game_tile', { game_id: g.id, game_no: g.gameNo });
    nav(`/game/${encodeURIComponent(g.id)}`);
  };

  // -------- State A: not logged in --------
  // PRD §9.2 A: guest-only compact prompt. Showing the guest banner and
  // the success hero on the SAME screen causes cognitive conflict
  // ("am I registered or not?"), so we branch the whole page.
  if (!isLoggedIn) {
    return (
      <div className="welcome-shell welcome-shell--guest">
        <section className="welcome-guest-card">
          <div className="welcome-guest-card__icon" aria-hidden>🔐</div>
          <h1 className="welcome-guest-card__title">
            {t('welcome.guestTitle', 'Log in to claim your rewards')}
          </h1>
          <p className="welcome-guest-card__subtitle">
            {t(
              'welcome.guestSubtitle',
              'Your new-user bonus is waiting. Log in or create an account first.',
            )}
          </p>
          <div className="welcome-guest-card__actions">
            <Link to="/login" className="welcome-btn welcome-btn--primary">
              {t('welcome.guestCtaLogin', 'Log in')}
            </Link>
            <Link to="/register" className="welcome-btn welcome-btn--ghost">
              {t('welcome.guestCtaRegister', 'Create account')}
            </Link>
          </div>
        </section>
      </div>
    );
  }

  // Shared game-grid block (B + C both render it).
  const gamesSection = (
    <section className="welcome-games" aria-labelledby="welcome-games-h">
      <h2 id="welcome-games-h" className="welcome-games__title">
        {t('welcome.gamesTitle', 'Hand-picked for you')}
      </h2>
      <p className="welcome-games__hint">
        {t('welcome.gamesHint', 'Tap a card to try it now.')}
      </p>

      {gamesReq.loading || games.length === 0 ? (
        <div className="welcome-games__skeleton" aria-hidden>
          <div /><div /><div />
        </div>
      ) : (
        <div className="welcome-games__grid">
          {games.map(g => (
            <button
              key={g.id}
              type="button"
              className="welcome-game"
              onClick={() => goGame(g)}
              aria-label={`${g.title} — ${g.vendor}`}
            >
              <div className="welcome-game__imgwrap">
                {g.imgUrl ? (
                  <img
                    className="welcome-game__img"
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
                  <div className="welcome-game__placeholder" aria-hidden>🎮</div>
                )}
              </div>
              <div className="welcome-game__meta">
                <span className="welcome-game__title">{g.title}</span>
                <span className="welcome-game__vendor">{g.vendor}</span>
              </div>
            </button>
          ))}
        </div>
      )}
    </section>
  );

  // -------- State C: logged in, already deposited --------
  // PRD §9.2 C: "Deposit complete". Rewards are unlocked, push into play.
  if (hasDeposited === true) {
    return (
      <div className="welcome-shell">
        <section className="welcome-hero">
          <Confetti trigger={1} count={30} />
          <div className="welcome-check" aria-hidden>
            <svg viewBox="0 0 48 48">
              <polyline points="12,25 21,34 36,16" />
            </svg>
          </div>
          <h1 className="welcome-title">
            {t('welcome.stateCTitle', 'Deposit complete')}
          </h1>
          <p className="welcome-subtitle">
            {t('welcome.stateCSub', 'All your rewards are unlocked.')}
          </p>
        </section>

        <section className="welcome-actions">
          <button
            type="button"
            className="welcome-btn welcome-btn--primary"
            onClick={goPlay}
          >
            {t('welcome.stateCCtaPlay', 'Start playing now')}
          </button>
          <button
            type="button"
            className="welcome-btn welcome-btn--ghost"
            onClick={goWallet}
          >
            {t('welcome.stateCCtaWallet', 'View wallet')}
          </button>
        </section>

        {gamesSection}
      </div>
    );
  }

  // -------- State B: logged in, not yet deposited --------
  // PRD §9.2 B + §7.2.A: tiered reward card (title / sub / note), then
  // first-deposit CTA stacking. hasDeposited may still be null during
  // the balance fetch — we render B as the safe default.
  return (
    <div className="welcome-shell">
      {/* A. Success state */}
      <section className="welcome-hero">
        {/* 30-particle burst to match Register step-3; respects
            prefers-reduced-motion inside Confetti itself. */}
        <Confetti trigger={1} count={30} />
        <div className="welcome-check" aria-hidden>
          <svg viewBox="0 0 48 48">
            <polyline points="12,25 21,34 36,16" />
          </svg>
        </div>
        <h1 className="welcome-title">
          {t('welcome.stateBTitle', 'Registration successful')}
        </h1>
        <p className="welcome-subtitle">
          {t('welcome.stateBSub', 'Welcome to {{brand}}!', { brand: brand.brandName })}
        </p>
      </section>

      {/* B. Reward card — 3-layer hierarchy (PRD §7.2.A). */}
      <section className="welcome-rewards welcome-rewards--tiered" aria-labelledby="welcome-rewards-h">
        <span className="welcome-rewards__sparkles" aria-hidden>✦ ✦</span>
        <h2 id="welcome-rewards-h" style={{ position: 'absolute', left: -9999 }}>
          {t('welcome.rewardsHeading', 'Your rewards')}
        </h2>

        <div className="welcome-rewards__title">
          {t('welcome.rewardTitle', { amount: brand.welcomeBonus, defaultValue: '{{amount}} credited' })}
        </div>
        <div className="welcome-rewards__sub">
          {t('welcome.rewardSub', 'Up to 100% bonus on your first deposit')}
        </div>
        <div className="welcome-rewards__note">
          {t('welcome.rewardNote', 'All benefits unlock automatically after deposit')}
        </div>
      </section>

      {/* C + D. Actions */}
      <section className="welcome-actions">
        <button
          type="button"
          className="welcome-btn welcome-btn--primary"
          onClick={goDeposit}
        >
          {t('welcome.ctaDeposit', 'Deposit now')}
        </button>
        <button
          type="button"
          className="welcome-btn welcome-btn--ghost"
          onClick={goCasino}
        >
          {t('welcome.ctaGames', 'Browse games first')}
        </button>
      </section>

      {gamesSection}
    </div>
  );
}
