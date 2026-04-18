// TODO(i18n): migrate — strings still hardcoded English; reuse vip.* keys.
import React, { useCallback, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useBrand } from '../../brand/BrandContext';
import { useFetch } from '../../hooks/useFetch';
import api from '../../apis/services';
import EmptyState from '../../components/EmptyState';
import VipMedallion from '../../components/VipMedallion';
import type { MedalTier } from '../../components/VipMedallion';
import VipBenefitCard from '../../components/VipBenefitCard';
import type { VipBenefit } from '../../components/VipBenefitCard';
import VipLadder from '../../components/VipLadder';
import type { VipLadderTier } from '../../components/VipLadder';
import Confetti from '../../components/Confetti';
// V11 P1 Step 5 — reuse the shared activity-skeleton for the auxiliary
// sections so VIP lines up visually with /promo/*. The bespoke VIP
// widgets (VipMedallion, VipBenefitCard, VipLadder) stay — they carry
// the brand identity that distinguishes VIP from the generic activity
// skeleton pages.
import {
  PromoRecords,
  PromoRules,
  PromoFooterLinks,
  type PromoRecord,
} from '../../components/promo';
import './VIP.scss';

/**
 * VIP page — rebuilt per Phase 3 brief.
 *
 * Surfaces 3 data sources:
 *   - /activity/wap/vip/info                 → current tier + progress
 *   - /activity/wap/vip/level/config/list    → full tier ladder
 *   - /activity/wap/vip/receive/history      → claim history (paged)
 *
 * Benefit claim endpoints (per spec):
 *   - /activity/wap/vip/bonus/monthly/receive
 *   - /activity/wap/vip/bonus/weekly/receive
 *   - /activity/wap/vip/cashback/receive
 *   - /activity/wap/vip/dailySalary/receive
 *   - /activity/wap/vip/level/receive        (level-up bonus)
 *
 * Degrades gracefully when the VIP info endpoint returns `{notConfigured:true}`
 * — renders a "VIP launching soon" card and skips the ladder.
 */

// ---------- Types ---------------------------------------------------------

interface VipInfoPayload {
  notConfigured?: boolean;
  level?: number;
  levelName?: string;
  currentExp?: number;
  nextLevelExp?: number;
  medal?: MedalTier;
  benefits?: {
    monthly?: { amount?: number; claimable?: boolean; claimed?: boolean };
    weekly?: { amount?: number; claimable?: boolean; claimed?: boolean };
    cashback?: { rate?: number; amount?: number; claimable?: boolean; claimed?: boolean };
    dailySalary?: { amount?: number; claimable?: boolean; claimed?: boolean };
    levelBonus?: { amount?: number; claimable?: boolean; claimed?: boolean };
  };
}

interface VipLevelConfig {
  level: number;
  levelName?: string;
  name?: string;
  depositThreshold?: number;
  totalDeposit?: number;
  medal?: MedalTier;
  benefitPreview?: string;
  cashbackRate?: number;
  monthlyBonus?: number;
  weeklyBonus?: number;
}

interface VipHistoryItem {
  id: string | number;
  type: string;
  amount: number;
  createdAt: string;
}

// ---------- Helpers -------------------------------------------------------

function pickMedal(level: number, explicit?: MedalTier): MedalTier {
  if (explicit) return explicit;
  if (level >= 11) return 'diamond';
  if (level >= 7) return 'gold';
  if (level >= 4) return 'silver';
  return 'bronze';
}

function buildLadderFromConfig(rows: VipLevelConfig[]): VipLadderTier[] {
  return rows
    .slice()
    .sort((a, b) => a.level - b.level)
    .map(r => ({
      level: r.level,
      name: r.levelName || r.name || `Tier ${r.level}`,
      medal: pickMedal(r.level, r.medal),
      depositThreshold: Number(r.depositThreshold ?? r.totalDeposit ?? 0),
      benefitPreview:
        r.benefitPreview
        || [
          r.cashbackRate ? `${r.cashbackRate}% cashback` : null,
          r.monthlyBonus ? `Monthly ₱${r.monthlyBonus.toLocaleString('en-US')}` : null,
          r.weeklyBonus ? `Weekly ₱${r.weeklyBonus.toLocaleString('en-US')}` : null,
        ].filter(Boolean).join(' · ')
        || 'Exclusive rewards & faster withdrawals',
    }));
}

function benefitState(b?: { claimable?: boolean; claimed?: boolean }, locked?: boolean): VipBenefit['state'] {
  if (locked) return 'locked';
  if (!b) return 'locked';
  if (b.claimed) return 'claimed';
  if (b.claimable) return 'claimable';
  return 'locked';
}

// Default 10-tier ladder used when BE omits the config list.
const DEFAULT_LADDER: VipLadderTier[] = [
  { level: 1, name: 'Bronze I',   medal: 'bronze',  depositThreshold: 500,     benefitPreview: '1% cashback · welcome pack' },
  { level: 2, name: 'Bronze II',  medal: 'bronze',  depositThreshold: 2_000,   benefitPreview: '1.5% cashback · weekly reload' },
  { level: 3, name: 'Silver I',   medal: 'silver',  depositThreshold: 5_000,   benefitPreview: '2% cashback · birthday bonus' },
  { level: 4, name: 'Silver II',  medal: 'silver',  depositThreshold: 15_000,  benefitPreview: '3% cashback · monthly bonus' },
  { level: 5, name: 'Gold I',     medal: 'gold',    depositThreshold: 40_000,  benefitPreview: '4% cashback · priority support' },
  { level: 6, name: 'Gold II',    medal: 'gold',    depositThreshold: 100_000, benefitPreview: '5% cashback · faster withdrawals' },
  { level: 7, name: 'Platinum',   medal: 'gold',    depositThreshold: 250_000, benefitPreview: '6% cashback · VIP manager' },
  { level: 8, name: 'Diamond I',  medal: 'diamond', depositThreshold: 500_000, benefitPreview: '8% cashback · exclusive tournaments' },
  { level: 9, name: 'Diamond II', medal: 'diamond', depositThreshold: 1_000_000, benefitPreview: '10% cashback · gift hampers' },
  { level: 10, name: 'Black',     medal: 'diamond', depositThreshold: 2_500_000, benefitPreview: '12% cashback · personal concierge' },
];

// ---------- Page ---------------------------------------------------------

export default function VIP() {
  const nav = useNavigate();
  const brand = useBrand();
  const cur = brand.currencySymbol;

  // BE BT-05 routes these three paths as POST-only (see
  // rustbc-activity/src/routes/routes_vip.rs). Calling them with the
  // useFetch default (GET) returns 405 and the whole page falls into
  // the "Couldn't load VIP" error state. We pass method:'POST' with an
  // empty JSON body so axum's `Json<T>` extractor parses successfully
  // (VipReceiveHistoryReq's fields are all Option<> so `{}` is valid).
  // The other two handlers ignore the body but still need Content-Type:
  // application/json, which the shared api.post helper sets.
  const infoReq = useFetch<VipInfoPayload>(
    '/activity/wap/vip/info',
    { method: 'POST', body: {} },
  );
  const ladderReq = useFetch<VipLevelConfig[] | { list?: VipLevelConfig[] }>(
    '/activity/wap/vip/level/config/list',
    { method: 'POST', body: {} },
  );
  const historyReq = useFetch<VipHistoryItem[] | { list?: VipHistoryItem[] }>(
    '/activity/wap/vip/receive/history',
    { method: 'POST', body: {} },
  );

  const [claimStates, setClaimStates] = useState<Record<string, 'pending' | 'claimed' | 'error'>>({});
  const [claimError, setClaimError] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [confettiTick, setConfettiTick] = useState(0);

  const info = infoReq.data;
  const notConfigured = !!info?.notConfigured;
  const level = info?.level ?? 0;
  const medal = pickMedal(level, info?.medal);

  const progressPct = useMemo(() => {
    if (!info || notConfigured) return 0;
    const cur = info.currentExp ?? 0;
    const next = info.nextLevelExp ?? 1;
    if (next <= 0) return 100;
    return Math.max(0, Math.min(100, (cur / next) * 100));
  }, [info, notConfigured]);

  const ladder = useMemo<VipLadderTier[]>(() => {
    const raw = ladderReq.data;
    const list: VipLevelConfig[] = Array.isArray(raw) ? raw : (raw as any)?.list ?? [];
    if (list.length === 0) return DEFAULT_LADDER;
    return buildLadderFromConfig(list);
  }, [ladderReq.data]);

  const history: VipHistoryItem[] = useMemo(() => {
    const raw = historyReq.data;
    if (Array.isArray(raw)) return raw;
    return (raw as any)?.list ?? [];
  }, [historyReq.data]);

  // ---------- Claim ------------------------------------------------------

  const claimBenefit = useCallback(async (key: string, endpoint: string) => {
    setClaimStates(s => ({ ...s, [key]: 'pending' }));
    setClaimError(null);
    try {
      const resp: any = await api.post(endpoint);
      if (resp && typeof resp.code === 'number' && resp.code !== 0 && resp.code !== 200) {
        throw new Error(resp.message || `code=${resp.code}`);
      }
      setClaimStates(s => ({ ...s, [key]: 'claimed' }));
      setConfettiTick(t => t + 1);
      window.dispatchEvent(new CustomEvent('afun:balance'));
      // Revalidate history so the new row appears.
      historyReq.refetch();
    } catch (e: any) {
      setClaimStates(s => ({ ...s, [key]: 'error' }));
      setClaimError(e?.message || 'Claim failed, please try again.');
    }
  }, [historyReq]);

  // ---------- Not-configured / loading branches --------------------------

  if (infoReq.loading) {
    return (
      <div className="vip-page">
        <div className="vip-page__skeleton" aria-hidden>
          <div className="vip-page__skeleton-med" />
          <div className="vip-page__skeleton-row" />
          <div className="vip-page__skeleton-row" />
        </div>
      </div>
    );
  }

  if (infoReq.error) {
    return (
      <div className="vip-page">
        <EmptyState
          title="Couldn't load VIP"
          subtitle="Please check your connection and try again."
          glyph="⚠️"
          cta={{ label: 'Retry', onClick: infoReq.refetch }}
        />
      </div>
    );
  }

  if (notConfigured) {
    return (
      <div className="vip-page">
        <div className="vip-page__coming">
          <span className="vip-page__coming-emoji" aria-hidden>🎉</span>
          <h2>VIP launching soon</h2>
          <p>We're cooking up an exclusive tier program with cashback, daily salary and personal VIP managers. Stay tuned!</p>
          <button
            type="button"
            className="vip-page__coming-cta"
            onClick={() => nav('/promo')}
          >
            Browse promotions
          </button>
        </div>
      </div>
    );
  }

  // ---------- Happy path -------------------------------------------------

  const nextLadder = ladder.find(t => t.level === level + 1);
  const tierName = info?.levelName || ladder.find(t => t.level === level)?.name || `Tier ${level || 0}`;

  const apply = (key: string, base: VipBenefit): VipBenefit => {
    const s = claimStates[key];
    if (s === 'pending') return { ...base, state: 'pending' };
    if (s === 'claimed') return { ...base, state: 'claimed' };
    return base;
  };

  const benefits: VipBenefit[] = [
    apply('monthly', {
      key: 'monthly',
      label: 'Monthly Bonus',
      value: info?.benefits?.monthly?.amount != null
        ? `${cur}${info.benefits.monthly.amount.toLocaleString('en-US')}`
        : '—',
      state: benefitState(info?.benefits?.monthly),
      caption: 'Auto-credits the 1st of every month',
    }),
    apply('weekly', {
      key: 'weekly',
      label: 'Weekly Bonus',
      value: info?.benefits?.weekly?.amount != null
        ? `${cur}${info.benefits.weekly.amount.toLocaleString('en-US')}`
        : '—',
      state: benefitState(info?.benefits?.weekly),
      caption: 'Claimable every Monday',
    }),
    apply('cashback', {
      key: 'cashback',
      label: 'Cashback',
      value: info?.benefits?.cashback?.rate != null
        ? `${info.benefits.cashback.rate}%`
        : info?.benefits?.cashback?.amount != null
          ? `${cur}${info.benefits.cashback.amount.toLocaleString('en-US')}`
          : '—',
      state: benefitState(info?.benefits?.cashback),
      caption: 'Weekly net-loss rebate',
    }),
    apply('dailySalary', {
      key: 'dailySalary',
      label: 'Daily Salary',
      value: info?.benefits?.dailySalary?.amount != null
        ? `${cur}${info.benefits.dailySalary.amount.toLocaleString('en-US')}`
        : '—',
      state: benefitState(info?.benefits?.dailySalary),
      caption: 'Claim once every 24h',
    }),
    apply('levelBonus', {
      key: 'levelBonus',
      label: 'Level-up Bonus',
      value: info?.benefits?.levelBonus?.amount != null
        ? `${cur}${info.benefits.levelBonus.amount.toLocaleString('en-US')}`
        : '—',
      state: benefitState(info?.benefits?.levelBonus),
      caption: 'One-shot reward on promotion',
    }),
  ];

  const claimEndpoints: Record<string, string> = {
    monthly: '/activity/wap/vip/bonus/monthly/receive',
    weekly: '/activity/wap/vip/bonus/weekly/receive',
    cashback: '/activity/wap/vip/cashback/receive',
    dailySalary: '/activity/wap/vip/dailySalary/receive',
    levelBonus: '/activity/wap/vip/level/receive',
  };

  return (
    <div className="vip-page">
      <header className="vip-page__hero">
        <VipMedallion
          tier={medal}
          level={level || 0}
          tierName={tierName}
          nextTierName={nextLadder?.name}
          progressPct={progressPct}
          pointsLabel={info?.currentExp != null && info.nextLevelExp != null
            ? `${info.currentExp.toLocaleString('en-US')} / ${info.nextLevelExp.toLocaleString('en-US')} XP`
            : undefined}
        />
      </header>

      <section className="vip-page__section">
        <div className="vip-page__section-head">
          <h3>Your Benefits</h3>
          <span>Claim your active rewards</span>
        </div>
        {claimError && <div className="vip-page__err" role="alert">{claimError}</div>}
        <div className="vip-page__benefits">
          {benefits.map(b => (
            <VipBenefitCard
              key={b.key}
              benefit={b}
              onClaim={k => {
                const ep = claimEndpoints[k];
                if (ep) claimBenefit(k, ep);
              }}
            />
          ))}
        </div>
      </section>

      <section className="vip-page__section">
        <div className="vip-page__section-head">
          <h3>Rank Ladder</h3>
          <span>Deposit more to unlock the next tier</span>
        </div>
        <VipLadder tiers={ladder} currentLevel={level || 0} />
      </section>

      {/* V11 P1 Step 5 — Claim History through the shared PromoRecords
          component so the row layout (time · amount · status badge)
          matches /promo/cashback and other activity pages exactly.
          The collapsible header is preserved so tall histories don't
          dominate the page; the toggle itself stays bespoke because
          PromoRecords is deliberately stateless. */}
      <section className="vip-page__section">
        <button
          type="button"
          className="vip-page__history-toggle"
          onClick={() => setHistoryOpen(o => !o)}
          aria-expanded={historyOpen}
        >
          <span>Claim History</span>
          <span className="vip-page__history-count">{history.length}</span>
          <span className={`vip-page__history-caret${historyOpen ? ' is-open' : ''}`} aria-hidden />
        </button>
        {historyOpen && (
          historyReq.loading ? (
            <div className="vip-page__history-empty">Loading…</div>
          ) : (
            <PromoRecords
              title="Recent VIP claims"
              records={history.map<PromoRecord>(h => ({
                id: String(h.id),
                timeLabel: new Date(h.createdAt).toLocaleString('en-PH', {
                  month: 'short', day: 'numeric', year: 'numeric',
                  hour: 'numeric', minute: '2-digit',
                }),
                amountLabel: `+${cur}${Number(h.amount).toLocaleString('en-US', {
                  minimumFractionDigits: 2, maximumFractionDigits: 2,
                })}`,
                statusLabel: h.type || 'Claimed',
                statusTone: 'success',
              }))}
            />
          )
        )}
      </section>

      {/* V11 P1 Step 5 — shared FAQ section, same style as /promo/*. */}
      <section className="vip-page__section">
        <PromoRules
          title="How VIP works"
          rules={[
            {
              q: 'How do I progress through VIP tiers?',
              a: 'Every wager on eligible games counts toward your VIP XP. Reaching the next tier unlocks higher weekly/monthly bonuses and a one-off level-up reward.',
            },
            {
              q: 'When are weekly and monthly bonuses credited?',
              a: 'Weekly bonuses are available every Monday at 00:00 PHT. Monthly bonuses are available on the 1st of each month. Each benefit must be claimed manually — unclaimed rewards expire after 7 days.',
            },
            {
              q: 'Why is a benefit locked?',
              a: 'Benefits unlock when you reach the tier that grants them. If your tier qualifies but the benefit is still locked, you\u2019ve already claimed it for this cycle — check back at the next settlement.',
            },
          ]}
        />
      </section>

      {/* V11 P1 Step 5 — shared FooterLinks for a consistent exit
          pattern (mirror of /promo/* footer). */}
      <section className="vip-page__section">
        <PromoFooterLinks
          links={[
            { label: 'Browse games', to: '/casino' },
            { label: 'Back to promotions', to: '/promo' },
            { label: 'Back to home', to: '/' },
          ]}
        />
      </section>

      <Confetti trigger={confettiTick} />
    </div>
  );
}
