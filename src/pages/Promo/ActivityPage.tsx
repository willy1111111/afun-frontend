import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import {
  PromoLayout,
  PromoSkeleton,
  PromoError,
  PromoHero,
  PromoProgress,
  PromoCTA,
  PromoTierTable,
  PromoRules,
  PromoRecords,
  PromoFooterLinks,
  type PromoAction,
  type PromoAdapter,
  type PromoPageData,
} from '../../components/promo';
import {
  ACTIVITY_KEYS,
  ACTIVITY_DISPLAY_NAME,
  ACTIVITY_ROUTE,
  getAdapter,
  isActivityKey,
  makePlaceholderAdapter,
  type ActivityKey,
} from './adapters/registry';

/**
 * V11 P1 Step 1 · generic activity page rendered via the shared skeleton.
 *
 * Route: `/promo/:activityKey`
 *
 * Responsibilities:
 *   1. If `ACTIVITY_ROUTE[key]` is a standalone path (e.g. `/tournaments`),
 *      redirect to it. Direct-typed URLs and deep links must honor this
 *      contract, not only list-page clicks.
 *   2. Resolve the activityKey → registered adapter (or placeholder).
 *   3. Run adapter.fetcher() → PromoPageData.
 *   4. Render the 6 skeleton sections.
 *   5. Route adapter.onAction() responses (redirect / message).
 *
 * This component holds ZERO business logic. Business logic lives in
 * adapters (§5 of docs/v11-p0-4-h5-activity-page-skeleton.md). If you
 * find yourself wanting to `if (activityKey === 'first-deposit')` in
 * here, add a field to PromoPageData instead.
 *
 * Hook rules: ALL hooks are declared unconditionally before any early
 * return below. Historically I returned `<PromoError>` early for unknown
 * keys BEFORE declaring useState/useCallback; that made the number of
 * hooks vary across renders and violated the rules of hooks. Bug-fix
 * 2026-04-19: unified all hooks at the top, then branch in render.
 */
export default function ActivityPage() {
  const nav = useNavigate();
  const params = useParams<{ activityKey: string }>();
  const activityKey = params.activityKey ?? '';
  const keyIsKnown = isActivityKey(activityKey);

  // Stable adapter reference — recomputed ONLY when activityKey changes.
  // The previous revision called `makePlaceholderAdapter(key)` inline,
  // which returned a fresh object on every render. Since `useCallback`
  // depends on `adapter`, that new reference invalidated `load`, which
  // triggered `useEffect([load, activityKey])`, which called setLoading,
  // which re-rendered, which built a new adapter, ∞. The page never
  // left the skeleton loading state, so activities without a real
  // adapter (tournament / vip / sign-in / invite / all L2/L3 placeholders)
  // rendered only the surrounding Layout shell. Memoising fixes it.
  const adapter: PromoAdapter | null = useMemo(() => {
    if (!keyIsKnown) return null;
    const k = activityKey as ActivityKey;
    return getAdapter(k) ?? makePlaceholderAdapter(k);
  }, [activityKey, keyIsKnown]);

  const [data, setData] = useState<PromoPageData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [ctaMessage, setCtaMessage] = useState<
    { text: string; tone: 'ok' | 'err' } | undefined
  >(undefined);

  const load = useCallback(async () => {
    if (!adapter) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const d = await adapter.fetcher();
      setData(d);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Failed to load activity.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [adapter]);

  useEffect(() => {
    void load();
    // Clear any stale CTA message when navigating between activities.
    setCtaMessage(undefined);
  }, [load, activityKey]);

  const handleAction = useCallback(
    async (action: PromoAction, payload?: unknown) => {
      if (!adapter) return;
      try {
        const resp = await adapter.onAction(action, payload);
        if (resp.ok && resp.redirectTo) {
          if (resp.redirectTo.startsWith('http')) {
            window.location.href = resp.redirectTo;
          } else {
            nav(resp.redirectTo);
          }
          return;
        }
        if (resp.ok) {
          setCtaMessage({ text: resp.message ?? 'Done.', tone: 'ok' });
          // Refresh so records / status reflect the action outcome.
          void load();
        } else {
          setCtaMessage({ text: resp.message ?? 'Action failed.', tone: 'err' });
        }
      } catch (e: unknown) {
        setCtaMessage({
          text: e instanceof Error ? e.message : 'Action failed.',
          tone: 'err',
        });
      }
    },
    [adapter, nav, load],
  );

  // ── Render branch (all hooks declared above) ────────────────────────

  // 1. Unknown activityKey → error shell.
  if (!keyIsKnown) {
    return (
      <PromoError
        title="Activity not found"
        subtitle={`No activity is registered under "${activityKey}".`}
        onBack={() => nav('/promo')}
      />
    );
  }

  // 2. Known key routed to a standalone page → redirect.
  //    `ACTIVITY_ROUTE` is the single source of truth for routing policy:
  //      - 'skeleton' → fall through to render the PromoLayout below
  //      - '/some/path' → redirect now so direct-typed URLs work the same
  //        way as list-page clicks
  //      - null → also fall through to skeleton (placeholder adapter)
  const routePolicy = ACTIVITY_ROUTE[activityKey as ActivityKey];
  if (typeof routePolicy === 'string' && routePolicy !== 'skeleton') {
    return <Navigate to={routePolicy} replace />;
  }

  // 3. Loading / error states for the skeleton render path.
  if (loading) return <PromoSkeleton />;
  if (error || !data) {
    return (
      <PromoError
        title="We couldn’t load this activity"
        subtitle={error ?? 'Please try again in a moment.'}
        onRetry={load}
        onBack={() => nav('/promo')}
      />
    );
  }

  // 4. Happy path — render the 6 skeleton sections.
  return (
    <PromoLayout>
      <div style={{ fontSize: 12, color: '#6b7280', marginBottom: 4 }}>
        <span>Activity</span>
        {adapter?.mock && <span className="skel-mock-pill">MOCK</span>}
      </div>
      <PromoHero {...data.hero} />
      <PromoProgress {...data.progress} />
      <PromoCTA {...data.cta} onAction={handleAction} message={ctaMessage} />
      {data.tiers && data.tiers.length > 0 && (
        <PromoTierTable tiers={data.tiers} />
      )}
      {data.rules && data.rules.length > 0 && (
        <PromoRules rules={data.rules} />
      )}
      <PromoRecords records={data.records} />
      <PromoFooterLinks links={data.footerLinks ?? [{ label: 'Back to promotions', to: '/promo' }]} />
    </PromoLayout>
  );
}

// Re-export registry constants that the list page needs, so we keep the
// /promo surface-area import surface tight.
export { ACTIVITY_KEYS, ACTIVITY_DISPLAY_NAME };
