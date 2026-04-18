import { useCallback, useEffect, useRef, useState } from 'react';
import api from '../apis/services';

/**
 * Minimal request hook — codebase has no React Query yet (confirmed by A7),
 * and the brief explicitly forbids adding one. Encapsulates the 3 concerns
 * every async boundary on Home needs:
 *
 *   1. `loading` / `error` / `data` state tracking.
 *   2. AbortController-style cancellation on unmount — we can't use a real
 *      AbortController because `apis/services.ts` wraps `fetch` and never
 *      forwards the signal; instead we gate state writes with a `cancelled`
 *      ref so late responses are silently dropped.
 *   3. A `retry()` callback surfaced up to the UI for inline error banners.
 */

export interface FetchState<T> {
  data: T | null;
  loading: boolean;
  error: Error | null;
}

export type HttpMethod = 'GET' | 'POST';

export interface UseFetchOptions<B = unknown> {
  method?: HttpMethod;
  body?: B;
  /** Set false to defer the request until `refetch` is called. */
  enabled?: boolean;
  /**
   * Any value change in the deps array retriggers the request. Use instead
   * of stuffing values into the URL. Defaults to `[]` = fetch once.
   */
  deps?: ReadonlyArray<unknown>;
}

export interface UseFetchResult<T> extends FetchState<T> {
  refetch: () => void;
}

export function useFetch<T, B = unknown>(
  url: string | null,
  opts: UseFetchOptions<B> = {},
): UseFetchResult<T> {
  const { method = 'GET', body, enabled = true, deps = [] } = opts;
  const [state, setState] = useState<FetchState<T>>({ data: null, loading: enabled && !!url, error: null });
  // `tick` forces a re-run on manual refetch without forcing consumers to
  // pass a changing dep.
  const [tick, setTick] = useState(0);
  const cancelledRef = useRef(false);

  const run = useCallback(() => {
    if (!url || !enabled) {
      setState({ data: null, loading: false, error: null });
      return;
    }
    cancelledRef.current = false;
    setState(s => ({ ...s, loading: true, error: null }));
    const p = method === 'POST' ? api.post<T>(url, body) : api.get<T>(url);
    p.then(r => {
      if (cancelledRef.current) return;
      // Backend uses `{ code, data, message }`. Treat non-zero codes as errors
      // so the UI can show retry — otherwise a "success with empty payload"
      // silently renders as an empty state which masks real failures.
      if (r && typeof r.code === 'number' && r.code !== 0 && r.code !== 200) {
        setState({ data: null, loading: false, error: new Error(r.message || `code=${r.code}`) });
        return;
      }
      setState({ data: (r?.data ?? null) as T | null, loading: false, error: null });
    }).catch((err: unknown) => {
      if (cancelledRef.current) return;
      const e = err instanceof Error ? err : new Error(String(err));
      setState({ data: null, loading: false, error: e });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, enabled, method, tick, ...deps]);

  useEffect(() => {
    run();
    return () => { cancelledRef.current = true; };
  }, [run]);

  const refetch = useCallback(() => setTick(t => t + 1), []);

  return { ...state, refetch };
}
