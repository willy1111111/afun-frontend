import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './ResponsibleGaming.scss';

const QUIZ = ['Do you spend more on gaming than you can afford?', 'Have you tried to cut back on gaming but couldn\'t?', 'Do you feel anxious or irritable when not gaming?'];

export default function ResponsibleGaming() {
  const nav = useNavigate();
  const [ans, setAns] = useState<(boolean | null)[]>([null, null, null]);
  const [limit, setLimit] = useState('');
  const [reminder, setReminder] = useState(false);
  const [excluded, setExcluded] = useState(false);
  const score = ans.filter(a => a === true).length;
  const done = ans.every(a => a !== null);

  return (
    <div className="rg-page">
      <div className="rg-hdr"><span className="rg-back" onClick={() => nav(-1)}>&lsaquo;</span> Play Responsibly</div>

      <section className="rg-card">
        <h3>Self-Assessment</h3>
        {QUIZ.map((q, i) => (
          <div key={i} className="rg-q">
            <span>{q}</span>
            <div className="rg-q__btns">
              {['Yes', 'No'].map(v => (
                <button key={v} className={ans[i] === (v === 'Yes') ? 'active' : ''} onClick={() => setAns(p => p.map((a, j) => j === i ? v === 'Yes' : a))}>{v}</button>
              ))}
            </div>
          </div>
        ))}
        {done && <p className="rg-result">{score === 0 ? 'Your habits look healthy.' : score <= 1 ? 'Consider setting limits below.' : 'We recommend seeking support.'}</p>}
      </section>

      <section className="rg-card">
        <h3>Deposit Limit</h3>
        <div className="rg-limit">
          <input type="number" placeholder="Daily limit (PHP)" value={limit} onChange={e => setLimit(e.target.value)} />
          <button className="rg-btn" onClick={() => limit && alert(`Limit set to PHP ${limit}`)}>Set</button>
        </div>
      </section>

      <section className="rg-card">
        <div className="rg-row"><span>Session Time Reminder</span>
          <div className={`rg-toggle${reminder ? ' on' : ''}`} onClick={() => setReminder(!reminder)}><div className="rg-toggle__dot" /></div>
        </div>
        <div className="rg-row"><span>Self-Exclusion (6 months)</span>
          <div className={`rg-toggle${excluded ? ' on' : ''}`} onClick={() => { if (!excluded && !confirm('This will lock your account for 6 months. Proceed?')) return; setExcluded(!excluded); }}><div className="rg-toggle__dot" /></div>
        </div>
      </section>

      <section className="rg-card">
        <h3>Need Help?</h3>
        <p className="rg-help">PAGCOR Hotline: <a href="tel:88SEF7529">8888-7529</a></p>
        <p className="rg-help">Problem Gambling: <a href="tel:09178197529">0917-819-7529</a></p>
      </section>

      <p className="rg-compliance">Licensed and regulated by PAGCOR. Gaming is for 21+ only. Play within your means.</p>
    </div>
  );
}
