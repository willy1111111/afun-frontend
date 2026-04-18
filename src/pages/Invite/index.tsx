import React, { useCallback, useMemo, useState } from 'react';
import { useBrand } from '../../brand/BrandContext';
import { useFetch } from '../../hooks/useFetch';
import QRCode from '../../components/QRCode';
import CommissionTierCard from '../../components/CommissionTierCard';
import type { CommissionTier } from '../../components/CommissionTierCard';
import InviteStatsRow from '../../components/InviteStatsRow';
import EmptyState from '../../components/EmptyState';
import './Invite.scss';

/**
 * Invite (referral) page — rebuilt per Phase 3 brief.
 *
 * Endpoints (all may 404 on early-stage tenants; we degrade gracefully):
 *   - GET /member/invite/info          → { code, stats, link }
 *   - GET /member/invite/rebateConfig  → commission tier %s
 *   - GET /member/invite/inviteeList   → paged invitees
 *
 * Features:
 *   - Big tap-to-copy invite code + share button (Web Share API fallback)
 *   - Client-side QR (decorative; see components/QRCode/qr.ts for caveats)
 *   - Stats row (invited / active / earned)
 *   - Commission tier explainer (L1 7% / L2 3% / L3 1% default)
 *   - Leaderboard — stubbed as "Coming soon" while BE is missing
 *   - Invitees table with masked names + floating "Share" FAB
 */

interface InviteInfo {
  code?: string;
  link?: string;
  stats?: {
    invited?: number;
    active?: number;
    earned?: number;
    monthEarned?: number;
  };
}

interface RebateConfig {
  tiers?: Array<{ level: number; rate?: number; pct?: number }>;
}

interface InviteeRow {
  id: string | number;
  name?: string;
  phone?: string;
  level?: number;
  totalBets?: number;
  earnings?: number;
  createdAt?: string;
}

const DEFAULT_TIERS: CommissionTier[] = [
  { level: 1, pct: 7, description: 'Direct invitees' },
  { level: 2, pct: 3, description: 'Second-tier referrals' },
  { level: 3, pct: 1, description: 'Third-tier referrals' },
];

function maskName(name?: string, phone?: string): string {
  if (name) {
    const trimmed = name.trim();
    if (trimmed.length <= 2) return `${trimmed[0] ?? 'U'}*`;
    return `${trimmed[0]}${'*'.repeat(Math.max(1, trimmed.length - 2))}${trimmed.slice(-1)}`;
  }
  if (phone) {
    const p = phone.replace(/\s+/g, '');
    if (p.length <= 4) return `***${p}`;
    return `${p.slice(0, 3)}****${p.slice(-2)}`;
  }
  return 'Player';
}

function buildShareUrl(code: string): string {
  const host = typeof window !== 'undefined' ? window.location.host : 'afun.ph';
  return `https://${host}/register?ref=${encodeURIComponent(code)}`;
}

export default function Invite() {
  const brand = useBrand();
  const cur = brand.currencySymbol;

  const info = useFetch<InviteInfo>('/member/invite/info');
  const rebate = useFetch<RebateConfig>('/member/invite/rebateConfig');
  const invitees = useFetch<InviteeRow[] | { list?: InviteeRow[] }>('/member/invite/inviteeList');

  const [copied, setCopied] = useState(false);
  const [shareHint, setShareHint] = useState<string | null>(null);

  const code = info.data?.code || 'AFUN' + Math.random().toString(36).slice(2, 6).toUpperCase();
  const shareUrl = info.data?.link || buildShareUrl(code);

  const stats = info.data?.stats ?? {};
  const rebateTiers: CommissionTier[] = useMemo(() => {
    const raw = rebate.data?.tiers;
    if (!raw || raw.length === 0) return DEFAULT_TIERS;
    return raw
      .slice()
      .sort((a, b) => a.level - b.level)
      .map(t => ({
        level: t.level,
        pct: Number(t.pct ?? t.rate ?? 0),
        description: t.level === 1 ? 'Direct invitees' : t.level === 2 ? 'Second-tier referrals' : `Tier ${t.level}`,
      }));
  }, [rebate.data]);

  const inviteeList: InviteeRow[] = useMemo(() => {
    const d = invitees.data;
    if (Array.isArray(d)) return d;
    return (d as any)?.list ?? [];
  }, [invitees.data]);

  const copy = useCallback((text: string, hint?: string) => {
    if (typeof navigator === 'undefined' || !navigator.clipboard) {
      setShareHint('Copy not supported on this device');
      return;
    }
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      if (hint) setShareHint(hint);
      window.setTimeout(() => { setCopied(false); setShareHint(null); }, 1800);
    }).catch(() => setShareHint('Copy failed'));
  }, []);

  const share = useCallback(async () => {
    const payload = {
      title: `${brand.brandName} — Invite`,
      text: `Join me on ${brand.brandName}! Use my code ${code}.`,
      url: shareUrl,
    };
    const nav: any = typeof navigator !== 'undefined' ? navigator : {};
    if (nav.share) {
      try {
        await nav.share(payload);
        setShareHint('Shared!');
        window.setTimeout(() => setShareHint(null), 1500);
        return;
      } catch {
        // User cancelled or permission denied — fall through to copy.
      }
    }
    copy(shareUrl, 'Link copied to clipboard');
  }, [brand.brandName, code, shareUrl, copy]);

  return (
    <div className="invite-page">
      <header className="invite-page__header">
        <h1 className="invite-page__title">Invite &amp; Earn</h1>
        <p className="invite-page__lede">
          Earn commission on every friend's wager — forever.
        </p>
      </header>

      <section className="invite-hero">
        <div className="invite-hero__top">
          <span className="invite-hero__eyebrow">Your invite code</span>
          <button
            type="button"
            className="invite-hero__code"
            onClick={() => copy(code, 'Code copied')}
            aria-label={`Copy invite code ${code}`}
          >
            <span>{code}</span>
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="9" y="9" width="12" height="12" rx="2" />
              <path d="M4 15V5a2 2 0 0 1 2-2h10" />
            </svg>
          </button>
        </div>
        <div className="invite-hero__qr-wrap">
          <QRCode text={shareUrl} size={160} label={code} />
        </div>
        <div className="invite-hero__link-row">
          <span className="invite-hero__link" title={shareUrl}>{shareUrl}</span>
          <button
            type="button"
            className="invite-hero__copy"
            onClick={() => copy(shareUrl, 'Link copied')}
          >
            {copied ? 'Copied ✓' : 'Copy'}
          </button>
        </div>
        <button type="button" className="invite-hero__share" onClick={share}>
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
            <polyline points="16 6 12 2 8 6" />
            <line x1="12" y1="2" x2="12" y2="15" />
          </svg>
          Share with friends
        </button>
        {shareHint && <span className="invite-hero__toast">{shareHint}</span>}
      </section>

      <InviteStatsRow
        stats={[
          { key: 'invited', label: 'Invited', value: String(stats.invited ?? inviteeList.length) },
          { key: 'active', label: 'Active', value: String(stats.active ?? 0) },
          {
            key: 'earned',
            label: 'Earned',
            value: `${cur}${Number(stats.earned ?? 0).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`,
            trend: stats.monthEarned ? `+${cur}${stats.monthEarned.toLocaleString('en-US')} this month` : undefined,
          },
        ]}
      />

      <section className="invite-page__section">
        <CommissionTierCard tiers={rebateTiers} />
      </section>

      <section className="invite-page__section">
        <div className="invite-page__section-head">
          <h3>Monthly Leaderboard</h3>
          <span>Top referrers this month</span>
        </div>
        <div className="invite-leaderboard">
          <div className="invite-leaderboard__coming">
            <span aria-hidden>🏆</span>
            <div>
              <h4>Coming soon</h4>
              <p>Leaderboard launches with the next referral payout cycle. Stay tuned!</p>
            </div>
          </div>
        </div>
      </section>

      <section className="invite-page__section">
        <div className="invite-page__section-head">
          <h3>My Invitees</h3>
          <span>{inviteeList.length} total</span>
        </div>
        {invitees.loading && <div className="invitee-table__empty">Loading…</div>}
        {!invitees.loading && inviteeList.length === 0 && (
          <EmptyState
            title="No invitees yet"
            subtitle="Share your code to start earning commission."
            glyph="🤝"
            cta={{ label: 'Share now', onClick: share }}
          />
        )}
        {inviteeList.length > 0 && (
          <div className="invitee-table" role="table" aria-label="My invitees">
            <div className="invitee-table__head" role="row">
              <span role="columnheader">Player</span>
              <span role="columnheader">Level</span>
              <span role="columnheader">Bets</span>
              <span role="columnheader">Earned</span>
            </div>
            {inviteeList.map(r => (
              <div key={r.id} className="invitee-table__row" role="row">
                <span role="cell" className="invitee-table__name">{maskName(r.name, r.phone)}</span>
                <span role="cell" className="invitee-table__lv">L{r.level ?? 1}</span>
                <span role="cell" className="invitee-table__bets">
                  {cur}{Number(r.totalBets ?? 0).toLocaleString('en-US', { maximumFractionDigits: 0 })}
                </span>
                <span role="cell" className="invitee-table__earn">
                  +{cur}{Number(r.earnings ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      <button
        type="button"
        className="invite-page__fab"
        onClick={share}
        aria-label="Share your invite link"
      >
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <circle cx="18" cy="5" r="3" />
          <circle cx="6" cy="12" r="3" />
          <circle cx="18" cy="19" r="3" />
          <line x1="8.6" y1="13.5" x2="15.4" y2="17.5" />
          <line x1="15.4" y1="6.5" x2="8.6" y2="10.5" />
        </svg>
        <span>Share link</span>
      </button>
    </div>
  );
}
