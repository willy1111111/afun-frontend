/**
 * V11 P2 Step 1 · `cumulative` adapter — real BE.
 *
 * BE (auth-gated):
 *   GET /activity/wap/cumulative/getCumulativeDepositConfig → tier config
 *   GET /activity/wap/cumulative/currentAward               → user's
 *        current-window accrual + next-tier hint
 *   GET /activity/wap/cumulative/gainAward/{id}             → claim
 *
 * Config shape (BE service): `{ configs: [{ deposit_amount, gift_amount,
 * times, multiple_num, ... }] }` measured in cents.
 */

import type { PromoAdapter, PromoPageData, PromoTier } from '../../../components/promo';
import api from '../../../apis/services';

interface CumulativeTier {
  id?: number;
  deposit_amount?: number;
  depositAmount?: number;
  gift_amount?: number;
  giftAmount?: number;
  multiple_num?: number;
  multipleNum?: number;
  times?: number;
}

interface CumulativeConfigResp {
  configs?: CumulativeTier[];
  list?: CumulativeTier[];
  cycle?: string;
}

interface CumulativeCurrentResp {
  /** Accrued deposit this window, in cents. */
  currentDeposit?: number;
  current_deposit?: number;
  /** Next tier threshold. */
  nextThreshold?: number;
  next_threshold?: number;
  /** Available reward id (pass to gainAward/{id}). */
  awardId?: number | null;
  award_id?: number | null;
  /** Already-claimed tier ids to paint `highlighted`. */
  claimedIds?: number[];
  claimed_ids?: number[];
}

function fmtPhp(cents: number | null | undefined): string {
  if (cents == null || !Number.isFinite(Number(cents))) return '₱—';
  const php = Number(cents) / 100;
  return Number.isInteger(php)
    ? `₱${php.toLocaleString('en-PH')}`
    : `₱${php.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function pick<T>(...vs: (T | undefined | null)[]): T | undefined {
  for (const v of vs) if (v != null) return v as T;
  return undefined;
}

function tierRow(t: CumulativeTier, claimed: Set<number>): PromoTier {
  const min = pick(t.deposit_amount, t.depositAmount) ?? 0;
  const gift = pick(t.gift_amount, t.giftAmount);
  const mult = pick(t.multiple_num, t.multipleNum);
  const bits: string[] = [];
  if (gift) bits.push(`${fmtPhp(gift)} bonus`);
  if (mult) bits.push(`${mult}× rollover`);
  return {
    condition: `Cumulative deposit ${fmtPhp(min)}+`,
    reward: bits.length ? bits.join(' · ') : 'Bonus credit',
    highlighted: t.id != null && claimed.has(t.id),
  };
}

function defaultData(): PromoPageData {
  return {
    activityKey: 'cumulative',
    hero: {
      title: 'Cumulative Deposit Bonus',
      rewardHeadline: 'Top up enough over the week, unlock tiered bonuses',
      periodLabel: 'Accrual resets weekly',
      badge: 'Loyalty',
    },
    progress: {
      status: 'eligible',
      progressLabel: 'Sign in to track your accrual',
    },
    cta: {
      label: 'Deposit now',
      action: 'deposit',
    },
    tiers: [
      { condition: 'Cumulative deposit ₱500+',   reward: '₱50 bonus' },
      { condition: 'Cumulative deposit ₱1,000+', reward: '₱120 bonus' },
      { condition: 'Cumulative deposit ₱2,000+', reward: '₱300 bonus', highlighted: true },
    ],
    rules: [
      {
        q: 'How does accrual work?',
        a: 'Every successful deposit during the current window adds to your cumulative total. Higher tiers unlock in order; once unlocked, the bonus becomes claimable.',
      },
      {
        q: 'When does the window reset?',
        a: 'Cumulative accrual resets every Monday at 00:00 PHT. Unclaimed bonuses expire at reset and do not carry over.',
      },
      {
        q: 'Any wagering requirement?',
        a: 'See the rollover multiplier on each tier above. The bonus must be wagered that many times on eligible games before conversion to cash.',
      },
    ],
    records: [],
    footerLinks: [
      { label: 'Go to deposit', to: '/deposit' },
      { label: 'Back to promotions', to: '/promo' },
    ],
  };
}

async function buildData(): Promise<PromoPageData> {
  const base = defaultData();
  const token = typeof window !== 'undefined' ? window.localStorage.getItem('afun_token') : null;
  if (!token) {
    return {
      ...base,
      progress: {
        status: 'locked',
        lockReason: 'Sign in to see your accrual progress and claim bonuses.',
      },
      footerLinks: [
        { label: 'Sign in', to: '/login' },
        { label: 'Back to promotions', to: '/promo' },
      ],
    };
  }

  const [cfgR, currR] = await Promise.allSettled([
    api.get<any>('/activity/wap/cumulative/getCumulativeDepositConfig'),
    api.get<any>('/activity/wap/cumulative/currentAward'),
  ]);

  let claimedIds = new Set<number>();
  if (currR.status === 'fulfilled') {
    const raw: CumulativeCurrentResp = (currR.value as any)?.data ?? currR.value;
    if (raw && typeof raw === 'object') {
      const list = pick(raw.claimedIds, raw.claimed_ids) ?? [];
      claimedIds = new Set(list.map(Number));

      const accrued = pick(raw.currentDeposit, raw.current_deposit);
      const threshold = pick(raw.nextThreshold, raw.next_threshold);
      const awardId = pick(raw.awardId, raw.award_id);

      if (awardId) {
        base.progress = {
          status: 'claimable',
          progressLabel:
            accrued != null ? `Accrued ${fmtPhp(accrued)} this window` : 'Bonus unlocked',
        };
        base.cta = { label: 'Claim bonus', action: 'claim', actionPayload: { id: awardId } };
      } else if (accrued != null) {
        base.progress = {
          status: 'in_progress',
          progress: threshold ? Math.min(100, Math.round((accrued / threshold) * 100)) : undefined,
          progressLabel:
            threshold
              ? `${fmtPhp(accrued)} / ${fmtPhp(threshold)} to next tier`
              : `Accrued ${fmtPhp(accrued)} this window`,
        };
      }
    }
  }

  if (cfgR.status === 'fulfilled') {
    const raw: CumulativeConfigResp = (cfgR.value as any)?.data ?? cfgR.value;
    const rows: CumulativeTier[] = Array.isArray(raw)
      ? raw
      : raw?.configs ?? raw?.list ?? [];
    if (rows.length) {
      base.tiers = rows
        .slice()
        .sort((a, b) =>
          Number(pick(a.deposit_amount, a.depositAmount) ?? 0) -
          Number(pick(b.deposit_amount, b.depositAmount) ?? 0),
        )
        .map(r => tierRow(r, claimedIds));
    }
  }

  return base;
}

export const cumulativeAdapter: PromoAdapter = {
  key: 'cumulative',
  displayName: 'Cumulative Deposit Bonus',
  teaser: 'Unlock tiered bonuses as weekly deposits grow.',
  mock: false,

  fetcher: buildData,

  onAction: async (action, payload) => {
    if (action === 'deposit') return { ok: true, redirectTo: '/deposit' };
    if (action === 'open')    return { ok: true, redirectTo: '/promo' };
    if (action === 'claim') {
      const id = (payload as any)?.id;
      if (id == null) {
        return { ok: false, message: 'No reward available yet.' };
      }
      try {
        const resp = await api.get(`/activity/wap/cumulative/gainAward/${id}`);
        const code = (resp as any)?.code;
        const message = (resp as any)?.message;
        if (typeof code === 'number' && code !== 0 && code !== 200) {
          return { ok: false, message: message || `Claim failed (code=${code})` };
        }
        return { ok: true, message: message || 'Bonus claimed.' };
      } catch (e: unknown) {
        return { ok: false, message: e instanceof Error ? e.message : 'Claim failed.' };
      }
    }
    return { ok: false, message: 'Action not wired.' };
  },
};
