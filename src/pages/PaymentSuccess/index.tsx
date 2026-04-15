import { useNavigate, useSearchParams } from 'react-router-dom';
import './PaymentSuccess.scss';

export default function PaymentSuccess() {
  const nav = useNavigate();
  const [sp] = useSearchParams();
  const amount = Number(sp.get('amount') || 1000);
  const txnId = sp.get('txn') || 'TXN-2025011501';

  return (
    <div className="ps">
      <div className="ps__icon">&#10003;</div>
      <h1 className="ps__title">Deposit Successful!</h1>
      <p className="ps__sub">Matagumpay na Deposito!</p>
      <p className="ps__amount">&#8369;{amount.toLocaleString('en', { minimumFractionDigits: 2 })}</p>
      <div className="ps__details">
        <div className="ps__row">
          <span className="ps__label">Transaction ID<br /><small>ID ng Transaksyon</small></span>
          <span className="ps__val">#{txnId}</span>
        </div>
        <div className="ps__row">
          <span className="ps__label">Payment Method<br /><small>Paraan ng Bayad</small></span>
          <span className="ps__val">GCash</span>
        </div>
        <div className="ps__row">
          <span className="ps__label">Status<br /><small>Katayuan</small></span>
          <span className="ps__badge">Completed / Natapos</span>
        </div>
      </div>
      <button className="ps__btn" onClick={() => nav('/')}>Go to Home / Bumalik sa Home</button>
      <button className="ps__link" onClick={() => nav('/transactions')}>View History / Tingnan ang Kasaysayan</button>
    </div>
  );
}
