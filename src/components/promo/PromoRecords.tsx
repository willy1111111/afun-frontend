import React from 'react';
import type { PromoRecord } from './types';

/**
 * V11 P0-4 §E · Records / history.
 *
 * Renders a list of completed claims / attempts. Empty list → explicit
 * "No records yet" so the section never looks broken. Time formatting
 * is entirely up to the adapter (we just render the string it provides).
 */
export default function PromoRecords({ records, title = 'My records' }: { records?: PromoRecord[]; title?: string }) {
  const rows = records ?? [];
  return (
    <section className="skel-records" data-testid="skel-records" aria-label={title}>
      <h3 className="skel-records__title">{title}</h3>
      {rows.length === 0 && <div className="skel-records__empty">No records yet.</div>}
      {rows.map(r => (
        <div key={r.id} className="skel-records__row">
          <span className="skel-records__time">{r.timeLabel}</span>
          <span className="skel-records__amount">{r.amountLabel}</span>
          <span className={`skel-records__status skel-records__status--${r.statusTone}`}>
            {r.statusLabel}
          </span>
        </div>
      ))}
    </section>
  );
}
