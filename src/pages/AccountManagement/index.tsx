import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldIcon } from '../../components/Icons';
import './AccountManagement.scss';

export default function AccountManagement() {
  const nav = useNavigate();
  const [form, setForm] = useState({ username: '', email: '', phone: '' });
  const set = (k: string, v: string) => setForm(p => ({ ...p, [k]: v }));

  return (
    <div className="acm-page">
      <div className="acm-hdr">
        <span className="acm-back" onClick={() => nav(-1)}>&lsaquo;</span>
        <span>Account Management</span>
        <span className="acm-badge">Active</span>
      </div>

      <div className="acm-avatar-section">
        <div className="acm-avatar-ring">
          <div className="acm-avatar-placeholder">+</div>
        </div>
        <span className="acm-avatar-hint">Tap to upload avatar</span>
      </div>

      <div className="acm-card">
        <div className="acm-card__title">Personal Information</div>
        {(['username', 'email', 'phone'] as const).map(k => (
          <div key={k} className="acm-field">
            <label className="acm-field__label">{k.charAt(0).toUpperCase() + k.slice(1)}</label>
            <input
              className="acm-field__input"
              placeholder={`Enter ${k}`}
              value={form[k]}
              onChange={e => set(k, e.target.value)}
            />
          </div>
        ))}
      </div>

      <div className="acm-info-card">
        <div className="acm-info-card__icon">{ShieldIcon()}</div>
        <div>
          <div className="acm-info-card__title">AES-256 Encryption</div>
          <div className="acm-info-card__sub">Your account data is protected</div>
        </div>
      </div>

      <button className="acm-save" onClick={() => nav(-1)}>Save Changes</button>
    </div>
  );
}
