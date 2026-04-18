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
 * Invite (referral) page.
 *
 * V11 P2 Step 2 migration — previously pointed at `/member/invite/*`
 * which never shipped on the Rust BE (all three endpoints 404 on
 * wj02). Now sources the real data from the activity-side referral
 * service:
 *   - GET /activity/wap/invite/info          → InviteInfoResp
 *   - GET /activity/wap/invite/myLink        → InviteLinkResp
 *   - GET /activity/wap/invite/list          → paged InviteRecordItem
 *
 * BE reference:
 *   rustbc-activity/src/service/invite.rs
 *   rustbc-activity/src/dto.rs::{InviteInfoResp,InviteLinkResp,InviteRecordItem}
 *
 * Because the Rust handlers always return a shape (with zeros when the
 * inviter row is missing) we no longer need a "degrade to preview"
 * branch — the hero shows the real customer-id-derived code/link when
 * config is present, and a neutral empty state when config has not
 * been seeded.
 */

interface InviteInfoResp {
  customer_id?: number;
  recommend_count?: number;
  valid_recommend_count?: number | null;
  completed_first_deposit_count?: number;
  invite_bonus?: number | null;         // cents
  invite_rebate?: number | null;        // cents
  invite_register_bonus_sum?: number;   // cents
  invite_deposit_bonus_sum?: number;    // cents
  recommend_url?: string | null;
  entrance_switch?: number | null;
}

interface InviteLinkResp {
  invite_code?: string;
  invite_link?: string;
  recommend_url?: string | null;
}

interface InviteRecordItem {
  id?: number;
  invitee_id?: number | null;
  invitee_account?: string | null;
  valid_status?: number | null;
  valid_time?: number | null;
  invitee_bonus?: number | null;        // cents
  first_deposit?: number | null;        // cents
  first_deposit_time?: number | null;
  create_time?: number | null;
}

interface InviteListResp {
  records?: InviteRecordItem[];
  list?: InviteRecordItem[];
  total?: number;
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

// Convert the BE cents → peso display string used by the stats row.
function pesoAmount(cents: number | null | undefined): number {
  if (cents == null || !Number.isFinite(Number(cents))) return 0;
  return Number(cents) / 100;
}

export default function Invite() {
  const brand = useBrand();
  const cur = brand.currencySymbol;

  // V11 P2 Step 2 — hit the real /activity/wap/invite/* endpoints. The
  // old /member/invite/* trio returned 404 on every tenant.
  const info = useFetch<InviteInfoResp>('/activity/wap/invite/info');
  const link = useFetch<InviteLinkResp>('/activity/wap/invite/myLink');
  const invitees = useFetch<InviteListResp | InviteRecordItem[]>(
    '/activity/wap/invite/list',
  );

  const [copied, setCopied] = useState(false);
  const [shareHint, setShareHint] = useState<string | null>(null);

  // Code prefers the BE-issued one; falls back to a stable derived code
  // (customer_id) so the hero never renders a random "AFUN****" placeholder.
  const beCode = (link.data?.invite_code || '').trim();
  const derivedCode = info.data?.customer_id ? String(info.data.customer_id) : '';
  const code = beCode || derivedCode || 'not-available';

  // Link prefers BE, then recommend_url + code, then a client-built URL.
  const shareUrl =
    (link.data?.invite_link || '').trim() ||
    (link.data?.recommend_url || info.data?.recommend_url
      ? `${(link.data?.recommend_url || info.data?.recommend_url)!.replace(/\?.*$/, '')}?code=${encodeURIComponent(code)}`
      : '') ||
    (code !== 'not-available' ? buildShareUrl(code) : '');

  const isLinkReady = Boolean(shareUrl && code !== 'not-available');

  // Stats — BE returns cents; InviteStatsRow wants display strings.
  const inviterCount = info.data?.recommend_count ?? 0;
  const validCount = info.data?.valid_recommend_count ?? 0;
  const earnedCents =
    (info.data?.invite_register_bonus_sum ?? 0) +
    (info.data?.invite_deposit_bonus_sum ?? 0);
  const monthEarnedCents = info.data?.invite_bonus ?? null;

  // Rebate config isn't surfaced by /activity/wap/invite/* in this step
  // — the BE handlers stay focused on summary + link + list. Keep the
  // curated DEFAULT_TIERS so the commission-tier explainer still shows
  // sensible numbers. The Admin Center's invite config page is where
  // operators will override these once Step 3 ships.
  const rebateTiers: CommissionTier[] = DEFAULT_TIERS;

  const inviteeList: InviteRecordItem[] = useMemo(() => {
    const d = invitees.data;
    if (Array.isArray(d)) return d;
    return d?.records ?? d?.list ?? [];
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
          {
            key: 'invited',
            label: 'Invited',
            value: String(inviterCount || inviteeList.length),
          },
          {
            key: 'active',
            label: 'Active',
            value: String(validCount),
          },
          {
            key: 'earned',
            label: 'Earned',
            value: `${cur}${pesoAmount(earnedCents).toLocaleString('en-US', {
              minimumFractionDigits: 0,
              maximumFractionDigits: 2,
            })}`,
            trend:
              monthEarnedCents != null && monthEarnedCents > 0
                ? `+${cur}${pesoAmount(monthEarnedCents).toLocaleString('en-US', {
                    minimumFractionDigits: 0,
                    maximumFractionDigits: 2,
                  })} accrued`
                : undefined,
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
              <span role="columnheader">Status</span>
              <span role="columnheader">First deposit</span>
              <span role="columnheader">Earned</span>
            </div>
            {inviteeList.map((r, i) => (
              <div key={r.id ?? i} className="invitee-table__row" role="row">
                <span role="cell" className="invitee-table__name">
                  {maskName(r.invitee_account ?? undefined)}
                </span>
                <span role="cell" className="invitee-table__lv">
                  {r.valid_status === 1 ? 'Valid' : 'Pending'}
                </span>
                <span role="cell" className="invitee-table__bets">
                  {cur}
                  {pesoAmount(r.first_deposit).toLocaleString('en-US', {
                    maximumFractionDigits: 0,
                  })}
                </span>
                <span role="cell" className="invitee-table__earn">
                  +{cur}
                  {pesoAmount(r.invitee_bonus).toLocaleString('en-US', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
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
