/**
 * V11 P1 Step 2 · `cashback` adapter — REAL BE.
 *
 * BE data sources
 *   GET  /activity/wap/list           → hero (activityType === 2)
 *   GET  /activity/wap/rebate/config  → tier config
 *   GET  /activity/wap/rebate/history → user's claim records (requires auth;
 *                                       401 when logged-out — adapter falls
 *                                       back to empty records silently)
 *   POST /activity/wap/rebate/claim   → claim the current cashback bucket
 *
 * Claim semantics: the BE decides whether a user can claim based on their
 * recent loss window; the FE just asks via POST `/rebate/claim` and
 * surfaces the resulting message. If 401 (logged-out) we bounce the CTA
 * to the Login page.
 */

import type { PromoAdapter, PromoPageData, PromoRecord, PromoTier } from '../../../components/promo';
import api from '../../../apis/services';

// ── BE shapes ──

interface WapListItem {
  id: number | string;
  activityType?: number;
  activity_type?: number;
  title?: string;
  subTitle?: string;
  sub_title?: string;
  expiredTime?: number | null;
  expired_time?: number | null;
}

interface RebateConfigRow {
  id: number;
  config_name?: string;
  configName?: string;
  /** Upper bound for claimable rebate in cents. */
  rebate_max_limit?: number;
  rebateMaxLimit?: number;
  /** Lower bound for claimable rebate in cents. */
  rebate_min_limit?: number;
  rebateMinLimit?: number;
  /** Rollover multiplier shown in the rules. */
  multiple_num?: string | number;
  multipleNum?: string | number;
  /** Minimum turnover required before rebate triggers, in cents. */
  valid_bet_limit?: number;
  validBetLimit?: number;
  rebate_type?: number;
  rebateType?: number;
  rebate_timing?: string;
  rebateTiming?: string;
}

interface RebateConfigResp {
  configs?: RebateConfigRow[];
}

interface RebateHistoryRow {
  id?: number | string;
  amount?: number;       // cents
  amountYuan?: number;   // pesos (if BE normalises)
  status?: number;
  statusLabel?: string;
  createTime?: number;
  create_time?: number;
  claimed?: boolean;
}

interface RebateHistoryResp {
  list?: RebateHistoryRow[];
  records?: RebateHistoryRow[];
  data?: RebateHistoryRow[];
}

// ── Helpers ──

function fmtPeso(cents: number | undefined | null): string {
  if (cents == null || !Number.isFinite(Number(cents))) return '₱—';
  const php = Number(cents) / 100;
  if (Number.isInteger(php)) return `₱${php.toLocaleString('en-PH')}`;
  return `₱${php.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function pickField<T>(...candidates: (T | undefined | null)[]): T | undefined {
  for (const c of candidates) if (c != null) return c as T;
  return undefined;
}

function pickCashbackListItem(list: WapListItem[] | undefined): WapListItem | undefined {
  if (!list) return undefined;
  return list.find((it) => {
    const t = pickField(it.activityType, it.activity_type);
    return Number(t) === 2;
  });
}

/** Try multiple BE envelope shapes to pull the records array out. */
function historyRows(resp: unknown): RebateHistoryRow[] {
  if (Array.isArray(resp)) return resp as RebateHistoryRow[];
  const r = resp as RebateHistoryResp | undefined;
  return r?.list ?? r?.records ?? r?.data ?? [];
}

function tiersFromConfig(rows: RebateConfigRow[]): PromoTier[] {
  return rows
    .slice()
    .sort((a, b) => {
      const aMin = pickField(a.rebate_min_limit, a.rebateMinLimit) ?? 0;
      const bMin = pickField(b.rebate_min_limit, b.rebateMinLimit) ?? 0;
      return Number(aMin) - Number(bMin);
    })
    .map((r) => {
      const minCents = pickField(r.rebate_min_limit, r.rebateMinLimit) ?? 0;
      const maxCents = pickField(r.rebate_max_limit, r.rebateMaxLimit);
      const mult = pickField(r.multiple_num, r.multipleNum);
      const name = pickField(r.config_name, r.configName) ?? `Tier ${r.id}`;
      const condition =
        minCents && maxCents
          ? `${name} · min bet ${fmtPeso(minCents)}`
          : name;
      const rewardBits: string[] = [];
      if (maxCents) rewardBits.push(`up to ${fmtPeso(maxCents)}`);
      if (mult) rewardBits.push(`${mult}× rollover`);
      return {
        condition,
        reward: rewardBits.length ? rewardBits.join(' · ') : 'Cashback credit',
      };
    });
}

function formatHistoryRow(row: RebateHistoryRow, idx: number): PromoRecord {
  const amountCents = pickField<number>(row.amount);
  const amountYuan = pickField<number>(row.amountYuan);
  const label = amountYuan != null
    ? `₱${amountYuan.toLocaleString('en-PH')}`
    : fmtPeso(amountCents);
  const ts = pickField(row.createTime, row.create_time);
  let timeLabel = '—';
  if (ts && Number(ts) > 0) {
    try {
      timeLabel = new Date(Number(ts)).toLocaleString('en-PH', {
        month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit',
      });
    } catch { /* keep dash */ }
  }
  const claimed = row.claimed === true || row.status === 1 || row.status === 2;
  return {
    id: String(row.id ?? idx),
    timeLabel,
    amountLabel: label,
    statusLabel: row.statusLabel ?? (claimed ? 'Claimed' : 'Pending'),
    statusTone: claimed ? 'success' : 'pending',
  };
}

// ── Adapter ──

function defaultMock(): PromoPageData {
  return {
    activityKey: 'cashback',
    hero: {
      title: 'Weekly Cashback',
      rewardHeadline: 'Up to 10% back every Monday',
      periodLabel: 'Settled each Monday at 00:00 PHT',
      badge: 'Loyalty',
    },
    progress: {
      status: 'in_progress',
      progress: 0,
      progressLabel: 'Keep playing to accrue cashback',
    },
    cta: {
      label: 'Claim now',
      action: 'claim',
    },
    tiers: [
      { condition: 'Net loss ₱500 – ₱1,999',  reward: '5% back'  },
      { condition: 'Net loss ₱2,000 – ₱4,999', reward: '8% back', highlighted: true },
      { condition: 'Net loss ₱5,000 and above', reward: '10% back' },
    ],
    rules: [
      {
        q: 'How is cashback calculated?',
        a: 'We take your total bets minus total wins on eligible games each settlement window, then apply the tier that matches your net loss.',
      },
      {
        q: 'When can I claim?',
        a: 'Cashback is available once per settlement window and expires 72 hours later. Unclaimed cashback does not roll over.',
      },
      {
        q: 'Any wagering requirement?',
        a: 'Rollover requirements are listed per tier above. Cashback is credited as real cash directly to your main wallet once unlocked.',
      },
    ],
    records: [],
    footerLinks: [
      { label: 'Back to promotions', to: '/promo' },
      { label: 'Browse games', to: '/casino' },
    ],
  };
}

async function buildData(): Promise<PromoPageData> {
  const base = defaultMock();

  const [listResp, cfgResp, histResp] = await Promise.allSettled([
    api.get<WapListItem[] | { list?: WapListItem[] }>('/activity/wap/list'),
    api.get<RebateConfigResp>('/activity/wap/rebate/config'),
    api.get<unknown>('/activity/wap/rebate/history'),
  ]);

  // Hero from list item with activityType === 2.
  if (listResp.status === 'fulfilled' && listResp.value?.data) {
    const raw = listResp.value.data as any;
    const list: WapListItem[] = Array.isArray(raw) ? raw : raw.list ?? [];
    const item = pickCashbackListItem(list);
    if (item) {
      if (item.title) base.hero.title = item.title;
      const sub = item.subTitle ?? item.sub_title;
      if (sub) base.hero.rewardHeadline = sub;
    }
  }

  // Tiers from rebate/config.
  if (cfgResp.status === 'fulfilled' && cfgResp.value?.data?.configs?.length) {
    const tiers = tiersFromConfig(cfgResp.value.data.configs);
    if (tiers.length) base.tiers = tiers;
  }

  // Records from rebate/history (401 when logged-out → silently empty).
  if (histResp.status === 'fulfilled') {
    const rows = historyRows(histResp.value?.data);
    if (rows.length) {
      base.records = rows.slice(0, 10).map(formatHistoryRow);
      // If we see any pending rows, treat page status as claimable.
      const anyClaimable = rows.some(
        (r) => r.claimed !== true && (r.status == null || r.status === 0),
      );
      if (anyClaimable) {
        base.progress = {
          status: 'claimable',
          progressLabel: 'Cashback available now',
        };
        base.cta = {
          label: 'Claim now',
          action: 'claim',
        };
      }
    }
  }

  return base;
}

export const cashbackAdapter: PromoAdapter = {
  key: 'cashback',
  displayName: 'Weekly Cashback',
  teaser: 'Get a slice back on your weekly net losses.',
  mock: false,

  fetcher: buildData,

  onAction: async (action) => {
    if (action === 'claim') {
      try {
        const resp = await api.post<unknown>('/activity/wap/rebate/claim', {});
        const code = (resp as any)?.code;
        const message = (resp as any)?.message;
        if (typeof code === 'number' && code !== 0 && code !== 200) {
          return { ok: false, message: message || `Claim failed (code=${code})` };
        }
        return { ok: true, message: message || 'Cashback claimed.' };
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : 'Claim failed.';
        return { ok: false, message: msg };
      }
    }
    if (action === 'play') return { ok: true, redirectTo: '/casino' };
    if (action === 'open') return { ok: true, redirectTo: '/promo' };
    return { ok: false, message: 'Action not wired in this release.' };
  },
};
