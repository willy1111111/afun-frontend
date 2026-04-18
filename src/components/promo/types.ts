/**
 * V11 P0-4 · H5 unified activity skeleton · shared types.
 *
 * These types define the contract between the skeleton (dumb presentational
 * components in `src/components/promo/`) and the activity adapters
 * (`src/pages/Promo/adapters/*`). The adapter's job is to call BE and
 * reshape the response into a `PromoPageData`; the skeleton's job is to
 * render that shape. No component reads business data directly from BE.
 *
 * The schema mirrors P0-5 (merchant portal) six-Tab structure so the
 * "what the operator configures" maps 1:1 to "what the user sees":
 *
 *   Operator Tab       ⇄   PromoPageData field
 *   ──────────────────     ──────────────────────────────────
 *   Basic              ⇄   hero.title / hero.periodLabel
 *   Eligibility        ⇄   progress.status / progress.lockReason
 *   Rewards            ⇄   hero.rewardHeadline / tiers[]
 *   Page & Copy        ⇄   hero.heroImage / rules[] / footerLinks[]
 *   SMS                ⇄   (out of band — handled by BE orchestrator)
 *   Records & Effect   ⇄   records[]
 *
 * See docs/v11-p0-4-h5-activity-page-skeleton.md §5 for the full rationale
 * and docs/v11-p0-5-merchant-portal-activity-ia.md §11 for the operator-
 * side field mapping.
 */

/** Five-state activity status, aligned with P0-4 §3.3 and P0-5 §5 Tab 2. */
export type PromoStatus =
  | 'eligible'      // qualified to join / deposit / play to unlock
  | 'in_progress'   // counted towards reward, not yet claimable
  | 'claimable'     // reward ready to collect
  | 'claimed'       // already collected this cycle
  | 'locked';       // not eligible (shows lockReason)

/** CTA action verbs — closed set; skeleton picks the style per action. */
export type PromoAction =
  | 'claim'
  | 'deposit'
  | 'play'
  | 'open'
  | 'join'
  | 'spin';

export type PromoRecordTone = 'success' | 'pending' | 'failed';

/** Section A — Hero. */
export interface PromoHero {
  /** Activity title shown at the top of the page. Required. */
  title: string;
  /** Optional hero illustration URL. Skeleton falls back to a gradient. */
  heroImage?: string;
  /**
   * One-line reward headline, e.g. "Up to ₱500" or "5% weekly cashback".
   * Required — this is the user's "what can I get" answer.
   */
  rewardHeadline: string;
  /** Optional period label, e.g. "Limited to first deposit" / "Ends Apr 20". */
  periodLabel?: string;
  /** Optional category / badge label, e.g. "New Player Offer". */
  badge?: string;
}

/** Section B — Progress. */
export interface PromoProgress {
  status: PromoStatus;
  /** 0-100. If omitted, progress bar is hidden. */
  progress?: number;
  /** Text label next to the bar, e.g. "₱250 / ₱1000 to next tier". */
  progressLabel?: string;
  /** When status=locked, why. */
  lockReason?: string;
}

/** Section C — Primary CTA. */
export interface PromoCta {
  /** Button label the user sees, e.g. "Claim now". */
  label: string;
  /** Closed-set action verb — routed by the adapter's onAction(). */
  action: PromoAction;
  /** Free-form payload the adapter needs back on click (IDs, tier, etc.). */
  actionPayload?: unknown;
  /** If true, button is visibly disabled and click is a no-op. */
  disabled?: boolean;
  /** Optional unix-ms countdown target; if in the future, shows hh:mm:ss. */
  countdownTo?: number;
}

/** Section D — Tier table row. */
export interface PromoTier {
  /** Condition text, e.g. "Deposit ₱100–₱299". */
  condition: string;
  /** Reward text, e.g. "50% bonus". */
  reward: string;
  /** If true, row is visually highlighted (usually "your current tier"). */
  highlighted?: boolean;
}

/** Section D — Rule / FAQ row. */
export interface PromoRule {
  q: string;
  a: string;
}

/** Section E — Records row. */
export interface PromoRecord {
  id: string;
  timeLabel: string;
  amountLabel: string;
  statusLabel: string;
  statusTone: PromoRecordTone;
}

/** Section F — Footer continuation link. */
export interface PromoFooterLink {
  label: string;
  to: string;
}

/** Full page payload the adapter feeds into the skeleton. */
export interface PromoPageData {
  activityKey: string;
  hero: PromoHero;
  progress: PromoProgress;
  cta: PromoCta;
  tiers?: PromoTier[];
  rules?: PromoRule[];
  records?: PromoRecord[];
  footerLinks?: PromoFooterLink[];
}

/** Adapter contract — one per activityKey that uses the skeleton. */
export interface PromoAdapter {
  /** Must match one of the entries in ACTIVITY_KEYS. */
  key: string;
  /** Human-legible display name (fallback when BE list lacks one). */
  displayName: string;
  /** One-line teaser shown on the `/promo` grid card. */
  teaser: string;
  /** Whether this adapter currently returns mock data (shown as a pill). */
  mock?: boolean;
  /** Fetch + reshape BE response into PromoPageData. */
  fetcher: () => Promise<PromoPageData>;
  /** Handle a CTA action. Return `{ok,message?}`; page refetches on ok. */
  onAction: (
    action: PromoAction,
    payload?: unknown,
  ) => Promise<{ ok: boolean; message?: string; redirectTo?: string }>;
}
