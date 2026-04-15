import React, { useState, useEffect } from 'react';
import api from '../../apis/services';
import './Home.scss';

interface Game { id: number; gameName: string; logo: string; platformName: string }
interface Platform { id: number; name: string; logo: string }

const BANNERS = [
  { title: 'P10,000', sub: 'Welcome Bonus', grad: 'linear-gradient(135deg,#2dee88,#96e974)' },
  { title: '100%', sub: 'First Deposit Match', grad: 'linear-gradient(135deg,#6366f1,#a78bfa)' },
  { title: 'FREE', sub: '100 Spins Daily', grad: 'linear-gradient(135deg,#f59e0b,#ef4444)' },
];
const ACTIONS = [
  { icon: '\u{1F4B3}', label: 'Deposit' },
  { icon: '\u{1F4B0}', label: 'Withdraw' },
  { icon: '\u{1F451}', label: 'VIP' },
  { icon: '\u{1F91D}', label: 'Invite' },
];
const TABS = ['Hot', 'Slots', 'Live', 'Sports', 'Fishing', 'Lottery'];

export default function Home() {
  const [games, setGames] = useState<Game[]>([]);
  const [platforms, setPlatforms] = useState<Platform[]>([]);
  const [tab, setTab] = useState(0);
  const [dot, setDot] = useState(0);

  useEffect(() => {
    api.post<Game[]>('/game/wap/home/p/queryIndexGameList', {}).then(r => setGames(r.data || [])).catch(() => {});
    api.get<Platform[]>('/game/wap/home/queryPlatformList').then(r => setPlatforms(r.data || [])).catch(() => {});
  }, []);

  useEffect(() => {
    const t = setInterval(() => setDot(d => (d + 1) % BANNERS.length), 3000);
    return () => clearInterval(t);
  }, []);

  return (
    <div className="home">
      {/* Banner Carousel */}
      <div className="banner" style={{ background: BANNERS[dot].grad }}>
        <span className="banner__title">{BANNERS[dot].title}</span>
        <span className="banner__sub">{BANNERS[dot].sub}</span>
        <div className="banner__dots">
          {BANNERS.map((_, i) => <span key={i} className={`dot${i === dot ? ' active' : ''}`} onClick={() => setDot(i)} />)}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="actions">
        {ACTIONS.map(a => (
          <div key={a.label} className="actions__card">
            <span className="actions__icon">{a.icon}</span>
            <span className="actions__label">{a.label}</span>
          </div>
        ))}
      </div>

      {/* Category Tabs */}
      <div className="tabs">
        {TABS.map((t, i) => (
          <span key={t} className={`tabs__item${i === tab ? ' active' : ''}`} onClick={() => setTab(i)}>{t}</span>
        ))}
      </div>

      {/* Game Grid */}
      <div className="games">
        {games.map(g => (
          <div key={g.id} className="games__card">
            <img src={g.logo} alt={g.gameName} className="games__img" loading="lazy" />
            <span className="games__vendor">{g.platformName}</span>
            <div className="games__info"><span className="games__name">{g.gameName}</span></div>
          </div>
        ))}
      </div>

      {/* Provider Scroll */}
      <h3 className="section-title">Game Providers</h3>
      <div className="providers">
        {platforms.map(p => (
          <div key={p.id} className="providers__card">
            {p.logo ? <img src={p.logo} alt={p.name} className="providers__logo" /> : <span className="providers__name">{p.name}</span>}
          </div>
        ))}
      </div>
    </div>
  );
}
