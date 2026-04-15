import React from 'react';
import './Terms.scss';

const SECTIONS = [
  { id: 'general', title: '1. General Terms', body: 'By accessing AFUN, you agree to these terms. You must be at least 18 years old or the legal gambling age in your jurisdiction. AFUN reserves the right to modify these terms at any time. Continued use constitutes acceptance of updated terms.' },
  { id: 'account', title: '2. Account Rules', body: 'Each user may hold only one account. You are responsible for maintaining the confidentiality of your login credentials. Sharing accounts, using VPNs to bypass restrictions, or providing false information may result in immediate account suspension and forfeiture of funds.' },
  { id: 'betting', title: '3. Betting Rules', body: 'All bets are final once confirmed. AFUN reserves the right to void bets placed in error or in violation of our rules. Maximum payouts apply per event. System malfunctions void all related plays. Bet history is available in your account dashboard.' },
  { id: 'bonuses', title: '4. Bonuses & Promotions', body: 'Bonuses are subject to wagering requirements before withdrawal. Unless stated otherwise, the default wagering requirement is 20x the bonus amount. Bonus abuse, including multi-accounting or arbitrage, will result in forfeiture. AFUN reserves the right to revoke bonuses at any time.' },
  { id: 'privacy', title: '5. Privacy Policy', body: 'We collect personal data necessary to provide our services and comply with regulatory requirements. Your data is encrypted and stored securely. We do not sell personal information to third parties. You may request data deletion by contacting support.' },
  { id: 'responsible', title: '6. Responsible Gaming', body: 'AFUN is committed to responsible gaming. You can set deposit limits, loss limits, and session time reminders in your account settings. Self-exclusion options are available for 24 hours, 7 days, 30 days, or permanently. If you need help, contact our support team or visit responsible gambling resources.' },
];

export default function Terms() {
  return (
    <div className="terms-page">
      <h1>Terms &amp; Conditions</h1>
      <p className="terms-updated">Last updated: April 15, 2026</p>
      <nav className="terms-toc">
        {SECTIONS.map(s => <a key={s.id} href={`#${s.id}`}>{s.title}</a>)}
      </nav>
      <div className="terms-content">
        {SECTIONS.map(s => (
          <section key={s.id} id={s.id}>
            <h2>{s.title}</h2>
            <p>{s.body}</p>
          </section>
        ))}
      </div>
    </div>
  );
}
