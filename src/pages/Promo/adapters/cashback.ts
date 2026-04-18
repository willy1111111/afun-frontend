/**
 * V11 P1 Step 1 · `cashback` adapter — MOCK.
 *
 * Step 1 skeleton only. Step 2 will replace fetcher()/onAction() with:
 *   const [config, history] = await Promise.all([
 *     api.get('/activity/wap/rebate/config'),
 *     api.get('/activity/wap/rebate/history'),
 *   ]);
 *   onAction('claim') → api.post('/activity/wap/rebate/claim')
 */

import type { PromoAdapter } from '../../../components/promo';

export const cashbackAdapter: PromoAdapter = {
  key: 'cashback',
  displayName: 'Weekly Cashback',
  teaser: 'Get a slice back on your weekly net losses.',
  mock: true,

  fetcher: async () => ({
    activityKey: 'cashback',
    hero: {
      title: 'Weekly Cashback',
      rewardHeadline: 'Up to 10% back every Monday',
      periodLabel: 'Settled each Monday at 00:00 PHT',
      badge: 'Loyalty',
    },
    progress: {
      status: 'in_progress',
      progress: 30,
      progressLabel: '₱150 accrued this week',
    },
    cta: {
      label: 'Play now',
      action: 'play',
    },
    tiers: [
      { condition: 'Net loss ₱500 – ₱1,999',  reward: '5% back'  },
      { condition: 'Net loss ₱2,000 – ₱4,999', reward: '8% back', highlighted: true },
      { condition: 'Net loss ₱5,000 and above', reward: '10% back' },
    ],
    rules: [
      {
        q: 'How is cashback calculated?',
        a: 'We take your total bets minus total wins on eligible games each Monday–Sunday, then apply the tier that matches your net loss. Minimum claimable amount is ₱25.',
      },
      {
        q: 'When can I claim?',
        a: 'Cashback is available every Monday at 00:00 PHT and expires 72 hours later. Unclaimed cashback rolls over into the next week.',
      },
      {
        q: 'Any wagering requirement?',
        a: 'None. Cashback is credited as real cash directly to your main wallet.',
      },
    ],
    records: [
      { id: 'r1', timeLabel: 'Apr 15, 00:02', amountLabel: '₱128',  statusLabel: 'Claimed', statusTone: 'success' },
      { id: 'r2', timeLabel: 'Apr 08, 00:02', amountLabel: '₱64',   statusLabel: 'Claimed', statusTone: 'success' },
      { id: 'r3', timeLabel: 'Apr 01, 00:02', amountLabel: '₱212',  statusLabel: 'Expired', statusTone: 'failed'  },
    ],
    footerLinks: [
      { label: 'Back to promotions', to: '/promo' },
      { label: 'Browse games', to: '/casino' },
    ],
  }),

  onAction: async (action) => {
    if (action === 'claim') return { ok: true, message: 'Cashback claimed (mock).' };
    if (action === 'play')  return { ok: true, redirectTo: '/casino' };
    if (action === 'open')  return { ok: true, redirectTo: '/promo' };
    return { ok: false, message: 'Action not wired in this release.' };
  },
};
