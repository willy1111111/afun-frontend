/**
 * V11 P1 Step 1 · `first-deposit` adapter — MOCK.
 *
 * Step 1 only ships the skeleton + list routing, not real BE wiring. This
 * adapter returns a legible PH-flavoured `PromoPageData` so the page
 * looks complete the first time someone opens `/promo/first-deposit`.
 *
 * Step 2 will replace the mock body of `fetcher()` with:
 *   const [status, config] = await Promise.all([
 *     api.get('/activity/wap/first-deposit/status'),
 *     api.get('/activity/wap/deposit/config'),
 *   ]);
 * and wire `onAction('deposit')` to route → `/deposit`.
 */

import type { PromoAdapter } from '../../../components/promo';

export const firstDepositAdapter: PromoAdapter = {
  key: 'first-deposit',
  displayName: 'First Deposit Bonus',
  teaser: 'Top up the first time, get up to ₱500 bonus.',
  mock: true,

  fetcher: async () => ({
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
        a: 'The bonus lands in your wallet within 1 minute of a successful first deposit. No manual claim step is required for this activity.',
      },
      {
        q: 'What is the wagering requirement?',
        a: 'You need to wager the bonus amount 15× on eligible games before converting it to cash. Cashback and other promos do not count toward this requirement.',
      },
    ],
    records: [],
    footerLinks: [
      { label: 'Go to deposit', to: '/deposit' },
      { label: 'Back to promotions', to: '/promo' },
    ],
  }),

  onAction: async (action) => {
    // Step 1 mock: just route to the deposit page. Step 2 will call real BE.
    if (action === 'deposit') return { ok: true, redirectTo: '/deposit' };
    if (action === 'open')    return { ok: true, redirectTo: '/promo' };
    return { ok: false, message: 'Action not wired in this release.' };
  },
};
