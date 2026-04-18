import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../apis/services';
import EmptyState from '../../components/EmptyState';
import { track } from '../../utils/track';
import './WithdrawHistory.scss';

/**
 * Withdrawal history list (V6 PRD §14).
 *
 * Lives at `/withdraw/history` — deliberately a sibling of the generic
 * Transactions page (§14.2 "must be independently accessible, not mixed
 * in with cash flow"). Pulls from the real BE endpoint:
 *
 *   POST /pay/wap/deposit/queryWithdrawOrderList
 *
 * (naming is a historical artifact — the endpoint is under /deposit/
 * but handles withdrawals; we're wrapping that wart here.)
 *
 * BE statuses are numeric codes. We normalise to the four product
 * status labels per §14.5: Submitted / Processing / Completed / Failed.
 */

type UIStatus = 'submitted' | 'processing' | 'completed' | 'failed';

interface WithdrawOrderDto {
  id?: number | string;
  orderNo?: string;
  /** BE uses `orderAmount` on the list endpoint; some tenants surface `amount`. */
  amount?: number | string;
  orderAmount?: number | string;
  realAmount?: number | string;
  /** BE uses `orderStatus` (int). Legacy `status` is tolerated. */
  status?: number | string;
  orderStatus?: number | string;
  createTime?: number | string;
  orderTime?: number | string;
  createdAt?: number | string;
  bankName?: string;
  modeName?: string;
  /** The account number the BE echoes back (bankAccount on detail, withdrawAccount on list). */
  cardNo?: string;
  accountNumber?: string;
  withdrawAccount?: string;
  withdrawAccountType?: string;
  bankAccount?: string;
  tail4?: string;
}

interface Row {
  key: string;
  orderNo: string;
  amount: number;
  status: UIStatus;
  createdAt: number;
  payoutLabel: string;
  tail4: string;
}

const STATUS_LABEL: Record<UIStatus, string> = {
  submitted:  'Submitted',
  processing: 'Processing',
  completed:  'Completed',
  failed:     'Failed',
};

/**
 * Normalise the BE's numeric / string status into one of our four
 * product labels. The numeric encoding matches the canonical Java
 * `WithdrawOrderStatusEnum` (also the source of `statusStr` on the
 * detail endpoint):
 *
 *   0  待审核         → submitted
 *   1  审核通过         → processing (approved, not yet paid)
 *   2  审核拒绝         → failed
 *   3  出款中           → processing
 *   4  出款成功         → completed   (terminal)
 *   5  出款失败         → failed      (terminal)
 *   6  提现回滚         → failed      (from the user's perspective)
 *   7  代付处理中       → processing
 *
 * An earlier version read `2 → completed / 3 → failed` — matching a
 * short-lived sandbox bug where mock-settle wrote the wrong codes.
 * We now align to the real dictionary so every consumer tells the
 * same story.
 */
function toUiStatus(raw: unknown): UIStatus {
  if (raw == null) return 'submitted';
  const s = String(raw).toUpperCase();
  // String aliases (for tenants that serialise the label directly).
  if (s === 'SUCCESS' || s === 'COMPLETED' || s === 'PAID' || s === '出款成功') return 'completed';
  if (s === 'FAIL' || s === 'FAILED' || s === 'REJECTED' || s === 'ROLLED_BACK'
      || s === '出款失败' || s === '审核拒绝' || s === '提现回滚') return 'failed';
  if (s === 'PROCESSING' || s === 'REVIEWING' || s === 'PENDING' || s === 'PAYING'
      || s === '审核通过' || s === '出款中' || s === '代付处理中') return 'processing';
  if (s === 'SUBMITTED' || s === 'CREATED' || s === '待审核') return 'submitted';
  // Numeric codes — canonical Java enum.
  switch (s) {
    case '0': return 'submitted';
    case '1':
    case '3':
    case '7': return 'processing';
    case '4': return 'completed';
    case '2':
    case '5':
    case '6': return 'failed';
    default:  return 'processing';
  }
}

/** Convert BE's variable field shape into the UI row. Handles:
 *   - orderNo right-padded to CHAR(32) with trailing spaces → trim
 *   - amount on list = `orderAmount`; detail uses `realAmount` or `amount`
 *   - status on list = `orderStatus`; legacy `status` still read
 *   - account fields scatter across bankAccount / withdrawAccount / cardNo
 */
function normalise(row: WithdrawOrderDto): Row {
  const rawAcct = (
    row.withdrawAccount ?? row.bankAccount ?? row.cardNo ?? row.accountNumber ?? ''
  ).toString();
  const tail4 = row.tail4 ?? rawAcct.replace(/\s+/g, '').slice(-4);
  const rawAmount = row.orderAmount ?? row.realAmount ?? row.amount;
  const amount =
    typeof rawAmount === 'number' ? rawAmount :
    rawAmount != null ? Number(rawAmount) : 0;
  const rawTime = row.createTime ?? row.orderTime ?? row.createdAt ?? 0;
  const createdAt = typeof rawTime === 'number' ? rawTime : Number(rawTime) || 0;
  const orderNo = String(row.orderNo ?? row.id ?? '').trim();
  const accountType = row.withdrawAccountType;
  const payoutLabel =
    row.bankName
    ?? row.modeName
    ?? (accountType ? accountType.toUpperCase() : 'Account');
  return {
    key: orderNo || `${createdAt}-${amount}`,
    orderNo,
    amount: isFinite(amount) ? amount : 0,
    status: toUiStatus(row.orderStatus ?? row.status),
    createdAt,
    payoutLabel,
    tail4,
  };
}

function fmtDate(ms: number): string {
  if (!ms) return '';
  const d = new Date(ms);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleString('en-US', {
    month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

export default function WithdrawHistory() {
  const nav = useNavigate();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    api.post<any>('/pay/wap/deposit/queryWithdrawOrderList', { pageNum: 1, pageSize: 30 })
      .then(r => {
        if (cancelled) return;
        if (r?.code !== 200 && r?.code !== 0) {
          setError(r?.message || 'Could not load withdrawals');
          setRows([]);
          return;
        }
        const list: WithdrawOrderDto[] = Array.isArray(r.data)
          ? r.data
          : (r.data?.records ?? r.data?.list ?? []);
        setRows(list.map(normalise));
      })
      .catch(() => {
        if (cancelled) return;
        setError('Network error — please try again.');
        setRows([]);
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  // PRD §16 view event — fires once per mount when data resolves.
  const viewFiredRef = useRef(false);
  useEffect(() => {
    if (viewFiredRef.current) return;
    if (rows == null) return;
    viewFiredRef.current = true;
    track('withdraw_history_view', { count: rows.length });
    // V7 PRD §9 — additional event under the new product name.
    // `withdraw_requests_view` is the canonical name going forward;
    // `withdraw_history_view` stays as a compatibility alias.
    track('withdraw_requests_view', { count: rows.length });
  }, [rows]);

  const empty = !loading && rows != null && rows.length === 0 && !error;

  return (
    <div className="wh-page" data-testid="withdraw-history">
      <header className="wh-page__hdr">
        <button className="wh-page__back" aria-label="Back" onClick={() => nav(-1)}>&larr;</button>
        <h1>Withdrawal requests</h1>
      </header>
      {/* V7 PRD §6.2 — subtitle establishes the page's role (approval-
          state view), and a secondary link offers the user the
          alternate "cash flow" view so the two pages explain each
          other instead of competing. */}
      <p className="wh-page__sub" data-testid="withdraw-requests-sub">
        Track each withdrawal request from submission to final result.
      </p>
      <button
        type="button"
        className="wh-page__divert"
        data-testid="withdraw-requests-divert-cashflow"
        onClick={() => {
          track('withdraw_requests_click_cash_flow', {});
          nav('/transactions?filter=WD');
        }}
      >
        Need your full wallet activity instead? <span>View cash flow →</span>
      </button>

      {loading && (
        <div className="wh-page__skeleton" aria-busy="true">
          {[0, 1, 2, 3].map(i => <div key={i} className="wh-page__skel-row" />)}
        </div>
      )}

      {error && !loading && (
        <div className="wh-page__error" role="alert">
          {error}
          <button
            type="button"
            onClick={() => { setLoading(true); setRows(null); setError(null); window.location.reload(); }}
          >
            Retry
          </button>
        </div>
      )}

      {empty && (
        <EmptyState
          glyph="🧾"
          title="No withdrawals yet"
          subtitle="Once you withdraw funds, your requests will appear here."
          cta={{ label: 'Start a withdrawal', onClick: () => nav('/withdraw') }}
        />
      )}

      {rows && rows.length > 0 && (
        <ul className="wh-page__list" data-testid="withdraw-history-list">
          {rows.map(r => (
            <li key={r.key}>
              <button
                type="button"
                className="wh-page__row"
                onClick={() => {
                  track('withdraw_detail_view', {
                    order_no: r.orderNo, status: r.status,
                  });
                  track('withdraw_request_open_detail', {
                    order_no: r.orderNo, status: r.status,
                  });
                  nav(`/withdraw/${encodeURIComponent(r.orderNo)}`);
                }}
              >
                <div className="wh-page__row-top">
                  <span className="wh-page__amount">
                    -{'\u20B1'}{r.amount.toLocaleString('en-US', {
                      minimumFractionDigits: 2, maximumFractionDigits: 2,
                    })}
                  </span>
                  <span className={`wh-page__pill wh-page__pill--${r.status}`}>
                    {STATUS_LABEL[r.status]}
                  </span>
                </div>
                <div className="wh-page__row-bottom">
                  <span className="wh-page__target">
                    {r.payoutLabel}
                    {r.tail4 && <> · ****{r.tail4}</>}
                  </span>
                  <span className="wh-page__date">{fmtDate(r.createdAt)}</span>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export { STATUS_LABEL, toUiStatus };
export type { UIStatus, Row as WithdrawRow };
