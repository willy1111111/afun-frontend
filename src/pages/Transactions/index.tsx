import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import api from '../../apis/services';
import TransactionRow, { TransactionDTO, TxnType, TxnStatus } from '../../components/TransactionRow';
import EmptyState from '../../components/EmptyState';
import { track } from '../../utils/track';
import './Transactions.scss';

type FilterKey = 'all' | 'DEP' | 'WD' | 'BONUS' | 'REBATE';
const FILTERS: { key: FilterKey; label: string }[] = [
  { key: 'all',    label: 'All' },
  { key: 'DEP',    label: 'Deposit' },
  { key: 'WD',     label: 'Withdraw' },
  { key: 'BONUS',  label: 'Bonus' },
  { key: 'REBATE', label: 'Rebate' },
];

const PAGE_SIZE = 20;

/**
 * Normalise a wide range of BE row shapes into our `TransactionDTO`.
 *
 * We can't predict the exact field names — `/member/wallet/queryWalletRecords`
 * is not in the inventory doc (brief calls it "canonical variant"), so we also
 * fall back to `/member/wallet/getRecords` and `/member/wallet/queryTrans`.
 * All three are listed REAL in inventory §C, all three share a loosely typed
 * shape. The defensive mapping below covers the common fields and silently
 * downgrades missing data.
 */
function normalise(row: any, idx: number): TransactionDTO {
  const amount = Number(row.amount ?? row.money ?? row.balance ?? 0);
  const typeRaw = String(row.type ?? row.transType ?? row.category ?? row.transTypeName ?? '').toUpperCase();
  const type: TxnType =
    typeRaw.includes('DEP') || typeRaw.includes('RECHARGE') ? 'DEP' :
    typeRaw.includes('WD') || typeRaw.includes('WITHDRAW') ? 'WD' :
    typeRaw.includes('BONUS') || typeRaw.includes('REGIST') ? 'BONUS' :
    typeRaw.includes('REBATE') || typeRaw.includes('CASHBACK') ? 'REBATE' :
    typeRaw.includes('BET') ? 'BET' :
    typeRaw.includes('WIN') ? 'WIN' :
    'OTHER';
  const statusRaw = String(row.status ?? row.state ?? '').toUpperCase();
  const status: TxnStatus =
    statusRaw.includes('SUCCESS') || statusRaw === '1' || statusRaw === 'DONE' || statusRaw === 'COMPLETED' ? 'DONE' :
    statusRaw.includes('PEND') || statusRaw === '0' || statusRaw === 'PROCESSING' ? 'PENDING' :
    'FAILED';
  return {
    id: row.id ?? row.orderNo ?? `${idx}-${row.createTime ?? Date.now()}`,
    type,
    amount,
    createdAt: row.createdAt ?? row.createTime ?? row.time ?? Date.now(),
    status,
    method: row.method ?? row.channelName ?? row.paymentName,
    orderNo: row.orderNo ?? row.platformOrderNo,
    gatewayRef: row.gatewayRef ?? row.thirdOrderNo,
  };
}

export default function Transactions() {
  const nav = useNavigate();
  // V7 — accept `?filter=WD` / `?filter=DEP` etc. as deep-link so
  // `/withdraw/history`'s "View cash flow" link can land directly on
  // the right tab. Only whitelisted values are honoured; anything
  // else falls back to `all`.
  const [sp] = useSearchParams();
  const initialFilter: FilterKey = (() => {
    const q = (sp.get('filter') ?? '').toUpperCase();
    if (q === 'DEP' || q === 'WD' || q === 'BONUS' || q === 'REBATE') return q as FilterKey;
    return 'all';
  })();
  const [filter, setFilter] = useState<FilterKey>(initialFilter);
  const [rows, setRows] = useState<TransactionDTO[]>([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [showFilter, setShowFilter] = useState(false);
  const [dateRange, setDateRange] = useState<{ start: string; end: string }>({ start: '', end: '' });
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  // V7 PRD §9 — page-level view event fires once per mount.
  const viewFiredRef = useRef(false);
  useEffect(() => {
    if (viewFiredRef.current) return;
    viewFiredRef.current = true;
    track('cash_flow_view', { initial_filter: initialFilter });
  }, [initialFilter]);

  // Reset list on filter / date change
  useEffect(() => {
    setRows([]);
    setPage(1);
    setHasMore(true);
    setError(null);
  }, [filter, dateRange.start, dateRange.end]);

  // Fetch loop
  const loadPage = useCallback(async (pageNum: number) => {
    setLoading(true);
    setError(null);
    const body: any = {
      pageNum,
      pageSize: PAGE_SIZE,
    };
    if (filter !== 'all') body.type = filter;
    if (dateRange.start) body.startTime = dateRange.start;
    if (dateRange.end) body.endTime = dateRange.end;

    // Two-step probe: the canonical endpoint `queryWalletRecords` returns
    // HTTP 404 on several tenants (wj02 confirmed via curl). `apis/services`
    // propagates that as a thrown SyntaxError when the body isn't JSON, so
    // the outer catch used to surface "Network error — please retry" and
    // the fallback `getRecords` path never ran. Wrapping each probe in its
    // own try preserves the original intent: only show the error banner
    // when BOTH endpoints actually fail.
    let resp: any = null;
    try {
      resp = await api.post<any>('/member/wallet/queryWalletRecords', body);
    } catch { /* fall through to the alt probe */ }
    if (!resp || (resp.code !== 200 && resp.code !== 0)) {
      try {
        resp = await api.post<any>('/member/wallet/getRecords', body);
      } catch {
        setError('Network error — please retry');
        setHasMore(false);
        setLoading(false);
        return;
      }
    }
    if (!resp || (resp.code !== 200 && resp.code !== 0)) {
      setError(resp?.message || 'Failed to load transactions');
      setHasMore(false);
      setLoading(false);
      return;
    }
    const raw = resp.data;
    // `getRecords` returns the list at top-level under `data`; legacy shapes
    // keep it under `list` / `records`. Support all three.
    const list: any[] = Array.isArray(raw) ? raw : (raw?.list ?? raw?.records ?? []);
    const mapped = list.map(normalise);
    setRows(prev => pageNum === 1 ? mapped : [...prev, ...mapped]);
    setHasMore(mapped.length >= PAGE_SIZE);
    setLoading(false);
  }, [filter, dateRange.start, dateRange.end]);

  useEffect(() => { loadPage(page); }, [loadPage, page]);

  // Infinite scroll
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasMore || loading) return;
    const io = new IntersectionObserver(entries => {
      if (entries[0]?.isIntersecting) setPage(p => p + 1);
    }, { rootMargin: '200px' });
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore, loading]);

  const pageRows = useMemo(() => rows, [rows]);

  return (
    <div className="tx-page" data-testid="cash-flow-page">
      <header className="tx-page__hdr">
        <button className="tx-page__back" aria-label="Back" onClick={() => nav(-1)}>&larr;</button>
        <h1>Cash flow</h1>
        <button className="tx-page__filter-btn" aria-label="Filter" onClick={() => setShowFilter(s => !s)}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
          </svg>
        </button>
      </header>

      {/* V7 PRD §6.1 — subtitle that establishes the page's role
          (wallet-amount-movement view) instead of the generic
          technical "Transactions" label. */}
      <p className="tx-page__sub">
        See how your wallet balance changed across deposits, withdrawals,
        bonuses, and rebates.
      </p>

      <div className="tx-page__tabs" role="tablist">
        {FILTERS.map(f => (
          <button
            key={f.key}
            type="button"
            role="tab"
            aria-selected={filter === f.key}
            className={`tx-page__tab${filter === f.key ? ' is-active' : ''}`}
            onClick={() => {
              setFilter(f.key);
              track('cash_flow_filter_change', { filter: f.key });
            }}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* V7 PRD §5.4 — "the withdraw tab looks like money moved but
          isn't the approval-status page" — direct the user to the
          request-status page explicitly when they land here. Only
          shows on the Withdraw tab; hidden otherwise. */}
      {filter === 'WD' && (
        <div className="tx-page__divert" data-testid="cash-flow-divert-withdraw">
          <span className="tx-page__divert-label">
            Looking for the status of a withdrawal request?
          </span>
          <button
            type="button"
            className="tx-page__divert-cta"
            onClick={() => {
              track('cash_flow_click_withdraw_requests', {});
              nav('/withdraw/history');
            }}
          >
            Open withdrawal requests
          </button>
        </div>
      )}

      {showFilter && (
        <div className="tx-page__date-drawer">
          <label>
            <span>From</span>
            <input type="date" value={dateRange.start} onChange={e => setDateRange(d => ({ ...d, start: e.target.value }))} />
          </label>
          <label>
            <span>To</span>
            <input type="date" value={dateRange.end} onChange={e => setDateRange(d => ({ ...d, end: e.target.value }))} />
          </label>
          {(dateRange.start || dateRange.end) && (
            <button type="button" className="tx-page__date-clear" onClick={() => setDateRange({ start: '', end: '' })}>
              Clear dates
            </button>
          )}
        </div>
      )}

      {error && (
        <div className="tx-page__error">
          {error}
          <button type="button" onClick={() => { setPage(1); loadPage(1); }}>Retry</button>
        </div>
      )}

      <div className="tx-page__list">
        {pageRows.map(row => (
          <TransactionRow key={String(row.id)} txn={row} />
        ))}
        {loading && pageRows.length === 0 && (
          <div className="tx-page__skeleton" aria-busy="true">
            {Array.from({ length: 6 }, (_, i) => <div key={i} className="tx-page__skeleton-row" />)}
          </div>
        )}
        {!loading && pageRows.length === 0 && !error && (
          <EmptyState
            glyph="🧾"
            title="还没有交易"
            subtitle="No transactions yet"
            cta={{ label: 'Go to Deposit', onClick: () => nav('/deposit') }}
          />
        )}
        <div ref={sentinelRef} className="tx-page__sentinel" aria-hidden />
        {loading && pageRows.length > 0 && <div className="tx-page__loading-more">Loading…</div>}
        {!hasMore && pageRows.length > 0 && <div className="tx-page__end">— end —</div>}
      </div>
    </div>
  );
}
