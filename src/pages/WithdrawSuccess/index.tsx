import React, { useEffect, useRef } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { track } from '../../utils/track';
import './WithdrawSuccess.scss';

interface WithdrawSuccessState {
  amount: number;
  orderNo: string;
  payoutLabel: string;
  tail4: string;
}

/**
 * Withdrawal submission confirmation (V6 PRD §13).
 *
 * Landed on via `nav('/withdraw/success', { state })` from the withdraw
 * form after a 200 from `/pay/wap/trade/withdraw`. Purpose is trust, not
 * conversion — so the primary action is "View withdrawal history" and
 * the secondary is "Back to wallet". Deliberately no "Play again" or
 * "Deposit more" push here per §13.3.
 *
 * If someone hits this URL without state (deep-link / refresh), we
 * bounce to the history page rather than show an empty card — there's
 * nothing useful to render without the submission context.
 */
export default function WithdrawSuccess() {
  const nav = useNavigate();
  const loc = useLocation();
  const state = loc.state as WithdrawSuccessState | null;

  // PRD §16 — view event. Ref-guard so a React.StrictMode double-mount
  // doesn't fire twice.
  const firedRef = useRef(false);
  useEffect(() => {
    if (firedRef.current) return;
    if (!state) return;
    firedRef.current = true;
    track('withdraw_success_view', {
      amount: state.amount,
      order_no: state.orderNo,
    });
  }, [state]);

  if (!state) {
    return <Navigate to="/withdraw/history" replace />;
  }

  const formatted = state.amount.toLocaleString('en-US', {
    minimumFractionDigits: 2, maximumFractionDigits: 2,
  });

  return (
    <div className="withdraw-success" data-testid="withdraw-success">
      <section className="withdraw-success__hero">
        <div className="withdraw-success__check" aria-hidden>
          <svg viewBox="0 0 48 48">
            <polyline points="12,25 21,34 36,16" />
          </svg>
        </div>
        <h1 className="withdraw-success__title">Withdrawal submitted</h1>
        <p className="withdraw-success__sub">
          We’ve received your request and sent it for review.
        </p>
      </section>

      <section
        className="withdraw-success__summary"
        data-testid="withdraw-success-summary"
        aria-label="Withdrawal summary"
      >
        <div className="withdraw-success__row">
          <span className="withdraw-success__label">Amount</span>
          <span className="withdraw-success__value">
            <span className="withdraw-success__currency">{'\u20B1'}</span>
            {formatted}
          </span>
        </div>
        <div className="withdraw-success__row">
          <span className="withdraw-success__label">To</span>
          <span className="withdraw-success__value">
            {state.payoutLabel}
            {state.tail4 && <> · ****{state.tail4}</>}
          </span>
        </div>
        {state.orderNo && (
          <div className="withdraw-success__row">
            <span className="withdraw-success__label">Reference</span>
            <span className="withdraw-success__value withdraw-success__value--mono">
              {state.orderNo}
            </span>
          </div>
        )}
      </section>

      <section className="withdraw-success__actions">
        <button
          type="button"
          className="withdraw-success__primary"
          onClick={() => {
            track('withdraw_success_click_history', { order_no: state.orderNo });
            nav('/withdraw/history');
          }}
        >
          View withdrawal requests
        </button>
        <button
          type="button"
          className="withdraw-success__ghost"
          onClick={() => {
            track('withdraw_success_click_wallet', { order_no: state.orderNo });
            nav('/profile');
          }}
        >
          Back to wallet
        </button>
      </section>

      <p className="withdraw-success__footnote">
        Track status anytime under <strong>Withdrawal requests</strong>.
      </p>
    </div>
  );
}
