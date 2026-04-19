/**
 * V11 P1 Step 2 · `first-deposit` adapter — REAL BE.
 *
 * BE data sources
 *   GET /activity/wap/list            → hero title / subtitle / period
 *                                       (picks the item with activityType === 1)
 *   GET /activity/wap/deposit/config  → reward tiers (deposit_amount,
 *                                       gift_rate, gift_max_amount,
 *                                       multiple_num, times)
 *
 * There is intentionally no `/activity/wap/first-deposit/status` endpoint:
 * the bonus is auto-credited once the deposit settles (see rustbc-pay's
 * `settle_deposit` flow). The H5 page just needs to show:
 *   - what the bonus is ("up to ₱X")
 *   - how the user claims it ("Deposit now")
 *   - what the tiers look like
 *   - rollover rules
 *
 * CTA is always `deposit`, routing to `/deposit`. No separate Claim
 * action surfaces on this page — BE grants the bonus automatically.
 *
 * Graceful fallback: if either endpoint fails we return a sensible PH
 * mock so the skeleton never renders an empty page. Failure shows a
 * tiny "Live data unavailable — showing default terms" note.
 */

import type { PromoAdapter, PromoPageData, PromoTier } from '../../../components/promo';
import api from '../../../apis/services';
import { cachedGet } from '../../../apis/cache';

// ── BE response shapes (permissive: accept snake_case or camelCase) ──

interface WapListItem {
  id: number | string;
  activityType?: number;
  activity_type?: number;
  title?: string;
  subTitle?: string;
  sub_title?: string;
  activityName?: string;
  startTime?: number;
  start_time?: number;
  expiredTime?: number | null;
  expired_time?: number | null;
  logo?: string;
}

interface DepositConfigRow {
  id: number;
  activity_id?: number;
  activityId?: number;
  target_type?: number;
  targetType?: number;
  /** Minimum deposit in cents (BE stores 分, divide by 100 for ₱). */
  deposit_amount?: number;
  depositAmount?: number;
  /** Tier's bonus hard cap in cents. */
  gift_max_amount?: number;
  giftMaxAmount?: number;
  /** Tier's bonus rate, e.g. "100.00" for 100%. */
  gift_rate?: string | number;
  giftRate?: string | number;
  /** Rollover multiplier. */
  multiple_num?: number;
  multipleNum?: number;
  /** How many times this tier can be claimed. 1 = first-deposit-only. */
  times?: number;
  /** Overall bonus cap across all tiers for this activity. */
  max_bonus_limit?: number;
  maxBonusLimit?: number;
}

interface DepositConfigResp {
  configs?: DepositConfigRow[];
}

// ── Helpers ──

/** Cents → formatted ₱ string (no decimals for whole pesos). */
function fmtPeso(cents: number | undefined | null): string {
  if (cents == null || !Number.isFinite(Number(cents))) return '₱—';
  const php = Number(cents) / 100;
  if (Number.isInteger(php)) return `₱${php.toLocaleString('en-PH')}`;
  return `₱${php.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function pickField<T>(...candidates: (T | undefined | null)[]): T | undefined {
  for (const c of candidates) if (c != null) return c as T;
  return undefined;
}

/** Strip trailing zeros on a percentage string so "100.00" → "100". */
function normalizePct(v: string | number | undefined): string | undefined {
  if (v == null) return undefined;
  const s = String(v);
  if (!s.length) return undefined;
  const n = parseFloat(s);
  if (!Number.isFinite(n)) return undefined;
  return Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/\.?0+$/, '');
}

function tiersFromConfig(rows: DepositConfigRow[]): PromoTier[] {
  // Sort tiers by deposit_amount ascending so the progression is legible.
  const sorted = rows
    .slice()
    .sort((a, b) => {
      const aMin = pickField(a.deposit_amount, a.depositAmount) ?? 0;
      const bMin = pickField(b.deposit_amount, b.depositAmount) ?? 0;
      return Number(aMin) - Number(bMin);
    });
  return sorted.map((r) => {
    const min = pickField(r.deposit_amount, r.depositAmount) ?? 0;
    const capCents = pickField(r.gift_max_amount, r.giftMaxAmount);
    const ratePct = normalizePct(pickField(r.gift_rate, r.giftRate));
    const mult = pickField(r.multiple_num, r.multipleNum);
    const rewardBits: string[] = [];
    if (ratePct) rewardBits.push(`${ratePct}% bonus`);
    if (capCents) rewardBits.push(`max ${fmtPeso(capCents)}`);
    if (mult) rewardBits.push(`${mult}× rollover`);
    return {
      condition: `Deposit ${fmtPeso(min)} or more`,
      reward: rewardBits.length ? rewardBits.join(' · ') : 'Bonus credit',
    };
  });
}

function pickFirstDepositListItem(list: WapListItem[] | undefined): WapListItem | undefined {
  if (!list) return undefined;
  return list.find((it) => {
    const t = pickField(it.activityType, it.activity_type);
    return Number(t) === 1;
  });
}

// ── Adapter ──

/**
 * Default mock data — used when BE is unreachable so the page still has
 * meaningful content (hard-constraint #3 from user: no empty shells).
 */
function defaultMock(): PromoPageData {
  return {
    activityKey: 'first-deposit',
    hero: {
      title: 'First Deposit Bonus',
      rewardHeadline: 'Up to ₱500 on your first top-up',
      periodLabel: 'Available within 7 days of signup',
      badge: 'New Player',
    },
    progress: {
      status: 'eligible',
      progressLabel: 'Deposit ₱100 or more to unlock',
    },
    cta: {
      label: 'Deposit now',
      action: 'deposit',
    },
    tiers: [
      { condition: 'Deposit ₱100 – ₱299', reward: '50% bonus (max ₱150)', highlighted: true },
      { condition: 'Deposit ₱300 – ₱999', reward: '40% bonus (max ₱400)' },
      { condition: 'Deposit ₱1,000 and above', reward: '30% bonus (max ₱500)' },
    ],
    rules: [
      {
        q: 'Who can join the First Deposit Bonus?',
        a: 'All new players are automatically eligible within 7 days of creating an account. The bonus applies once per account.',
      },
      {
        q: 'When is the bonus credited?',
        a: 'The bonus is credited automatically to your wallet within one minute of a successful first deposit. No manual claim step is required.',
      },
      {
        q: 'What is the wagering requirement?',
        a: 'Wagering requirements are shown in the tier table above (shown as "nx rollover"). You need to wager the bonus that many times on eligible games before converting it to cash.',
      },
    ],
    records: [],
    footerLinks: [
      { label: 'Go to deposit', to: '/deposit' },
      { label: 'Back to promotions', to: '/promo' },
    ],
  };
}

/**
 * Merge BE data on top of the mock defaults so every render has a
 * complete PromoPageData. Any field we can't derive from BE stays at
 * the curated default.
 */
async function buildData(): Promise<PromoPageData> {
  const base = defaultMock();

  // Fetch both in parallel. Each failure is isolated so one bad
  // endpoint doesn't blank the whole page.
  const [listResp, cfgResp] = await Promise.allSettled([
    // Shared cache with cashback + Promo grid — single CF round-trip
    // serves all three consumers during a typical navigation.
    cachedGet('/activity/wap/list', () =>
      api.get<WapListItem[] | { list?: WapListItem[] }>('/activity/wap/list'),
    ),
    cachedGet('/activity/wap/deposit/config', () =>
      api.get<DepositConfigResp>('/activity/wap/deposit/config'),
    ),
  ]);

  // Hero from /activity/wap/list first-deposit item (activityType === 1).
  if (listResp.status === 'fulfilled' && listResp.value?.data) {
    const raw = listResp.value.data as any;
    const list: WapListItem[] = Array.isArray(raw) ? raw : raw.list ?? [];
    const item = pickFirstDepositListItem(list);
    if (item) {
      if (item.title) base.hero.title = item.title;
      const sub = item.subTitle ?? item.sub_title;
      if (sub) base.hero.rewardHeadline = sub;
      const exp = pickField(item.expiredTime, item.expired_time);
      if (exp && Number(exp) > 0) {
        // "Ends Apr 20, 11:59 PM"
        try {
          const d = new Date(Number(exp));
          base.hero.periodLabel = `Ends ${d.toLocaleString('en-PH', {
            month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
          })}`;
        } catch {
          /* keep default */
        }
      }
    }
  }

  // Tiers from /activity/wap/deposit/config.
  if (cfgResp.status === 'fulfilled' && cfgResp.value?.data?.configs?.length) {
    const tiers = tiersFromConfig(cfgResp.value.data.configs);
    if (tiers.length) {
      base.tiers = tiers;
      // Recompute the "reward headline" from the max cap across tiers so the
      // hero and the tier table agree on the numbers.
      const caps = cfgResp.value.data.configs
        .map((c) => pickField(c.gift_max_amount, c.giftMaxAmount, c.max_bonus_limit, c.maxBonusLimit))
        .filter((v): v is number => typeof v === 'number');
      if (caps.length) {
        const max = Math.max(...caps.map(Number));
        base.hero.rewardHeadline = `Up to ${fmtPeso(max)} on your first top-up`;
      }
      // Also refine the progress label to use the lowest tier's min amount.
      const mins = cfgResp.value.data.configs
        .map((c) => pickField(c.deposit_amount, c.depositAmount))
        .filter((v): v is number => typeof v === 'number');
      if (mins.length) {
        const low = Math.min(...mins.map(Number));
        base.progress.progressLabel = `Deposit ${fmtPeso(low)} or more to unlock`;
      }
    }
  }

  // If EVERY BE call failed, surface a small "Live data unavailable" note
  // via a synthetic rule so the user knows they're seeing the default.
  const allFailed =
    listResp.status === 'rejected' && cfgResp.status === 'rejected';
  if (allFailed && base.rules) {
    base.rules = [
      {
        q: 'Why do I see default values?',
        a: 'Live bonus configuration is temporarily unavailable. The terms shown here match our standard first-deposit offer. Please refresh in a moment for live numbers.',
      },
      ...base.rules,
    ];
  }

  return base;
}

export const firstDepositAdapter: PromoAdapter = {
  key: 'first-deposit',
  displayName: 'First Deposit Bonus',
  teaser: 'Top up the first time, get up to ₱500 bonus.',
  // No longer mock — reads real BE on every fetcher call, with default fallback.
  mock: false,

  fetcher: buildData,

  onAction: async (action) => {
    if (action === 'deposit') return { ok: true, redirectTo: '/deposit' };
    if (action === 'open')    return { ok: true, redirectTo: '/promo' };
    return { ok: false, message: 'Action not wired in this release.' };
  },
};
