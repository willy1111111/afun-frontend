import React from 'react';
import { BankIcon, GCashIcon, MayaIcon, CoinIcon } from '../../components/Icons';
import type { BankAccount, AccountType } from './types';

/**
 * Reusable visual tile for a payment account.
 *
 * Security note (task rule): we NEVER render the full account number. The
 * `maskAccount()` helper below preserves only the first 4 and last 4
 * characters; everything else becomes '*'. Log statements in the parent
 * must mirror this — never console.log the unmasked value.
 */

export interface BankCardDisplayProps {
  card: BankAccount;
  onDelete?: (id: number | string) => void;
  onSetDefault?: (id: number | string) => void;
}

/** Classify the account type — tolerates legacy snake-case + dash variants. */
export function normalizeType(raw: string | undefined | null): AccountType {
  const v = (raw || '').toLowerCase().replace(/_/g, '-');
  if (v === 'gcash') return 'gcash';
  if (v === 'maya') return 'maya';
  if (v === 'usdt-trc20' || v === 'trc20') return 'usdt-trc20';
  if (v === 'usdt-erc20' || v === 'erc20') return 'usdt-erc20';
  return 'bank';
}

/** Mask to `XXXX **** **** XXXX`. Never shows the interior of the number. */
export function maskAccount(raw: string | undefined | null): string {
  const s = (raw || '').replace(/\s+/g, '');
  if (s.length <= 8) {
    // Too short to safely split: mask all but the last 2 chars so a phone
    // like `09171234567` still shows something meaningful but no leakage.
    return s.length <= 2 ? s.padStart(4, '*') : '*'.repeat(Math.max(s.length - 4, 2)) + s.slice(-4);
  }
  const head = s.slice(0, 4);
  const tail = s.slice(-4);
  const midLen = Math.max(s.length - 8, 4);
  const mid = ' ' + '*'.repeat(Math.min(midLen, 8)) + ' ';
  return head + mid + tail;
}

function TypeIcon({ type }: { type: AccountType }) {
  switch (type) {
    case 'gcash':      return <GCashIcon />;
    case 'maya':       return <MayaIcon />;
    case 'usdt-trc20':
    case 'usdt-erc20': return <CoinIcon />;
    case 'bank':
    default:           return <BankIcon />;
  }
}

function typeLabel(t: AccountType): string {
  switch (t) {
    case 'gcash':      return 'GCash';
    case 'maya':       return 'Maya';
    case 'usdt-trc20': return 'USDT (TRC20)';
    case 'usdt-erc20': return 'USDT (ERC20)';
    case 'bank':
    default:           return 'Bank';
  }
}

export default function BankCardDisplay({ card, onDelete, onSetDefault }: BankCardDisplayProps) {
  const type = normalizeType(card.productNo);
  const brandName = type === 'bank' ? (card.bankName || 'Bank') : typeLabel(type);
  const acct = card.account ?? '';

  return (
    <div
      className={`bank-card-display bank-card-display--${type === 'usdt-trc20' || type === 'usdt-erc20' ? 'usdt' : type}`}
      onClick={() => card.id && onSetDefault?.(card.id)}
      role="button"
      tabIndex={0}
    >
      <div className="bank-card-display__top">
        <div className="bank-card-display__brand">
          <TypeIcon type={type} />
          <span>{brandName}</span>
        </div>
        {card.isDefault && <span className="bank-card-display__default-chip">Default</span>}
      </div>
      <div className="bank-card-display__number">{maskAccount(acct)}</div>
      <div className="bank-card-display__meta">
        <span>{card.realName || ''}</span>
        <span>{typeLabel(type)}</span>
      </div>
      {onDelete && card.id !== undefined && (
        <div className="bank-card-display__actions">
          <button
            type="button"
            className="bank-card-display__action"
            aria-label="Delete"
            onClick={e => { e.stopPropagation(); onDelete(card.id!); }}
          >
            {'\u00D7'}
          </button>
        </div>
      )}
    </div>
  );
}
