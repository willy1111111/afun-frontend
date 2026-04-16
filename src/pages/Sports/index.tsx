import { useState, useEffect } from 'react';
import { SkeletonGrid } from '../../components/Skeleton';
import './Sports.scss';

const SPORTS = ['Football', 'Basketball', 'Tennis', 'Baseball', 'Boxing', 'E-Sports'];
const UNAVAIL = new Set(['Baseball', 'Boxing', 'E-Sports']);
const MATCHES = [
  { id: 1, league: 'Premier League', home: 'Arsenal', away: 'Chelsea', h: '1.85', d: '3.40', a: '4.20', live: true, min: '64\u2019' },
  { id: 2, league: 'La Liga', home: 'Barcelona', away: 'Real Madrid', h: '2.10', d: '3.25', a: '3.50', live: true, min: '27\u2019' },
  { id: 3, league: 'Serie A', home: 'AC Milan', away: 'Juventus', h: '2.45', d: '3.10', a: '2.95', live: false, min: 'Tomorrow 20:00' },
  { id: 4, league: 'Bundesliga', home: 'Bayern', away: 'Dortmund', h: '1.55', d: '4.00', a: '5.50', live: false, min: 'Apr 18, 01:30' },
];

export default function Sports() {
  const [tab, setTab] = useState(0);
  const [loading, setLoading] = useState(true);
  const sport = SPORTS[tab];
  const live = MATCHES.filter(m => m.live);
  const upcoming = MATCHES.filter(m => !m.live);

  useEffect(() => {
    setLoading(true);
    const timer = setTimeout(() => setLoading(false), 500);
    return () => clearTimeout(timer);
  }, [tab]);

  return (
    <div className="sports-page">
      <div className="sports-tabs">
        {SPORTS.map((s, i) => (
          <span key={s} className={`stab${i === tab ? ' active' : ''}`} onClick={() => setTab(i)}>{s}</span>
        ))}
      </div>
      {loading ? (
        <SkeletonGrid count={4} />
      ) : UNAVAIL.has(sport) ? (
        <div className="coming-soon"><span>Coming Soon</span><p>{sport} betting will be available shortly</p></div>
      ) : (<>
        <h3 className="sec-title"><span className="live-dot" />Live Matches</h3>
        {live.map(m => (
          <div key={m.id} className="match-card">
            <div className="mc-head"><span className="league">{m.league}</span>{m.live && <span className="live-badge">LIVE {m.min}</span>}</div>
            <div className="mc-teams"><span>{m.home}</span><span className="vs">vs</span><span>{m.away}</span></div>
            <div className="mc-odds"><button>1 <b>{m.h}</b></button><button>X <b>{m.d}</b></button><button>2 <b>{m.a}</b></button></div>
          </div>
        ))}
        <h3 className="sec-title">Upcoming</h3>
        {upcoming.map(m => (
          <div key={m.id} className="match-card">
            <div className="mc-head"><span className="league">{m.league}</span><span className="time">{m.min}</span></div>
            <div className="mc-teams"><span>{m.home}</span><span className="vs">vs</span><span>{m.away}</span></div>
            <div className="mc-odds"><button>1 <b>{m.h}</b></button><button>X <b>{m.d}</b></button><button>2 <b>{m.a}</b></button></div>
          </div>
        ))}
      </>)}
    </div>
  );
}
