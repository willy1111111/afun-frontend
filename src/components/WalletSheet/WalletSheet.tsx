import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../apis/services';
import { BottomSheet } from '../BottomSheet';
import './WalletSheet.scss';

export interface WalletSheetProps {
  open: boolean;
  onClose: () => void;
}

interface Balance {
  amount: number | null;
  loading: boolean;
}

interface Txn {
  id: string | number;
  type: string;
  amount: number;
  createdAt: number | string;
  status?: string;
}

function formatMoney(n: number): string {
  return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatTime(raw: number | string): string {
  const d = new Date(typeof raw === 'number' ? raw : Date.parse(raw));
  if (isNaN(d.getTime())) return '';
  return d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export const WalletSheet: React.FC<WalletSheetProps> = ({ open, onClose }) => {
  const nav = useNavigate();
  const [balance, setBalance] = useState<Balance>({ amount: null, loading: true });
  const [txns, setTxns] = useState<Txn[] | null>(null);
  const [loadError, setLoadError] = useState(false);

  // PRD §14.2.1 — Wallet balance must match Home / PaymentSuccess. We
  // hoist the fetch into a callable so the `afun:balance` event and the
  // open-toggle can both trigger a refresh from the same code path —
  // the single source of truth for the sheet's balance view.
  const refreshBalance = React.useCallback(() => {
    setBalance(prev => ({ ...prev, loading: true }));
    api
      .get<any>('/member/balance')
      .then(r => {
        const d = r?.data ?? {};
        const amt = Number(d.availableAmount ?? d.balance ?? d.available ?? 0);
        setBalance({ amount: isFinite(amt) ? amt : 0, loading: false });
        setLoadError(false);
      })
      .catch(() => {
        setBalance({ amount: 0, loading: false });
        setLoadError(true);
      });
  }, []);

  // PRD §14.2.2 — recent-transaction list. `queryTrans` returns 404 on
  // several tenants (mirrors the Transactions page issue); falling back
  // to the canonical `getRecords` keeps the sheet useful everywhere.
  const refreshTxns = React.useCallback(async () => {
    // Two-step probe identical to the Transactions page fix. Don't let a
    // 404 on the primary endpoint turn into an empty wallet sheet when
    // the alt endpoint has real data.
    let resp: any = null;
    try {
      resp = await api.post<any>('/member/wallet/queryTrans', { pageNum: 1, pageSize: 3 });
    } catch { /* fall through */ }
    if (!resp || (resp.code !== 200 && resp.code !== 0)) {
      try {
        resp = await api.post<any>('/member/wallet/getRecords', { pageNum: 1, pageSize: 3 });
      } catch {
        setTxns([]);
        return;
      }
    }
    if (!resp || (resp.code !== 200 && resp.code !== 0)) {
      setTxns([]);
      return;
    }
    const list = resp.data?.list ?? resp.data?.records ?? resp.data ?? [];
    const normalised: Txn[] = (Array.isArray(list) ? list : []).slice(0, 3).map((row: any, i: number) => ({
      id: row.id ?? row.orderNo ?? i,
      // getRecords uses businessType/changeType ints; queryTrans uses
      // type string. Normalise so the row renders a readable label.
      type: String(row.type ?? row.transType ?? row.category ?? row.remark ?? 'Transaction'),
      amount: Number(row.amount ?? row.changeAmount ?? row.money ?? 0),
      createdAt: row.createdAt ?? row.createTime ?? row.orderTime ?? row.time ?? Date.now(),
      status: row.status ?? row.state,
    }));
    setTxns(normalised);
  }, []);

  // Refetch on sheet open — amounts can change between opens.
  useEffect(() => {
    if (!open) return;
    setBalance({ amount: null, loading: true });
    setTxns(null);
    setLoadError(false);
    refreshBalance();
    refreshTxns();
  }, [open, refreshBalance, refreshTxns]);

  // PRD §14.2 + AppHeader parity — the wallet sheet must update when a
  // deposit / game result fires `afun:balance`. The AppHeader pill and
  // Home Hero zone already listen; mirroring here keeps every surface
  // that shows a balance consistent without needing a route reload.
  useEffect(() => {
    if (!open) return;
    const onEvt = () => { refreshBalance(); refreshTxns(); };
    window.addEventListener('afun:balance', onEvt);
    return () => window.removeEventListener('afun:balance', onEvt);
  }, [open, refreshBalance, refreshTxns]);

  const actions = useMemo(
    () => [
      { key: 'deposit',  label: 'Deposit',  variant: 'primary',  onClick: () => { onClose(); nav('/deposit'); } },
      { key: 'withdraw', label: 'Withdraw', variant: 'outline',  onClick: () => { onClose(); nav('/withdraw'); } },
      // Transfer: BE not ready — show disabled stub per brief.
      { key: 'transfer', label: 'Transfer', variant: 'outline',  disabled: true, onClick: () => { /* TODO(A7): wire when BE ships */ } },
      // V7 PRD §5.2 — renamed from generic "History" (which made the
      // user guess "history of what?") to "Cash flow" so it matches
      // the `/transactions` page's actual role.
      { key: 'history',  label: 'Cash flow',  variant: 'outline',  onClick: () => { onClose(); nav('/transactions'); } },
    ],
    [nav, onClose],
  );

  return (
    <BottomSheet open={open} onClose={onClose} title="Wallet" snapPoints={['auto']}>
      {/*
        A11y + test-automation hooks (PRD §14 verifiability).
        The parent BottomSheet uses `createPortal(content, document.body)`,
        so this subtree is NOT inside the page's main accessibility tree
        — snapshot tools that crawl from the app root will miss it.
        Adding `data-testid="wallet-sheet"`, `role="region"` and
        `aria-label="Wallet sheet"` lets automation find this reliably
        with `document.querySelector('[data-testid="wallet-sheet"]')` or
        an a11y-by-role lookup at the document level.
      */}
      <div
        className="wallet-sheet"
        data-testid="wallet-sheet"
        data-open={open ? 'true' : 'false'}
        role="region"
        aria-label="Wallet sheet"
      >
        <div className="wallet-sheet__balance">
          <span className="wallet-sheet__balance-label">Available balance</span>
          {balance.loading || balance.amount === null ? (
            <span className="wallet-sheet__balance-skeleton" aria-hidden />
          ) : (
            <span
              className="wallet-sheet__balance-amount"
              data-testid="wallet-sheet-balance"
            >
              <span className="wallet-sheet__currency">{'\u20B1'}</span>
              {formatMoney(balance.amount)}
            </span>
          )}
          {loadError && (
            <span className="wallet-sheet__balance-error">Couldn't load balance — pull to refresh</span>
          )}
        </div>

        <div className="wallet-sheet__actions">
          {actions.map(a => (
            <button
              key={a.key}
              type="button"
              className={`wallet-sheet__action wallet-sheet__action--${a.variant}`}
              disabled={a.disabled}
              onClick={a.onClick}
              data-testid={`wallet-sheet-action-${a.key}`}
            >
              {a.label}
            </button>
          ))}
        </div>

        <div
          className="wallet-sheet__txns"
          data-testid="wallet-sheet-txns"
          data-count={txns === null ? 'loading' : txns.length}
        >
          <h3 className="wallet-sheet__txns-title">Recent transactions</h3>
          {txns === null ? (
            <div className="wallet-sheet__txns-empty">Loading&hellip;</div>
          ) : txns.length === 0 ? (
            <div className="wallet-sheet__txns-empty">No transactions yet</div>
          ) : (
            <ul className="wallet-sheet__txns-list">
              {txns.map(t => (
                <li key={t.id} className="wallet-sheet__txn-row">
                  <div className="wallet-sheet__txn-meta">
                    <span className="wallet-sheet__txn-type">{t.type}</span>
                    <span className="wallet-sheet__txn-time">{formatTime(t.createdAt)}</span>
                  </div>
                  <span className={`wallet-sheet__txn-amount ${t.amount < 0 ? 'is-negative' : 'is-positive'}`}>
                    {t.amount < 0 ? '\u2212' : '+'}{'\u20B1'}{formatMoney(Math.abs(t.amount))}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </BottomSheet>
  );
};

export default WalletSheet;
