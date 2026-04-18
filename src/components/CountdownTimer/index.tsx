import React, { useEffect, useState } from 'react';
import './CountdownTimer.scss';

export interface CountdownTimerProps {
  /** Target instant (epoch ms). When it's reached, the timer renders `endedLabel`. */
  endAt: number;
  /** Optional label prefix, e.g. "Ends in". Rendered by parent typically. */
  label?: string;
  /** Rendered after endAt is reached. Defaults to "00:00:00". */
  endedLabel?: string;
  /** Show the `d` field only when > 0 day remains. Defaults to true. */
  showDays?: boolean;
  className?: string;
}

/**
 * HH:MM:SS (or Dd HH:MM:SS) countdown.
 *
 * Re-ticks every 1000ms via `setInterval`. The interval is cleared on
 * unmount AND whenever `endAt` changes — swapping tournaments mid-mount
 * would otherwise leak a timer per swap.
 */
export const CountdownTimer: React.FC<CountdownTimerProps> = ({
  endAt,
  label,
  endedLabel = '00:00:00',
  showDays = true,
  className,
}) => {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    // First paint can be any ms offset into the second — snap to wall clock
    // then run on a 1s cadence.
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [endAt]);

  const remaining = Math.max(0, endAt - now);
  if (remaining === 0) {
    return (
      <span className={['countdown', 'countdown--ended', className].filter(Boolean).join(' ')}>
        {label ? <span className="countdown__label">{label} </span> : null}
        <span className="countdown__value">{endedLabel}</span>
      </span>
    );
  }

  const totalSec = Math.floor(remaining / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;

  const hh = pad(hours);
  const mm = pad(minutes);
  const ss = pad(seconds);
  const body =
    showDays && days > 0 ? `${days}d ${hh}:${mm}:${ss}` : `${hh}:${mm}:${ss}`;

  return (
    <span className={['countdown', className].filter(Boolean).join(' ')}>
      {label ? <span className="countdown__label">{label} </span> : null}
      <span className="countdown__value" aria-live="polite">
        {body}
      </span>
    </span>
  );
};

function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

export default CountdownTimer;
