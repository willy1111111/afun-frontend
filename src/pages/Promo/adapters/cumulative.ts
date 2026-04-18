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
 * 2026-04-19 rewrite: the previous revisions repeatedly tripped on
 * `{data:null}` BE responses (first via `??` fallback, then produced
 * a blank page after a spread-related runtime slip). This version
 * takes the conservative path: no helper functions, no object
 * spreads, every returned PromoPageData is built with an explicit
 * literal so a missing/undefined base field cannot blank the page.
 */

import type { PromoAdapter, PromoPageData, PromoTier, PromoRule, PromoFooterLink } from '../../../components/promo';
import api from '../../../apis/services';

// ── BE shapes (permissive) ────────────────────────────────────────

interface ApiEnvelope<T> {
  code?: number;
  data?: T | null;
  message?: string;
  isSuccess?: boolean;
}

interface CumulativeTierRaw {
  id?: number;
  deposit_amount?: number;
  depositAmount?: number;
  gift_amount?: number;
  giftAmount?: number;
  multiple_num?: number;
  multipleNum?: number;
  times?: number;
}

interface CumulativeConfigData {
  configs?: CumulativeTierRaw[];
  list?: CumulativeTierRaw[];
  cycle?: string;
}

interface CumulativeCurrentData {
  currentDeposit?: number;
  current_deposit?: number;
  nextThreshold?: number;
  next_threshold?: number;
  awardId?: number | null;
  award_id?: number | null;
  claimedIds?: number[];
  claimed_ids?: number[];
}

// ── Shared copy (static literals, no helpers) ─────────────────────

const HERO_TITLE = 'Cumulative Deposit Bonus';
const HERO_REWARD = 'Top up enough over the week, unlock tiered bonuses';
const HERO_PERIOD = 'Accrual resets weekly';
const HERO_BADGE = 'Loyalty';

const PREVIEW_TIERS: PromoTier[] = [
  { condition: 'Cumulative deposit ₱500+',   reward: '₱50 bonus' },
  { condition: 'Cumulative deposit ₱1,000+', reward: '₱120 bonus' },
  { condition: 'Cumulative deposit ₱2,000+', reward: '₱300 bonus', highlighted: true },
];

const BASE_RULES: PromoRule[] = [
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
];

const FOOTER_AUTH: PromoFooterLink[] = [
  { label: 'Go to deposit', to: '/deposit' },
  { label: 'Back to promotions', to: '/promo' },
];

const FOOTER_UNAUTH: PromoFooterLink[] = [
  { label: 'Sign in', to: '/login' },
  { label: 'Back to promotions', to: '/promo' },
];

const FOOTER_LOCKED: PromoFooterLink[] = [
  { label: 'Back to promotions', to: '/promo' },
];

// ── Helpers ───────────────────────────────────────────────────────

function fmtPhp(cents: number | null | undefined): string {
  if (cents == null || !Number.isFinite(Number(cents))) return '₱—';
  const php = Number(cents) / 100;
  return Number.isInteger(php)
    ? `₱${php.toLocaleString('en-PH')}`
    : `₱${php.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** Read the `data` field of an API envelope. Returns null for any of:
 *  - undefined / null resp
 *  - non-object resp
 *  - envelope with `data` key set to null/undefined
 *  - envelope with `data` key set to an empty object `{}`
 *  Non-empty objects and arrays are returned as-is.
 */
function readEnvelope<T>(resp: unknown): T | null {
  if (resp == null) return null;
  if (typeof resp !== 'object') return null;
  const e = resp as { data?: unknown };
  if (!('data' in e)) return null;
  const d = e.data;
  if (d == null) return null;
  if (typeof d === 'object' && !Array.isArray(d)) {
    const keys = Object.keys(d as Record<string, unknown>);
    if (keys.length === 0) return null;
  }
  return d as T;
}

function tierFromRaw(t: CumulativeTierRaw, claimed: Set<number>): PromoTier {
  const min = t.deposit_amount ?? t.depositAmount ?? 0;
  const gift = t.gift_amount ?? t.giftAmount;
  const mult = t.multiple_num ?? t.multipleNum;
  const bits: string[] = [];
  if (gift) bits.push(`${fmtPhp(gift)} bonus`);
  if (mult) bits.push(`${mult}× rollover`);
  return {
    condition: `Cumulative deposit ${fmtPhp(min)}+`,
    reward: bits.length ? bits.join(' · ') : 'Bonus credit',
    highlighted: t.id != null && claimed.has(t.id),
  };
}

// ── Page-data builders (each returns a complete, self-contained shape) ─

function unauthPage(): PromoPageData {
  return {
    activityKey: 'cumulative',
    hero: { title: HERO_TITLE, rewardHeadline: HERO_REWARD, periodLabel: HERO_PERIOD, badge: HERO_BADGE },
    progress: {
      status: 'locked',
      lockReason: 'Sign in to see your accrual progress and claim bonuses.',
    },
    cta: { label: 'Sign in', action: 'open' },
    tiers: PREVIEW_TIERS,
    rules: BASE_RULES,
    records: [],
    footerLinks: FOOTER_UNAUTH,
  };
}

function lockedPage(): PromoPageData {
  const lockedRules: PromoRule[] = [
    {
      q: 'Why is the activity locked?',
      a: 'The site operator has not switched this activity on yet. Contact support if you expected it to be live.',
    },
    ...BASE_RULES,
  ];
  return {
    activityKey: 'cumulative',
    hero: { title: HERO_TITLE, rewardHeadline: HERO_REWARD, periodLabel: HERO_PERIOD, badge: HERO_BADGE },
    progress: {
      status: 'locked',
      lockReason:
        'Cumulative Deposit Bonus is not configured for this site yet. The tiers below are a preview of the default PH template — live values will appear once operations enables this activity.',
    },
    cta: { label: 'Back to promotions', action: 'open' },
    tiers: PREVIEW_TIERS,
    rules: lockedRules,
    records: [],
    footerLinks: FOOTER_LOCKED,
  };
}

function configuredPage(
  cfgRows: CumulativeTierRaw[],
  current: CumulativeCurrentData | null,
): PromoPageData {
  const claimedIds = new Set<number>(
    (current?.claimedIds ?? current?.claimed_ids ?? []).map(Number),
  );

  const tiers: PromoTier[] = cfgRows.length
    ? cfgRows
        .slice()
        .sort(
          (a, b) =>
            Number(a.deposit_amount ?? a.depositAmount ?? 0) -
            Number(b.deposit_amount ?? b.depositAmount ?? 0),
        )
        .map((r) => tierFromRaw(r, claimedIds))
    : PREVIEW_TIERS;

  let status: PromoPageData['progress']['status'] = 'eligible';
  let progressPct: number | undefined;
  let progressLabel = 'Make a deposit this window to start accruing.';
  let cta: PromoPageData['cta'] = { label: 'Deposit now', action: 'deposit' };

  if (current) {
    const accrued = current.currentDeposit ?? current.current_deposit;
    const threshold = current.nextThreshold ?? current.next_threshold;
    const awardId = current.awardId ?? current.award_id;

    if (awardId != null) {
      status = 'claimable';
      progressLabel = accrued != null ? `Accrued ${fmtPhp(accrued)} this window` : 'Bonus unlocked';
      cta = { label: 'Claim bonus', action: 'claim', actionPayload: { id: awardId } };
    } else if (accrued != null) {
      status = 'in_progress';
      if (threshold) {
        progressPct = Math.min(100, Math.round((Number(accrued) / Number(threshold)) * 100));
        progressLabel = `${fmtPhp(accrued)} / ${fmtPhp(threshold)} to next tier`;
      } else {
        progressLabel = `Accrued ${fmtPhp(accrued)} this window`;
      }
    }
  }

  return {
    activityKey: 'cumulative',
    hero: { title: HERO_TITLE, rewardHeadline: HERO_REWARD, periodLabel: HERO_PERIOD, badge: HERO_BADGE },
    progress: {
      status,
      progress: progressPct,
      progressLabel,
    },
    cta,
    tiers,
    rules: BASE_RULES,
    records: [],
    footerLinks: FOOTER_AUTH,
  };
}

// ── Fetcher ────────────────────────────────────────────────────────

async function buildData(): Promise<PromoPageData> {
  const token =
    typeof window !== 'undefined' ? window.localStorage.getItem('afun_token') : null;
  if (!token) return unauthPage();

  const [cfgR, currR] = await Promise.allSettled([
    api.get<ApiEnvelope<CumulativeConfigData>>(
      '/activity/wap/cumulative/getCumulativeDepositConfig',
    ),
    api.get<ApiEnvelope<CumulativeCurrentData>>(
      '/activity/wap/cumulative/currentAward',
    ),
  ]);

  const cfgData: CumulativeConfigData | null =
    cfgR.status === 'fulfilled' ? readEnvelope<CumulativeConfigData>(cfgR.value) : null;
  const currData: CumulativeCurrentData | null =
    currR.status === 'fulfilled' ? readEnvelope<CumulativeCurrentData>(currR.value) : null;

  const cfgRows: CumulativeTierRaw[] = Array.isArray(cfgData)
    ? (cfgData as unknown as CumulativeTierRaw[])
    : (cfgData?.configs ?? cfgData?.list ?? []);

  // Honest lock: authenticated + zero config + zero current accrual.
  if (cfgRows.length === 0 && currData == null) {
    return lockedPage();
  }

  return configuredPage(cfgRows, currData);
}

// ── Adapter ────────────────────────────────────────────────────────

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
      const id = (payload as { id?: number | string } | undefined)?.id;
      if (id == null) {
        return { ok: false, message: 'No reward available yet.' };
      }
      try {
        const resp = await api.get(`/activity/wap/cumulative/gainAward/${id}`);
        const code = (resp as { code?: number })?.code;
        const message = (resp as { message?: string })?.message;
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
