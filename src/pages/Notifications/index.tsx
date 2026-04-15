import { useState } from 'react';
import { ShieldIcon, DollarIcon, BellIcon, CoinIcon, StarIcon } from '../../components/Icons';
import './Notifications.scss';

const tabs = ['All', 'System', 'Promo', 'Transaction'] as const;
const notes = [
  { id: 1, type: 'System', icon: ShieldIcon, title: 'Identity Verification Required', msg: 'Complete KYC to unlock withdrawals', time: '2h ago', unread: true },
  { id: 2, type: 'Transaction', icon: DollarIcon, title: 'Bonus Credited', msg: '\u20B1500 reload bonus added', time: '5h ago', unread: true },
  { id: 3, type: 'Promo', icon: BellIcon, title: 'New Promotion', msg: '50% Reload Bonus now available', time: 'Yesterday', unread: false },
  { id: 4, type: 'Transaction', icon: CoinIcon, title: 'Cashback Credited', msg: '\u20B1250 weekly cashback added', time: '3d ago', unread: false },
  { id: 5, type: 'Promo', icon: StarIcon, title: 'VIP Level Up!', msg: 'Congratulations on reaching VIP Silver', time: '4d ago', unread: false },
];

export default function Notifications() {
  const [tab, setTab] = useState<string>('All');
  const filtered = tab === 'All' ? notes : notes.filter(n => n.type === tab);
  const unreadCount = notes.filter(n => n.unread).length;

  return (
    <div className="notif-page">
      <header className="notif-header">
        <h1>Notifications</h1>
        {unreadCount > 0 && <span className="notif-badge">{unreadCount}</span>}
      </header>
      <div className="notif-tabs">
        {tabs.map(t => (
          <button key={t} className={`notif-tab${tab === t ? ' active' : ''}`} onClick={() => setTab(t)}>{t}</button>
        ))}
      </div>
      <ul className="notif-list">
        {filtered.map(n => (
          <li key={n.id} className={`notif-item${n.unread ? ' unread' : ''}`}>
            <span className="notif-icon">{n.icon()}</span>
            <div className="notif-body">
              <p className="notif-title">{n.title}</p>
              <p className="notif-msg">{n.msg}</p>
              <span className="notif-time">{n.time}</span>
            </div>
            {n.unread && <span className="notif-dot" />}
          </li>
        ))}
      </ul>
    </div>
  );
}
