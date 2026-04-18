/**
 * V11 P2 Step 1 · `app-download` adapter — real BE.
 *
 * BE (auth-gated):
 *   GET  /activity/wap/app/receive/status  → user's install/claim state
 *   POST /activity/wap/app/receive/{id}    → claim download bonus
 *   GET  /activity/wap/app/receive/ad      → (ad surface; not used on
 *                                             this page)
 *
 * wj02 currently doesn't expose a public "app download config" endpoint,
 * so the tier table is curated defaults. Step 3 of P2 (6-Tab editable)
 * will let operators set this via the merchant portal, at which point
 * we'll swap the defaults for the configured values.
 */

import type { PromoAdapter, PromoPageData } from '../../../components/promo';
import api from '../../../apis/services';

interface AppReceiveStatusResp {
  installed?: boolean;
  firstLoginDone?: boolean;
  downloadRewardClaimed?: boolean;
  firstLoginRewardClaimed?: boolean;
  downloadRewardId?: number | null;
  firstLoginRewardId?: number | null;
}

function defaultData(): PromoPageData {
  return {
    activityKey: 'app-download',
    hero: {
      title: 'App Download Bonus',
      rewardHeadline: 'One-time bonus after app install & first login',
      periodLabel: 'One-shot reward per account',
      badge: 'App',
    },
    progress: {
      status: 'eligible',
      progressLabel: 'Sign in to unlock the install bonus',
    },
    cta: {
      label: 'Download the app',
      action: 'open',
    },
    tiers: [
      { condition: 'Install the AFUN mobile app', reward: '₱50 one-time bonus' },
      { condition: 'First login inside the app',  reward: '₱30 one-time bonus', highlighted: true },
    ],
    rules: [
      {
        q: 'Why install the app?',
        a: 'The app gives you push notifications for campaigns, faster loading, and exclusive app-only promotions from time to time.',
      },
      {
        q: 'How do I get the bonus?',
        a: 'Install the app from the App Store or Google Play, sign in with the same account, and the bonus credits automatically within a few minutes.',
      },
      {
        q: 'Is it a recurring bonus?',
        a: 'No — each leg (download, first login) is a one-off reward per account.',
      },
    ],
    records: [],
    footerLinks: [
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
        lockReason: 'Sign in to see your download bonus status.',
      },
      footerLinks: [
        { label: 'Sign in', to: '/login' },
        { label: 'Back to promotions', to: '/promo' },
      ],
    };
  }

  const statusR = await api
    .get<any>('/activity/wap/app/receive/status')
    .catch(() => null);

  if (statusR) {
    const raw: AppReceiveStatusResp = (statusR as any)?.data ?? statusR;
    if (raw && typeof raw === 'object') {
      const installed = !!raw.installed;
      const fLogin = !!raw.firstLoginDone;
      const dlDone = !!raw.downloadRewardClaimed;
      const flDone = !!raw.firstLoginRewardClaimed;

      const claimableId =
        (installed && !dlDone && raw.downloadRewardId) ||
        (fLogin && !flDone && raw.firstLoginRewardId) ||
        null;

      base.tiers = [
        {
          condition: 'Install the AFUN mobile app',
          reward: dlDone ? '₱50 claimed ✓' : installed ? '₱50 ready to claim' : '₱50 — install to unlock',
          highlighted: installed && !dlDone,
        },
        {
          condition: 'First login inside the app',
          reward: flDone ? '₱30 claimed ✓' : fLogin ? '₱30 ready to claim' : '₱30 — sign in from the app',
          highlighted: fLogin && !flDone,
        },
      ];

      if (claimableId) {
        base.progress = {
          status: 'claimable',
          progressLabel: 'A reward is ready to claim',
        };
        base.cta = {
          label: 'Claim reward',
          action: 'claim',
          actionPayload: { id: claimableId },
        };
      } else if (dlDone && flDone) {
        base.progress = {
          status: 'claimed',
          progressLabel: 'All app-download rewards already claimed',
        };
        base.cta = { label: 'Back to promotions', action: 'open', disabled: false };
      } else {
        base.progress = {
          status: 'in_progress',
          progressLabel: installed
            ? 'App installed — sign in on the app to progress'
            : 'Install the app to start',
        };
      }
    }
  }

  return base;
}

export const appDownloadAdapter: PromoAdapter = {
  key: 'app-download',
  displayName: 'App Download Bonus',
  teaser: 'One-time bonus after app install & login.',
  mock: false,

  fetcher: buildData,

  onAction: async (action, payload) => {
    if (action === 'claim') {
      const id = (payload as any)?.id;
      if (id == null) {
        return { ok: false, message: 'No reward available yet.' };
      }
      try {
        const resp = await api.post(`/activity/wap/app/receive/${id}`, {});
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
    if (action === 'open') return { ok: true, redirectTo: '/promo' };
    return { ok: false, message: 'Action not wired.' };
  },
};
