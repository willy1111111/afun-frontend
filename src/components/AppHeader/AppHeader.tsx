import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useBrand } from '../../brand/BrandContext';
import api from '../../apis/services';
import { BellIcon } from '../Icons';
import BottomSheet from '../BottomSheet';
import {
  applyLocale,
  LOCALE_LABELS,
  SUPPORTED_LOCALES,
  type SupportedLocale,
} from '../../i18n';
import './AppHeader.scss';

/**
 * TODO(A7): promote to shared hooks/ module once more consumers appear.
 * For now inlined so Layout/AppHeader can ship without new files.
 */
function useAuthToken(): string | null {
  // Token lives in localStorage under `afun_token` (see apis/services.ts).
  // We intentionally recompute on every render so logout elsewhere takes
  // effect without a page reload — cheap O(1) localStorage read.
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem('afun_token');
}

interface BalanceState {
  amount: number | null;
  loading: boolean;
  error: boolean;
}

/**
 * TODO(A7): migrate to React Query when it lands; for now simple fetch+setState.
 * Polls on mount only — BalancePill owns refetch via onClick on WalletSheet close.
 */
function useBalance(enabled: boolean): BalanceState & { refetch: () => void } {
  const [state, setState] = useState<BalanceState>({ amount: null, loading: enabled, error: false });
  const fetchBalance = useCallback(() => {
    if (!enabled) return;
    setState(s => ({ ...s, loading: true, error: false }));
    api
      .get<any>('/member/balance')
      .then(r => {
        const d = r?.data ?? {};
        const amt = Number(d.availableAmount ?? d.balance ?? d.available ?? 0);
        setState({ amount: isFinite(amt) ? amt : 0, loading: false, error: false });
      })
      .catch(() => setState({ amount: null, loading: false, error: true }));
  }, [enabled]);
  useEffect(() => { fetchBalance(); }, [fetchBalance]);
  return { ...state, refetch: fetchBalance };
}

function useUnreadCount(enabled: boolean): number {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    // Endpoint unconfirmed on all tenants — fail silently to avoid broken-badge UX.
    api
      .get<any>('/member/messages/unread-count')
      .then(r => {
        const n = Number(r?.data?.count ?? r?.data ?? 0);
        if (isFinite(n)) setCount(n);
      })
      .catch(() => { /* no badge on error */ });
  }, [enabled]);
  return count;
}

function formatBalance(n: number): string {
  // §10 #9/#14: always Intl en-PH thousand separators + 2 decimals.
  return n.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// §10 #8: 600ms ease-out-quart count-up from old → new on change. Listens for
// the `afun:balance` custom event so deposit/withdraw pages can push updates
// without prop-drilling. Returns the currently-displayed animating value.
function useAnimatedBalance(target: number | null): number | null {
  const [display, setDisplay] = useState<number | null>(target);
  const rafRef = useRef<number | null>(null);
  useEffect(() => {
    if (target == null) { setDisplay(null); return; }
    const from = display ?? target;
    const to = target;
    if (from === to) { setDisplay(to); return; }
    const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce) { setDisplay(to); return; }
    const start = performance.now();
    const DUR = 600;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / DUR);
      const eased = 1 - Math.pow(1 - t, 4); // ease-out-quart
      setDisplay(from + (to - from) * eased);
      if (t < 1) rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);
  return display;
}

export interface AppHeaderProps {
  /** Open the wallet sheet when BalancePill is tapped. Wired from Layout. */
  onOpenWallet?: () => void;
  /** Open hamburger drawer. TODO(A7): drawer component is stubbed for now. */
  onOpenDrawer?: () => void;
}

export const AppHeader: React.FC<AppHeaderProps> = ({ onOpenWallet, onOpenDrawer }) => {
  const nav = useNavigate();
  const brand = useBrand();
  const { t, i18n } = useTranslation();
  const token = useAuthToken();
  const isLoggedIn = !!token;
  // Language picker sheet — opened by the hamburger icon in the header.
  const [langOpen, setLangOpen] = useState(false);
  const currentLocale = (i18n.resolvedLanguage || i18n.language || 'en') as SupportedLocale;
  const handlePickLocale = useCallback((code: SupportedLocale) => {
    applyLocale(code);
    setLangOpen(false);
  }, []);
  const { amount, loading: balanceLoading, refetch: refetchBalance } = useBalance(isLoggedIn);
  const unread = useUnreadCount(isLoggedIn);
  // §10 #8: animated display + gold flash on change.
  const displayBalance = useAnimatedBalance(amount);
  const prevAmount = useRef<number | null>(amount);
  const [flash, setFlash] = useState(false);
  useEffect(() => {
    if (amount != null && prevAmount.current != null && amount !== prevAmount.current) {
      setFlash(true);
      const t = window.setTimeout(() => setFlash(false), 220);
      return () => window.clearTimeout(t);
    }
    prevAmount.current = amount;
  }, [amount]);
  // Listen for afun:balance event — other components dispatch after deposit success.
  useEffect(() => {
    const onEvt = () => refetchBalance();
    window.addEventListener('afun:balance', onEvt);
    return () => window.removeEventListener('afun:balance', onEvt);
  }, [refetchBalance]);

  // §10 #13/user-20: shrink header from 56→44px when scrolled > 80px.
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 80);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header className={`app-header${scrolled ? ' app-header--shrunk' : ''}`} role="banner">
      <button
        className="app-header__brand"
        onClick={() => nav('/')}
        aria-label={`${brand.brandName} home`}
      >
        <img
          className="app-header__logo"
          src={brand.logoUrl || '/logo.svg'}
          alt=""
          width={32}
          height={32}
        />
        <span className="app-header__name">{brand.brandName}</span>
      </button>

      <div className="app-header__spacer" />

      {isLoggedIn ? (
        <button
          className={`app-header__balance-pill${flash ? ' app-header__balance-pill--flash' : ''}`}
          onClick={onOpenWallet}
          aria-label="Open wallet"
          data-loading={balanceLoading ? 'true' : undefined}
        >
          {balanceLoading && amount === null ? (
            <span className="app-header__balance-shimmer" aria-hidden />
          ) : amount === null ? (
            <span className="app-header__balance-amount">{'\u20B1--'}</span>
          ) : (
            <>
              <span className="app-header__balance-currency">{'\u20B1'}</span>
              <span className="app-header__balance-amount">{formatBalance(displayBalance ?? amount)}</span>
            </>
          )}
        </button>
      ) : (
        <button
          className="app-header__login-cta"
          onClick={() => nav('/login')}
        >
          {t('common.loginRegister')}
        </button>
      )}

      {isLoggedIn && (
        <button
          className="app-header__icon-btn"
          onClick={() => nav('/notifications')}
          aria-label={unread > 0 ? `Notifications (${unread} unread)` : 'Notifications'}
        >
          <BellIcon />
          {unread > 0 && (
            <span className="app-header__badge">{unread > 99 ? '99+' : unread}</span>
          )}
        </button>
      )}

      <button
        className="app-header__icon-btn"
        onClick={onOpenDrawer ?? (() => setLangOpen(true))}
        aria-label={t('common.menu')}
      >
        {/* Hamburger */}
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <line x1="4" y1="7" x2="20" y2="7" />
          <line x1="4" y1="12" x2="20" y2="12" />
          <line x1="4" y1="17" x2="20" y2="17" />
        </svg>
      </button>

      <BottomSheet
        open={langOpen}
        onClose={() => setLangOpen(false)}
        title={t('language.title')}
        snapPoints={['auto']}
      >
        <ul className="app-header__lang-list" role="listbox" aria-label={t('language.title')}>
          {SUPPORTED_LOCALES.map(code => {
            const active = code === currentLocale;
            return (
              <li key={code}>
                <button
                  type="button"
                  role="option"
                  aria-selected={active}
                  className={`app-header__lang-item${active ? ' app-header__lang-item--active' : ''}`}
                  onClick={() => handlePickLocale(code)}
                  lang={code}
                >
                  <span className="app-header__lang-label">{LOCALE_LABELS[code]}</span>
                  {active && (
                    <span className="app-header__lang-check" aria-hidden>✓</span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </BottomSheet>
    </header>
  );
};

export default AppHeader;
