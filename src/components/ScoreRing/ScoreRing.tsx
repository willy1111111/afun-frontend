import React from 'react';
import './ScoreRing.scss';

export interface ScoreTip {
  key: string;
  label: string;
  points: number;
  done: boolean;
}

export interface ScoreRingProps {
  /** Already-computed score in [0..100]. */
  score: number;
  /** Tip list — used both to render below the ring and to label the ring. */
  tips?: ScoreTip[];
  /** Short summary under the numeric score. */
  caption?: string;
}

const R = 54;
const CIRC = 2 * Math.PI * R; // 339.29…

function bandLabel(score: number): { label: string; tone: 'bad' | 'warn' | 'good' } {
  if (score >= 85) return { label: 'Excellent', tone: 'good' };
  if (score >= 60) return { label: 'Good',      tone: 'good' };
  if (score >= 30) return { label: 'Fair',      tone: 'warn' };
  return { label: 'At risk',                    tone: 'bad'  };
}

export const ScoreRing: React.FC<ScoreRingProps> = ({ score, tips, caption }) => {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const offset = CIRC * (1 - clamped / 100);
  const band = bandLabel(clamped);

  return (
    <div className={`score-ring score-ring--${band.tone}`}>
      <svg viewBox="0 0 120 120" className="score-ring__svg" role="img" aria-label={`Security score ${clamped} of 100`}>
        <circle cx="60" cy="60" r={R} fill="none" stroke="#2a2d2a" strokeWidth="8" />
        <circle
          cx="60" cy="60" r={R} fill="none"
          stroke="currentColor" strokeWidth="8" strokeLinecap="round"
          strokeDasharray={CIRC}
          strokeDashoffset={offset}
          transform="rotate(-90 60 60)"
        />
        <text x="60" y="58" textAnchor="middle" fill="currentColor"
          fontSize="28" fontWeight="800">{clamped}</text>
        <text x="60" y="78" textAnchor="middle" fill="#9ca3af"
          fontSize="10" fontWeight="600" letterSpacing="1">/ 100</text>
      </svg>
      <div className="score-ring__meta">
        <div className="score-ring__band">{band.label}</div>
        {caption && <div className="score-ring__caption">{caption}</div>}
      </div>
      {tips && tips.length > 0 && (
        <ul className="score-ring__tips">
          {tips.map(t => (
            <li key={t.key} className={`score-ring__tip${t.done ? ' score-ring__tip--done' : ''}`}>
              <span className="score-ring__bullet" aria-hidden>{t.done ? '\u2713' : '+'}</span>
              <span className="score-ring__tip-label">{t.label}</span>
              <span className="score-ring__tip-pts">+{t.points}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default ScoreRing;
