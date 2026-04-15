import { useState } from 'react';
import './BettingUpdates.scss';

const tabs = ['All', 'Live', 'Results'] as const;
type UpdateType = 'bet' | 'bigwin' | 'jackpot';
interface Update { id: number; user: string; avatar: string; game: string; amount: string; time: string; type: UpdateType; }

const updates: Update[] = [
  { id: 1, user: 'Juan D.', avatar: 'JD', game: 'PBA: San Miguel vs Ginebra', amount: '+P12,500', time: '12s ago', type: 'bigwin' },
  { id: 2, user: 'Maria C.', avatar: 'MC', game: 'UEFA CL: Real Madrid vs Man City', amount: 'P300', time: '35s ago', type: 'bet' },
  { id: 3, user: 'Lucky88', avatar: 'L8', game: 'Mega Ball Jackpot', amount: '+P1,250,000', time: '2m ago', type: 'jackpot' },
  { id: 4, user: 'Carlo R.', avatar: 'CR', game: 'PBA: TNT vs Meralco', amount: 'P500', time: '4m ago', type: 'bet' },
  { id: 5, user: 'Ana P.', avatar: 'AP', game: 'NBA: Lakers vs Celtics', amount: '+P8,800', time: '7m ago', type: 'bigwin' },
  { id: 6, user: 'Renz T.', avatar: 'RT', game: 'Fortune Gems Slots', amount: '+P450,000', time: '15m ago', type: 'jackpot' },
];

const tagMap: Record<UpdateType, { label: string; cls: string }> = {
  bet: { label: 'Bet Placed', cls: 'tag-bet' },
  bigwin: { label: 'Big Win', cls: 'tag-win' },
  jackpot: { label: 'Jackpot', cls: 'tag-jackpot' },
};
const filterMap: Record<string, UpdateType[]> = { All: ['bet', 'bigwin', 'jackpot'], Live: ['bet'], Results: ['bigwin', 'jackpot'] };

export default function BettingUpdates() {
  const [tab, setTab] = useState<string>('All');
  const filtered = updates.filter(u => filterMap[tab]?.includes(u.type));

  return (
    <div className="bu-page">
      <header className="bu-header"><h1>Betting Updates</h1><span className="bu-live-dot" />Live</header>
      <div className="bu-tabs">
        {tabs.map(t => <button key={t} className={`bu-tab${tab === t ? ' active' : ''}`} onClick={() => setTab(t)}>{t}</button>)}
      </div>
      <ul className="bu-list">
        {filtered.map(u => (
          <li key={u.id} className="bu-card">
            <div className="bu-avatar">{u.avatar}</div>
            <div className="bu-body">
              <div className="bu-row"><span className="bu-user">{u.user}</span><span className={`bu-tag ${tagMap[u.type].cls}`}>{tagMap[u.type].label}</span></div>
              <p className="bu-game">{u.game}</p>
              <div className="bu-row"><span className={`bu-amount${u.type !== 'bet' ? ' win' : ''}`}>{u.amount}</span><span className="bu-time">{u.time}</span></div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
