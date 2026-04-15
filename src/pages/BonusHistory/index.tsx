import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { GiftIcon, RefreshIcon, StarIcon, DollarIcon, CrownIcon } from '../../components/Icons';
import './BonusHistory.scss';

type Status = 'Claimed' | 'Pending' | 'Expired';
type Bonus = { type: string; desc: string; amount: number; date: string; status: Status; icon: () => React.JSX.Element };
const TABS: ('All' | Status)[] = ['All', 'Claimed', 'Pending', 'Expired'];
const DATA: Bonus[] = [
  { type: 'Welcome Bonus', desc: 'First Deposit', amount: 2000, date: '2026-04-10', status: 'Claimed', icon: GiftIcon },
  { type: 'Daily Reload', desc: 'Daily Promotion', amount: 500, date: '2026-04-12', status: 'Pending', icon: RefreshIcon },
  { type: 'Free Spins', desc: 'Weekly Promo', amount: 350, date: '2026-04-08', status: 'Claimed', icon: StarIcon },
  { type: 'Cashback Bonus', desc: 'Weekly Cashback', amount: 1200, date: '2026-03-28', status: 'Expired', icon: DollarIcon },
  { type: 'VIP Cashback', desc: 'VIP Exclusive', amount: 3500, date: '2026-04-14', status: 'Pending', icon: CrownIcon },
];

export default function BonusHistory() {
  const nav = useNavigate();
  const [tab, setTab] = useState(0);
  const list = tab === 0 ? DATA : DATA.filter(b => b.status === TABS[tab]);
  return (
    <div className="bnh">
      <header className="bnh-hdr"><button className="bnh-back" onClick={() => nav(-1)}>&#8592;</button><span>My Bonuses</span></header>
      <div className="bnh-tabs">{TABS.map((t, i) => <button key={t} className={`bnh-tab${tab === i ? ' active' : ''}`} onClick={() => setTab(i)}>{t}{t === 'Pending' && <em>{DATA.filter(b => b.status === 'Pending').length}</em>}</button>)}</div>
      {list.length === 0 ? <p className="bnh-empty">No bonuses found</p> : (
        <div className="bnh-list">{list.map((b, i) => (
          <div key={i} className="bnh-item">
            <span className="bnh-item__icon">{b.icon()}</span>
            <div className="bnh-item__info"><span className="bnh-item__type">{b.type}</span><span className="bnh-item__desc">{b.desc}</span><span className="bnh-item__date">{b.date}</span></div>
            <div className="bnh-item__right"><span className="bnh-item__amt">&#8369;{b.amount.toLocaleString()}</span><span className={`bnh-badge ${b.status.toLowerCase()}`}>{b.status}</span></div>
          </div>))}</div>)}
    </div>
  );
}
