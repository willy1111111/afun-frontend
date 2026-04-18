import React from 'react';
import type { PromoProgress as PromoProgressProps, PromoStatus } from './types';

const STATUS_LABEL: Record<PromoStatus, string> = {
  eligible:    'Eligible',
  in_progress: 'In progress',
  claimable:   'Claimable',
  claimed:     'Claimed',
  // 2026-04-19 — the original P0-4 spec called this "Not eligible" but
  // users read the lock case as "the activity isn't turned on", not
  // "you personally don't qualify". `Locked` is both shorter and a
  // truer description of what we surface (tenant hasn't enabled this
  // activity yet / user needs to sign in / etc.).
  locked:      'Locked',
};

/**
 * V11 P0-4 §B · Progress + status.
 *
 * Status badge + optional progress bar (0-100) + optional label. When
 * `status==='locked'`, the `lockReason` is shown below. Nothing else
 * is conditionally rendered — the skeleton's job is to surface the
 * adapter's data faithfully, not to interpret it.
 */
export default function PromoProgress({ status, progress, progressLabel, lockReason }: PromoProgressProps) {
  const clamped = typeof progress === 'number'
    ? Math.max(0, Math.min(100, progress))
    : undefined;

  return (
    <section className="skel-progress" data-testid="skel-progress" aria-label="Activity progress">
      <div className="skel-progress__row">
        <span className={`skel-progress__status skel-progress__status--${status}`}>
          {STATUS_LABEL[status]}
        </span>
        {progressLabel && <span className="skel-progress__label">{progressLabel}</span>}
      </div>
      {clamped != null && (
        <div className="skel-progress__bar" role="progressbar" aria-valuenow={clamped} aria-valuemin={0} aria-valuemax={100}>
          <div className="skel-progress__bar-fill" style={{ width: `${clamped}%` }} />
        </div>
      )}
      {status === 'locked' && lockReason && (
        <div className="skel-progress__lock-reason">{lockReason}</div>
      )}
    </section>
  );
}
