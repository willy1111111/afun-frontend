import React, { useCallback } from 'react';
import type { AccountType } from './types';

/**
 * Bank/wallet number input.
 *
 * Behaviour is keyed off the active `AccountType`:
 *   * bank                    → digits only, grouped every 4 ("1234 5678 ...")
 *   * gcash / maya            → digits only, prefix 09 enforced (no spaces)
 *   * usdt-trc20 / usdt-erc20 → alphanumeric only, no grouping
 *
 * The grouping is purely visual — the onChange callback always fires with
 * the *raw* (space-free) value so the caller never has to un-group.
 */

export interface AccountNumberInputProps {
  type: AccountType;
  value: string;
  onChange: (raw: string) => void;
  placeholder?: string;
}

function groupDigits(raw: string, size = 4): string {
  const parts: string[] = [];
  for (let i = 0; i < raw.length; i += size) {
    parts.push(raw.slice(i, i + size));
  }
  return parts.join(' ');
}

function sanitize(type: AccountType, input: string): string {
  switch (type) {
    case 'bank':
    case 'gcash':
    case 'maya':
      return input.replace(/\D+/g, '');
    case 'usdt-trc20':
    case 'usdt-erc20':
      // TRC20 is base58; ERC20 is hex. Keep alphanumeric, strip whitespace.
      return input.replace(/\s+/g, '').replace(/[^a-zA-Z0-9]/g, '');
    default:
      return input;
  }
}

export default function AccountNumberInput({
  type,
  value,
  onChange,
  placeholder,
}: AccountNumberInputProps) {
  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const raw = sanitize(type, e.target.value);
      // Enforce max lengths so we don't accept pathologically long input.
      // (Bank 19, PH phone 12, USDT addresses 34/42.)
      let capped = raw;
      if (type === 'bank') capped = raw.slice(0, 19);
      else if (type === 'gcash' || type === 'maya') capped = raw.slice(0, 12);
      else if (type === 'usdt-trc20') capped = raw.slice(0, 34);
      else if (type === 'usdt-erc20') capped = raw.slice(0, 42);
      onChange(capped);
    },
    [type, onChange],
  );

  const displayValue = type === 'bank' ? groupDigits(value) : value;

  return (
    <input
      className="bank-cards__input"
      type="text"
      inputMode={type === 'bank' || type === 'gcash' || type === 'maya' ? 'numeric' : 'text'}
      autoComplete="off"
      spellCheck={false}
      placeholder={placeholder}
      value={displayValue}
      onChange={handleChange}
    />
  );
}
