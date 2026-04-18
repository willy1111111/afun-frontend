/**
 * V11 P2 Step 1 · `invite` adapter — real BE.
 *
 * BE (all auth-gated with `Authorization: Bearer <afun_token>`)
 *   GET /activity/wap/invite/info       → agent level, totals, commissions
 *   GET /activity/wap/invite/myLink     → referral link + short code
 *   GET /activity/wap/invite/reward     → reward tiers + claim state
 *   GET /activity/wap/invite/report/sum → invitee count, first-depositors, commissions
 *
 * Step 1 is the lightweight `/promo/invite` landing. The rich standalone
 * `/invite` page (invitee list, detail drill-downs) stays reachable at
 * its original URL for operators and power users. Step 2 will decide
 * which of member/invite vs activity/invite is the canonical source;
 * for Step 1 we just call the activity side and fall back gracefully.
 */

import type { PromoAdapter, PromoPageData, PromoTier } from '../../../components/promo';
import api from '../../../apis/services';

interface InviteInfoResp {
  agentLevel?: number;
  inviterTotal?: number;
  firstDepositTotal?: number;
  totalCommissionYuan?: number;
  rate?: number;
  nextLevelMinInvitees?: number;
  nextLevelMinFirstDeposits?: number;
}

interface InviteMyLinkResp {
  link?: string;
  shareCode?: string;
  shareUrl?: string;
  qrUrl?: string;
}

interface InviteRewardRow {
  level?: number;
  /** Minimum first-depositors required. */
  threshold?: number;
  /** Bonus in cents (or yuan, see `unit` below). */
  amount?: number;
  amountYuan?: number;
  claimed?: boolean;
}

interface InviteRewardResp {
  tiers?: InviteRewardRow[];
  list?: InviteRewardRow[];
}

function fmtPhp(cents: number | null | undefined, fallback = '₱—'): string {
  if (cents == null || !Number.isFinite(Number(cents))) return fallback;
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

function defaultData(): PromoPageData {
  return {
    activityKey: 'invite',
    hero: {
      title: 'Invite Friends',
      rewardHeadline: 'Earn for every friend who joins & deposits',
      periodLabel: 'Always on',
      badge: 'Referral',
    },
    progress: {
      status: 'eligible',
      progressLabel: 'Sign in to see your personalised invite link and stats',
    },
    cta: {
      label: 'Go to invite hub',
      action: 'open',
    },
    tiers: [
      { condition: 'Invite 1+ friends who deposit',  reward: '₱20 per signup + ₱50 per first deposit' },
      { condition: 'Invite 5+ friends who deposit',  reward: '+₱300 milestone bonus' },
      { condition: 'Invite 10+ friends who deposit', reward: '+₱800 milestone bonus', highlighted: true },
    ],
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

function pickRows<T>(resp: any, keys: string[]): T[] {
  if (Array.isArray(resp)) return resp as T[];
  if (!resp) return [];
  for (const k of keys) if (Array.isArray(resp[k])) return resp[k] as T[];
  return [];
}

async function buildData(): Promise<PromoPageData> {
  const base = defaultData();
  const token =
    typeof window !== 'undefined' ? window.localStorage.getItem('afun_token') : null;
  if (!token) {
    return {
      ...base,
      progress: {
        ...base.progress,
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
    api.get<{ data?: InviteInfoResp } | InviteInfoResp>('/activity/wap/invite/info'),
    api.get<{ data?: InviteMyLinkResp } | InviteMyLinkResp>('/activity/wap/invite/myLink'),
    api.get<{ data?: InviteRewardResp } | InviteRewardResp>('/activity/wap/invite/reward'),
  ]);

  // Reward tiers (if BE returns any) override the mock tier list.
  if (rewardR.status === 'fulfilled') {
    const raw: any = (rewardR.value as any)?.data ?? rewardR.value;
    const rows = pickRows<InviteRewardRow>(raw, ['tiers', 'list']);
    if (rows.length) {
      const tiers: PromoTier[] = rows.map((r, i) => {
        const amountLabel = r.amountYuan != null
          ? fmtYuan(r.amountYuan)
          : fmtPhp(r.amount);
        return {
          condition: r.threshold
            ? `Invite ${r.threshold} qualifying friend${r.threshold > 1 ? 's' : ''}`
            : `Tier ${r.level ?? i + 1}`,
          reward: amountLabel,
          highlighted: !!r.claimed,
        };
      });
      base.tiers = tiers;
    }
  }

  // Progress label / status — derived from info resp if present.
  if (infoR.status === 'fulfilled') {
    const raw: any = (infoR.value as any)?.data ?? infoR.value;
    if (raw && typeof raw === 'object') {
      const level = Number(raw.agentLevel ?? 0);
      const invitees = Number(raw.inviterTotal ?? 0);
      const firstDeps = Number(raw.firstDepositTotal ?? 0);
      base.progress = {
        status: firstDeps > 0 ? 'in_progress' : 'eligible',
        progressLabel:
          invitees > 0
            ? `You have invited ${invitees} friend${invitees > 1 ? 's' : ''}, ${firstDeps} deposited — agent level ${level || 1}.`
            : 'Share your link to get your first referral.',
      };
    }
  }

  // Surface the personal link in the Hero period label + hint in CTA.
  if (linkR.status === 'fulfilled') {
    const raw: any = (linkR.value as any)?.data ?? linkR.value;
    const link = raw?.shareUrl ?? raw?.link ?? raw?.shareCode;
    if (link) {
      base.hero.periodLabel = `Your link: ${String(link).slice(0, 64)}`;
    }
  }

  // Default CTA label jumps to the full Invite Hub. Don't try to do the
  // whole "share modal" flow on the skeleton page — the existing /invite
  // page already has that.
  base.cta = { label: 'Open Invite Hub', action: 'open' };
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
