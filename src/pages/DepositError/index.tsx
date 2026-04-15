import { useNavigate, useSearchParams } from 'react-router-dom';
import './DepositError.scss';

const TIPS = [
  { title: 'Check your GCash balance', sub: 'Suriin ang iyong balanse sa GCash' },
  { title: 'Ensure account is verified', sub: 'Tiyaking verified ang account' },
  { title: 'Try a different payment method', sub: 'Subukan ang ibang paraan ng bayad' },
];

export default function DepositError() {
  const nav = useNavigate();
  const [params] = useSearchParams();
  const code = params.get('code') || 'E-4021';
  const msg = params.get('msg') || 'Payment declined by provider';
  return (
    <div className="de">
      <div className="de__icon">&#10005;</div>
      <h1 className="de__title">Deposit Failed</h1>
      <p className="de__subtitle">Hindi Matagumpay ang Deposito</p>

      <div className="de__card">
        <span className="de__label">Error Code / Code ng Error</span>
        <span className="de__code">{code}</span>
        <p className="de__msg">{msg}</p>
        <p className="de__msg">Tinanggihan ng provider ang bayad</p>
      </div>

      <div className="de__tips">
        <h3 className="de__tips-title">Try these solutions / Subukan ang mga solusyon ito</h3>
        {TIPS.map((t, i) => (
          <div key={i} className="de__tip">
            <span className="de__check">&#10003;</span>
            <div><b>{t.title}</b><span>{t.sub}</span></div>
          </div>
        ))}
      </div>

      <button className="de__retry" onClick={() => nav('/deposit')}>&#8635; Try Again / Subukan Muli</button>
      <button className="de__support" onClick={() => nav('/support')}>&#9742; Contact Support / Makipag-ugnayan</button>
    </div>
  );
}
