import { useState } from 'react';
import './MatchDetail.scss';

const M = { home: 'Arsenal', away: 'Chelsea', hScore: 2, aScore: 1, time: '64\u2019', league: 'Premier League', live: true };
const ODDS = {
  '1X2': [{ l: 'Arsenal', o: '1.85' }, { l: 'Draw', o: '3.40' }, { l: 'Chelsea', o: '4.20' }],
  'Over/Under': [{ l: 'Over 2.5', o: '1.92' }, { l: 'Under 2.5', o: '1.88' }],
  'Both Score': [{ l: 'Yes', o: '1.72' }, { l: 'No', o: '2.05' }],
};
const STATS = [
  { l: 'Possession', h: 58, a: 42 }, { l: 'Shots', h: 14, a: 8 },
  { l: 'On Target', h: 6, a: 3 }, { l: 'Corners', h: 7, a: 4 }, { l: 'Fouls', h: 9, a: 12 },
];

export default function MatchDetail() {
  const [tab, setTab] = useState('1X2');
  const [slip, setSlip] = useState<{ l: string; o: string } | null>(null);

  return (
    <div className="md-page">
      <div className="md-header">
        <span className="md-league">{M.league}</span>
        <div className="md-score-row">
          <div className="md-team"><div className="md-badge home" />{M.home}</div>
          <div className="md-score">{M.hScore} - {M.aScore}</div>
          <div className="md-team"><div className="md-badge away" />{M.away}</div>
        </div>
        <span className="md-time">{M.live && <span className="md-live">LIVE</span>}{M.time}</span>
      </div>

      <div className="md-tabs">
        {Object.keys(ODDS).map(k => (
          <span key={k} className={`md-tab${tab === k ? ' active' : ''}`} onClick={() => setTab(k)}>{k}</span>
        ))}
      </div>

      <div className="md-odds">
        {ODDS[tab as keyof typeof ODDS].map(o => (
          <button key={o.l} className={`md-odd${slip?.l === o.l ? ' sel' : ''}`} onClick={() => setSlip(slip?.l === o.l ? null : o)}>
            <span>{o.l}</span><b>{o.o}</b>
          </button>
        ))}
      </div>

      {slip && (
        <div className="md-slip">
          <div className="md-slip-head">Bet Slip<span className="md-slip-x" onClick={() => setSlip(null)}>x</span></div>
          <div className="md-slip-row"><span>{slip.l}</span><b>{slip.o}</b></div>
          <button className="md-place">Place Bet</button>
        </div>
      )}

      <h3 className="md-stat-title">Match Statistics</h3>
      {STATS.map(s => (
        <div key={s.l} className="md-stat">
          <span className="md-sv">{s.h}</span>
          <div className="md-bar-wrap">
            <div className="md-bar home" style={{ width: `${(s.h / (s.h + s.a)) * 100}%` }} />
            <span className="md-sl">{s.l}</span>
          </div>
          <span className="md-sv">{s.a}</span>
        </div>
      ))}
    </div>
  );
}
