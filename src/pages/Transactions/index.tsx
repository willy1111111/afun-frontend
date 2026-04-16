import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { TxInIcon, TxOutIcon } from '../../components/Icons';
import { SkeletonGrid } from '../../components/Skeleton';
import './Transactions.scss';

type Tx = { type: 'deposit' | 'withdraw' | 'bonus'; method: string; date: string; amount: number; status: string };
const TABS = ['All', 'Deposit', 'Withdraw', 'Bonus'] as const;
const DATA: Tx[] = [
  { type: 'deposit', method: 'GCash', date: 'Jan 15, 2025 14:32', amount: 1000, status: 'Completed' },
  { type: 'withdraw', method: 'GCash', date: 'Jan 15, 2025 12:18', amount: -500, status: 'Completed' },
  { type: 'deposit', method: 'PayMaya', date: 'Jan 15, 2025 09:45', amount: 2500, status: 'Processing' },
  { type: 'deposit', method: 'GCash', date: 'Jan 14, 2025 20:15', amount: 750, status: 'Completed' },
  { type: 'withdraw', method: 'Bank Transfer', date: 'Jan 14, 2025 16:30', amount: -1200, status: 'Completed' },
  { type: 'bonus', method: 'Welcome Bonus', date: 'Jan 14, 2025 11:22', amount: 3000, status: 'Completed' },
];

export default function Transactions() {
  const nav = useNavigate();
  const [tab, setTab] = useState<string>('All');
  const [loading, setLoading] = useState(true);
  const list = tab === 'All' ? DATA : DATA.filter(t => t.type === tab.toLowerCase());

  useEffect(() => {
    setLoading(true);
    const timer = setTimeout(() => setLoading(false), 500);
    return () => clearTimeout(timer);
  }, [tab]);

  return (
    <div className="tx-page">
      <div className="tx-header"><button className="tx-back" onClick={() => nav(-1)}>&#8592;</button><span>Transactions</span></div>
      <div className="tx-tabs">{TABS.map(t => <button key={t} className={`tx-tab${tab === t ? ' active' : ''}`} onClick={() => setTab(t)}>{t}</button>)}</div>
      {loading ? <SkeletonGrid count={6} /> : list.length === 0 ? <div className="tx-empty">No transactions found</div> : (
        <div className="tx-list">{list.map((t, i) => (
          <div key={i} className="tx-item">
            <div className={`tx-icon ${t.type}`}>{t.amount >= 0 ? TxInIcon() : TxOutIcon()}</div>
            <div className="tx-info"><div className="tx-method">{t.method}</div><div className="tx-date">{t.date}</div></div>
            <div className="tx-right">
              <div className={`tx-amount ${t.amount >= 0 ? 'pos' : 'neg'}`}>{t.amount >= 0 ? '+' : ''}&#8369;{Math.abs(t.amount).toLocaleString('en', { minimumFractionDigits: 2 })}</div>
              <div className={`tx-status ${t.status.toLowerCase()}`}>{t.status}</div>
            </div>
          </div>
        ))}</div>
      )}
    </div>
  );
}
