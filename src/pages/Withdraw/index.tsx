import { useState } from 'react';
import './Withdraw.scss';

const METHODS = ['GCash', 'Maya', 'Bank Transfer'];
const AMOUNTS = [100, 300, 500, 1000, 3000, 5000];

export default function Withdraw() {
  const [method, setMethod] = useState(0);
  const [amount, setAmount] = useState('');
  const [account, setAccount] = useState('');

  return (
    <div className="wd">
      <header className="wd__hd"><span className="wd__back" onClick={() => history.back()}>&#8249;</span>Withdraw</header>
      <div className="wd__bal"><span className="wd__bal-label">Available Balance</span><span className="wd__bal-amt">&#8369;12,500.00</span></div>
      <div className="wd__methods">{METHODS.map((m, i) => (
        <span key={m} className={`wd__chip${i === method ? ' active' : ''}`} onClick={() => setMethod(i)}>{m}</span>
      ))}</div>
      <div className="wd__field">
        <label>Amount</label>
        <input type="number" placeholder="Min ₱100" value={amount} onChange={e => setAmount(e.target.value)} />
      </div>
      <div className="wd__quicks">{AMOUNTS.map(a => (
        <span key={a} className={`wd__qbtn${amount === String(a) ? ' active' : ''}`} onClick={() => setAmount(String(a))}>&#8369;{a.toLocaleString()}</span>
      ))}</div>
      <div className="wd__field">
        <label>{METHODS[method]} Account Number</label>
        <input placeholder="Enter account number" value={account} onChange={e => setAccount(e.target.value)} />
      </div>
      <button className="wd__submit" disabled={!amount || !account}>Withdraw</button>
      <p className="wd__info">Processing time: 5-30 minutes</p>
    </div>
  );
}
