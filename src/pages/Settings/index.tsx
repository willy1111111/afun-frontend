import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './Settings.scss';

const TOGGLES: Record<string, boolean> = { notifications: true, soundEffects: false, darkMode: true };

export default function Settings() {
  const nav = useNavigate();
  const [toggles, setToggles] = useState(TOGGLES);
  const flip = (k: string) => setToggles(p => ({ ...p, [k]: !p[k] }));

  const rows: { label: string; value?: string; key?: string; link?: string }[] = [
    { label: 'Language', value: 'English' },
    { label: 'Currency', value: 'PHP' },
    { label: 'Notifications', key: 'notifications' },
    { label: 'Sound Effects', key: 'soundEffects' },
    { label: 'Dark Mode', key: 'darkMode' },
    { label: 'About', link: '/about' },
    { label: 'Terms', link: '/terms' },
    { label: 'Privacy Policy', link: '/privacy' },
    { label: 'Responsible Gaming', link: '/responsible-gaming' },
  ];

  return (
    <div className="stg-page">
      <div className="stg-hdr">
        <span className="stg-back" onClick={() => nav(-1)}>&lsaquo;</span> Settings
      </div>
      <div className="stg-card">
        {rows.map(r => (
          <div key={r.label} className="stg-row" onClick={() => r.link && nav(r.link)}>
            <span className="stg-row__label">{r.label}</span>
            {r.value && <span className="stg-row__value">{r.value}<span className="stg-arrow">&rsaquo;</span></span>}
            {r.key && (
              <div className={`stg-toggle${toggles[r.key] ? ' on' : ''}`} onClick={() => flip(r.key!)}>
                <div className="stg-toggle__dot" />
              </div>
            )}
            {r.link && <span className="stg-arrow">&rsaquo;</span>}
          </div>
        ))}
      </div>
    </div>
  );
}
