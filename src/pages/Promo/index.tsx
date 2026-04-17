import React, { useState, useEffect } from 'react';
import { SkeletonGrid } from '../../components/Skeleton';
import './Promo.scss';

const CATS = ['All', 'Welcome', 'Reload', 'Cashback', 'VIP'] as const;
const PROMOS = [
  { id: 1, cat: 'Welcome', title: '100% WELCOME BONUS', sub: 'P10,000 + 100 Free Spins', desc: 'Get a 100% match bonus up to P10,000 plus 100 free spins on your first deposit.', grad: 'linear-gradient(135deg,var(--brand-primary, #2dee88) 0%,#0b9d4a 100%)', end: 86400 },
  { id: 2, cat: 'Reload', title: '50% DAILY RELOAD', sub: 'Up to P5,000', desc: 'Boost your daily deposits with a 50% reload bonus. Available every day!', grad: 'linear-gradient(135deg,#6366f1 0%,#a78bfa 100%)', end: 19200 },
  { id: 3, cat: 'Cashback', title: '10% WEEKLY CASHBACK', sub: 'No Wagering Required', desc: 'Get 10% of your net losses back every week. No rollover needed.', grad: 'linear-gradient(135deg,#f59e0b 0%,#ef4444 100%)', end: 259200 },
  { id: 4, cat: 'VIP', title: 'VIP EXCLUSIVE REBATE', sub: 'Up to 1.2% Rakeback', desc: 'VIP members enjoy up to 1.2% instant rebate on every wager.', grad: 'linear-gradient(135deg,#ec4899 0%,#8b5cf6 100%)', end: 604800 },
  { id: 5, cat: 'Welcome', title: 'REFER & EARN P500', sub: 'Per Friend Deposited', desc: 'Invite friends and earn P500 for each one who makes a first deposit.', grad: 'linear-gradient(135deg,#14b8a6 0%,#0284c7 100%)', end: 172800 },
];

const fmt = (s: number) => {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
};

export default function Promo() {
  const [cat, setCat] = useState(0);
  const [timers, setTimers] = useState(PROMOS.map(p => p.end));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const t = setInterval(() => setTimers(prev => prev.map(s => Math.max(0, s - 1))), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    setLoading(true);
    const timer = setTimeout(() => setLoading(false), 500);
    return () => clearTimeout(timer);
  }, [cat]);

  const list = cat === 0 ? PROMOS : PROMOS.filter(p => p.cat === CATS[cat]);

  return (
    <div className="promo">
      <h2 className="promo__heading">Promotions</h2>
      <div className="promo__cats">
        {CATS.map((c, i) => <span key={c} className={`promo__cat${i === cat ? ' active' : ''}`} onClick={() => setCat(i)}>{c}</span>)}
      </div>
      {loading ? <SkeletonGrid count={4} /> : <div className="promo__list">
        {list.map(p => {
          const idx = PROMOS.indexOf(p);
          return (
            <div key={p.id} className="promo__card">
              <div className="promo__banner" style={{ background: p.grad }}>
                <span className="promo__title">{p.title}</span>
                <span className="promo__sub">{p.sub}</span>
              </div>
              <div className="promo__body">
                <div className="promo__timer">Ends in: <span className="promo__countdown">{fmt(timers[idx])}</span></div>
                <p className="promo__desc">{p.desc}</p>
                <button className="promo__btn">Claim Now</button>
              </div>
            </div>
          );
        })}
      </div>}
    </div>
  );
}
