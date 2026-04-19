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
import { cachedGet, invalidate } from '../../../apis/cache';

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
    // Shared across adapters — the cache hop saves the ~700ms CF-to-origin
    // round-trip when Promo grid / first-deposit / cashback all sit on the
    // same page transition.
    cachedGet('/activity/wap/list', () =>
      api.get<WapListItem[] | { list?: WapListItem[] }>('/activity/wap/list'),
    ),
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
        const rawMessage = (resp as any)?.message;
        // Invalidate the rebate-config + list caches so the next page fetch
        // reads fresh data (user's accrual may have changed).
        invalidate('/activity/wap/list');

        if (typeof code === 'number' && code !== 0 && code !== 200) {
          // BE sometimes surfaces Chinese text like "无可领取的返水". The rest
          // of the H5 is English, so translate the common cases and fall
          // back to a neutral English sentence for anything CJK-ish.
          const translated = translateClaimError(rawMessage, code);
          return { ok: false, message: translated };
        }
        return {
          ok: true,
          message: rawMessage && !hasCjk(rawMessage) ? rawMessage : 'Cashback claimed.',
        };
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : 'Claim failed.';
        return { ok: false, message: hasCjk(msg) ? 'Claim failed. Please try again.' : msg };
      }
    }
    if (action === 'play') return { ok: true, redirectTo: '/casino' };
    if (action === 'open') return { ok: true, redirectTo: '/promo' };
    return { ok: false, message: 'Action not wired in this release.' };
  },
};

function hasCjk(s: unknown): boolean {
  return typeof s === 'string' && /[\u4e00-\u9fff]/.test(s);
}

/**
 * The BE rebate service surfaces a handful of Chinese error strings.
 * Map the known ones to product-approved English; anything else that
 * still contains CJK falls back to a neutral English sentence so we
 * never paint Chinese copy on an English H5.
 */
function translateClaimError(raw: unknown, code?: number): string {
  const s = typeof raw === 'string' ? raw : '';
  if (!s) return code ? `Claim failed (code=${code}).` : 'Claim failed. Please try again.';

  const knownMap: Array<[RegExp, string]> = [
    [/无可领取/,            'No cashback available to claim right now.'],
    [/已领取|重复领取/,     'You have already claimed this cashback window.'],
    [/未到结算|尚未结算/,   'Cashback settlement has not run yet. Please check back later.'],
    [/流水|投注不足/,       'Minimum qualifying bet not met this window.'],
    [/活动未开启|未配置/,   'Cashback is not enabled for this site yet.'],
    [/已过期|过期/,         'This cashback has expired and is no longer claimable.'],
  ];
  for (const [re, en] of knownMap) if (re.test(s)) return en;
  if (hasCjk(s)) return code ? `Claim failed (code=${code}).` : 'Claim failed. Please try again.';
  return s;
}
