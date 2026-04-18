import React from 'react';
import { useTranslation } from 'react-i18next';
import './CheckinStrip.scss';

/**
 * CheckinStrip — 7-day streak visual + "Claim today" CTA.
 *
 * The component is presentational: state (day number, claimed map,
 * can-claim, pending) is pushed in by the parent page so it can be
 * driven from either the full `/daily-rewards` page or the condensed
 * Home widget without duplicating fetch logic.
 */

export interface CheckinDay {
  dayNum: number;
  /** Display label, e.g. "₱50". */
  label: string;
  /** 'claimed' | 'today' | 'future' | 'missed' */
  state: 'claimed' | 'today' | 'future' | 'missed';
}

export interface CheckinStripProps {
  days: CheckinDay[];
  /** Total days in the cycle (almost always 7). */
  cycleLength?: number;
  /** Callback for the primary "Claim today" CTA. */
  onClaim?: () => void;
  canClaim?: boolean;
  pending?: boolean;
  /** Current streak day to show in the header (1..cycleLength). */
  streakDay?: number;
  /** Hide the CTA (used on Home widget). */
  compact?: boolean;
}

const badgeFor = (state: CheckinDay['state']) => {
  if (state === 'claimed') return <span className="checkin__badge checkin__badge--ok" aria-hidden>✓</span>;
  if (state === 'future')  return <span className="checkin__badge checkin__badge--lock" aria-hidden>🔒</span>;
  if (state === 'missed')  return <span className="checkin__badge checkin__badge--miss" aria-hidden>!</span>;
  return null;
};

const CheckinStrip: React.FC<CheckinStripProps> = ({
  days, cycleLength = 7, onClaim, canClaim, pending, streakDay, compact,
}) => {
  const { t } = useTranslation();
  const padded: CheckinDay[] = Array.from({ length: cycleLength }).map((_, i) => {
    const existing = days.find(d => d.dayNum === i + 1);
    return existing ?? { dayNum: i + 1, label: '—', state: 'future' };
  });

  return (
    <div className="checkin">
      <div className="checkin__row" role="list">
        {padded.map(d => {
          const cls = [
            'checkin__card',
            `checkin__card--${d.state}`,
          ].join(' ');
          return (
            <div key={d.dayNum} role="listitem" className={cls} aria-label={`Day ${d.dayNum} ${d.label}`}>
              {badgeFor(d.state)}
              <span className="checkin__day">{t('daily.streakDay', { day: d.dayNum })}</span>
              <span className="checkin__amount">{d.label}</span>
            </div>
          );
        })}
      </div>
      {!compact && (
        <button
          type="button"
          className="checkin__cta"
          onClick={onClaim}
          disabled={!canClaim || pending}
        >
          {pending
            ? t('common.claiming')
            : canClaim
              ? t('daily.claimToday', { day: streakDay ?? '—' })
              : t('daily.alreadyClaimed')}
        </button>
      )}
    </div>
  );
};

export default CheckinStrip;
