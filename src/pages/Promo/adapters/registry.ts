/**
 * V11 P1 · activityKey registry — SINGLE SOURCE OF TRUTH.
 *
 * This enum is locked per user's hard-constraint #1: the same
 * `activityKey` is used in
 *   - H5 route:     `/promo/:activityKey`
 *   - Merchant IA:  `/activity-center/activities/:activityKey`
 *   - SMS template: `SMS_<ACT>_<PHASE>_<VARIANT>` (ACT segment derived)
 *
 * DO NOT rename an existing key without updating:
 *   - docs/v11-p0-3-sms-template-spec.md §2.1
 *   - docs/v11-p0-4-h5-activity-page-skeleton.md §2.3
 *   - docs/v11-p0-5-merchant-portal-activity-ia.md §9
 *   - rustbc-activity (wherever the key is referenced for routing)
 *
 * Layer (L1/L2/L3) matches P0-2 playbook §3.
 */

import type { PromoAdapter } from '../../../components/promo';
import { firstDepositAdapter } from './first-deposit';
import { cashbackAdapter } from './cashback';
import { inviteAdapter } from './invite';
import { wheelAdapter } from './wheel';
import { cumulativeAdapter } from './cumulative';
import { newMemberAdapter } from './new-member';
import { appDownloadAdapter } from './app-download';

export const ACTIVITY_KEYS = [
  // ── L1 core ──
  'first-deposit',
  'tournament',       // has its own standalone page (/tournaments)
  'cashback',
  'sign-in',          // standalone (/daily-rewards)
  'vip',              // standalone (/vip)
  // ── L2 growth ──
  'invite',           // standalone (/invite)
  'wheel',            // standalone (/daily-rewards)
  'cumulative',
  'new-member',
  'app-download',
  // ── L3 supplementary ──
  'red-packet',
  'exchange',
  'voucher',
  'verify-phone',
  'trial',
  'register-bonus',
  'directional',
  'losing-money',
  'offer-import',
] as const;

export type ActivityKey = (typeof ACTIVITY_KEYS)[number];

export function isActivityKey(v: string): v is ActivityKey {
  return (ACTIVITY_KEYS as readonly string[]).includes(v);
}

/**
 * Layer tag per P0-2 §3. Used by the list page to group the grid.
 */
export const ACTIVITY_LAYER: Record<ActivityKey, 'L1' | 'L2' | 'L3'> = {
  'first-deposit': 'L1',
  'tournament':    'L1',
  'cashback':      'L1',
  'sign-in':       'L1',
  'vip':           'L1',

  'invite':        'L2',
  'wheel':         'L2',
  'cumulative':    'L2',
  'new-member':    'L2',
  'app-download':  'L2',

  'red-packet':    'L3',
  'exchange':      'L3',
  'voucher':       'L3',
  'verify-phone':  'L3',
  'trial':         'L3',
  'register-bonus':'L3',
  'directional':   'L3',
  'losing-money':  'L3',
  'offer-import':  'L3',
};

/**
 * Where `/promo` cards should navigate for a given activityKey.
 *
 *   - `skeleton` → use the shared skeleton page at `/promo/:activityKey`
 *   - `/pathname` → the activity has its own standalone page (kept for
 *     activities that already shipped a bespoke UI and aren't being
 *     migrated in Step 1: Tournament, VIP, SignIn, Wheel, Invite).
 *   - `null` → no page yet; card opens a legacy BottomSheet (Step 1
 *     doesn't build new pages for L2/L3 activities beyond placeholders).
 */
export const ACTIVITY_ROUTE: Record<ActivityKey, 'skeleton' | string | null> = {
  'first-deposit': 'skeleton',
  'cashback':      'skeleton',

  // Independent pages that ship their own UX (carry bespoke widgets the
  // skeleton can't express: tournament leaderboard, VIP medallion,
  // check-in streak). Direct-typed `/promo/<key>` URLs still hit these.
  'tournament':    '/tournaments',
  'sign-in':       '/daily-rewards',
  'vip':           '/vip',

  // V11 P2 Step 1 — L2 activities now render through the skeleton.
  // Invite's standalone /invite page stays reachable (see inviteAdapter's
  // "Open Invite Hub" CTA) but is no longer the default landing for
  // /promo/invite. Wheel's interactive spin still lives on /daily-rewards
  // (linked from the skeleton via its primary CTA).
  'invite':        'skeleton',
  'wheel':         'skeleton',
  'cumulative':    'skeleton',
  'new-member':    'skeleton',
  'app-download':  'skeleton',

  // L3 placeholders — still render the generic skeleton page with the
  // placeholder adapter "Coming soon" state. Step 2+ wires these.
  'red-packet':    'skeleton',
  'exchange':      'skeleton',
  'voucher':       'skeleton',
  'verify-phone':  'skeleton',
  'trial':         'skeleton',
  'register-bonus':'skeleton',
  'directional':   'skeleton',
  'losing-money':  'skeleton',
  'offer-import':  'skeleton',
};

/**
 * Map a BE numeric `activity_type` (legacy code, 1-5) to activityKey.
 * Used by the list page to generate skeleton-page links for cards whose
 * BE payload only carries a numeric type. Unknown codes return null.
 */
export function activityKeyFromCode(code: number | string | undefined): ActivityKey | null {
  if (code == null) return null;
  const n = typeof code === 'number' ? code : parseInt(String(code), 10);
  if (!Number.isFinite(n)) return null;
  switch (n) {
    case 1: return 'first-deposit';
    case 2: return 'cashback';
    case 3: return 'voucher';    // "freespins" buckets into voucher for now
    case 4: return 'tournament';
    case 5: return 'vip';
    default: return null;
  }
}

/** Human-legible display name used as fallback when BE omits title. */
export const ACTIVITY_DISPLAY_NAME: Record<ActivityKey, string> = {
  'first-deposit':  'First Deposit Bonus',
  'tournament':     'Tournament',
  'cashback':       'Weekly Cashback',
  'sign-in':        'Daily Sign-In',
  'vip':            'VIP Rewards',
  'invite':         'Invite Friends',
  'wheel':          'Lucky Wheel',
  'cumulative':     'Cumulative Deposit',
  'new-member':     'New Member Plan',
  'app-download':   'App Download Bonus',
  'red-packet':     'Red Packet',
  'exchange':       'Redemption Code',
  'voucher':        'Voucher',
  'verify-phone':   'Phone Verification',
  'trial':          'Trial Bonus',
  'register-bonus': 'Sign-Up Bonus',
  'directional':    'Targeted Offer',
  'losing-money':   'Loss Rebound',
  'offer-import':   'Special Offer',
};

/** One-liner shown on the `/promo` grid card. */
export const ACTIVITY_TEASER: Record<ActivityKey, string> = {
  'first-deposit':  'Top up the first time, get up to ₱500 bonus.',
  'cashback':       'Get a slice back on your weekly net losses.',
  'tournament':     'Compete, climb the leaderboard, win the prize pool.',
  'sign-in':        'Sign in every day, unlock bigger rewards.',
  'vip':            'Tiered weekly & monthly rewards for loyal players.',
  'invite':         'Earn every time your friends join and deposit.',
  'wheel':          'Spin the lucky wheel for bonus credits and free plays.',
  'cumulative':     'Top up enough over the week, unlock tiered bonuses.',
  'new-member':     '7-day starter journey with one reward per day.',
  'app-download':   'Install the app, get a one-time bonus on first login.',
  'red-packet':     'Limited-time reward drops during campaigns.',
  'exchange':       'Redeem a code for a reward directly to your wallet.',
  'voucher':        'Claim game vouchers for free plays and extras.',
  'verify-phone':   'Verify your phone number once, earn a quick reward.',
  'trial':          'Play with a trial bonus — no upfront deposit needed.',
  'register-bonus': 'A small welcome credit after you sign up.',
  'directional':    'Personalised offer handpicked for your account.',
  'losing-money':   'Get a portion back during a tough streak.',
  'offer-import':   'Pre-loaded offer imported for you by the operator.',
};

// ── Adapter registry ──

/** Adapters that are wired (even if mock) in the current step. */
const ADAPTERS: Partial<Record<ActivityKey, PromoAdapter>> = {
  'first-deposit': firstDepositAdapter,
  'cashback':      cashbackAdapter,
  // V11 P2 Step 1 — L2 adapters. Each calls real BE with an honest
  // curated fallback when wj02 hasn't configured that activity yet.
  'invite':        inviteAdapter,
  'wheel':         wheelAdapter,
  'cumulative':    cumulativeAdapter,
  'new-member':    newMemberAdapter,
  'app-download':  appDownloadAdapter,
};

/** Get the adapter for a key, or null if none is registered yet. */
export function getAdapter(key: string): PromoAdapter | null {
  if (!isActivityKey(key)) return null;
  return ADAPTERS[key] ?? null;
}

/**
 * Placeholder adapter shown when an activityKey has no real adapter yet.
 * Produces a legible "Coming soon" PromoPageData so the page never looks
 * broken, per user's hard-constraint #3 (no 空壳感, even for L2/L3).
 */
export function makePlaceholderAdapter(key: ActivityKey): PromoAdapter {
  const name = ACTIVITY_DISPLAY_NAME[key];
  const teaser = ACTIVITY_TEASER[key];
  return {
    key,
    displayName: name,
    teaser,
    mock: true,
    fetcher: async () => ({
      activityKey: key,
      hero: {
        title: name,
        rewardHeadline: teaser,
        periodLabel: 'Coming soon',
        badge: 'Preview',
      },
      progress: {
        status: 'locked',
        lockReason: 'This activity will open for all players in a later release.',
      },
      cta: {
        label: 'Back to promotions',
        action: 'open',
        disabled: false,
      },
      rules: [
        {
          q: 'When can I join this activity?',
          a: 'We are rolling out activities in batches to keep the experience solid. Check back soon, or browse other activities that are live today.',
        },
        {
          q: 'How do I stay up to date?',
          a: 'New activities are announced on the home banner and via SMS if you have your phone number verified.',
        },
      ],
      footerLinks: [
        { label: 'Back to promotions', to: '/promo' },
        { label: 'Browse games', to: '/casino' },
      ],
    }),
    onAction: async (action) => {
      if (action === 'open') return { ok: true, redirectTo: '/promo' };
      return { ok: false, message: 'Action not available for preview activities.' };
    },
  };
}
