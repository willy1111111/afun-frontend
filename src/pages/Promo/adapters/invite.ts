/**
 * V11 P2 Step 1 · `invite` adapter — real BE with honest empty-state.
 *
 * BE (all auth-gated)
 *   GET /activity/wap/invite/info    → agent level, totals, commissions
 *   GET /activity/wap/invite/myLink  → referral link + short code
 *                                      (BE keys: invite_code / invite_link
 *                                       / recommend_url — often all empty
 *                                       on tenants that haven't turned
 *                                       the share-link feature on)
 *   GET /activity/wap/invite/reward  → reward tiers + claim state
 *
 * Step 1 is the lightweight /promo/invite landing. If BE returns an
 * empty link bundle we now explicitly surface a "not configured" lock
 * state instead of repainting the curated PH preview over the top —
 * honest mode per user feedback 2026-04-19.
 */

import type { PromoAdapter, PromoPageData, PromoTier } from '../../../components/promo';
import api from '../../../apis/services';

/**
 * Real-world `GET /activity/wap/invite/info` response shape on wj02.
 *
 * The previous version of this adapter read camelCase keys that never
 * existed on the BE (agentLevel / inviterTotal / firstDepositTotal /
 * totalCommissionYuan), so `hasAnyStats` always returned false and
 * every invitee — even one with real referrals — fell through to the
 * "Share your link below…" fallback. `/invite` (pages/Invite/index.tsx)
 * was reading the correct snake_case keys, which is why its stats row
 * rendered the right "Invited N / Active M / Earned ₱X" values while
 * the `/promo/invite` progress label stayed generic.
 *
 * Keys below mirror the shape declared in pages/Invite/index.tsx so
 * both surfaces stay in sync.
 */
interface InviteInfoResp {
  customer_id?: number;
  recommend_count?: number;
  valid_recommend_count?: number | null;
  completed_first_deposit_count?: number;
  /** Total earned from referrals this period, in cents. */
  invite_bonus?: number | null;
  invite_rebate?: number | null;
  invite_register_bonus_sum?: number;
  invite_deposit_bonus_sum?: number;
}

interface InviteMyLinkResp {
  // Canonical BE keys observed on wj02 (snake_case).
  invite_code?: string | null;
  invite_link?: string | null;
  recommend_url?: string | null;
  // camelCase aliases some older BE branches emit.
  shareUrl?: string | null;
  link?: string | null;
  shareCode?: string | null;
}

interface InviteRewardRow {
  level?: number;
  threshold?: number;
  amount?: number;
  amountYuan?: number;
  claimed?: boolean;
}

interface InviteRewardResp {
  tiers?: InviteRewardRow[];
  list?: InviteRewardRow[];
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
  return `₱${Number(amount).toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function nonEmpty(v: string | null | undefined): v is string {
  return typeof v === 'string' && v.trim().length > 0;
}

function pickLink(m: InviteMyLinkResp | null | undefined): string | null {
  if (!m) return null;
  return (
    (nonEmpty(m.invite_link) && m.invite_link) ||
    (nonEmpty(m.recommend_url) && m.recommend_url) ||
    (nonEmpty(m.shareUrl) && m.shareUrl) ||
    (nonEmpty(m.link) && m.link) ||
    (nonEmpty(m.invite_code) && m.invite_code) ||
    (nonEmpty(m.shareCode) && m.shareCode) ||
    null
  );
}

function hasAnyStats(i: InviteInfoResp | null | undefined): boolean {
  if (!i) return false;
  return (
    Number(i.recommend_count ?? 0) > 0 ||
    Number(i.valid_recommend_count ?? 0) > 0 ||
    Number(i.completed_first_deposit_count ?? 0) > 0 ||
    Number(i.invite_bonus ?? 0) > 0
  );
}

function pickRows<T>(resp: any, keys: string[]): T[] {
  if (Array.isArray(resp)) return resp as T[];
  if (!resp) return [];
  for (const k of keys) if (Array.isArray(resp[k])) return resp[k] as T[];
  return [];
}

function previewTiers(): PromoTier[] {
  return [
    { condition: 'Invite 1+ friends who deposit',  reward: '₱20 per signup + ₱50 per first deposit' },
    { condition: 'Invite 5+ friends who deposit',  reward: '+₱300 milestone bonus' },
    { condition: 'Invite 10+ friends who deposit', reward: '+₱800 milestone bonus', highlighted: true },
  ];
}

function baseShell(): PromoPageData {
  return {
    activityKey: 'invite',
    hero: {
      title: 'Invite Friends',
      rewardHeadline: 'Earn for every friend who joins & deposits',
      periodLabel: undefined,
      badge: 'Referral',
    },
    progress: { status: 'eligible' },
    cta: { label: 'Open Invite Hub', action: 'open' },
    tiers: previewTiers(),
    rules: [
      {
        q: 'How do I invite a friend?',
        a: 'Share your referral link from the Invite Hub. When your friend registers through that link and makes a qualifying deposit, the bonus is credited to your wallet automatically.',
      },
      {
        q: 'When are invite rewards paid out?',
        a: 'Signup bonuses credit on account creation; deposit bonuses credit on the friend\u2019s first deposit settlement. Milestone bonuses unlock once the cumulative first-depositor count crosses the tier threshold.',
      },
      {
        q: 'Where can I track my invitees?',
        a: 'Open the full Invite Hub (/invite) for the invitee list, commission breakdown, and per-level reports.',
      },
    ],
    records: [],
    footerLinks: [
      { label: 'Open Invite Hub', to: '/invite' },
      { label: 'Back to promotions', to: '/promo' },
    ],
  };
}

async function buildData(): Promise<PromoPageData> {
  const base = baseShell();
  const token =
    typeof window !== 'undefined' ? window.localStorage.getItem('afun_token') : null;

  // ── Un-authenticated ──────────────────────────────────────────────
  if (!token) {
    return {
      ...base,
      hero: { ...base.hero, periodLabel: 'Always on' },
      progress: {
        status: 'locked',
        lockReason: 'Sign in to see your personalised invite link and referral stats.',
      },
      footerLinks: [
        { label: 'Sign in', to: '/login' },
        { label: 'Back to promotions', to: '/promo' },
      ],
    };
  }

  const [infoR, linkR, rewardR] = await Promise.allSettled([
    api.get<any>('/activity/wap/invite/info'),
    api.get<any>('/activity/wap/invite/myLink'),
    api.get<any>('/activity/wap/invite/reward'),
  ]);

  const infoData: InviteInfoResp | null =
    infoR.status === 'fulfilled' ? ((infoR.value as any)?.data ?? infoR.value ?? null) : null;
  const linkData: InviteMyLinkResp | null =
    linkR.status === 'fulfilled' ? ((linkR.value as any)?.data ?? linkR.value ?? null) : null;
  const rewardData: InviteRewardResp | null =
    rewardR.status === 'fulfilled' ? ((rewardR.value as any)?.data ?? rewardR.value ?? null) : null;

  const link = pickLink(linkData);
  const stats = hasAnyStats(infoData);
  const realRewardRows = pickRows<InviteRewardRow>(rewardData, ['tiers', 'list']);

  // ── Honest "not set up for this tenant" lock state ────────────────
  // Triggered when the tenant has an account, no personal link has been
  // issued AND there is no activity history AND the reward catalogue is
  // empty. We don't want to fake a working invite page when the BE has
  // nothing to back it up.
  if (!link && !stats && realRewardRows.length === 0) {
    return {
      ...base,
      hero: { ...base.hero, periodLabel: 'Not configured for this site yet' },
      progress: {
        status: 'locked',
        lockReason:
          'This site has not enabled personal invite links yet. The tiers below are the default template — live values will appear once operations configures the Invite activity.',
      },
      cta: { label: 'Back to promotions', action: 'open' },
      // Keep the preview tiers but add a disclaimer rule so the user
      // knows these numbers are not promises.
      rules: [
        {
          q: 'Why can\u2019t I see my invite link?',
          a: 'The Invite activity is switched off for this site in the activity console. Contact support if you expected it to be live.',
        },
        ...base.rules!,
      ],
    };
  }

  // ── Real-data path ────────────────────────────────────────────────
  // Reward tiers (only if BE returned any).
  if (realRewardRows.length) {
    base.tiers = realRewardRows.map((r, i) => {
      const amountLabel = r.amountYuan != null ? fmtYuan(r.amountYuan) : fmtPhp(r.amount);
      return {
        condition: r.threshold
          ? `Invite ${r.threshold} qualifying friend${r.threshold > 1 ? 's' : ''}`
          : `Tier ${r.level ?? i + 1}`,
        reward: amountLabel,
        highlighted: !!r.claimed,
      };
    });
  }

  // Progress (status + progress label).
  //
  // Label mirrors the `/invite` stats row so the two surfaces agree:
  //   "Invited"  = recommend_count
  //   "Active"   = valid_recommend_count  ← not first_deposit_count!
  //   "Earned"   = invite_bonus (cents)
  //
  // The earlier revision used `completed_first_deposit_count` for
  // "active", which produced 1/2/3 instead of the 2/2/3 the /invite
  // hub renders. Keep them in sync by reading the same key and by
  // forcing 2-decimal money (₱50.00, not ₱50) so the merchant copy
  // doesn't flicker between formats as rewards accumulate.
  if (stats) {
    const invitees = Number(infoData?.recommend_count ?? 0);
    const active = Number(infoData?.valid_recommend_count ?? 0);
    const firstDeps = Number(infoData?.completed_first_deposit_count ?? 0);
    const earnedCents = Number(infoData?.invite_bonus ?? 0);
    const earnedPhp = earnedCents / 100;
    const earnedLabel = earnedPhp.toLocaleString('en-PH', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    const tail = earnedCents > 0 ? ` — earned ₱${earnedLabel}` : '';
    base.progress = {
      status: active > 0 || firstDeps > 0 ? 'in_progress' : 'eligible',
      progressLabel: `You have invited ${invitees} friend${invitees === 1 ? '' : 's'}, ${active} active${tail}.`,
    };
  } else {
    base.progress = {
      status: 'eligible',
      progressLabel: link
        ? 'Share your link below to get your first referral.'
        : 'Ask support to enable personal invite links to start tracking referrals.',
    };
  }

  // Hero period label: prefer the personal link if we got one.
  base.hero.periodLabel = link
    ? `Your link: ${String(link).slice(0, 72)}`
    : 'Always on';

  return base;
}

export const inviteAdapter: PromoAdapter = {
  key: 'invite',
  displayName: 'Invite Friends',
  teaser: 'Earn every time a friend joins and deposits.',
  mock: false,

  fetcher: buildData,
  onAction: async (action) => {
    if (action === 'open') return { ok: true, redirectTo: '/invite' };
    return { ok: false, message: 'Action not wired.' };
  },
};
