import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import './ForgotPassword.scss';

export default function ForgotPassword() {
  const [contact, setContact] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setLoading(true);
    try {
      await fetch('/service/member/forgot-password', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contact }),
      });
      setSent(true);
    } finally { setLoading(false); }
  };

  return (
    <div className="login-page">
      <div className="login-logo">AFUN</div>
      <form className="login-box" onSubmit={submit}>
        <h1>Reset Password</h1>
        {sent
          ? <p className="fp-sent">A reset code has been sent. Check your inbox.</p>
          : <>
              <div className="input-wrap">
                <input placeholder="Email or phone number" value={contact} onChange={e => setContact(e.target.value)} required />
              </div>
              <button className="login-btn" disabled={loading}>{loading ? 'Sending...' : 'Send Reset Code'}</button>
            </>
        }
        <div className="login-footer"><Link to="/login">Back to Login</Link></div>
      </form>
    </div>
  );
}
