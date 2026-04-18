/**
 * V11 P2 Step 1 · `wheel` adapter — real BE (lightweight landing).
 *
 * BE sources
 *   GET /activity/wap/wheel/status    (auth) — simplified spin status:
 *                                              { segments[], canSpin, lastSegmentIdx }
 *   GET /activity/wap/turntable/configInfo (public) — posterInfo,
 *                                              shareContent, rewardInfo[]
 *                                              (wj02 currently returns empty)
 *
 * Step 1 is a landing page: show the reward pool + CTA pointing to the
 * fully-animated interactive experience at `/daily-rewards`. Step 2 will
 * close the gap by integrating the richer `turntable/*` main link
 * (applyWithdraw / auditInfo / pageDrawRecordInfo etc.).
 */

import type { PromoAdapter, PromoPageData, PromoTier } from '../../../components/promo';
import api from '../../../apis/services';

interface WheelSegment {
  idx?: number;
  label?: string;
  /** cents */
  prizeAmount?: number;
  prizeType?: number;
  weight?: number;
}

interface WheelStatusResp {
  segments?: WheelSegment[];
  canSpin?: boolean;
  lastSegmentIdx?: number | null;
}

interface TurntableConfigInfoResp {
  posterInfo?: { title?: string; subtitle?: string; imgUrl?: string } | null;
  shareContent?: string | null;
  rewardInfo?: { name?: string; amount?: number; tier?: string }[];
}

function fmtPhp(cents: number | null | undefined): string {
  if (cents == null || !Number.isFinite(Number(cents))) return '₱—';
  const php = Number(cents) / 100;
  return Number.isInteger(php)
    ? `₱${php.toLocaleString('en-PH')}`
    : `₱${php.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function segmentLabel(seg: WheelSegment, i: number): string {
  if (seg.label) return seg.label;
  if (seg.prizeType === 1 || seg.prizeType === 2) return fmtPhp(seg.prizeAmount);
  if (seg.prizeType === 3) return `${seg.prizeAmount ?? 0} free spins`;
  if (seg.prizeType === 4) return 'Spin again';
  if (seg.prizeType === 0) return 'No reward';
  return `Slot ${i + 1}`;
}

function defaultData(): PromoPageData {
  return {
    activityKey: 'wheel',
    hero: {
      title: 'Lucky Wheel',
      rewardHeadline: 'Spin daily for bonus credits, free spins, or cashback',
      periodLabel: 'One free spin per day · extra spins during campaigns',
      badge: 'Daily',
    },
    progress: {
      status: 'eligible',
      progressLabel: 'Sign in to claim your next spin',
    },
    cta: {
      label: 'Open Lucky Wheel',
      action: 'spin',
    },
    tiers: [
      { condition: 'Common slots',  reward: '₱20 – ₱100 cash' },
      { condition: 'Rare slots',    reward: '₱200 – ₱500 cash', highlighted: true },
      { condition: 'Special slots', reward: 'Free spins on featured games' },
    ],
    rules: [
      {
        q: 'How often can I spin?',
        a: 'Every eligible player gets one free spin per day, refreshed at 00:00 PHT. Campaign bonuses can add extra spins.',
      },
      {
        q: 'Where is the spin?',
        a: 'The interactive wheel lives on the Daily Rewards page so it shares the login cadence with the daily sign-in streak. Use the button above to jump there.',
      },
      {
        q: 'What if I land on "Spin again"?',
        a: 'You get another spin immediately, on top of your daily free spin. "No reward" slots exist; they\u2019re an honest part of the probability table.',
      },
    ],
    records: [],
    footerLinks: [
      { label: 'Open Lucky Wheel', to: '/daily-rewards' },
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
        lockReason: 'Sign in to see your personal spin count and recent results.',
      },
      footerLinks: [
        { label: 'Sign in', to: '/login' },
        { label: 'Back to promotions', to: '/promo' },
      ],
    };
  }

  const [statusR, cfgR] = await Promise.allSettled([
    api.get<any>('/activity/wap/wheel/status'),
    api.get<any>('/activity/wap/turntable/configInfo'),
  ]);

  if (statusR.status === 'fulfilled') {
    const raw: WheelStatusResp = (statusR.value as any)?.data ?? statusR.value;
    if (raw && typeof raw === 'object') {
      const segments = Array.isArray(raw.segments) ? raw.segments : [];
      if (segments.length) {
        base.tiers = segments.slice(0, 12).map<PromoTier>((s, i) => ({
          condition: `Slot ${i + 1}`,
          reward: segmentLabel(s, i),
        }));
      }
      base.progress = {
        status: raw.canSpin ? 'claimable' : 'in_progress',
        progressLabel: raw.canSpin
          ? 'Your free spin is ready'
          : 'Next free spin refreshes at 00:00 PHT',
      };
      base.cta = {
        label: raw.canSpin ? 'Spin now' : 'Open Lucky Wheel',
        action: 'spin',
        disabled: false,
      };
    }
  }

  if (cfgR.status === 'fulfilled') {
    const raw: TurntableConfigInfoResp =
      (cfgR.value as any)?.data ?? cfgR.value;
    if (raw?.posterInfo?.title) base.hero.title = raw.posterInfo.title;
    if (raw?.posterInfo?.subtitle) base.hero.rewardHeadline = raw.posterInfo.subtitle;
  }

  return base;
}

export const wheelAdapter: PromoAdapter = {
  key: 'wheel',
  displayName: 'Lucky Wheel',
  teaser: 'Spin daily for bonus credits and free plays.',
  mock: false,

  fetcher: buildData,
  onAction: async (action) => {
    if (action === 'spin' || action === 'open')
      return { ok: true, redirectTo: '/daily-rewards' };
    return { ok: false, message: 'Action not wired.' };
  },
};
