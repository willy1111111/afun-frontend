/**
 * V11 P2 Step 6 · globalThis-backed TTL cache for idempotent GETs.
 *
 * Works around the observation during verification that
 * `/activity/wap/list` is fetched by three places at once on a cold
 * navigation (Promo grid + first-deposit adapter + cashback adapter),
 * each one paying the ~700ms CloudFlare-to-origin round-trip. Caching
 * per URL inside a shared map eliminates the duplicate fetches without
 * introducing a full client-state library.
 *
 * Why globalThis (and not module-level `const store = new Map()`):
 *   During the first instrumented verification (MR !19 trace build), the
 *   user captured three `MISS (first)` logs for the same key across
 *   `/promo/first-deposit → /promo → /promo/cashback`, each followed by
 *   a `SET`. For that pattern to be possible the `Map` instance looked
 *   up in each call MUST be different from the one `SET` wrote to — i.e.
 *   the cache module was evaluated more than once inside the SPA. That
 *   can happen when import graphs end up producing duplicate evaluations
 *   (chunk-id-case-sensitivity quirks, eager preloads racing dynamic
 *   imports, HMR in dev, etc.). Instead of chasing every cause, we pin
 *   the backing Maps to `globalThis` so there is one canonical pair per
 *   page no matter how many times this file is evaluated.
 *
 * Scope
 *   - Only safe for side-effect-free GETs. POST/mutation calls must
 *     not use this module (they invalidate or bypass it).
 *   - TTL defaults to 60 s. Short-lived; a page reload forces a new
 *     fetch because the entire module graph re-evaluates — and because
 *     the global state lives on `window`, a real browser refresh drops
 *     it too, which is the correct behaviour.
 *   - Pending promises are deduplicated: concurrent callers share a
 *     single in-flight request.
 *   - Rejections are not cached; a failure can be retried immediately.
 *
 * Usage
 *   import api from '@/apis/services';
 *   import { cachedGet } from '@/apis/cache';
 *
 *   cachedGet('/activity/wap/list', () => api.get('/activity/wap/list'));
 */

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const DEFAULT_TTL_MS = 60 * 1000;

// ── Global singleton backing ─────────────────────────────────────────
//
// Every evaluation of this module reaches for the SAME two Maps on
// `globalThis`. The first evaluation creates them; subsequent
// evaluations reuse them. Any instance of this module — even if two
// modules exist due to bundling quirks — will read and write the same
// underlying state.
//
// A module-instance id is also recorded. Every trace log includes it,
// so if two instances ever do coexist we can prove it from the logs
// (different ids would appear interleaved).

interface CacheGlobals {
  store: Map<string, CacheEntry<unknown>>;
  pending: Map<string, Promise<unknown>>;
  /** How many times `cache.ts` has been evaluated against this globalThis. */
  evaluations: number;
}

const GLOBAL_KEY = '__afun_cache_globals__';

function getGlobalState(): CacheGlobals {
  const g = globalThis as unknown as Record<string, unknown>;
  let existing = g[GLOBAL_KEY] as CacheGlobals | undefined;
  if (!existing) {
    existing = {
      store: new Map<string, CacheEntry<unknown>>(),
      pending: new Map<string, Promise<unknown>>(),
      evaluations: 0,
    };
    g[GLOBAL_KEY] = existing;
  }
  existing.evaluations += 1;
  return existing;
}

const globals = getGlobalState();

/** Random per-module-evaluation id. Shown in every trace log. */
const MODULE_INSTANCE_ID = Math.random().toString(36).slice(2, 8);

// Expose on window in the browser so support runs can
// `window.__afun_cache_store` / `window.__afun_cache_instances`
// from DevTools without needing a trace-enabled build.
if (typeof window !== 'undefined') {
  const w = window as unknown as Record<string, unknown>;
  w.__afun_cache_store = globals.store;
  w.__afun_cache_pending = globals.pending;
  w.__afun_cache_evaluations = globals.evaluations;
  // Append the current module's instance id to the list so callers can
  // detect duplicate evaluations from the console.
  const ids = (w.__afun_cache_instance_ids as string[] | undefined) ?? [];
  ids.push(MODULE_INSTANCE_ID);
  w.__afun_cache_instance_ids = ids;
}

/**
 * Temporary debug toggle — when `__afun_cache_trace = true` in the
 * browser console, cachedGet logs every hit/miss/set so verification
 * runs can prove dedup behaviour. Off by default; set and clear at
 * will from DevTools: `window.__afun_cache_trace = true`.
 */
function shouldTrace(): boolean {
  if (typeof window === 'undefined') return false;
  return (window as unknown as { __afun_cache_trace?: boolean }).__afun_cache_trace === true;
}

/** Tagged prefix so multi-instance interleaving is visible in logs. */
function tag(): string {
  return `[afun-cache#${MODULE_INSTANCE_ID}]`;
}

/**
 * Read from cache or delegate to `fetcher()`. `fetcher` is only called
 * when the key is missing or its TTL has elapsed.
 */
export async function cachedGet<T>(
  key: string,
  fetcher: () => Promise<T>,
  ttlMs: number = DEFAULT_TTL_MS,
): Promise<T> {
  const { store, pending } = globals;
  const now = Date.now();
  const hit = store.get(key) as CacheEntry<T> | undefined;
  if (hit && hit.expiresAt > now) {
    if (shouldTrace()) {
      // eslint-disable-next-line no-console
      console.log(
        `${tag()} HIT ${key} (${Math.max(0, Math.round((hit.expiresAt - now) / 1000))}s ttl left, store size ${store.size})`,
      );
    }
    return hit.value;
  }

  const inflight = pending.get(key) as Promise<T> | undefined;
  if (inflight) {
    if (shouldTrace()) {
      // eslint-disable-next-line no-console
      console.log(`${tag()} JOIN inflight ${key}`);
    }
    return inflight;
  }

  if (shouldTrace()) {
    // eslint-disable-next-line no-console
    console.log(
      `${tag()} MISS ${key} ${hit ? '(expired)' : '(first)'} — fetching… (store size ${store.size})`,
    );
  }

  const p = (async () => {
    try {
      const value = await fetcher();
      store.set(key, { value, expiresAt: Date.now() + ttlMs });
      if (shouldTrace()) {
        // eslint-disable-next-line no-console
        console.log(`${tag()} SET ${key} (TTL ${ttlMs / 1000}s, store size now ${store.size})`);
      }
      return value;
    } finally {
      pending.delete(key);
    }
  })();

  pending.set(key, p);
  return p;
}

/** Drop one key from the cache — use after a write that invalidates it. */
export function invalidate(key: string): void {
  const { store, pending } = globals;
  store.delete(key);
  pending.delete(key);
}

/** Wipe everything — used by signout or "refresh all" affordances. */
export function clearAllCache(): void {
  const { store, pending } = globals;
  store.clear();
  pending.clear();
}
