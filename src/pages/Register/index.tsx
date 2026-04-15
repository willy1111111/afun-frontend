import { useState, type FormEvent } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import './Register.scss';

export default function Register() {
  const nav = useNavigate();
  const [account, setAccount] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (password !== confirmPassword) { setError('Passwords do not match'); return; }
    setError(''); setLoading(true);
    try {
      const res = await fetch('/service/member/register', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ account, password, confirmPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Registration failed');
      nav('/login');
    } catch (err: any) {
      setError(err.message);
    } finally { setLoading(false); }
  };

  return (
    <div className="reg-page">
      <div className="reg-logo">AFUN</div>
      <form className="reg-box" onSubmit={submit}>
        <h1>Create Account</h1>
        <div className="input-wrap">
          <input placeholder="Username" value={account} onChange={e => setAccount(e.target.value)} required />
        </div>
        <div className="input-wrap">
          <input type={showPwd ? 'text' : 'password'} placeholder="Password" value={password} onChange={e => setPassword(e.target.value)} required />
          <button type="button" className="toggle" onClick={() => setShowPwd(!showPwd)}>{showPwd ? 'Hide' : 'Show'}</button>
        </div>
        <div className="input-wrap">
          <input type={showPwd ? 'text' : 'password'} placeholder="Confirm password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} required />
        </div>
        <div className="input-wrap">
          <input type="tel" placeholder="Phone number (optional)" value={phone} onChange={e => setPhone(e.target.value)} />
        </div>
        {error && <p className="reg-error">{error}</p>}
        <button className="reg-btn" disabled={loading}>{loading ? 'Registering...' : 'Register'}</button>
        <div className="reg-footer">
          <span>Already have an account?</span><Link to="/login">Login</Link>
        </div>
      </form>
    </div>
  );
}
