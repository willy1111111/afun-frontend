/**
 * V11 P2 Step 1 · `cumulative` adapter — real BE with honest empty-state.
 *
 * BE (auth-gated)
 *   GET /activity/wap/cumulative/getCumulativeDepositConfig → tier config
 *   GET /activity/wap/cumulative/currentAward               → user's
 *        current-window accrual + next-tier hint + award id
 *   GET /activity/wap/cumulative/gainAward/{id}             → claim
 *
 * Config shape: `{ configs: [{ deposit_amount, gift_amount, times,
 *                   multiple_num, ... }] }` measured in cents.
 *
 * Honest mode (per user feedback 2026-04-19): when both BE endpoints
 * return `data: null` while the caller IS authenticated we now lock the
 * page with a "not configured" state rather than painting the curated
 * defaults on top.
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
  currentDeposit?: number;
  current_deposit?: number;
  nextThreshold?: number;
  next_threshold?: number;
  awardId?: number | null;
  award_id?: number | null;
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

function previewTiers(): PromoTier[] {
  return [
    { condition: 'Cumulative deposit ₱500+',   reward: '₱50 bonus' },
    { condition: 'Cumulative deposit ₱1,000+', reward: '₱120 bonus' },
    { condition: 'Cumulative deposit ₱2,000+', reward: '₱300 bonus', highlighted: true },
  ];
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

function baseShell(): PromoPageData {
  return {
    activityKey: 'cumulative',
    hero: {
      title: 'Cumulative Deposit Bonus',
      rewardHeadline: 'Top up enough over the week, unlock tiered bonuses',
      periodLabel: 'Accrual resets weekly',
      badge: 'Loyalty',
    },
    progress: { status: 'eligible' },
    cta: { label: 'Deposit now', action: 'deposit' },
    tiers: previewTiers(),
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

/**
 * BE envelope sometimes returns `data: null` on success (the handler
 * ran but there was nothing to report). This helper returns the inner
 * payload only when it's actually a non-null, non-empty shape.
 *
 * Bug-fix 2026-04-19: the earlier `envelope?.data ?? envelope` version
 * tripped the nullish-coalescing fallback when `data` was explicitly
 * `null`; the helper then handed the outer envelope back, which looked
 * non-empty (it has `code` / `message` keys), and the "not configured"
 * lock branch below never fired. We now detect the envelope shape by
 * the presence of a `data` key and return whatever `data` is — null
 * included — so callers see the real "nothing here" signal.
 */
function extractData<T = any>(resp: unknown): T | null {
  if (resp == null) return null;
  if (typeof resp !== 'object') return resp as T;
  const envelope = resp as Record<string, unknown>;
  // API envelope pattern: { code, data, message, isSuccess }. When
  // the `data` key is present, it IS the payload — even if null.
  if ('data' in envelope) {
    const d = envelope.data;
    if (d == null) return null;
    if (
      typeof d === 'object' &&
      !Array.isArray(d) &&
      Object.keys(d as Record<string, unknown>).length === 0
    ) {
      return null;
    }
    return d as T;
  }
  // Bare object (caller already unwrapped) — treat as payload unless
  // it's an empty object.
  if (
    !Array.isArray(envelope) &&
    Object.keys(envelope).length === 0
  ) {
    return null;
  }
  return envelope as T;
}

async function buildData(): Promise<PromoPageData> {
  const base = baseShell();
  const token =
    typeof window !== 'undefined' ? window.localStorage.getItem('afun_token') : null;

  // ── Un-authenticated ──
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

  const cfgData = cfgR.status === 'fulfilled' ? extractData<CumulativeConfigResp>(cfgR.value) : null;
  const currData = currR.status === 'fulfilled' ? extractData<CumulativeCurrentResp>(currR.value) : null;

  const cfgRows: CumulativeTier[] = Array.isArray(cfgData)
    ? cfgData
    : cfgData?.configs ?? cfgData?.list ?? [];

  // ── Honest "not configured" lock state ──
  // Both endpoints responded OK but contained no actual config nor user
  // accrual data → the activity is off for this tenant. Don't pretend
  // otherwise by rendering default tiers with an "ELIGIBLE" badge.
  if (cfgRows.length === 0 && !currData) {
    return {
      ...base,
      progress: {
        status: 'locked',
        lockReason:
          'Cumulative Deposit Bonus is not configured for this site yet. The tiers below are a preview of the default PH template — live values will appear once operations enables this activity.',
      },
      cta: { label: 'Back to promotions', action: 'open' },
      rules: [
        {
          q: 'Why is the activity locked?',
          a: 'The site operator has not switched this activity on yet. Contact support if you expected it to be live.',
        },
        ...base.rules!,
      ],
    };
  }

  // ── Real-data path ──
  let claimedIds = new Set<number>();
  if (currData) {
    const list = pick(currData.claimedIds, currData.claimed_ids) ?? [];
    claimedIds = new Set(list.map(Number));

    const accrued = pick(currData.currentDeposit, currData.current_deposit);
    const threshold = pick(currData.nextThreshold, currData.next_threshold);
    const awardId = pick(currData.awardId, currData.award_id);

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
        progressLabel: threshold
          ? `${fmtPhp(accrued)} / ${fmtPhp(threshold)} to next tier`
          : `Accrued ${fmtPhp(accrued)} this window`,
      };
    } else {
      base.progress = {
        status: 'eligible',
        progressLabel: 'Make a deposit this window to start accruing.',
      };
    }
  } else {
    // Config exists but user has no accrual yet — set a sensible,
    // non-misleading progressLabel (never "Sign in …" for a logged-in
    // user).
    base.progress = {
      status: 'eligible',
      progressLabel: 'Make a deposit this window to start accruing.',
    };
  }

  if (cfgRows.length) {
    base.tiers = cfgRows
      .slice()
      .sort(
        (a, b) =>
          Number(pick(a.deposit_amount, a.depositAmount) ?? 0) -
          Number(pick(b.deposit_amount, b.depositAmount) ?? 0),
      )
      .map((r) => tierRow(r, claimedIds));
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
    if (action === 'open') return { ok: true, redirectTo: '/promo' };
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
