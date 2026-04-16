import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../apis/services';
import { GCashIcon, MayaIcon, BankIcon, CoinIcon, ZapIcon, MoneyBagIcon, ReceiptIcon } from '../../components/Icons';
import './Deposit.scss';

const METHODS = [
  { key: 'gcash', icon: GCashIcon, label: 'GCash' },
  { key: 'maya', icon: MayaIcon, label: 'Maya' },
  { key: 'bank', icon: BankIcon, label: 'Bank' },
  { key: 'coins', icon: CoinIcon, label: 'Coins.ph' },
];
const AMOUNTS = [100, 300, 500, 1000, 3000, 5000];

export default function Deposit() {
  const nav = useNavigate();
  const [balance, setBalance] = useState(0);
  const [method, setMethod] = useState('gcash');
  const [amount, setAmount] = useState(100);
  const [custom, setCustom] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState('');

  useEffect(() => { api.get('/member/myInfo').then(r => {
    const b = r.data?.availableAmount ?? r.data?.balance ?? 0;
    setBalance(typeof b === 'string' ? parseFloat(b) : b);
  }).catch(() => {}); }, []);

  const active = custom ? Number(custom) : amount;
  const valid = active >= 50 && active <= 500000;

  const handleDeposit = async () => {
    if (!valid || submitting) return;
    setSubmitting(true);
    try {
      const r = await api.post('/pay/wap/trade/pay', {
        amount: active,
        paymentMerchantId: 1,
        modeId: 1,
      });
      if (r.code === 200) {
        setSuccess(`Deposit of \u20B1${active.toLocaleString()} successful!`);
        // Refresh balance
        const info = await api.get('/member/myInfo');
        const b = info.data?.availableAmount ?? info.data?.balance ?? 0;
        setBalance(typeof b === 'string' ? parseFloat(b) : b);
        setCustom('');
      } else {
        alert(r.message || 'Deposit failed');
      }
    } catch {
      alert('Network error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="deposit">
      <div className="deposit__header">
        <span className="deposit__back" onClick={() => nav(-1)}>&larr;</span>
        <span>Deposit / Mag-deposito</span>
      </div>
      <div className="deposit__balance">
        <span className="deposit__balance-label">Current Balance / Kasalukuyang Balanse</span>
        <span className="deposit__balance-amount">&#8369;{Number(balance).toLocaleString('en', { minimumFractionDigits: 2 })}</span>
      </div>
      <h4 className="deposit__section">Payment Method / Paraan ng Pagbabayad</h4>
      <div className="deposit__methods">
        {METHODS.map(m => (
          <div key={m.key} className={`deposit__method${method === m.key ? ' active' : ''}`} onClick={() => setMethod(m.key)}>
            <span className="deposit__method-icon">{m.icon()}</span><span>{m.label}</span>
          </div>
        ))}
      </div>
      <h4 className="deposit__section">Quick Amount / Mabilis na Halaga</h4>
      <div className="deposit__amounts">
        {AMOUNTS.map(a => (
          <button key={a} className={`deposit__amt${!custom && amount === a ? ' active' : ''}`}
            onClick={() => { setAmount(a); setCustom(''); }}>&#8369;{a.toLocaleString()}</button>
        ))}
      </div>
      <h4 className="deposit__section">Enter Amount / Ilagay ang Halaga</h4>
      <div className="deposit__input-wrap">
        <span className="deposit__peso">&#8369;</span>
        <input className="deposit__input" type="number" placeholder="0.00"
          value={custom} onChange={e => setCustom(e.target.value)} />
      </div>
      <span className="deposit__hint">Min: &#8369;50 / Max: &#8369;500,000</span>
      {success && <div style={{ background: 'var(--color-success)', color: '#000', padding: '12px', borderRadius: 8, marginBottom: 12, textAlign: 'center', fontWeight: 600 }}>{success}</div>}
      <button className="deposit__submit" disabled={!valid || submitting} onClick={handleDeposit}>{submitting ? 'Processing...' : 'Deposit Now'}</button>
      <div className="deposit__info">
        <div><span className="deposit__info-icon">{ZapIcon()}</span><b>Instant Credit</b> - Funds available immediately</div>
        <div><span className="deposit__info-icon">{MoneyBagIcon()}</span><b>Minimum Deposit:</b> &#8369;50</div>
        <div><span className="deposit__info-icon">{ReceiptIcon()}</span><b>Zero Fees</b> - No processing charges</div>
      </div>
    </div>
  );
}
