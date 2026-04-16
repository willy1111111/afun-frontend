import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../apis/services';
import { SkeletonText } from '../../components/Skeleton';
import { WalletIcon, ATMIcon, ClipboardIcon, TargetIcon, VIPIcon, UsersIcon, SecurityIcon, HelpIcon, SettingsIcon } from '../../components/Icons';
import './Profile.scss';

const ACTIONS = [{ i: WalletIcon, l: 'Deposit', p: '/deposit' }, { i: ATMIcon, l: 'Withdraw', p: '/withdraw' },
  { i: ClipboardIcon, l: 'Transactions', p: '/transactions' }, { i: TargetIcon, l: 'Bet History', p: '/bet-history' }];
const MENUS = [{ i: VIPIcon, l: 'VIP Club', p: '/vip' }, { i: UsersIcon, l: 'Invite Friends', p: '/invite' },
  { i: SecurityIcon, l: 'Security', p: '/security' }, { i: HelpIcon, l: 'Help Center', p: '/help' }, { i: SettingsIcon, l: 'Settings', p: '/settings' }];

export default function Profile() {
  const nav = useNavigate();
  const [info, setInfo] = useState<any>(null);
  useEffect(() => { api.get('/member/myInfo').then(r => setInfo(r.data)).catch(() => {}); }, []);
  const logout = () => { localStorage.removeItem('afun_token'); nav('/login'); };
  const name = info?.nickname || info?.account || '---';

  return (
    <div className="profile-page">
      <div className="profile-card">
        <div className="profile-avatar">{name.slice(0, 2).toUpperCase()}</div>
        <div><div className="profile-name">{name}</div><div className="profile-id">ID: {info?.id ?? '---'}</div></div>
      </div>
      <div className="profile-balance">
        <span className="profile-balance__label">Balance</span>
        {info ? (
          <span className="profile-balance__amount">₱{Number(info?.availableAmount ?? info?.balance ?? 0).toLocaleString('en', { minimumFractionDigits: 2 })}</span>
        ) : (
          <SkeletonText size="xl" width="60%" />
        )}
      </div>
      <div className="profile-actions">
        {ACTIONS.map(a => (
          <div key={a.l} className="profile-actions__item" onClick={() => nav(a.p)}>
            <span className="profile-actions__icon">{a.i()}</span><span>{a.l}</span>
          </div>
        ))}
      </div>
      <div className="profile-menu">
        {MENUS.map(m => (
          <div key={m.l} className="profile-menu__item" onClick={() => nav(m.p)}>
            <span className="profile-menu__icon">{m.i()}</span>
            <span className="profile-menu__label">{m.l}</span>
            <span className="profile-menu__arrow">›</span>
          </div>
        ))}
      </div>
      <button className="profile-logout" onClick={logout}>Log Out</button>
    </div>
  );
}
