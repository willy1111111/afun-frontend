/**
 * V11 P2 Step 6 · module-level TTL cache for idempotent GETs.
 *
 * Works around the observation during verification that
 * `/activity/wap/list` is fetched by three places at once on a cold
 * navigation (Promo grid + first-deposit adapter + cashback adapter),
 * each one paying the ~700ms CloudFlare-to-origin round-trip. Caching
 * per URL inside a shared map eliminates the duplicate fetches without
 * introducing a full client-state library.
 *
 * Scope
 *   - Only safe for side-effect-free GETs. POST/mutation calls must
 *     not use this module (they invalidate or bypass it).
 *   - TTL defaults to 60 s. Short-lived; a page reload forces a new
 *     fetch because the entire module graph re-evaluates.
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

const store = new Map<string, CacheEntry<unknown>>();
const pending = new Map<string, Promise<unknown>>();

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

/**
 * Read from cache or delegate to `fetcher()`. `fetcher` is only called
 * when the key is missing or its TTL has elapsed.
 */
export async function cachedGet<T>(
  key: string,
  fetcher: () => Promise<T>,
  ttlMs: number = DEFAULT_TTL_MS,
): Promise<T> {
  const now = Date.now();
  const hit = store.get(key) as CacheEntry<T> | undefined;
  if (hit && hit.expiresAt > now) {
    if (shouldTrace()) {
      // eslint-disable-next-line no-console
      console.log(
        `[afun-cache] HIT ${key} (${Math.max(0, Math.round((hit.expiresAt - now) / 1000))}s ttl left)`,
      );
    }
    return hit.value;
  }

  const inflight = pending.get(key) as Promise<T> | undefined;
  if (inflight) {
    if (shouldTrace()) {
      // eslint-disable-next-line no-console
      console.log(`[afun-cache] JOIN inflight ${key}`);
    }
    return inflight;
  }

  if (shouldTrace()) {
    // eslint-disable-next-line no-console
    console.log(
      `[afun-cache] MISS ${key} ${hit ? '(expired)' : '(first)'} — fetching…`,
    );
  }

  const p = (async () => {
    try {
      const value = await fetcher();
      store.set(key, { value, expiresAt: Date.now() + ttlMs });
      if (shouldTrace()) {
        // eslint-disable-next-line no-console
        console.log(`[afun-cache] SET ${key} (TTL ${ttlMs / 1000}s)`);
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
  store.delete(key);
  pending.delete(key);
}

/** Wipe everything — used by signout or "refresh all" affordances. */
export function clearAllCache(): void {
  store.clear();
  pending.clear();
}
