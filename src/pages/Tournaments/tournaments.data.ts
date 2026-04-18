/**
 * Shared types + formatters for the Tournaments feature.
 *
 * Kept out of the component files so both `/tournaments` (list) and
 * `/tournaments/:id` (leaderboard) can import the same DTOs without pulling
 * either page's React tree.
 */

export interface TournamentSummary {
  id: number;
  name: string;
  subtitle?: string | null;
  logo?: string | null;
  startAt: number;
  endAt: number;
  prizePoolCents: number;
  metric: string;
  vendorFilter?: string | null;
  typeFilter?: string | null;
  status: number;
  payoutRatios?: number[] | null;
}

export interface LeaderboardEntry {
  rank: number;
  customerId: number;
  account?: string | null;
  scoreCents: number;
  prizeCents?: number | null;
}

export interface TournamentDetail extends TournamentSummary {
  leaderboard: LeaderboardEntry[];
  entriesCount: number;
}

export interface MyRank {
  optedIn: boolean;
  rank?: number | null;
  scoreCents: number;
  prizeCents?: number | null;
}

/**
 * Back-end payload keys are snake_case; flatten + camelize at the boundary.
 * We keep the shape loose (`any`) because the hook returns `null` on failure.
 */
export function mapSummary(raw: any): TournamentSummary {
  return {
    id: Number(raw?.id ?? 0),
    name: String(raw?.name ?? ''),
    subtitle: raw?.subtitle ?? null,
    logo: raw?.logo ?? null,
    startAt: Number(raw?.start_at ?? raw?.startAt ?? 0),
    endAt: Number(raw?.end_at ?? raw?.endAt ?? 0),
    prizePoolCents: Number(raw?.prize_pool_cents ?? raw?.prizePoolCents ?? 0),
    metric: String(raw?.metric ?? ''),
    vendorFilter: raw?.vendor_filter ?? raw?.vendorFilter ?? null,
    typeFilter: raw?.type_filter ?? raw?.typeFilter ?? null,
    status: Number(raw?.status ?? 0),
    payoutRatios: Array.isArray(raw?.payout_ratios)
      ? raw.payout_ratios.map(Number)
      : Array.isArray(raw?.payoutRatios)
      ? raw.payoutRatios.map(Number)
      : null,
  };
}

export function mapDetail(raw: any): TournamentDetail {
  const base = mapSummary(raw);
  const board = Array.isArray(raw?.leaderboard) ? raw.leaderboard : [];
  return {
    ...base,
    leaderboard: board.map((e: any) => ({
      rank: Number(e?.rank ?? 0),
      customerId: Number(e?.customer_id ?? e?.customerId ?? 0),
      account: e?.account ?? null,
      scoreCents: Number(e?.score_cents ?? e?.scoreCents ?? 0),
      prizeCents:
        e?.prize_cents !== undefined
          ? e.prize_cents === null
            ? null
            : Number(e.prize_cents)
          : e?.prizeCents ?? null,
    })),
    entriesCount: Number(raw?.entries_count ?? raw?.entriesCount ?? 0),
  };
}

export function mapMyRank(raw: any): MyRank {
  return {
    optedIn: Boolean(raw?.opted_in ?? raw?.optedIn ?? false),
    rank: raw?.rank ?? null,
    scoreCents: Number(raw?.score_cents ?? raw?.scoreCents ?? 0),
    prizeCents:
      raw?.prize_cents !== undefined
        ? raw.prize_cents === null
          ? null
          : Number(raw.prize_cents)
        : raw?.prizeCents ?? null,
  };
}

// ---------------------------------------------------------------------------
// Formatters
// ---------------------------------------------------------------------------

const PHP_FMT = new Intl.NumberFormat('en-PH', { minimumFractionDigits: 0 });

/** Render cents → "₱1,234" (no decimals — gaming brands round to peso). */
export function formatPesos(cents: number): string {
  const pesos = Math.round(cents / 100);
  return `₱${PHP_FMT.format(pesos)}`;
}

/**
 * Mask an account for public leaderboard display. BE returns already-masked
 * strings for seed rows (e.g. "pp***56") but real customers may submit full
 * usernames; we re-mask defensively to avoid leaking PII.
 */
export function maskAccount(account: string | null | undefined): string {
  if (!account) return '—';
  if (account.includes('***')) return account;
  if (account.length <= 4) return `${account[0] ?? '?'}***`;
  return `${account.slice(0, 2)}***${account.slice(-2)}`;
}

/** Whether the tournament is currently within its active window. */
export function isActive(t: TournamentSummary, now = Date.now()): boolean {
  return t.status === 1 && t.startAt <= now && t.endAt > now;
}

/** Whether the tournament hasn't started yet. */
export function isUpcoming(t: TournamentSummary, now = Date.now()): boolean {
  return t.startAt > now;
}
