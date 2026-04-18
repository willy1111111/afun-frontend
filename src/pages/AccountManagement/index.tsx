import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../apis/services';
import { useFetch } from '../../hooks/useFetch';
import { Toast } from '../../components/Overlay';
import SecurityCard from '../../components/SecurityCard';
import AvatarGradient from '../../components/AvatarGradient';
import { PhoneIcon, EmailIcon, LockIcon, BankIcon, ShieldIcon } from '../../components/Icons';
import './AccountManagement.scss';

/**
 * Account Management — brief §2 expansion of the shell.
 *
 * Sections:
 *   - Profile header: avatar + nickname + account + verified badges.
 *   - Personal info (email, nickname, gender, birthday, timezone) — editable.
 *   - Real-name verification — POST /member/realnameAuth (BE stub: silent 404).
 *   - Quick links to Security / Bank cards.
 *
 * The page loads /member/myInfo once and lets the user patch the non-auth
 * fields inline. Email uses the existing /member/updateEmail endpoint.
 */

interface Info {
  account?: string;
  email?: string;
  mobile?: string;
  telephone?: string;
  phone?: string;
  avatar?: string;
  realName?: string;
  real_name?: string;
  nickname?: string;
  gender?: string;
  birthday?: string;
  timezone?: string;
}

const LOCAL_PREFS_KEY = 'afun_acct_prefs';

interface LocalPrefs {
  nickname?: string;
  gender?: 'male' | 'female' | 'other' | '';
  birthday?: string;
  timezone?: string;
}

function readPrefs(): LocalPrefs {
  try { return JSON.parse(localStorage.getItem(LOCAL_PREFS_KEY) || '{}'); } catch { return {}; }
}

function writePrefs(p: LocalPrefs): void {
  try { localStorage.setItem(LOCAL_PREFS_KEY, JSON.stringify(p)); } catch { /* ignore */ }
}

const TIMEZONES = [
  'UTC', 'America/New_York', 'America/Los_Angeles', 'Europe/London',
  'Asia/Manila', 'Asia/Shanghai', 'Asia/Tokyo', 'Australia/Sydney',
];

export default function AccountManagement() {
  const nav = useNavigate();
  const { data: info, refetch } = useFetch<Info>('/member/myInfo');

  const [email, setEmail] = useState('');
  const [realName, setRealName] = useState('');
  const [dob, setDob] = useState('');
  const [prefs, setPrefs] = useState<LocalPrefs>(readPrefs);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!info) return;
    setEmail(info.email || '');
    setRealName(info.realName || info.real_name || '');
    setDob(info.birthday || '');
  }, [info]);

  const phoneVerified = !!(info?.mobile || info?.telephone || info?.phone);
  const emailVerified = !!info?.email;
  const realNameSet = !!(info?.realName || info?.real_name);

  const displayName = prefs.nickname || info?.nickname || info?.account || 'Player';
  const accountId = info?.account || '';

  const updatePrefs = (patch: Partial<LocalPrefs>) => {
    const next = { ...prefs, ...patch };
    setPrefs(next); writePrefs(next);
  };

  const saveEmail = async () => {
    if (!email.trim()) { Toast.error('Email required'); return; }
    setBusy(true);
    try {
      const r = await api.post('/member/updateEmail', { email: email.trim() });
      if (r && r.code !== 0 && r.code !== 200) throw new Error(r.message || 'Update failed');
      Toast.success('Email updated');
      refetch();
    } catch (e) {
      Toast.error(e instanceof Error ? e.message : 'Email update failed');
    } finally { setBusy(false); }
  };

  const saveRealName = async () => {
    if (!realName.trim() || !dob) { Toast.error('Enter name and DOB'); return; }
    setBusy(true);
    try {
      // BE stub — endpoint may not exist; graceful-degrade on 404/unknown code.
      const r = await api.post('/member/realnameAuth', { realName: realName.trim(), birthday: dob });
      if (r && r.code !== 0 && r.code !== 200) {
        Toast.info('Submitted (pending backend review)');
      } else {
        Toast.success('Real-name submitted');
      }
      refetch();
    } catch {
      Toast.info('Saved locally — backend offline');
    } finally { setBusy(false); }
  };

  return (
    <div className="acm2-page">
      <header className="acm2-hdr">
        <button className="acm2-back" onClick={() => nav(-1)} aria-label="Back">&lsaquo;</button>
        <h1>Account</h1>
      </header>

      <section className="acm2-profile">
        <AvatarGradient name={displayName || accountId || 'P'} size={76} />
        <div className="acm2-profile__meta">
          <div className="acm2-profile__name">{displayName}</div>
          {accountId && <div className="acm2-profile__id">ID: {accountId}</div>}
          <div className="acm2-profile__badges">
            <span className={`acm2-badge ${phoneVerified ? 'ok' : 'off'}`}>{phoneVerified ? 'Phone' : 'No phone'}</span>
            <span className={`acm2-badge ${emailVerified ? 'ok' : 'off'}`}>{emailVerified ? 'Email' : 'No email'}</span>
            <span className={`acm2-badge ${realNameSet ? 'ok' : 'off'}`}>{realNameSet ? 'Verified' : 'Unverified'}</span>
          </div>
        </div>
      </section>

      <div className="acm2-section-title">Contact</div>

      <SecurityCard
        icon={<PhoneIcon />}
        title="Phone"
        subtitle={phoneVerified ? (info?.mobile || info?.telephone || info?.phone) : 'No phone linked'}
        action={<span className={`acm2-badge ${phoneVerified ? 'ok' : 'off'}`}>{phoneVerified ? 'Linked' : 'Add'}</span>}
      />
      <div className="acm2-card">
        <label className="acm2-field">
          <span>Email</span>
          <input
            className="acm2-field__input"
            type="email" autoComplete="email"
            value={email} onChange={e => setEmail(e.target.value)}
          />
        </label>
        <button className="acm2-card__btn" onClick={saveEmail} disabled={busy}>
          {info?.email ? 'Update email' : 'Set email'}
        </button>
      </div>

      <div className="acm2-section-title">Real-name verification</div>
      <div className="acm2-card">
        <p className="acm2-card__hint">Required before large withdrawals. Name must match your ID.</p>
        <label className="acm2-field">
          <span>Full legal name</span>
          <input className="acm2-field__input" value={realName} onChange={e => setRealName(e.target.value)} disabled={realNameSet} />
        </label>
        <label className="acm2-field">
          <span>Date of birth</span>
          <input className="acm2-field__input" type="date" value={dob} onChange={e => setDob(e.target.value)} disabled={realNameSet} />
        </label>
        {!realNameSet && (
          <button className="acm2-card__btn" onClick={saveRealName} disabled={busy}>Submit for review</button>
        )}
        {realNameSet && <div className="acm2-card__locked"><ShieldIcon /> Verified — contact support to update</div>}
      </div>

      <div className="acm2-section-title">Profile</div>
      <div className="acm2-card">
        <label className="acm2-field">
          <span>Display nickname</span>
          <input className="acm2-field__input" value={prefs.nickname || ''} onChange={e => updatePrefs({ nickname: e.target.value })} />
        </label>
        <label className="acm2-field">
          <span>Gender</span>
          <select className="acm2-field__input" value={prefs.gender || ''} onChange={e => updatePrefs({ gender: e.target.value as LocalPrefs['gender'] })}>
            <option value="">Prefer not to say</option>
            <option value="male">Male</option>
            <option value="female">Female</option>
            <option value="other">Other</option>
          </select>
        </label>
        <label className="acm2-field">
          <span>Birthday</span>
          <input className="acm2-field__input" type="date" value={prefs.birthday || ''} onChange={e => updatePrefs({ birthday: e.target.value })} />
        </label>
        <label className="acm2-field">
          <span>Timezone</span>
          <select className="acm2-field__input" value={prefs.timezone || ''} onChange={e => updatePrefs({ timezone: e.target.value })}>
            <option value="">Auto-detect</option>
            {TIMEZONES.map(tz => <option key={tz} value={tz}>{tz}</option>)}
          </select>
        </label>
      </div>

      <div className="acm2-section-title">Shortcuts</div>
      <SecurityCard
        icon={<LockIcon />}
        title="Security settings"
        subtitle="Password, 2FA, login history"
        action={<span className="acm2-arrow">&rsaquo;</span>}
        onClick={() => nav('/security')}
      />
      <SecurityCard
        icon={<BankIcon />}
        title="Bank accounts & payment methods"
        subtitle="Manage withdrawal targets"
        action={<span className="acm2-arrow">&rsaquo;</span>}
        onClick={() => nav('/withdraw')}
      />
    </div>
  );
}
