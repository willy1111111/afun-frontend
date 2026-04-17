import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './Security.scss';

const R = 54, C = 339.292, SCORE = 72;

export default function Security() {
  const nav = useNavigate();
  const [tfa, setTfa] = useState(false);

  return (
    <div className="sec-page">
      <header className="sec-hdr"><span className="sec-back" onClick={() => nav(-1)}>&#8592;</span>Security Settings</header>
      <div className="sec-score-card">
        <svg viewBox="0 0 120 120" className="sec-ring">
          <circle cx="60" cy="60" r={R} fill="none" stroke="#2a2d2a" strokeWidth="8" />
          <circle cx="60" cy="60" r={R} fill="none" stroke="var(--brand-primary, #2dee88)" strokeWidth="8"
            strokeDasharray={C} strokeDashoffset={C * (1 - SCORE / 100)}
            strokeLinecap="round" transform="rotate(-90 60 60)" />
          <text x="60" y="64" textAnchor="middle" fill="var(--brand-primary, #2dee88)" fontSize="28" fontWeight="800">{SCORE}</text>
        </svg>
        <div className="sec-score-label">Good</div>
        <div className="sec-score-sub">Improve your security</div>
      </div>
      <div className="sec-section-title">ACCOUNT SECURITY</div>
      <div className="sec-card">
        <div className="sec-row" onClick={() => nav('/security/password')}>
          <span>Change Password</span><span className="sec-arrow">&#8250;</span>
        </div>
        <div className="sec-row">
          <span>2FA Authentication</span>
          <div className={`sec-toggle ${tfa ? 'on' : ''}`} onClick={() => setTfa(!tfa)}><div className="sec-toggle__dot" /></div>
        </div>
        <div className="sec-row" onClick={() => nav('/security/devices')}>
          <span>Login Devices</span>
          <span className="sec-meta">2 active devices <span className="sec-arrow">&#8250;</span></span>
        </div>
      </div>
      <div className="sec-section-title">ACCOUNT BINDING</div>
      <div className="sec-card">
        <div className="sec-row">
          <span>Phone Number</span><span className="sec-badge">Linked</span>
        </div>
        <div className="sec-row">
          <span>Email</span><span className="sec-badge not">Not linked</span>
        </div>
      </div>
    </div>
  );
}
