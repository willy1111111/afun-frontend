import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckIcon, LockIcon, CrownIcon } from '../../components/Icons';
import { SkeletonText } from '../../components/Skeleton';
import './VIP.scss';

const L = [
  { lv:1,n:'Bronze',pts:1000,cb:'2%',bd:'1,000',f:false,m:false },
  { lv:2,n:'Silver',pts:3000,cb:'3%',bd:'3,000',f:false,m:false },
  { lv:3,n:'Gold',pts:5000,cb:'5%',bd:'5,000',f:true,m:false },
  { lv:4,n:'Platinum',pts:15000,cb:'8%',bd:'10,000',f:true,m:true },
  { lv:5,n:'Diamond',pts:50000,cb:'12%',bd:'25,000',f:true,m:true },
];
const C = L[2], PTS = 2400, PCT = Math.round((PTS / C.pts) * 100);
const BEN = [
  { l:'Weekly Cashback',v:C.cb,u:true },{ l:'Birthday Bonus',v:`P${C.bd}`,u:true },
  { l:'Priority Withdrawal',v:'FAST',u:C.f },{ l:'Personal Account Manager',v:'VIP 4+',u:C.m },
];

export default function VIP() {
  const nav = useNavigate();
  const [loading, setLoading] = useState(true);
  useEffect(() => { const t = setTimeout(() => setLoading(false), 500); return () => clearTimeout(t); }, []);
  return (
    <div className="vip-page">
      <header className="vip-header"><button className="vip-back" onClick={() => nav(-1)}>&#8249;</button>VIP Club</header>
      <div className="vip-card">
        <div className="vip-card__avatar">JD</div>
        <div>{loading ? <><SkeletonText width="50%" /><SkeletonText width="40%" /></> : <><div className="vip-card__name">Juan Dela Cruz</div><div className="vip-card__level">VIP LEVEL {C.lv} / ANTAS {C.lv}</div></>}</div>
        <div className="vip-card__progress">{loading ? <SkeletonText width="100%" /> : <><span>{PTS.toLocaleString()} / {C.pts.toLocaleString()} PTS</span><span>{PCT}%</span></>}</div>
        <div className="vip-card__bar"><div style={{ width: `${PCT}%` }} /></div>
      </div>
      <h3 className="vip-section">Your VIP Benefits <span>/ Mga Benepisyo</span></h3>
      {BEN.map(b => (
        <div key={b.l} className={`vip-benefit${b.u ? '' : ' --locked'}`}>
          <div><div className="vip-benefit__label">{b.l}</div><div className="vip-benefit__value">{b.v}</div></div>
          <span className="vip-benefit__icon">{b.u ? CheckIcon() : LockIcon()}</span>
        </div>
      ))}
      <h3 className="vip-section">VIP Level Roadmap</h3>
      <div className="vip-roadmap">
        {L.map(l => (
          <div key={l.lv} className={`vip-roadmap__item${l.lv === C.lv ? ' --active' : l.lv < C.lv ? ' --done' : ''}`}>
            <div className="vip-roadmap__badge">{l.lv >= 4 ? CrownIcon() : CheckIcon()}</div>
            <div className="vip-roadmap__lv">VIP {l.lv}</div><div className="vip-roadmap__name">{l.n}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
