// TODO(i18n): migrate — strings still hardcoded English; consider surfacing the language picker here too.
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import SecurityCard from '../../components/SecurityCard';
import BottomSheet from '../../components/BottomSheet';
import { Toast } from '../../components/Overlay';
import { SettingsIcon, BellIcon, EmailIcon, PhoneIcon, ShieldIcon, HelpIcon, LogoutIcon } from '../../components/Icons';
import './Settings.scss';

/**
 * Settings — brief §3 mini-preferences.
 *
 * All preferences here are local-only (notifications/theme/language); the
 * canonical Account + Security live on their own pages. Data & privacy is a
 * forward-looking area: "download my data" and "delete account" are stubs
 * that surface a warning sheet so the product team can copy-drop later.
 */

const NOTIF_KEY = 'afun_notif_prefs';
const LANG_KEY = 'afun_lang';

interface NotifPrefs {
  email: boolean;
  sms: boolean;
  push: boolean;
  inapp: boolean;
}
const DEFAULT_NOTIF: NotifPrefs = { email: true, sms: false, push: true, inapp: true };

function readNotif(): NotifPrefs {
  try { return { ...DEFAULT_NOTIF, ...JSON.parse(localStorage.getItem(NOTIF_KEY) || '{}') }; }
  catch { return DEFAULT_NOTIF; }
}

function writeNotif(p: NotifPrefs): void {
  try { localStorage.setItem(NOTIF_KEY, JSON.stringify(p)); } catch { /* ignore */ }
}

const LANG_LABELS: Record<string, string> = {
  en: 'English',
  fil: 'Filipino',
  zh: '\u4E2D\u6587 (\u7B80\u4F53)',
};

export default function Settings() {
  const nav = useNavigate();
  const [notif, setNotif] = useState<NotifPrefs>(readNotif);
  const [lang, setLang] = useState<string>(() => {
    try { return localStorage.getItem(LANG_KEY) || 'en'; } catch { return 'en'; }
  });
  const [sheet, setSheet] = useState<'privacy' | 'delete' | null>(null);

  useEffect(() => { writeNotif(notif); }, [notif]);

  const flip = (k: keyof NotifPrefs) => setNotif(p => ({ ...p, [k]: !p[k] }));

  const changeLang = (code: string) => {
    setLang(code);
    try { localStorage.setItem(LANG_KEY, code); } catch { /* ignore */ }
    Toast.info(`Language set to ${LANG_LABELS[code] || code} — reload to apply.`);
  };

  const downloadData = () => {
    // Stub — emit a local JSON blob for now. Real export goes via a BE job.
    const blob = new Blob([JSON.stringify({ notif, lang, exportedAt: Date.now() }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'afun-data.json'; a.click();
    URL.revokeObjectURL(url);
    Toast.success('Partial export downloaded');
  };

  const confirmDelete = () => {
    Toast.info('Account deletion is under review — our team will email you.');
    setSheet(null);
  };

  const Toggle = ({ on, onClick, label }: { on: boolean; onClick: () => void; label: string }) => (
    <div className={`stg2-toggle ${on ? 'on' : ''}`} onClick={onClick} role="switch" aria-checked={on} aria-label={label}>
      <div className="stg2-toggle__dot" />
    </div>
  );

  return (
    <div className="stg2-page">
      <header className="stg2-hdr">
        <button className="stg2-back" onClick={() => nav(-1)} aria-label="Back">&lsaquo;</button>
        <h1>Settings</h1>
      </header>

      <div className="stg2-section-title">Preferences</div>

      <div className="stg2-card">
        <label className="stg2-field">
          <span>Language</span>
          <select className="stg2-field__input" value={lang} onChange={e => changeLang(e.target.value)}>
            {Object.entries(LANG_LABELS).map(([code, label]) => (
              <option key={code} value={code}>{label}</option>
            ))}
          </select>
        </label>
        <div className="stg2-field stg2-field--row">
          <span>Theme</span>
          <div className="stg2-theme" title="Light mode coming soon">Dark <span className="stg2-soon">soon</span></div>
        </div>
      </div>

      <div className="stg2-section-title">Notifications</div>

      <SecurityCard icon={<EmailIcon />} title="Email" subtitle="Promos, receipts, security alerts"
        action={<Toggle on={notif.email} onClick={() => flip('email')} label="Email notifications" />} />
      <SecurityCard icon={<PhoneIcon />} title="SMS" subtitle="Withdrawal codes, urgent alerts"
        action={<Toggle on={notif.sms} onClick={() => flip('sms')} label="SMS notifications" />} />
      <SecurityCard icon={<BellIcon />} title="Push" subtitle="Browser / mobile push"
        action={<Toggle on={notif.push} onClick={() => flip('push')} label="Push notifications" />} />
      <SecurityCard icon={<SettingsIcon />} title="In-app" subtitle="Banner toasts inside the app"
        action={<Toggle on={notif.inapp} onClick={() => flip('inapp')} label="In-app notifications" />} />

      <div className="stg2-section-title">Data & privacy</div>

      <SecurityCard
        icon={<ShieldIcon />}
        title="Download my data"
        subtitle="Get a copy of your local preferences"
        action={<button className="stg2-link" onClick={downloadData}>Export</button>}
      />
      <SecurityCard
        icon={<LogoutIcon />}
        title="Delete account"
        subtitle="Permanent — balance must be zero"
        action={<button className="stg2-link stg2-link--bad" onClick={() => setSheet('delete')}>Request</button>}
      />

      <div className="stg2-section-title">About</div>
      <SecurityCard icon={<HelpIcon />} title="Help center" subtitle="Support articles, contact"
        action={<span className="stg2-arrow">&rsaquo;</span>} onClick={() => nav('/help')} />
      <SecurityCard icon={<ShieldIcon />} title="Responsible gaming" subtitle="Limits, self-exclusion"
        action={<span className="stg2-arrow">&rsaquo;</span>} onClick={() => nav('/responsible-gaming')} />
      <SecurityCard icon={<SettingsIcon />} title="Terms of service" subtitle="Read the fine print"
        action={<span className="stg2-arrow">&rsaquo;</span>} onClick={() => nav('/terms')} />

      <BottomSheet open={sheet === 'delete'} onClose={() => setSheet(null)} title="Delete account">
        <div className="stg2-warn">
          <p>Deleting your account is <strong>permanent</strong>. All bet history,
             balances, and VIP progress are lost. Any remaining balance must be
             withdrawn first.</p>
          <p>Continue to file a request with our support team?</p>
          <div className="stg2-warn__actions">
            <button className="stg2-warn__btn" onClick={() => setSheet(null)}>Cancel</button>
            <button className="stg2-warn__btn stg2-warn__btn--bad" onClick={confirmDelete}>Yes, request deletion</button>
          </div>
        </div>
      </BottomSheet>
    </div>
  );
}
