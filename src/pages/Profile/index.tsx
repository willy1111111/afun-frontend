// TODO(i18n): migrate — strings still hardcoded English; wire useTranslation() hook.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../apis/services';
import { useBrand } from '../../brand/BrandContext';
import AvatarGradient from '../../components/AvatarGradient';
import SettingsList, { type SettingsListItem } from '../../components/SettingsList';
import BottomSheet from '../../components/BottomSheet';
import { SkeletonText } from '../../components/Skeleton';
import {
  DepositIcon, WithdrawIcon, HistoryIcon, VIPIcon, SettingsIcon, SecurityIcon,
  BankIcon, ShieldIcon, BellIcon, HelpIcon, LogoutIcon,
} from '../../components/Icons';
import './Profile.scss';

/**
 * Profile dashboard (brief §P3).
 *
 * BC.Game mobile layout:
 *   1. Profile card — avatar, nickname, VIP chip, account id, wallet balance.
 *   2. Quick-action grid — deposit/withdraw/transactions/VIP.
 *   3. Two settings lists — Account & Security, Activity & Support.
 *
 * Endpoints:
 *   - GET `/member/myInfo`            — user + balance
 *   - GET `/member/kyc/status`        — drives the KYC badge
 *   - POST `/member/logout`           — best-effort sign-out (still stubbed
 *                                        server-side; we wipe the token
 *                                        regardless so the user lands on /login).
 */

interface MemberInfo {
  id?: number | string;
  account?: string;
  nickname?: string;
  avatar?: string;
  vipLevel?: number;
  vipName?: string;
  availableAmount?: number | string;
  balance?: number | string;
  accountNo?: string;
  uid?: string;
}

interface KycStatusPayload {
  status?: string;
  state?: string;
  tier?: number;
}

type KycBadge = 'verified' | 'pending' | 'rejected' | 'unverified';

function computeBadge(p: KycStatusPayload | null): KycBadge {
  if (!p) return 'unverified';
  const s = (p.status ?? p.state ?? '').toString().toUpperCase();
  if (s === 'APPROVED' || s === 'VERIFIED') return 'verified';
  if (s === 'PENDING' || s === 'SUBMITTED' || s === 'REVIEW') return 'pending';
  if (s === 'REJECTED' || s === 'DECLINED') return 'rejected';
  if ((p.tier ?? 0) >= 2) return 'verified';
  return 'unverified';
}

const BADGE_LABELS: Record<KycBadge, string> = {
  verified: 'Verified',
  pending: 'Pending',
  rejected: 'Rejected',
  unverified: 'Verify now',
};

const LANGUAGES: Array<{ code: string; label: string }> = [
  { code: 'en', label: 'English' },
  { code: 'fil', label: 'Filipino' },
  { code: 'zh', label: '中文 (简体)' },
];

function formatBalance(v: number | string | undefined): string {
  const n = Number(v ?? 0);
  if (!isFinite(n)) return '0.00';
  return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default function Profile() {
  const nav = useNavigate();
  const brand = useBrand();

  const [info, setInfo] = useState<MemberInfo | null>(null);
  const [infoLoading, setInfoLoading] = useState(true);
  const [infoErr, setInfoErr] = useState<string | null>(null);

  const [kyc, setKyc] = useState<KycStatusPayload | null>(null);
  const [langSheet, setLangSheet] = useState(false);
  const [lang, setLang] = useState<string>(() => {
    try { return window.localStorage.getItem('afun_lang') || 'en'; } catch { return 'en'; }
  });

  useEffect(() => {
    let cancelled = false;
    setInfoLoading(true);
    api.get<MemberInfo>('/member/myInfo')
      .then(r => { if (!cancelled) setInfo(r?.data ?? null); })
      .catch(e => { if (!cancelled) setInfoErr(e instanceof Error ? e.message : 'Load failed'); })
      .finally(() => { if (!cancelled) setInfoLoading(false); });
    api.get<KycStatusPayload>('/member/kyc/status')
      .then(r => { if (!cancelled) setKyc(r?.data ?? null); })
      .catch(() => { /* silent — badge stays unverified */ });
    return () => { cancelled = true; };
  }, []);

  const badge = useMemo<KycBadge>(() => computeBadge(kyc), [kyc]);

  const handleLogout = useCallback(async () => {
    // BE logout is still a stub — wipe token locally regardless of response.
    try { await api.post('/member/logout', {}); } catch { /* ignore */ }
    try { window.localStorage.removeItem('afun_token'); } catch { /* ignore */ }
    nav('/login');
  }, [nav]);

  const pickLanguage = (code: string) => {
    setLang(code);
    try { window.localStorage.setItem('afun_lang', code); } catch { /* ignore */ }
    setLangSheet(false);
  };

  const openSupport = () => {
    const link = brand.csLink;
    if (!link) { nav('/support'); return; }
    if (/^https?:\/\//i.test(link)) window.open(link, '_blank', 'noopener,noreferrer');
    else nav(link);
  };

  const displayName = info?.nickname || info?.account || 'Guest';
  const accountId = info?.uid || info?.accountNo || info?.id;
  const vipLabel = info?.vipName || (typeof info?.vipLevel === 'number' ? `VIP ${info.vipLevel}` : null);

  const quickActions = [
    { key: 'deposit',  label: 'Deposit',      icon: <DepositIcon />,  onClick: () => nav('/deposit') },
    { key: 'withdraw', label: 'Withdraw',     icon: <WithdrawIcon />, onClick: () => nav('/withdraw') },
    // V7 PRD §5.1 — renamed from "Transactions" to "Cash flow" so the
    // entry matches the page's actual role (wallet-balance-movement
    // view, not a superpage for every type of history).
    { key: 'txns',     label: 'Cash flow',    icon: <HistoryIcon />,  onClick: () => nav('/transactions') },
    { key: 'vip',      label: 'VIP',          icon: <VIPIcon />,      onClick: () => nav('/vip') },
  ];

  const accountItems: SettingsListItem[] = [
    {
      // First-play PRD §13 — Bet History is the "can I see what I played"
      // surface for the first-play funnel. Pinned first in the account
      // list so it's reachable in one tap, directly above Account info.
      // Separate from /transactions (which is cash-flow: deposit/withdraw
      // /bonus/rebate) on purpose — game bets and wallet records have
      // different shapes and different mental models.
      key: 'bets',
      icon: <HistoryIcon />,
      label: 'Bet History',
      caption: 'Your game records',
      onClick: () => nav('/bet-history'),
    },
    {
      key: 'account',
      icon: <SettingsIcon />,
      label: 'Account info',
      onClick: () => nav('/account'),
    },
    {
      key: 'security',
      icon: <SecurityIcon />,
      label: 'Security',
      caption: '2FA, password',
      onClick: () => nav('/security'),
    },
    {
      key: 'banks',
      icon: <BankIcon />,
      label: 'Bank accounts',
      onClick: () => nav('/account?tab=bank-cards'),
    },
    {
      key: 'kyc',
      icon: <ShieldIcon />,
      label: 'Identity verification',
      badge: (
        <span className={`profile-v2__kyc profile-v2__kyc--${badge}`}>
          {BADGE_LABELS[badge]}
        </span>
      ),
      onClick: () => nav('/kyc'),
    },
  ];

  const prefsItems: SettingsListItem[] = [
    {
      key: 'notifications',
      icon: <BellIcon />,
      label: 'Notifications',
      onClick: () => nav('/notifications'),
    },
    {
      key: 'lang',
      icon: <span className="profile-v2__glyph" aria-hidden>{'\u{1F310}'}</span>,
      label: 'Language / region',
      caption: LANGUAGES.find(l => l.code === lang)?.label,
      onClick: () => setLangSheet(true),
    },
    {
      key: 'support',
      icon: <HelpIcon />,
      label: 'Support',
      onClick: openSupport,
    },
  ];

  const logoutItems: SettingsListItem[] = [
    {
      key: 'logout',
      icon: <LogoutIcon />,
      label: 'Log out',
      destructive: true,
      onClick: handleLogout,
      hideChevron: true,
    },
  ];

  return (
    <div className="profile-v2">
      <section className="profile-v2__card">
        <AvatarGradient name={displayName} src={info?.avatar || null} size={64} />
        <div className="profile-v2__head">
          <div className="profile-v2__name-row">
            <span className="profile-v2__name">{displayName}</span>
            {vipLabel && <span className="profile-v2__vip">{vipLabel}</span>}
          </div>
          <span className="profile-v2__id">
            {accountId ? `ID ${accountId}` : infoLoading ? 'Loading...' : '—'}
          </span>
        </div>
      </section>

      <section className="profile-v2__balance" onClick={() => nav('/deposit')} role="button" tabIndex={0}
        onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); nav('/deposit'); } }}>
        <span className="profile-v2__balance-label">Wallet balance</span>
        {infoLoading && !info ? (
          <SkeletonText size="xl" width="60%" />
        ) : (
          <span className="profile-v2__balance-amount">
            <span className="profile-v2__balance-ccy">{brand.currencySymbol}</span>
            {formatBalance(info?.availableAmount ?? info?.balance)}
          </span>
        )}
        {infoErr && <span className="profile-v2__balance-err">{infoErr}</span>}
      </section>

      <section className="profile-v2__quick">
        {quickActions.map(a => (
          <button key={a.key} type="button" className="profile-v2__quick-item" onClick={a.onClick}>
            <span className="profile-v2__quick-icon" aria-hidden>{a.icon}</span>
            <span className="profile-v2__quick-label">{a.label}</span>
          </button>
        ))}
      </section>

      <SettingsList items={accountItems} title="Account & security" />
      <SettingsList items={prefsItems}   title="Preferences & support" />
      <SettingsList items={logoutItems} />

      <BottomSheet
        open={langSheet}
        onClose={() => setLangSheet(false)}
        title="Language"
      >
        <ul className="profile-v2__lang-list">
          {LANGUAGES.map(l => (
            <li key={l.code}>
              <button
                type="button"
                className={`profile-v2__lang${lang === l.code ? ' is-active' : ''}`}
                onClick={() => pickLanguage(l.code)}
              >
                <span>{l.label}</span>
                {lang === l.code && <span aria-hidden>{'\u2713'}</span>}
              </button>
            </li>
          ))}
        </ul>
      </BottomSheet>
    </div>
  );
}
