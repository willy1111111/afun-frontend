// Lightweight analytics shim (PRD §13).
//
// Until a real analytics pipeline lands, every event is logged and dispatched
// as an `afun:track` CustomEvent so dev tooling or a future SDK can subscribe
// without having to re-wire call sites. Keeping this dumb-on-purpose avoids
// adding a new dependency while still making call sites grep-able.

export function track(event: string, props?: Record<string, unknown>): void {
  // eslint-disable-next-line no-console
  console.log('[track]', event, props);
  try {
    if (typeof window !== 'undefined' && typeof window.CustomEvent === 'function') {
      window.dispatchEvent(
        new CustomEvent('afun:track', { detail: { event, props } }),
      );
    }
  } catch {
    // Intentionally swallow — analytics must never break the page.
  }
}
