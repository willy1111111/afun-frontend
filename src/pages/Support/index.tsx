import React, { useState } from 'react';
import { ChatIcon, EmailIcon, TelegramIcon, PhoneIcon, SendIcon } from '../../components/Icons';
import './Support.scss';

const CONTACTS = [
  { label: 'Live Chat', icon: ChatIcon, color: 'var(--brand-primary, #2dee88)', href: '#' },
  { label: 'Email', icon: EmailIcon, color: '#6366f1', href: 'mailto:support@afun.com' },
  { label: 'Telegram', icon: TelegramIcon, color: '#29b6f6', href: 'https://t.me/afun_support' },
  { label: 'WhatsApp', icon: PhoneIcon, color: '#25d366', href: 'https://wa.me/afun' },
];
const CHIPS = ['Withdrawal issue', 'Deposit help', 'Bonus question', 'Account'];

export default function Support() {
  const [msg, setMsg] = useState('');
  return (
    <div className="sup">
      <header className="sup-hd"><span className="sup-dot" />AFUN SUPPORT &mdash; Online</header>
      <div className="sup-contacts">{CONTACTS.map(c => (
        <a key={c.label} href={c.href} className="sup-btn" style={{ background: c.color }}>{c.icon()} {c.label}</a>
      ))}</div>
      <div className="sup-hours">Operating Hours: 24/7 Live Support</div>
      <div className="sup-chat">
        <div className="sup-bubble sup-bot">Magandang araw! Kumusta kita?<br />Good day! How can I help you today?</div>
      </div>
      <div className="sup-chips">{CHIPS.map(c => <button key={c} className="sup-chip" onClick={() => setMsg(c)}>{c}</button>)}</div>
      <form className="sup-bar" onSubmit={e => e.preventDefault()}>
        <input value={msg} onChange={e => setMsg(e.target.value)} placeholder="Type a message / Mag-type ng mensahe" />
        <button type="submit" className="sup-send">{SendIcon()}</button>
      </form>
    </div>
  );
}
