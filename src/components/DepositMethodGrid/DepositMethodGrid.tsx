import React from 'react';
import './DepositMethodGrid.scss';

/**
 * Payment method DTO as flattened from `/pay/wap/deposit/queryChannels` +
 * `/pay/wap/channel/queryList`. Some BE variants return `paymentChannel` /
 * `channelName` / `channelCode`, others `name` / `code` / `icon`. We carry
 * the superset — pages normalise before passing in.
 */
export interface PaymentMethod {
  /** Stable key used for React + network payload. Typically `paymentMerchantId:modeId`. */
  key: string;
  /** Display name: "GCash", "Maya", "USDT-TRC20", "VISA Card" … */
  name: string;
  /** Provider logo URL; optional — renderer falls back to initials. */
  logoUrl?: string;
  /** Fee % as float (0.02 = 2%). Zero renders as "Fee: 0%". */
  feeRate?: number;
  /** Display-friendly processing time, e.g. "1-3 min". */
  processingTime?: string;
  /** Human-readable arrival speed label (PRD §10.3 C), e.g. "Usually 1-3 min". Falls back to processingTime. */
  arrivalLabel?: string;
  /** Mark the channel as the recommended/default pick — renders a pill badge. */
  recommended?: boolean;
  /** Disable-clicks flag when the provider is down. */
  disabled?: boolean;
  /** Optional reason text displayed under the name when disabled. */
  disabledReason?: string;
  /** Raw payload echoed back on selection so the page can POST whatever it needs. */
  raw?: unknown;
}

export interface DepositMethodGridProps {
  methods: PaymentMethod[];
  selectedKey?: string;
  onSelect: (method: PaymentMethod) => void;
  /** Skeleton placeholder count while loading. */
  loading?: boolean;
  /** Label for the "Recommended" badge. Defaults to "Recommended". */
  recommendedLabel?: string;
}

function feeLabel(rate?: number): string {
  if (rate == null || !isFinite(rate)) return 'Fee: 0%';
  if (rate === 0) return 'Fee: 0%';
  // Backends commonly send 0.02 for 2% or 2 for 2%. Disambiguate on magnitude.
  const pct = rate <= 1 ? rate * 100 : rate;
  return `Fee: ${pct.toFixed(pct < 1 ? 2 : 1).replace(/\.0$/, '')}%`;
}

function initials(name: string): string {
  return name
    .split(/[\s-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(p => p[0])
    .join('')
    .toUpperCase();
}

/**
 * 2-column grid of payment methods (spec §6.10 DepositMethodGrid).
 *
 * Caller is responsible for ordering — the grid renders in the order it
 * receives. Deposit page puts GCash/Maya first for the PH audience.
 */
export const DepositMethodGrid: React.FC<DepositMethodGridProps> = ({
  methods,
  selectedKey,
  onSelect,
  loading,
  recommendedLabel = 'Recommended',
}) => {
  if (loading) {
    return (
      <div className="deposit-method-grid" aria-busy="true">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="deposit-method-grid__card deposit-method-grid__card--skeleton" />
        ))}
      </div>
    );
  }

  if (!methods.length) {
    return (
      <div className="deposit-method-grid deposit-method-grid--empty">
        <p>No payment methods are configured yet.</p>
      </div>
    );
  }

  return (
    <div className="deposit-method-grid" role="radiogroup" aria-label="Payment method">
      {methods.map(m => {
        const selected = m.key === selectedKey;
        return (
          <button
            key={m.key}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={m.disabled}
            className={`deposit-method-grid__card${selected ? ' is-selected' : ''}${m.disabled ? ' is-disabled' : ''}`}
            onClick={() => !m.disabled && onSelect(m)}
          >
            <div className="deposit-method-grid__logo" aria-hidden>
              {m.logoUrl ? (
                <img src={m.logoUrl} alt="" loading="lazy" onError={e => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }} />
              ) : (
                <span className="deposit-method-grid__initials">{initials(m.name)}</span>
              )}
            </div>
            <div className="deposit-method-grid__body">
              <span className="deposit-method-grid__name-row">
                <span className="deposit-method-grid__name">{m.name}</span>
                {m.recommended && !m.disabled && (
                  <span className="deposit-method-grid__recommended" aria-label={recommendedLabel}>
                    <span aria-hidden>★</span>
                    {recommendedLabel}
                  </span>
                )}
              </span>
              <span className="deposit-method-grid__fee">{feeLabel(m.feeRate)}</span>
              {(m.arrivalLabel ?? m.processingTime) && (
                <span className="deposit-method-grid__time">
                  {m.arrivalLabel ?? `Processing time: ${m.processingTime}`}
                </span>
              )}
              {m.disabled && m.disabledReason && (
                <span className="deposit-method-grid__disabled-reason">{m.disabledReason}</span>
              )}
            </div>
          </button>
        );
      })}
    </div>
  );
};

export default DepositMethodGrid;
