import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

import { useFetch } from '../../hooks/useFetch';
import type { SigningInfoResp, WheelStatusResp } from '../../pages/DailyRewards/types';
import './DailyRewardsCard.scss';

/**
 * DailyRewardsCard — compact Home widget summarizing check-in streak +
 * today's wheel availability. The widget is *silent* (renders null) if:
 *   - user is logged out, OR
 *   - both check-in + wheel are already claimed today.
 *
 * This keeps the Home surface clean and avoids nagging returning users
 * who finished both daily taps in a single session.
 */

export default function DailyRewardsCard() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const token = typeof window !== 'undefined' ? window.localStorage.getItem('afun_token') : null;

  const signing = useFetch<SigningInfoResp>(
    token ? '/activity/wap/signing/status' : null,
    { method: 'GET' },
  );
  const wheel = useFetch<WheelStatusResp>(
    token ? '/activity/wap/wheel/status' : null,
    { method: 'GET' },
  );

  const summary = useMemo(() => {
    if (!token) return null;
    const canCheckin = !!signing.data && !signing.data.todaySigned;
    const canSpin = !!wheel.data && !!wheel.data.canSpin;
    const streakDay = signing.data?.cycle?.signingDayNum ?? 0;
    const cycleLen = signing.data?.config?.days ?? 7;
    return { canCheckin, canSpin, streakDay, cycleLen };
  }, [signing.data, wheel.data, token]);

  if (!token || !summary) return null;
  // Silent when both are already claimed — per spec.
  if (!summary.canCheckin && !summary.canSpin) return null;

  const dotCount = (summary.canCheckin ? 1 : 0) + (summary.canSpin ? 1 : 0);

  return (
    <button
      type="button"
      className="daily-rewards-card"
      onClick={() => navigate('/daily-rewards')}
      aria-label={t('daily.widgetAria')}
    >
      <div className="daily-rewards-card__glyph" aria-hidden>🎁</div>
      <div className="daily-rewards-card__body">
        <div className="daily-rewards-card__title">{t('daily.widgetTitle')}</div>
        <div className="daily-rewards-card__meta">
          {dotCount > 0 && <span className="daily-rewards-card__dot" aria-hidden />}
          <b>{t('daily.dayOfN', { day: summary.streakDay, total: summary.cycleLen })}</b>
          {summary.canSpin && <> · {t('daily.spinAvailable')}</>}
          {!summary.canSpin && summary.canCheckin && <> · {t('daily.claimAvailable')}</>}
        </div>
      </div>
      <div className="daily-rewards-card__arrow" aria-hidden>→</div>
    </button>
  );
}
