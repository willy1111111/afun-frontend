import React, { useState } from 'react';
import './TransactionRow.scss';

export type TxnType = 'DEP' | 'WD' | 'BET' | 'WIN' | 'BONUS' | 'REBATE' | 'OTHER';
export type TxnStatus = 'PENDING' | 'DONE' | 'FAILED';

export interface TransactionDTO {
  id: string | number;
  type: TxnType;
  /** Yuan (not cents); negative indicates debit. */
  amount: number;
  createdAt: number | string;
  status: TxnStatus;
  /** Provider/channel display label. */
  method?: string;
  /** Provider order reference. */
  orderNo?: string;
  /** Gateway transaction reference (3rd-party). */
  gatewayRef?: string;
}

export interface TransactionRowProps {
  txn: TransactionDTO;
  /** Tap-to-expand is on by default; set false on dense embeds (WalletSheet). */
  expandable?: boolean;
  currency?: string;
}

const TYPE_META: Record<TxnType, { label: string; tone: 'pos' | 'neg' | 'neutral' }> = {
  DEP:    { label: 'Deposit',  tone: 'pos' },
  WIN:    { label: 'Win',      tone: 'pos' },
  BONUS:  { label: 'Bonus',    tone: 'pos' },
  REBATE: { label: 'Rebate',   tone: 'pos' },
  WD:     { label: 'Withdraw', tone: 'neg' },
  BET:    { label: 'Bet',      tone: 'neg' },
  OTHER:  { label: 'Other',    tone: 'neutral' },
};

function formatMoney(n: number): string {
  return Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatTime(raw: number | string): string {
  const d = new Date(typeof raw === 'number' ? raw : Date.parse(raw));
  if (isNaN(d.getTime())) return '';
  return d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function statusClass(s: TxnStatus): string {
  return s === 'DONE' ? 'is-done' : s === 'PENDING' ? 'is-pending' : 'is-failed';
}
function statusLabel(s: TxnStatus): string {
  return s === 'DONE' ? 'Success' : s === 'PENDING' ? 'Pending' : 'Failed';
}

/**
 * Single transaction line (spec §5 TransactionRow). Expand on tap to reveal
 * order + gateway refs. Used on Transactions page AND as a candidate for
 * WalletSheet's recent list once we unify (currently WalletSheet rolls its own
 * trimmed row — left alone per A10 brief: "shared between Transactions and
 * WalletSheet's recent list" means the type is shared, not that we force-swap
 * the existing WalletSheet markup in this pass).
 */
export const TransactionRow: React.FC<TransactionRowProps> = ({ txn, expandable = true, currency = '\u20B1' }) => {
  const [open, setOpen] = useState(false);
  const meta = TYPE_META[txn.type] ?? TYPE_META.OTHER;
  const isPositive = meta.tone === 'pos';

  const onToggle = () => expandable && setOpen(o => !o);

  return (
    <div
      className={`transaction-row${open ? ' is-open' : ''}${expandable ? ' is-expandable' : ''}`}
      onClick={onToggle}
      role={expandable ? 'button' : undefined}
      aria-expanded={expandable ? open : undefined}
      tabIndex={expandable ? 0 : -1}
      onKeyDown={e => { if (expandable && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onToggle(); } }}
    >
      <div className={`transaction-row__icon transaction-row__icon--${meta.tone}`} aria-hidden>
        {isPositive ? '+' : meta.tone === 'neg' ? '\u2212' : '·'}
      </div>
      <div className="transaction-row__main">
        <div className="transaction-row__line1">
          <span className="transaction-row__type">{meta.label}</span>
          {txn.method && <span className="transaction-row__method">&middot; {txn.method}</span>}
        </div>
        <div className="transaction-row__date">{formatTime(txn.createdAt)}</div>
      </div>
      <div className="transaction-row__right">
        <span className={`transaction-row__amount transaction-row__amount--${meta.tone}`}>
          {isPositive ? '+' : meta.tone === 'neg' ? '\u2212' : ''}{currency}{formatMoney(txn.amount)}
        </span>
        <span className={`transaction-row__status ${statusClass(txn.status)}`}>{statusLabel(txn.status)}</span>
      </div>
      {expandable && open && (
        <div className="transaction-row__detail" onClick={e => e.stopPropagation()}>
          {txn.orderNo && (
            <div><span>Order</span><span className="transaction-row__mono">{txn.orderNo}</span></div>
          )}
          {txn.gatewayRef && (
            <div><span>Gateway ref</span><span className="transaction-row__mono">{txn.gatewayRef}</span></div>
          )}
        </div>
      )}
    </div>
  );
};

export default TransactionRow;
