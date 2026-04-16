import { useState, useEffect } from 'react';
import { SkeletonText } from '../../components/Skeleton';
import './Lottery.scss';

const HISTORY = [
  { id: '#2841', date: '04/14', nums: [3, 12, 18, 27, 33, 45] },
  { id: '#2840', date: '04/13', nums: [7, 11, 22, 30, 38, 49] },
  { id: '#2839', date: '04/12', nums: [1, 9, 14, 25, 41, 47] },
];

export default function Lottery() {
  const [picked, setPicked] = useState<number[]>([]);
  const [secs, setSecs] = useState(8673);
  const [loading, setLoading] = useState(true);
  useEffect(() => { const t = setInterval(() => setSecs(s => Math.max(s - 1, 0)), 1000); return () => clearInterval(t); }, []);
  useEffect(() => { const t = setTimeout(() => setLoading(false), 500); return () => clearTimeout(t); }, []);
  const hh = String(Math.floor(secs / 3600)).padStart(2, '0');
  const mm = String(Math.floor((secs % 3600) / 60)).padStart(2, '0');
  const ss = String(secs % 60).padStart(2, '0');
  const toggle = (n: number) => setPicked(p => p.includes(n) ? p.filter(x => x !== n) : p.length < 6 ? [...p, n] : p);

  return (
    <div className="lotto-page">
      <div className="lotto-banner">
        <h2>Lotto Jackpot</h2>{loading ? <SkeletonText size="xl" width="60%" /> : <span className="prize">&#8369;50,000,000</span>}
        <div className="timer">Next Draw: <b>{hh}:{mm}:{ss}</b></div>
      </div>
      <div className="lotto-picked">{picked.length ? picked.sort((a, b) => a - b).map(n =>
        <span key={n} className="ball">{n}</span>) : <span className="hint">Pick 6 numbers</span>}
      </div>
      <div className="lotto-grid">{Array.from({ length: 49 }, (_, i) => i + 1).map(n =>
        <span key={n} className={`cell${picked.includes(n) ? ' on' : ''}`} onClick={() => toggle(n)}>{n}</span>)}
      </div>
      <button className="lotto-buy" disabled={picked.length < 6}>Buy Ticket</button>
      <h3 className="lotto-hdr">Draw History</h3>
      {HISTORY.map(h => (
        <div key={h.id} className="lotto-hist">
          <span className="hist-id">{h.id} <small>{h.date}</small></span>
          <div className="hist-nums">{h.nums.map(n => <span key={n}>{n}</span>)}</div>
        </div>
      ))}
    </div>
  );
}
