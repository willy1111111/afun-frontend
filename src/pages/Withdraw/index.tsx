// Withdrawal mainline page (PRD §9).
//
// Rebuilt per V6 withdrawal PRD:
//   - Product-grade precondition messaging (KYC / payout account / PIN),
//     never "Access denied / Tier too low" style technical copy.
//   - Trust strip directly above the submit CTA.
//   - Submit flow now routes to `/withdraw/success` (§13) so the user
//     gets an explicit "order created" moment, not a silent navigate to
//     /transactions.
//   - Empty-payout-account state points at payout-context wording per §9.5.
//
// What's deliberately NOT in this page:
//   - PIN verification at submit time (P1 — gated by `updateWithdrawPassword`
//     status detection which needs a real flag from the BE; today we fall
//     back to "account set" assumption).
//   - Realtime status streaming — §19 explicitly excludes this.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../apis/services';
import { useFetch } from '../../hooks/useFetch';
import AmountChipRow, { AmountChip } from '../../components/AmountChipRow';
import KycGate from '../../components/KycGate';
import WithdrawPinSheet from '../../components/WithdrawPinSheet';
import { track } from '../../utils/track';
import './Withdraw.scss';

const AMOUNT_CHIPS: AmountChip[] = [
  { value: 500 }, { value: 1000 }, { value: 5000 },
  { value: 10000 }, { value: 20000 }, { value: 'max' },
];

const LARGE_WITHDRAW_THRESHOLD = 50000;

interface BankAccount {
  id: number | string;
  bankName?: string;
  /** BE returns `bankNo` for wallet-style accounts (GCash / Maya / USDT) and for bank accounts the cleaned PAN. */
  bankNo?: string;
  cardNo?: string;
  accountNumber?: string;
  account?: string;
  accountName?: string;
  holderName?: string;
  realName?: string;
  /** `gcash` / `maya` / `bank` / etc — maps 1:1 to BE `withdrawAccountType`. */
  productNo?: string;
  isDefault?: boolean;
}

interface CreateWithdrawResponse { orderNo?: string }

export default function Withdraw() {
  const nav = useNavigate();
  return (
    <div className="withdraw-page" data-testid="withdraw-page">
      <header className="withdraw-page__hdr">
        <button className="withdraw-page__back" aria-label="Back" onClick={() => nav(-1)}>&larr;</button>
        <h1>Withdraw</h1>
      </header>
      {/*
        KYC gate fallback rewritten to the V6 PRD §11.2 copy — no
        technical "Access denied / Tier too low" language. Users see a
        reassuring "one step away" framing + Verify now / Back to wallet.
      */}
      <KycGate
        minTier={2}
        fallback={({ goKyc }) => (
          <div
            className="withdraw-block"
            data-testid="withdraw-block-kyc"
            role="alert"
          >
            <div className="withdraw-block__icon" aria-hidden>🪪</div>
            <h3 className="withdraw-block__title">
              Verify your account to unlock withdrawals
            </h3>
            <p className="withdraw-block__sub">
              For account safety, withdrawals are available after identity
              verification.
            </p>
            <div className="withdraw-block__actions">
              <button
                type="button"
                className="withdraw-block__primary"
                onClick={() => {
                  track('withdraw_block_kyc', {});
                  track('withdraw_click_verify_kyc', {});
                  goKyc();
                }}
              >
                Verify now
              </button>
              <button
                type="button"
                className="withdraw-block__ghost"
                onClick={() => nav('/profile')}
              >
                Back to wallet
              </button>
            </div>
          </div>
        )}
      >
        <WithdrawForm />
      </KycGate>
    </div>
  );
}

function WithdrawForm() {
  const nav = useNavigate();
  const [amount, setAmount] = useState('');
  const [bankId, setBankId] = useState<string | number | undefined>();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showConfirm, setShowConfirm] = useState(false);
  // V6.2 PRD §8 — PIN sheet state. Opens when the user clicks
  // `Withdraw now` with all preconditions met. On PIN verify success
  // the sheet hands off to `doSubmit` which performs the actual
  // create-order POST.
  const [showPinSheet, setShowPinSheet] = useState(false);

  const { data: me } = useFetch<{ availableAmount?: number; balance?: number }>(
    '/member/myInfo', { method: 'GET' },
  );
  const balance = useMemo(() => {
    const raw = (me as any)?.availableAmount ?? (me as any)?.balance ?? 0;
    const n = typeof raw === 'string' ? parseFloat(raw) : Number(raw);
    return isFinite(n) && n > 0 ? n : 0;
  }, [me]);

  const banks = useFetch<{ list?: BankAccount[]; records?: BankAccount[] } | BankAccount[]>(
    '/member/bank/list', { method: 'GET' },
  );
  const bankList: BankAccount[] = useMemo(() => {
    const raw = banks.data;
    return Array.isArray(raw) ? raw : (raw?.list ?? raw?.records ?? []);
  }, [banks.data]);

  // V6.2 PRD §7.2 — withdrawal PIN check. The canonical flag comes
  // from `/member/wallet/checkVerify`, not `/member/myInfo.withdraw`
  // (the latter is a legacy sibling that doesn't track the PIN
  // lifecycle for withdraw). We read `hasPin` explicitly so the
  // no-PIN branch below and the `Withdraw now` → PIN-sheet handoff
  // share the same truth.
  const checkVerify = useFetch<{ hasWithdrawPassword?: boolean }>(
    '/member/wallet/checkVerify', { method: 'GET' },
  );
  const hasPin = checkVerify.data?.hasWithdrawPassword === true;
  // While we're still waiting for the flag we don't want to flash
  // the no-PIN block card and then steal it back. `pinKnown` gates
  // the block render on a resolved response.
  const pinKnown = !checkVerify.loading;

  const defaultBank = useMemo(
    () => bankList.find(b => b.isDefault) ?? bankList[0],
    [bankList],
  );

  // Auto-pick: default card first, else first in list.
  useEffect(() => {
    if (!bankId && defaultBank) setBankId(defaultBank.id);
  }, [defaultBank, bankId]);

  // PRD §16 — fire view event once.
  const viewFiredRef = useRef(false);
  useEffect(() => {
    if (viewFiredRef.current) return;
    viewFiredRef.current = true;
    track('withdraw_view', { hasBank: bankList.length > 0 });
  }, [bankList.length]);

  // --- Validation ---
  const active = Number(amount);
  const valid = isFinite(active) && active >= 100 && active <= balance && !!bankId;
  const amountError =
    !amount ? null :
    !isFinite(active) ? 'Enter a valid amount' :
    active < 100 ? 'Minimum withdrawal is \u20B1100' :
    active > balance ? 'Amount exceeds available balance' :
    null;

  // --- Submit ---
  //
  // PRD §13 — success lands on a dedicated confirmation page, not a
  // silent /transactions redirect. We carry the order number + amount +
  // payout tail4 forward in location state so the success page can
  // render them without re-fetching.
  const doSubmit = useCallback(async () => {
    if (!valid || submitting) return;
    const selected = bankList.find(b => b.id === bankId);
    const rawAcct =
      (selected?.bankNo ?? selected?.cardNo ?? selected?.accountNumber ?? selected?.account ?? '')
        .toString();
    const tail4 = rawAcct.replace(/\s+/g, '').slice(-4);
    const payoutLabel = selected?.bankName ?? 'Account';

    // BE contract (`CreateWithdrawReq`, rename_all=camelCase):
    //   { amount, withdrawAccount, withdrawAccountType, bankCode?, bankOwner? }
    // The FE historically sent `{amount, paymentAccountId}` (an older
    // `/api/user/withdraw` shape), which 422'd with
    // `missing field withdrawAccount` once the new route went live.
    // We derive the required fields from the selected payout account
    // row without inventing placeholders:
    //   withdrawAccount     — the account identifier (wallet number / PAN)
    //   withdrawAccountType — 'gcash'|'maya'|'bank'|… from productNo
    //   bankOwner           — beneficiary name
    //   bankCode            — omitted for e-wallets; surfaced if present
    const withdrawAccount = rawAcct;
    const withdrawAccountType = (selected?.productNo ?? 'bank').toString();
    const bankOwner = (selected?.realName
      ?? selected?.holderName
      ?? selected?.accountName
      ?? '').toString();
    const bankCode = selected?.productNo && selected.productNo !== 'bank'
      ? undefined // e-wallets don't need a bank code
      : selected?.bankName; // fallback: use bank name until BE exposes a code column

    track('withdraw_submit', {
      amount: active,
      account_type: withdrawAccountType,
      bank_id: bankId,
    });
    setSubmitting(true);
    setError(null);
    try {
      const r = await api.post<CreateWithdrawResponse>('/pay/wap/trade/withdraw', {
        amount: active,
        withdrawAccount,
        withdrawAccountType,
        bankOwner,
        bankCode,
      });
      if (r.code !== 200 && r.code !== 0) {
        track('withdraw_submit_fail', { code: r.code, message: r.message });
        setError(r.message || 'Withdrawal could not be submitted. Please try again.');
        return;
      }
      // BE right-pads `orderNo` to CHAR(32) — trim so the success /
      // history / detail pages render a clean reference string.
      const cleanOrderNo = (r.data?.orderNo ?? '').trim();
      track('withdraw_submit_success', {
        amount: active, bank_id: bankId, order_no: cleanOrderNo,
      });
      // Balance event so AppHeader / Home hero zone deduct immediately.
      window.dispatchEvent(new CustomEvent('afun:balance', { detail: { delta: -active } }));
      nav('/withdraw/success', {
        replace: true,
        state: {
          amount: active,
          orderNo: cleanOrderNo,
          payoutLabel,
          tail4,
        },
      });
    } catch {
      track('withdraw_submit_fail', { reason: 'network' });
      setError('Network error — please try again.');
    } finally {
      setSubmitting(false);
      setShowConfirm(false);
    }
  }, [valid, submitting, active, bankId, bankList, nav]);

  const onSubmitClick = () => {
    if (!valid) return;
    // Large-amount confirm still leads — once the user acknowledges
    // the amount, the modal's Confirm button opens the PIN sheet.
    if (active >= LARGE_WITHDRAW_THRESHOLD) { setShowConfirm(true); return; }
    // V6.2 PRD §8.2 — PIN sheet before `/pay/wap/trade/withdraw`.
    setShowPinSheet(true);
  };
  // Fallback if for any reason the PIN state races with submit click:
  // the Confirm inside the large-amount modal also routes through
  // the PIN sheet.
  const continueFromLargeConfirm = () => {
    setShowConfirm(false);
    setShowPinSheet(true);
  };

  // --- Empty payout account — PRD §9.5 C + §5.2 ---
  if (!banks.loading && bankList.length === 0) {
    return (
      <div className="withdraw-block" data-testid="withdraw-block-no-account" role="alert">
        <div className="withdraw-block__icon" aria-hidden>💳</div>
        <h3 className="withdraw-block__title">Add a payout account to withdraw</h3>
        <p className="withdraw-block__sub">
          Withdrawals are sent only to your selected payout account. Add one
          to continue.
        </p>
        <div className="withdraw-block__actions">
          <button
            type="button"
            className="withdraw-block__primary"
            onClick={() => {
              track('withdraw_block_no_account', {});
              track('withdraw_click_add_account', {});
              // Carry a redirect so the bank-cards page knows to come back.
              nav('/profile/bank-cards?returnTo=/withdraw');
            }}
          >
            Add payout account
          </button>
          <button
            type="button"
            className="withdraw-block__ghost"
            onClick={() => nav('/profile')}
          >
            Back to wallet
          </button>
        </div>
      </div>
    );
  }

  // --- No withdrawal PIN — V6.2 PRD §7.4 ---
  //
  // Rendered AFTER the no-account branch: a user with no payout
  // account still needs to fix that first. Once KYC + bank are
  // clear, missing PIN becomes the next blocker.
  if (pinKnown && !hasPin) {
    return (
      <div className="withdraw-block" data-testid="withdraw-block-no-pin" role="alert">
        <div className="withdraw-block__icon" aria-hidden>🔐</div>
        <h3 className="withdraw-block__title">Set a withdrawal PIN before you withdraw</h3>
        <p className="withdraw-block__sub">
          For account safety, withdrawals require a 6-digit PIN. You{'\u2019'}ll
          enter it every time you submit a withdrawal.
        </p>
        <div className="withdraw-block__actions">
          <button
            type="button"
            className="withdraw-block__primary"
            onClick={() => {
              track('withdraw_pin_block_view', {});
              track('withdraw_pin_block_click_set', {});
              nav('/security?returnTo=/withdraw');
            }}
          >
            Set withdrawal PIN
          </button>
          <button
            type="button"
            className="withdraw-block__ghost"
            onClick={() => nav('/profile')}
          >
            Back to wallet
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* Available balance */}
      <div className="withdraw-page__balance" data-testid="withdraw-balance">
        <span className="withdraw-page__balance-label">Available balance</span>
        <span className="withdraw-page__balance-amount">
          <span className="withdraw-page__currency">{'\u20B1'}</span>
          {balance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </span>
        <p className="withdraw-page__balance-caption">
          Withdrawals are processed to your selected payout account.
        </p>
      </div>

      {/* Preflight ready checks — PRD §9.2 #3. Shown as green checks so
          the user sees "what they've already cleared" before editing the
          amount. */}
      <ul className="withdraw-page__checks" data-testid="withdraw-checks" aria-label="Withdrawal readiness">
        <li className="withdraw-page__check withdraw-page__check--ok">
          <span aria-hidden>✓</span> Identity verified
        </li>
        <li className="withdraw-page__check withdraw-page__check--ok">
          <span aria-hidden>✓</span> Default payout account on file
        </li>
        <li className={`withdraw-page__check${balance > 0 ? ' withdraw-page__check--ok' : ' withdraw-page__check--warn'}`}>
          <span aria-hidden>{balance > 0 ? '✓' : '!'}</span>
          {balance > 0 ? 'Withdrawable balance available' : 'No withdrawable balance yet'}
        </li>
        {/* V6.2 PRD §7.3 — 4th preflight. Always green at this point
            because the no-PIN branch would have early-returned; keeping
            the row visible so the user sees "this is why you're safe". */}
        <li className="withdraw-page__check withdraw-page__check--ok">
          <span aria-hidden>✓</span> Withdrawal PIN set
        </li>
      </ul>

      <section className="withdraw-page__section">
        <h2 className="withdraw-page__section-title">Quick amount</h2>
        <AmountChipRow
          chips={AMOUNT_CHIPS}
          value={amount}
          onChange={v => {
            setAmount(v);
            track('withdraw_click_amount_chip', { value: v });
          }}
          cap={balance}
        />
      </section>

      <section className="withdraw-page__section">
        <h2 className="withdraw-page__section-title">Enter amount</h2>
        <div className="withdraw-page__input-wrap">
          <span className="withdraw-page__input-currency">{'\u20B1'}</span>
          <input
            className="withdraw-page__input"
            type="text"
            inputMode="decimal"
            placeholder="0.00"
            value={amount}
            onChange={e => setAmount(e.target.value.replace(/[^\d.]/g, ''))}
          />
        </div>
        {amountError && <div className="withdraw-page__inline-error">{amountError}</div>}
      </section>

      {/* Payout account — PRD §9.5 default-first UX */}
      <section className="withdraw-page__section">
        <h2 className="withdraw-page__section-title">Payout account</h2>
        {banks.loading ? (
          <div className="withdraw-page__bank-skeleton" aria-busy="true" />
        ) : (
          <div className="withdraw-page__banks" data-testid="withdraw-banks">
            {bankList.map(b => {
              const selected = b.id === bankId;
              const rawAcct = (b.cardNo ?? b.accountNumber ?? b.account ?? '').toString();
              const last4 = rawAcct.replace(/\s+/g, '').slice(-4);
              const holder = b.holderName ?? b.accountName ?? b.realName ?? '';
              const label = b.bankName
                ?? (b.productNo && b.productNo !== 'bank' ? b.productNo.toUpperCase() : 'Account');
              return (
                <button
                  key={String(b.id)}
                  type="button"
                  className={`withdraw-page__bank${selected ? ' is-selected' : ''}`}
                  onClick={() => setBankId(b.id)}
                >
                  <span className="withdraw-page__bank-name">
                    {label}
                    {b.isDefault && <span className="withdraw-page__bank-default">· Default</span>}
                  </span>
                  <span className="withdraw-page__bank-meta">
                    {holder} · ****{last4}
                  </span>
                </button>
              );
            })}
            <button
              type="button"
              className="withdraw-page__manage-accounts"
              onClick={() => nav('/profile/bank-cards?returnTo=/withdraw')}
            >
              Manage accounts
            </button>
          </div>
        )}
      </section>

      {/* Trust strip — PRD §9.3 */}
      <ul className="withdraw-page__trust" aria-label="Withdrawal safeguards">
        <li><span aria-hidden>🔒</span>Verified account required</li>
        <li><span aria-hidden>📋</span>Tracked in withdrawal requests</li>
        <li><span aria-hidden>🏦</span>Sent only to your selected payout account</li>
      </ul>

      {error && <div className="withdraw-page__banner" role="alert">{error}</div>}

      <button
        className="withdraw-page__submit"
        disabled={!valid || submitting}
        onClick={onSubmitClick}
        data-testid="withdraw-submit"
      >
        {submitting ? <span className="withdraw-page__spinner" aria-hidden /> : 'Withdraw now'}
      </button>

      {/* Large-amount confirm — PRD §12.4 */}
      {showConfirm && (
        <div
          className="withdraw-page__modal"
          role="dialog"
          aria-modal="true"
          data-testid="withdraw-large-confirm"
        >
          <div className="withdraw-page__modal-card">
            <div className="withdraw-page__modal-warn">⚠ Large withdrawal</div>
            <p>
              You are about to withdraw{' '}
              <b>{'\u20B1'}{active.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</b>.
              {' '}Please confirm the amount and payout account before continuing.
            </p>
            <div className="withdraw-page__modal-actions">
              <button type="button" className="withdraw-page__modal-cancel" onClick={() => setShowConfirm(false)}>
                Cancel
              </button>
              <button
                type="button"
                className="withdraw-page__modal-confirm"
                onClick={continueFromLargeConfirm}
                disabled={submitting}
              >
                {submitting ? 'Submitting…' : 'Continue'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* V6.2 PRD §8 — PIN verification sheet.
          Opens on submit click once everything passed preflight.
          `onVerified` is the single entry point into `doSubmit`, so
          `/pay/wap/trade/withdraw` is never called without a
          preceding `/member/verifyWithdrawPwd` success. */}
      <WithdrawPinSheet
        open={showPinSheet}
        onCancel={() => setShowPinSheet(false)}
        onVerified={() => {
          setShowPinSheet(false);
          doSubmit();
        }}
      />
    </>
  );
}
