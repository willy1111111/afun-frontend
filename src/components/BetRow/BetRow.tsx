import React from 'react';
import './BetRow.scss';

export type BetStatus = 'WON' | 'LOST' | 'PENDING' | 'VOID';

export interface BetDTO {
  id: string | number;
  gameName: string;
  vendorName?: string;
  /** Optional tile/logo — falls back to initials. */
  thumbUrl?: string;
  /** Yuan. Positive. */
  betAmount: number;
  /** Yuan. Positive; actual delta is `winAmount - betAmount`. */
  winAmount: number;
  /** ISO or epoch ms. */
  betTime: number | string;
  status: BetStatus;
}

export interface BetRowProps {
  bet: BetDTO;
  currency?: string;
}

function formatMoney(n: number): string {
  return Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatTime(raw: number | string): string {
  const d = new Date(typeof raw === 'number' ? raw : Date.parse(raw));
  if (isNaN(d.getTime())) return String(raw ?? '');
  return d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function statusMeta(s: BetStatus) {
  switch (s) {
    case 'WON':     return { label: 'Won',     cls: 'is-won' };
    case 'LOST':    return { label: 'Lost',    cls: 'is-lost' };
    case 'VOID':    return { label: 'Void',    cls: 'is-void' };
    case 'PENDING':
    default:        return { label: 'Pending', cls: 'is-pending' };
  }
}

/**
 * Single bet line (spec §6.13 / reused from profile embed later).
 *
 * Profit = `winAmount - betAmount`. For pending bets the delta is suppressed
 * because the backend reports `winAmount = 0` before settlement.
 */
export const BetRow: React.FC<BetRowProps> = ({ bet, currency = '\u20B1' }) => {
  const meta = statusMeta(bet.status);
  const pnl = bet.status === 'PENDING' ? 0 : bet.winAmount - bet.betAmount;
  const pnlSign = pnl > 0 ? '+' : pnl < 0 ? '\u2212' : '';
  const pnlCls = pnl > 0 ? 'is-win' : pnl < 0 ? 'is-lose' : '';

  return (
    <div className="bet-row">
      <div className="bet-row__thumb" aria-hidden>
        {bet.thumbUrl ? (
          <img src={bet.thumbUrl} alt="" loading="lazy" onError={e => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }} />
        ) : (
          <span className="bet-row__initials">
            {bet.gameName.split(/\s+/).slice(0, 2).map(w => w[0] ?? '').join('').toUpperCase() || '?'}
          </span>
        )}
      </div>
      <div className="bet-row__main">
        <span className="bet-row__game">{bet.gameName}</span>
        {bet.vendorName && <span className="bet-row__vendor">{bet.vendorName}</span>}
        <span className="bet-row__time">{formatTime(bet.betTime)}</span>
      </div>
      <div className="bet-row__right">
        <span className="bet-row__bet">Bet {currency}{formatMoney(bet.betAmount)}</span>
        {bet.status !== 'PENDING' && (
          <span className={`bet-row__pnl ${pnlCls}`}>
            {pnlSign}{currency}{formatMoney(pnl)}
          </span>
        )}
        <span className={`bet-row__status ${meta.cls}`}>{meta.label}</span>
      </div>
    </div>
  );
};

export default BetRow;
