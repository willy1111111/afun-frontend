import React, { useEffect, useState } from 'react';
import api from '../../apis/services';
import type { BankDictEntry } from './types';

/**
 * Dropdown of supported PH banks.
 *
 * Source of truth is `GET /member/bank/bank-list` (reads sys_dict.bank_list
 * with a 12-row hard-coded fallback for fresh tenants). The component caches
 * the fetched list in module state so re-opening the form doesn't re-fetch.
 */

export interface BankSelectProps {
  value: string;           // bankNo
  onChange: (no: string, name: string) => void;
  placeholder?: string;
}

let cache: BankDictEntry[] | null = null;

async function loadBanks(): Promise<BankDictEntry[]> {
  if (cache) return cache;
  try {
    const r = await api.get<BankDictEntry[] | { list?: BankDictEntry[] }>('/member/bank/bank-list');
    const data = r?.data as any;
    const list = Array.isArray(data) ? data : (data?.list ?? []);
    cache = list;
    return list;
  } catch {
    return [];
  }
}

export default function BankSelect({ value, onChange, placeholder }: BankSelectProps) {
  const [banks, setBanks] = useState<BankDictEntry[]>(cache || []);

  useEffect(() => {
    let cancelled = false;
    if (!cache) {
      loadBanks().then(l => { if (!cancelled) setBanks(l); });
    }
    return () => { cancelled = true; };
  }, []);

  return (
    <select
      className="bank-cards__select"
      value={value}
      onChange={e => {
        const no = e.target.value;
        const match = banks.find(b => b.bankNo === no);
        onChange(no, match?.bankName ?? '');
      }}
    >
      <option value="" disabled>{placeholder || 'Select bank'}</option>
      {banks.map(b => (
        <option key={b.bankNo} value={b.bankNo}>{b.bankName}</option>
      ))}
    </select>
  );
}
