import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../apis/services';
import { SkeletonGrid } from '../../components/Skeleton';
import './BetHistory.scss';

type Bet = { gameName: string; vendorName: string; betAmount: number; winAmount: number; betTime: string; status: number };
const TABS = ['All', 'Casino', 'Sports'] as const;
const RANGES = [{ l: 'Today', d: 0 }, { l: '7 Days', d: 7 }, { l: '30 Days', d: 30 }];
const fmt = (n: number) => `₱${Math.abs(n).toLocaleString('en', { minimumFractionDigits: 0 })}`;

export default function BetHistory() {
  const nav = useNavigate();
  const [tab, setTab] = useState(0);
  const [range, setRange] = useState(1);
  const [bets, setBets] = useState<Bet[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const end = new Date(); const start = new Date(); start.setDate(end.getDate() - RANGES[range].d);
    api.post<{ records: Bet[] }>('/gamebet/wap/queryGameBetList', {
      startTime: start.toISOString().slice(0, 10), endTime: end.toISOString().slice(0, 10),
      gameType: tab === 0 ? undefined : tab === 1 ? 1 : 2, pageNum: 1, pageSize: 50,
    }).then(r => setBets(r.data?.records ?? [])).catch(() => setBets([])).finally(() => setLoading(false));
  }, [tab, range]);

  const totalBets = bets.reduce((s, b) => s + b.betAmount, 0);
  const totalWins = bets.reduce((s, b) => s + b.winAmount, 0);
  const net = totalWins - totalBets;

  return (
    <div className="bh">
      <header className="bh-hdr"><button className="bh-back" onClick={() => nav(-1)}>&#8592;</button><span>Bet History</span></header>
      <div className="bh-tabs">{TABS.map((t, i) => <button key={t} className={`bh-tab${tab === i ? ' active' : ''}`} onClick={() => setTab(i)}>{t}</button>)}</div>
      <div className="bh-ranges">{RANGES.map((r, i) => <button key={r.l} className={`bh-range${range === i ? ' active' : ''}`} onClick={() => setRange(i)}>{r.l}</button>)}</div>
      {bets.length > 0 && (
        <div className="bh-summary">
          <div><span className="bh-summary__lbl">Total Bets</span><span>{fmt(totalBets)}</span></div>
          <div><span className="bh-summary__lbl">Total Wins</span><span className="win">{fmt(totalWins)}</span></div>
          <div><span className="bh-summary__lbl">Net P/L</span><span className={net >= 0 ? 'win' : 'lose'}>{net >= 0 ? '+' : '-'}{fmt(net)}</span></div>
        </div>
      )}
      {loading ? <SkeletonGrid count={6} /> : bets.length === 0 ? <p className="bh-empty">No bet records found</p> : (
        <div className="bh-list">{bets.map((b, i) => {
          const profit = b.winAmount - b.betAmount;
          const won = b.status === 1; const lost = b.status === 2; const pending = !won && !lost;
          return (
            <div key={i} className="bh-item">
              <div className="bh-item__left"><span className="bh-item__game">{b.gameName}</span><span className="bh-item__vendor">{b.vendorName}</span><span className="bh-item__time">{b.betTime}</span></div>
              <div className="bh-item__right">
                <span className="bh-item__bet">{fmt(b.betAmount)}</span>
                <span className={`bh-item__pnl ${won ? 'win' : lost ? 'lose' : ''}`}>{won ? '+' : lost ? '-' : ''}{fmt(profit)}</span>
                <span className={`bh-item__status ${won ? 'win' : lost ? 'lose' : 'pending'}`}>{won ? 'Won' : lost ? 'Lost' : 'Pending'}</span>
              </div>
            </div>);
        })}</div>
      )}
      <div className="bh-footer">Total Bets<span>{bets.length}</span></div>
    </div>
  );
}
