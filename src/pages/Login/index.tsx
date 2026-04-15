import { useState, type FormEvent } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import './Login.scss';

export default function Login() {
  const nav = useNavigate();
  const [account, setAccount] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      const res = await fetch('/service/member/login', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ account, password }),
      });
      const data = await res.json();
      if (data.code !== 200) throw new Error(data.message || 'Login failed');
      const token = data.data?.accessToken ?? data.data?.token ?? data.token;
      if (!token) throw new Error('No token received');
      localStorage.setItem('afun_token', token);
      nav('/');
    } catch (err: any) {
      setError(err.message);
    } finally { setLoading(false); }
  };

  return (
    <div className="login-page">
      <div className="login-logo">AFUN</div>
      <form className="login-box" onSubmit={submit}>
        <h1>Welcome Back</h1>
        <div className="input-wrap">
          <input placeholder="Phone number or email" value={account} onChange={e => setAccount(e.target.value)} required />
        </div>
        <div className="input-wrap">
          <input type={showPwd ? 'text' : 'password'} placeholder="Password" value={password} onChange={e => setPassword(e.target.value)} required />
          <button type="button" className="toggle" onClick={() => setShowPwd(!showPwd)}>{showPwd ? 'Hide' : 'Show'}</button>
        </div>
        {error && <p style={{ color: '#ef4444', fontSize: 13, marginBottom: 12 }}>{error}</p>}
        <button className="login-btn" disabled={loading}>{loading ? 'Logging in...' : 'Login'}</button>
        <div className="login-footer">
          <span>Don't have an account?</span><Link to="/register">Register</Link>
        </div>
      </form>
      <p className="login-compliance">Licensed by PAGCOR. 21+ only. Play responsibly.</p>
    </div>
  );
}
