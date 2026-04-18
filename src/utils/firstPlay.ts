/**
 * First-play PRD §12 — pending-play bookkeeping.
 *
 * The H5 shell can't observe bets placed inside the provider's iframe /
 * redirected game URL (no WebSocket stream from SaaS today). To synthesise
 * "your bet registered" feedback we snapshot the wallet + game identity
 * *right before* `/game/wap/launch` opens the third-party URL, then
 * re-check the wallet when the user returns to any H5 page. A non-zero
 * delta → user bet; zero delta with > 60s elapsed → user bailed without
 * betting. Either way a non-technical banner surfaces the outcome and
 * offers `View bet record` as the ack.
 *
 * Stored in sessionStorage on purpose:
 *   - Same tab the user left from (desktop window.open case),
 *   - Same session after a location.href round-trip (mobile case),
 *   - Automatically cleared when the browser tab closes, so stale records
 *     from a previous play session never leak into a new one.
 */

export interface PendingPlay {
  gameId: string;
  gameName: string;
  /** Wallet balance (PHP) right before the launch URL opened. */
  balanceBefore: number;
  /** `Date.now()` at launch. Used to expire records older than 30 min. */
  launchedAt: number;
}

const KEY = 'afun:pending_play';
/** Stop surfacing the feedback banner after this many ms — prevents a
 *  week-old leftover from triggering weird "Welcome back" copy. */
const MAX_AGE_MS = 30 * 60 * 1000;

/**
 * Called from GameDetail right before window.location.assign / window.open.
 * Idempotent: if a pending record already exists this replaces it (the
 * user kicked off a new launch, old one is moot).
 */
export function recordLaunch(data: Omit<PendingPlay, 'launchedAt'>): void {
  try {
    const payload: PendingPlay = { ...data, launchedAt: Date.now() };
    sessionStorage.setItem(KEY, JSON.stringify(payload));
  } catch {
    /* storage might be blocked (incognito on some browsers) — silently skip,
       the feedback banner simply won't appear and the funnel still works. */
  }
}

/**
 * Read without clearing — lets a banner component peek at the record,
 * decide whether it wants to render, then explicitly clear on dismiss.
 */
export function peekPending(): PendingPlay | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PendingPlay;
    if (!parsed || typeof parsed.launchedAt !== 'number') return null;
    if (Date.now() - parsed.launchedAt > MAX_AGE_MS) {
      sessionStorage.removeItem(KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

/** Explicit dismiss — called when the banner is closed or ack'd. */
export function clearPending(): void {
  try { sessionStorage.removeItem(KEY); } catch { /* noop */ }
}

/* -------------------------------------------------------------------------
 * First-play PRD §8.2.B — `Play a hot game` checklist step must flip to
 * DONE after the user's first real bet. We persist a boolean flag in
 * localStorage (survives across tabs, not tied to this session) the
 * first time a win/loss result is observed in FirstPlayFeedback. Home
 * reads it on mount so the checklist displays the final "all green" state.
 *
 * Stored separately from the pending-play record because the meaning is
 * different: pending_play is "a launch just happened, show a banner
 * once"; first_played is "this account has ever placed a bet, forever".
 * ----------------------------------------------------------------------- */

const FIRST_PLAYED_KEY = 'afun:first_played';

export function markFirstPlayDone(): void {
  try { localStorage.setItem(FIRST_PLAYED_KEY, '1'); } catch { /* noop */ }
}

export function hasPlayedBefore(): boolean {
  try { return localStorage.getItem(FIRST_PLAYED_KEY) === '1'; }
  catch { return false; }
}

/* -------------------------------------------------------------------------
 * Retention PRD §6 — activity-day tracking for retention variant select.
 *
 * Retention copy, hero CTA, and the welcome-back sheet all branch on how
 * recently the user last opened the app. We store the last visit as a
 * plain YYYY-MM-DD local-date string so the comparison is robust across
 * DST and doesn't require a Date roundtrip at read time.
 *
 * Variants consumed by Home / RetentionWelcomeSheet:
 *   - 'same-day'  — user came back within the same local date
 *   - 'next-day'  — exactly yesterday (PRD §6.2)
 *   - 'break'     — 2+ days gap (PRD §6.3, softer recall copy)
 *   - 'fresh'     — no last-active record yet (first play in progress)
 * ----------------------------------------------------------------------- */

const LAST_ACTIVE_KEY = 'afun:last_active_day';

export type RetentionVariant = 'same-day' | 'next-day' | 'break' | 'fresh';

/** YYYY-MM-DD in local time. Day-granularity is enough for retention. */
function todayIso(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Day delta between two YYYY-MM-DD strings. Positive = b is after a. */
function dayDiff(a: string, b: string): number {
  const da = new Date(`${a}T00:00:00`).getTime();
  const db = new Date(`${b}T00:00:00`).getTime();
  if (!isFinite(da) || !isFinite(db)) return 0;
  return Math.round((db - da) / (24 * 60 * 60 * 1000));
}

/**
 * Pure read — computes the retention variant from the stored last-active
 * without mutating it. Safe to call from `useState` lazy initializer,
 * `useEffect`, or multiple components in the same render tree; the
 * result is idempotent until `markVisitedToday()` runs.
 *
 * An earlier version of this helper wrote `today` into localStorage on
 * every call. Under React 18 StrictMode double-invoke the second call
 * would see `prev = today` and collapse to `'same-day'`, stealing the
 * retention variant from the first call. Splitting read from write
 * eliminates that race — Home now owns the single write via
 * `markVisitedToday()` inside a ref-guarded effect.
 */
export function readRetentionVariant(): RetentionVariant {
  try {
    const prev = localStorage.getItem(LAST_ACTIVE_KEY);
    if (!prev) return 'fresh';
    const today = todayIso();
    const diff = dayDiff(prev, today);
    if (diff <= 0) return 'same-day';
    if (diff === 1) return 'next-day';
    return 'break';
  } catch {
    return 'fresh';
  }
}

/**
 * Explicit write. Callers (Home on authenticated mount) invoke this
 * once to advance the retention clock to today. Idempotent: writing
 * the same date twice is a no-op. Keep separate from the read so the
 * variant stays observable across multiple component trees.
 */
export function markVisitedToday(): void {
  try { localStorage.setItem(LAST_ACTIVE_KEY, todayIso()); }
  catch { /* storage blocked — visit still counts locally this session */ }
}

/* -------------------------------------------------------------------------
 * Retention PRD §10 — welcome-back sheet "once per session" guard.
 * Written on first show, cleared by tab close. Stops the modal from
 * reappearing on every in-session navigation.
 * ----------------------------------------------------------------------- */

const WELCOME_SHOWN_KEY = 'afun:welcome_back_shown';

export function hasSeenWelcomeBack(): boolean {
  try { return sessionStorage.getItem(WELCOME_SHOWN_KEY) === '1'; }
  catch { return false; }
}

export function markWelcomeBackSeen(): void {
  try { sessionStorage.setItem(WELCOME_SHOWN_KEY, '1'); } catch { /* noop */ }
}
