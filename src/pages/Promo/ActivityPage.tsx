import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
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
  getAdapter,
  isActivityKey,
  makePlaceholderAdapter,
} from './adapters/registry';

/**
 * V11 P1 Step 1 · generic activity page rendered via the shared skeleton.
 *
 * Route: `/promo/:activityKey`
 *
 * Responsibilities:
 *   1. Resolve the activityKey → registered adapter (or placeholder).
 *   2. Run adapter.fetcher() → PromoPageData.
 *   3. Render the 6 skeleton sections.
 *   4. Route adapter.onAction() responses (redirect / message).
 *
 * This component holds ZERO business logic. Business logic lives in
 * adapters (§5 of docs/v11-p0-4-h5-activity-page-skeleton.md). If you
 * find yourself wanting to `if (activityKey === 'first-deposit')` in
 * here, add a field to PromoPageData instead.
 */
export default function ActivityPage() {
  const nav = useNavigate();
  const { activityKey = '' } = useParams<{ activityKey: string }>();

  // Unknown key → dedicated error shell so we don't render a blank screen.
  if (!isActivityKey(activityKey)) {
    return (
      <PromoError
        title="Activity not found"
        subtitle={`No activity is registered under "${activityKey}".`}
        onBack={() => nav('/promo')}
      />
    );
  }

  const adapter: PromoAdapter =
    getAdapter(activityKey) ?? makePlaceholderAdapter(activityKey);

  const [data, setData] = useState<PromoPageData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [ctaMessage, setCtaMessage] = useState<
    { text: string; tone: 'ok' | 'err' } | undefined
  >(undefined);

  const load = useCallback(async () => {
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

  return (
    <PromoLayout>
      <div style={{ fontSize: 12, color: '#6b7280', marginBottom: 4 }}>
        <span>Activity</span>
        {adapter.mock && <span className="skel-mock-pill">MOCK</span>}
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
