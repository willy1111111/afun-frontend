import React, { useState } from 'react';
import './Invite.scss';

const TIERS = [
  { label: 'Level 1 (Direct)', pct: '30%', w: '100%' },
  { label: 'Level 2', pct: '15%', w: '78%' },
  { label: 'Level 3', pct: '5%', w: '56%' },
];
const CODE = 'JD8472';
const LINK = `afun.ph/ref/${CODE}`;

export default function Invite() {
  const [copied, setCopied] = useState(false);
  const copy = (text: string) => { navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500); };
  const share = (ch: string) => {
    const msg = encodeURIComponent(`Join AFUN with my link: https://${LINK}`);
    const urls: Record<string, string> = { wa: `https://wa.me/?text=${msg}`, tg: `https://t.me/share/url?url=https://${LINK}&text=${msg}` };
    if (urls[ch]) window.open(urls[ch], '_blank');
    else copy(`https://${LINK}`);
  };

  return (
    <div className="invite">
      <h2 className="invite__title">Invite Friends</h2>
      <div className="inv-card">
        <span className="inv-card__label">Your Referral Link</span>
        <div className="inv-card__row">
          <span className="inv-card__link">{LINK}</span>
          <button className="inv-card__copy" onClick={() => copy(`https://${LINK}`)}>{copied ? 'Copied!' : 'Copy'}</button>
        </div>
        <div className="inv-card__share">
          {['wa', 'tg', 'copy'].map(c => (
            <button key={c} className={`inv-card__btn inv-card__btn--${c}`} onClick={() => share(c)}>
              {c === 'wa' ? 'WhatsApp' : c === 'tg' ? 'Telegram' : 'Copy Link'}
            </button>
          ))}
        </div>
      </div>
      <div className="inv-card">
        <span className="inv-card__label">Commission</span>
        {TIERS.map(t => (
          <div key={t.label} className="tier" style={{ width: t.w }}>
            <span>{t.label}</span><span className="tier__pct">{t.pct}</span>
          </div>
        ))}
      </div>
      <div className="inv-stats">
        {[['Total Friends', '12'], ['Total Earned', '\u20B11,840'], ['This Month', '\u20B1320']].map(([l, v]) => (
          <div key={l} className="inv-stats__item"><span className="inv-stats__label">{l}</span><span className="inv-stats__val">{v}</span></div>
        ))}
      </div>
    </div>
  );
}
