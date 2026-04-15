import React, { useState } from 'react';
import { RocketIcon, DepositIcon, WithdrawIcon, GamepadIcon, AccountIcon, GiftIcon } from '../../components/Icons';
import './Help.scss';

const CATS = [
  { icon: RocketIcon, label: 'Getting Started', faqs: ['How do I create an account?', 'How to verify my identity?'] },
  { icon: DepositIcon, label: 'Deposits', faqs: ['How do I deposit via GCash?', 'What is the minimum deposit?', 'How long do deposits take?'] },
  { icon: WithdrawIcon, label: 'Withdrawals', faqs: ['How do I withdraw funds?', 'What are withdrawal limits?'] },
  { icon: GamepadIcon, label: 'Games', faqs: ['What games are available?', 'How do I play live casino?', 'Are games fair?'] },
  { icon: AccountIcon, label: 'Account', faqs: ['How to reset my password?', 'How to update my profile?'] },
  { icon: GiftIcon, label: 'Bonuses', faqs: ['How do I claim bonuses?', 'What is wagering requirement?', 'Can I combine promotions?'] },
];

export default function Help() {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<number | null>(null);
  const filtered = CATS.filter(c => !q || c.label.toLowerCase().includes(q.toLowerCase()) || c.faqs.some(f => f.toLowerCase().includes(q.toLowerCase())));
  return (
    <div className="help-page">
      <h1>Help Center</h1>
      <input className="help-search" placeholder="Search for help..." value={q} onChange={e => setQ(e.target.value)} />
      <div className="help-grid">
        {filtered.map((c, i) => (
          <div key={i} className={`help-cat${open === i ? ' open' : ''}`} onClick={() => setOpen(open === i ? null : i)}>
            <span className="cat-icon">{c.icon()}</span><span>{c.label}</span><span className="arrow">{open === i ? '\u25B2' : '\u25BC'}</span>
            {open === i && <ul className="faq-list">{c.faqs.map((f, j) => <li key={j}>{f}</li>)}</ul>}
          </div>
        ))}
      </div>
    </div>
  );
}
