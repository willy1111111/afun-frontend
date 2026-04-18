import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BankIcon, GCashIcon, MayaIcon, CoinIcon } from '../../components/Icons';
import BankSelect from './BankSelect';
import AccountNumberInput from './AccountNumberInput';
import type { AccountType } from './types';

/**
 * Two-step add-card form:
 *   Step 1 — pick the account type (4 tiles).
 *   Step 2 — type-specific fields (bank / e-wallet / crypto).
 *
 * Validation mirrors the backend (`bank_add`) exactly so we fail fast in the
 * UI with a useful message instead of bouncing through a 400.
 */

export interface BankCardFormValues {
  productNo: AccountType;
  account: string;
  realName: string;
  bankNo?: string;
  bankName?: string;
  productName?: string;
}

export interface BankCardFormProps {
  onSubmit: (values: BankCardFormValues) => Promise<void>;
  defaultPhone?: string;
}

const TYPE_TILES: Array<{ key: AccountType; labelKey: string; Icon: React.FC<any> }> = [
  { key: 'bank',       labelKey: 'bank.typeBank',   Icon: BankIcon },
  { key: 'gcash',      labelKey: 'bank.typeGcash',  Icon: GCashIcon },
  { key: 'maya',       labelKey: 'bank.typeMaya',   Icon: MayaIcon },
  { key: 'usdt-trc20', labelKey: 'bank.typeCrypto', Icon: CoinIcon },
];

/** Matches backend `bank_add` rules. Returns null on success. */
function validate(v: BankCardFormValues): string | null {
  const acct = v.account.replace(/\s+/g, '');
  if (!v.realName.trim()) return 'Account name is required';
  switch (v.productNo) {
    case 'bank':
      if (!v.bankNo) return 'Please select a bank';
      if (acct.replace(/\D/g, '').length < 4) return 'Bank account number is too short';
      return null;
    case 'gcash':
    case 'maya': {
      const digits = acct.replace(/\D/g, '');
      const ok = (digits.length === 11 && digits.startsWith('09'))
              || (digits.length === 12 && digits.startsWith('639'));
      return ok ? null : 'Please enter a valid PH phone number (09XXXXXXXXX)';
    }
    case 'usdt-trc20':
      return (acct.length === 34 && acct.startsWith('T'))
        ? null : 'TRC20 address must be 34 chars starting with T';
    case 'usdt-erc20':
      return (acct.length === 42 && acct.startsWith('0x'))
        ? null : 'ERC20 address must be 42 chars starting with 0x';
  }
}

export default function BankCardForm({ onSubmit, defaultPhone }: BankCardFormProps) {
  const { t } = useTranslation();
  const [step, setStep] = useState<1 | 2>(1);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const [type, setType] = useState<AccountType>('bank');
  const [bankNo, setBankNo] = useState('');
  const [bankName, setBankName] = useState('');
  const [account, setAccount] = useState('');
  const [realName, setRealName] = useState('');

  // When the user switches to e-wallet in step 2, prefill the account with
  // their registered phone so they don't re-type. Same for switching away.
  React.useEffect(() => {
    if ((type === 'gcash' || type === 'maya') && defaultPhone && !account) {
      const digits = defaultPhone.replace(/\D/g, '');
      // Keep only the 11-digit PH-local form to match the validator.
      if (digits.length === 11) setAccount(digits);
      else if (digits.length === 12 && digits.startsWith('639')) setAccount('0' + digits.slice(2));
    }
    // Intentionally do not clear `account` when switching type — the user
    // may have already typed something that applies (bank → gcash both
    // accept digit strings).
  }, [type, defaultPhone]);  // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async () => {
    const values: BankCardFormValues = {
      productNo: type,
      account,
      realName: realName.trim(),
      bankNo: type === 'bank' ? bankNo : undefined,
      bankName: type === 'bank' ? bankName : undefined,
    };
    const msg = validate(values);
    if (msg) { setErr(msg); return; }
    setBusy(true);
    setErr(null);
    try {
      await onSubmit(values);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to add card');
    } finally {
      setBusy(false);
    }
  };

  if (step === 1) {
    return (
      <div className="bank-cards__form">
        <div className="bank-cards__type-grid">
          {TYPE_TILES.map(({ key, labelKey, Icon }) => (
            <button
              key={key}
              type="button"
              className={`bank-cards__type-tile${type === key ? ' is-active' : ''}`}
              onClick={() => setType(key)}
            >
              <Icon />
              <span>{t(labelKey)}</span>
            </button>
          ))}
        </div>
        <button
          type="button"
          className="bank-cards__submit"
          onClick={() => setStep(2)}
        >
          {t('common.next')}
        </button>
      </div>
    );
  }

  return (
    <div className="bank-cards__form">
      {type === 'bank' && (
        <div className="bank-cards__field">
          <label className="bank-cards__label">Bank</label>
          <BankSelect value={bankNo} onChange={(no, name) => { setBankNo(no); setBankName(name); }} />
        </div>
      )}

      <div className="bank-cards__field">
        <label className="bank-cards__label">
          {type === 'bank' ? 'Account number'
            : (type === 'gcash' || type === 'maya') ? 'Phone number'
            : 'Wallet address'}
        </label>
        <AccountNumberInput type={type} value={account} onChange={setAccount} />
      </div>

      <div className="bank-cards__field">
        <label className="bank-cards__label">Account name</label>
        <input
          className="bank-cards__input"
          type="text"
          value={realName}
          autoComplete="off"
          spellCheck={false}
          onChange={e => setRealName(e.target.value)}
        />
      </div>

      {err && <div className="bank-cards__form-error">{err}</div>}

      <button
        type="button"
        className="bank-cards__submit"
        disabled={busy}
        onClick={submit}
      >
        {busy ? t('common.loading') : t('common.submit')}
      </button>
    </div>
  );
}
