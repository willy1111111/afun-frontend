/**
 * V11 P2 Step 1 · `new-member` adapter — real BE with honest "not set up
 * yet" fallback.
 *
 * BE:
 *   GET /activity/wap/growthPlan/config     (currently 404 for wj02
 *                                            — "成长计划未配置")
 *   GET /activity/wap/growth/queryPlan      (auth) — user's 7-day plan
 *                                            progress
 *   GET /activity/wap/growth/detail         (auth) — per-day reward
 *   POST /activity/wap/growthPlan/claim     — claim today's task reward
 *   POST /activity/wap/growth/sign          — mark task done
 *
 * When config comes back 404 we show the page with a "Launching soon"
 * status rather than "Coming soon" — honest about the activity framework
 * existing but not having a tenant config yet.
 */

import type { PromoAdapter, PromoPageData, PromoTier } from '../../../components/promo';
import api from '../../../apis/services';

interface GrowthDayDetail {
  dayNum?: number;
  dayLabel?: string;
  rewardAmountYuan?: number;
  rewardAmount?: number;      // cents
  taskLabel?: string;
  completed?: boolean;
  claimed?: boolean;
}

interface GrowthPlanResp {
  currentDay?: number;
  cycleLen?: number;
  days?: GrowthDayDetail[];
  details?: GrowthDayDetail[];
}

function fmtPhp(cents: number | null | undefined): string {
  if (cents == null || !Number.isFinite(Number(cents))) return '₱—';
  const php = Number(cents) / 100;
  return Number.isInteger(php)
    ? `₱${php.toLocaleString('en-PH')}`
    : `₱${php.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function fmtYuan(amount: number | null | undefined): string {
  if (amount == null || !Number.isFinite(Number(amount))) return '₱—';
  return `₱${Number(amount).toLocaleString('en-PH')}`;
}

function defaultData(): PromoPageData {
  return {
    activityKey: 'new-member',
    hero: {
      title: 'New Member Plan',
      rewardHeadline: '7 days · one reward per task',
      periodLabel: 'Available within 7 days of signup',
      badge: 'New Player',
    },
    progress: {
      status: 'eligible',
      progressLabel: 'Sign in to see your starter journey',
    },
    cta: {
      label: 'Open starter journey',
      action: 'open',
    },
    tiers: [
      { condition: 'Day 1 · Login',           reward: '₱30' },
      { condition: 'Day 2 · First deposit',   reward: '₱50' },
      { condition: 'Day 3 · Play 1 game',     reward: '₱75' },
      { condition: 'Day 4 · Daily sign-in',   reward: '₱100' },
      { condition: 'Day 5 · Add bank card',   reward: '₱100' },
      { condition: 'Day 6 · Verify phone',    reward: '₱150' },
      { condition: 'Day 7 · Final boss',      reward: '₱300', highlighted: true },
    ],
    rules: [
      {
        q: 'Who is eligible?',
        a: 'The New Member Plan is available to players within 7 days of first registration. Tasks must be completed in order; later tasks unlock automatically as earlier ones are claimed.',
      },
      {
        q: 'What happens if I miss a day?',
        a: 'Tasks stay claimable until the 7-day window closes. Miss the window and the remaining rewards expire.',
      },
      {
        q: 'Any wagering requirement?',
        a: 'Starter rewards are real cash with a light 1× rollover, credited to your main wallet on claim.',
      },
    ],
    records: [],
    footerLinks: [
      { label: 'Deposit now', to: '/deposit' },
      { label: 'Back to promotions', to: '/promo' },
    ],
  };
}

async function buildData(): Promise<PromoPageData> {
  const base = defaultData();
  const token =
    typeof window !== 'undefined' ? window.localStorage.getItem('afun_token') : null;
  if (!token) {
    return {
      ...base,
      progress: {
        status: 'locked',
        lockReason: 'Sign in to see your starter journey progress.',
      },
      footerLinks: [
        { label: 'Sign in', to: '/login' },
        { label: 'Back to promotions', to: '/promo' },
      ],
    };
  }

  const [cfgR, planR] = await Promise.allSettled([
    api.get<any>('/activity/wap/growthPlan/config'),
    api.get<any>('/activity/wap/growth/queryPlan'),
  ]);

  const configNotSetUp =
    cfgR.status === 'fulfilled' &&
    ((cfgR.value as any)?.code === 404 ||
      (typeof (cfgR.value as any)?.message === 'string' &&
        /未配置|not.*configur|not.*found/i.test((cfgR.value as any).message)));

  if (configNotSetUp) {
    // Honest "not launched yet" state instead of faking progress.
    return {
      ...base,
      progress: {
        status: 'locked',
        lockReason:
          'The New Member Plan is not configured for this site yet. Terms shown above are the default template — live values will appear once operations enables this activity.',
      },
    };
  }

  if (planR.status === 'fulfilled') {
    const raw: GrowthPlanResp = (planR.value as any)?.data ?? planR.value;
    if (raw && typeof raw === 'object') {
      const days = Array.isArray(raw.days)
        ? raw.days
        : Array.isArray(raw.details)
          ? raw.details
          : [];

      if (days.length) {
        base.tiers = days.map<PromoTier>((d, i) => {
          const rewardLabel =
            d.rewardAmountYuan != null
              ? fmtYuan(d.rewardAmountYuan)
              : fmtPhp(d.rewardAmount);
          return {
            condition: `Day ${d.dayNum ?? i + 1} · ${d.taskLabel ?? 'Task'}`,
            reward: d.claimed ? `${rewardLabel} ✓` : rewardLabel,
            highlighted: !!d.completed && !d.claimed,
          };
        });

        const currentDay = Number(raw.currentDay ?? 1);
        const cycleLen = Number(raw.cycleLen ?? days.length);
        const claimable = days.some(d => d.completed && !d.claimed);

        base.progress = {
          status: claimable ? 'claimable' : 'in_progress',
          progress: Math.min(100, Math.round((currentDay / cycleLen) * 100)),
          progressLabel: `Day ${currentDay} of ${cycleLen}`,
        };
        base.cta = {
          label: claimable ? 'Claim today\u2019s reward' : 'Open starter journey',
          action: 'claim',
        };
      }
    }
  }

  return base;
}

export const newMemberAdapter: PromoAdapter = {
  key: 'new-member',
  displayName: 'New Member Plan',
  teaser: '7-day starter journey with one reward per day.',
  mock: false,

  fetcher: buildData,

  onAction: async (action) => {
    if (action === 'claim') {
      try {
        const resp = await api.post('/activity/wap/growthPlan/claim', {});
        const code = (resp as any)?.code;
        const message = (resp as any)?.message;
        if (typeof code === 'number' && code !== 0 && code !== 200) {
          return { ok: false, message: message || `Claim failed (code=${code})` };
        }
        return { ok: true, message: message || 'Reward claimed.' };
      } catch (e: unknown) {
        return { ok: false, message: e instanceof Error ? e.message : 'Claim failed.' };
      }
    }
    if (action === 'open')    return { ok: true, redirectTo: '/promo' };
    if (action === 'deposit') return { ok: true, redirectTo: '/deposit' };
    return { ok: false, message: 'Action not wired.' };
  },
};
