import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../../apis/services';
import EmptyState from '../../components/EmptyState';
import { track } from '../../utils/track';
import { STATUS_LABEL, toUiStatus, type UIStatus } from '../WithdrawHistory';
import './WithdrawDetail.scss';

/**
 * V6 PRD §14.4 — single withdrawal detail page.
 * Route: `/withdraw/:orderNo`.
 *
 * Fetches `POST /pay/wap/deposit/queryWithdrawOrderDetails` with the
 * orderNo. Renders a compact summary card with order number, time,
 * status, amount, payout account, and (if present) a human-readable
 * failure reason.
 */

/**
 * The detail endpoint exposes a different shape than the list endpoint.
 * Fields observed on wj02:
 *   orderNo / realAmount / orderStatus (int) / statusStr (zh label) /
 *   bankAccount / modeName / createTime / channelOrderNo / frontRemark
 * The older legacy shape (amount/status/bankName/cardNo/failReason) is
 * also accepted so this page doesn't fork per tenant.
 */
interface WithdrawDetailDto {
  orderNo?: string;
  amount?: number | string;
  realAmount?: number | string;
  status?: number | string;
  orderStatus?: number | string;
  statusStr?: string;
  statusText?: string;
  failReason?: string;
  frontRemark?: string;
  remark?: string;
  createTime?: number | string;
  orderTime?: number | string;
  notifyTime?: number | string;
  bankName?: string;
  modeName?: string;
  cardNo?: string;
  accountNumber?: string;
  bankAccount?: string;
  withdrawAccount?: string;
  withdrawAccountType?: string;
  holderName?: string;
  accountName?: string;
  channelFee?: number | string;
  channelOrderNo?: string | null;
}

function fmtFull(ms: number): string {
  if (!ms) return '';
  const d = new Date(ms);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleString('en-US', {
    year: 'numeric', month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

export default function WithdrawDetail() {
  const nav = useNavigate();
  const { orderNo } = useParams<{ orderNo: string }>();
  const [detail, setDetail] = useState<WithdrawDetailDto | null>(null);
  const [status, setStatus] = useState<UIStatus>('submitted');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orderNo) return;
    let cancelled = false;
    setLoading(true);
    api.post<any>('/pay/wap/deposit/queryWithdrawOrderDetails', { orderNo })
      .then(r => {
        if (cancelled) return;
        if (r?.code !== 200 && r?.code !== 0) {
          setError(r?.message || 'Could not load this withdrawal.');
          return;
        }
        const d: WithdrawDetailDto = r.data ?? {};
        setDetail(d);
        setStatus(toUiStatus(d.orderStatus ?? d.status));
      })
      .catch(() => {
        if (cancelled) return;
        setError('Network error — please try again.');
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [orderNo]);

  // PRD §16 view event.
  const firedRef = useRef(false);
  useEffect(() => {
    if (firedRef.current) return;
    if (!detail) return;
    firedRef.current = true;
    track('withdraw_detail_open', {
      order_no: detail.orderNo ?? orderNo,
      status,
    });
  }, [detail, status, orderNo]);

  if (loading) {
    return (
      <div className="wd-page">
        <header className="wd-page__hdr">
          <button className="wd-page__back" aria-label="Back" onClick={() => nav(-1)}>&larr;</button>
          <h1>Withdrawal detail</h1>
        </header>
        <div className="wd-page__skel" aria-busy="true" />
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="wd-page">
        <header className="wd-page__hdr">
          <button className="wd-page__back" aria-label="Back" onClick={() => nav(-1)}>&larr;</button>
          <h1>Withdrawal detail</h1>
        </header>
        <EmptyState
          glyph="⚠️"
          title="Couldn’t load this withdrawal"
          subtitle={error || 'The record may no longer be available.'}
          cta={{ label: 'Back to history', onClick: () => nav('/withdraw/history') }}
        />
      </div>
    );
  }

  // Prefer `realAmount` (the actually-paid-out figure BE uses in
  // settlement) then fall back to `amount`. Either can arrive as a
  // number or a stringified number.
  const rawAmount = detail.realAmount ?? detail.amount;
  const amount =
    typeof rawAmount === 'number' ? rawAmount :
    rawAmount != null ? Number(rawAmount) : 0;
  const rawAcct = (
    detail.bankAccount ?? detail.withdrawAccount ?? detail.cardNo ?? detail.accountNumber ?? ''
  ).toString();
  const tail4 = rawAcct.replace(/\s+/g, '').slice(-4);
  const holder = detail.holderName ?? detail.accountName ?? '';
  const payoutLabel = detail.bankName
    ?? detail.modeName
    ?? (detail.withdrawAccountType ? detail.withdrawAccountType.toUpperCase() : 'Account');
  const rawTime = detail.createTime ?? detail.orderTime ?? 0;
  const createdAt = typeof rawTime === 'number' ? rawTime : Number(rawTime) || 0;
  // Trim CHAR(32) trailing spaces BE returns from legacy columns.
  const orderNoDisplay = (detail.orderNo ?? orderNo ?? '').trim();

  const failCopy = status === 'failed'
    ? (detail.failReason
        || detail.frontRemark
        || detail.remark
        || 'Please contact support if the funds have not returned to your balance.')
    : null;

  return (
    <div className="wd-page" data-testid="withdraw-detail">
      <header className="wd-page__hdr">
        <button className="wd-page__back" aria-label="Back" onClick={() => nav(-1)}>&larr;</button>
        <h1>Withdrawal detail</h1>
      </header>

      <section className="wd-page__summary">
        <div className="wd-page__amount">
          <span className="wd-page__currency">{'\u20B1'}</span>
          {isFinite(amount)
            ? amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
            : '—'}
        </div>
        <span
          className={`wd-page__pill wd-page__pill--${status}`}
          data-testid="withdraw-detail-status"
        >
          {STATUS_LABEL[status]}
        </span>
      </section>

      {failCopy && (
        <section className="wd-page__fail" role="alert">
          <strong>Why it failed</strong>
          <p>{failCopy}</p>
          <button
            type="button"
            className="wd-page__fail-support"
            onClick={() => nav('/support')}
          >
            Contact support
          </button>
        </section>
      )}

      <section className="wd-page__rows">
        <Row label="Order reference" value={orderNoDisplay} mono />
        <Row label="Submitted" value={fmtFull(createdAt)} />
        <Row label="Payout account" value={`${payoutLabel}${tail4 ? ` · ****${tail4}` : ''}`} />
        {holder && <Row label="Account holder" value={holder} />}
        <Row
          label="Amount"
          value={
            isFinite(amount)
              ? `-\u20B1${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
              : '—'
          }
        />
      </section>

      <section className="wd-page__actions">
        <button
          type="button"
          className="wd-page__ghost"
          onClick={() => nav('/withdraw/history')}
        >
          Back to history
        </button>
        <button
          type="button"
          className="wd-page__primary"
          onClick={() => nav('/withdraw')}
        >
          New withdrawal
        </button>
      </section>
    </div>
  );
}

function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="wd-page__row">
      <span className="wd-page__label">{label}</span>
      <span className={`wd-page__value${mono ? ' wd-page__value--mono' : ''}`}>
        {value || '—'}
      </span>
    </div>
  );
}
