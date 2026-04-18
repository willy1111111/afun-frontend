import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BottomSheet } from '../BottomSheet';
import api from '../../apis/services';
import { track } from '../../utils/track';
import './WithdrawPinSheet.scss';

export interface WithdrawPinSheetProps {
  open: boolean;
  /** Called when user cancels or dismisses the sheet (no PIN submitted). */
  onCancel: () => void;
  /**
   * Called ONLY after `verifyWithdrawPwd` returns code=200 for the entered
   * PIN. The withdraw page then chains the actual create-order POST.
   * Receives the raw PIN so the caller can decide whether to pass it on
   * (current BE `/pay/wap/trade/withdraw` doesn't want it, but a future
   * endpoint might — keeping the option open is free).
   */
  onVerified: (pin: string) => void;
}

const PIN_LENGTH = 6;

/**
 * V6.2 PRD §8 — withdrawal PIN verification sheet.
 *
 * Rendered as a BottomSheet directly above the Withdraw submit button.
 * When `open` goes true we:
 *   1. Prompt 6-digit PIN input (numeric keypad on mobile),
 *   2. POST `/member/verifyWithdrawPwd { password }`,
 *   3. On success → `onVerified(pin)` — the caller then calls
 *      `/pay/wap/trade/withdraw`,
 *   4. On failure → inline error, PIN field cleared for retry,
 *   5. `Forgot PIN?` jumps to `/security?returnTo=/withdraw` so the
 *      user can reset and flow straight back.
 *
 * The sheet never holds the PIN longer than needed — once verified the
 * caller gets it for the current submission and we drop it on close.
 *
 * Decisions locked by PRD §4 (option C):
 *   - Fired on EVERY submit, not just large amounts.
 *   - Never bypassed. Network error → retry, no silent skip.
 */
export default function WithdrawPinSheet({ open, onCancel, onVerified }: WithdrawPinSheetProps) {
  const nav = useNavigate();
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Reset state every time the sheet opens so a previous error or
  // leftover PIN never lingers into the next attempt.
  const viewFiredRef = useRef(false);
  useEffect(() => {
    if (!open) {
      setPin('');
      setError(null);
      setVerifying(false);
      viewFiredRef.current = false;
      return;
    }
    if (!viewFiredRef.current) {
      viewFiredRef.current = true;
      track('withdraw_pin_check_view', {});
    }
    // Focus the input on open — on mobile this raises the numeric keypad.
    window.setTimeout(() => inputRef.current?.focus(), 120);
  }, [open]);

  const onChange = (v: string) => {
    // Digits-only, capped at PIN_LENGTH.
    const digits = v.replace(/\D+/g, '').slice(0, PIN_LENGTH);
    setPin(digits);
    if (error) setError(null);
  };

  const canSubmit = pin.length === PIN_LENGTH && !verifying;

  const onSubmit = async () => {
    if (!canSubmit) return;
    setVerifying(true);
    setError(null);
    track('withdraw_pin_check_submit', { length: pin.length });
    try {
      const r = await api.post<any>('/member/verifyWithdrawPwd', { password: pin });
      if (r?.code !== 200 && r?.code !== 0) {
        // BE's message in the not-set race is `"withdraw password not set"`
        // — surface it with the set-PIN escape hatch rather than a bare error.
        const msg = (r?.message ?? '').toString().toLowerCase();
        if (msg.includes('not set')) {
          setError('You need to set a withdrawal PIN first.');
        } else {
          setError('Incorrect PIN. Please try again.');
        }
        track('withdraw_pin_check_fail', { reason: r?.message ?? 'unknown' });
        setPin('');
        return;
      }
      track('withdraw_pin_check_success', {});
      // Hand off to the caller — it's responsible for the actual
      // withdraw POST. Clearing local state here would fight the
      // sheet's unmount path, so we leave the PIN in state and the
      // parent closes the sheet normally.
      onVerified(pin);
    } catch {
      setError('We couldn\u2019t verify your PIN. Please try again.');
      track('withdraw_pin_check_fail', { reason: 'network' });
    } finally {
      setVerifying(false);
    }
  };

  const onForgot = () => {
    track('withdraw_pin_click_forgot', {});
    onCancel();
    nav('/security?returnTo=/withdraw');
  };

  return (
    <BottomSheet open={open} onClose={onCancel} title="Enter your withdrawal PIN" snapPoints={['auto']}>
      <div
        className="withdraw-pin-sheet"
        data-testid="withdraw-pin-sheet"
        data-open={open ? 'true' : 'false'}
      >
        <p className="withdraw-pin-sheet__sub">
          This confirms the withdrawal to your selected payout account.
        </p>

        <div className="withdraw-pin-sheet__input-wrap">
          <input
            ref={inputRef}
            className="withdraw-pin-sheet__input"
            type="password"
            inputMode="numeric"
            autoComplete="off"
            maxLength={PIN_LENGTH}
            value={pin}
            onChange={e => onChange(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') onSubmit(); }}
            aria-label="Withdrawal PIN"
            data-testid="withdraw-pin-input"
          />
          {/* Dot markers show how many digits have been entered — PIN
              is masked but the user still needs a progress signal. */}
          <div className="withdraw-pin-sheet__dots" aria-hidden>
            {Array.from({ length: PIN_LENGTH }, (_, i) => (
              <span
                key={i}
                className={`withdraw-pin-sheet__dot${i < pin.length ? ' is-filled' : ''}`}
              />
            ))}
          </div>
        </div>

        {error && (
          <div className="withdraw-pin-sheet__error" role="alert" data-testid="withdraw-pin-error">
            {error}
          </div>
        )}

        <button
          type="button"
          className="withdraw-pin-sheet__forgot"
          onClick={onForgot}
        >
          Forgot PIN?
        </button>

        <div className="withdraw-pin-sheet__actions">
          <button
            type="button"
            className="withdraw-pin-sheet__ghost"
            onClick={onCancel}
            disabled={verifying}
          >
            Cancel
          </button>
          <button
            type="button"
            className="withdraw-pin-sheet__primary"
            onClick={onSubmit}
            disabled={!canSubmit}
            data-testid="withdraw-pin-confirm"
          >
            {verifying ? 'Verifying\u2026' : 'Confirm withdrawal'}
          </button>
        </div>
      </div>
    </BottomSheet>
  );
}
