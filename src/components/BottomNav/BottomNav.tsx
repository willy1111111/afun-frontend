import React, { memo, useCallback, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { HomeIcon, CasinoIcon, PromoIcon, WalletIcon, AccountIcon } from '../Icons';
import './BottomNav.scss';

type TabKey = 'home' | 'casino' | 'promo' | 'wallet' | 'profile';

interface TabDef {
  key: TabKey;
  label: string;
  icon: React.FC<React.SVGProps<SVGSVGElement>>;
  route: string;
  /** Matcher for highlighting active tab. Default: exact equality. */
  match?: (pathname: string) => boolean;
  /** If true, clicking opens the wallet sheet instead of navigating. */
  openWallet?: boolean;
}

function buildTabs(t: (k: string) => string): TabDef[] {
  return [
    {
      key: 'home',
      label: t('nav.home'),
      icon: HomeIcon,
      route: '/',
      match: p => p === '/',
    },
    {
      key: 'casino',
      label: t('nav.casino'),
      icon: CasinoIcon,
      route: '/casino',
      match: p => p.startsWith('/casino'),
    },
    {
      key: 'promo',
      label: t('nav.promo'),
      icon: PromoIcon,
      route: '/promotions',
      match: p => p.startsWith('/promo') || p.startsWith('/promotions'),
    },
    {
      key: 'wallet',
      label: t('nav.wallet'),
      icon: WalletIcon,
      route: '/wallet',
      match: p => p.startsWith('/wallet'),
      openWallet: true,
    },
    {
      key: 'profile',
      label: t('nav.profile'),
      icon: AccountIcon,
      route: '/profile',
      match: p => p.startsWith('/profile') || p.startsWith('/account') || p.startsWith('/security') || p.startsWith('/settings'),
    },
  ];
}

interface TabButtonProps {
  tab: TabDef;
  active: boolean;
  onClick: (tab: TabDef) => void;
}

const TabButton = memo<TabButtonProps>(function TabButton({ tab, active, onClick }) {
  const Icon = tab.icon;
  return (
    <button
      type="button"
      className={`bottom-nav__tab ${active ? 'bottom-nav__tab--active' : ''}`}
      onClick={() => onClick(tab)}
      aria-label={tab.label}
      aria-current={active ? 'page' : undefined}
    >
      <span className="bottom-nav__indicator" aria-hidden />
      <span className="bottom-nav__icon">
        <Icon />
      </span>
      <span className="bottom-nav__label">{tab.label}</span>
    </button>
  );
});

export interface BottomNavProps {
  /** Open wallet sheet instead of navigating when wallet tab is tapped. */
  onOpenWallet?: () => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ onOpenWallet }) => {
  const nav = useNavigate();
  const loc = useLocation();
  const { t, i18n } = useTranslation();

  // Rebuild tabs whenever the active locale changes so labels stay in sync.
  const tabs = useMemo(() => buildTabs(t), [t, i18n.resolvedLanguage]);

  const handleTap = useCallback(
    (tab: TabDef) => {
      if (tab.openWallet && onOpenWallet) {
        onOpenWallet();
        return;
      }
      nav(tab.route);
    },
    [nav, onOpenWallet],
  );

  return (
    <nav className="bottom-nav" role="navigation" aria-label="Primary">
      {tabs.map(tab => {
        const isActive = tab.match ? tab.match(loc.pathname) : loc.pathname === tab.route;
        return <TabButton key={tab.key} tab={tab} active={isActive} onClick={handleTap} />;
      })}
    </nav>
  );
};

export default BottomNav;
