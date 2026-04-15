import { useState, useEffect, useRef } from 'react';
import './SlotVisual.scss';

const CATS = ['Classic', 'Video', 'Progressive', 'Megaways'] as const;
const SLOTS = [
  { id: 1, name: 'Gates of Olympus', img: '/slots/gates.webp', rtp: 96.5, hot: true },
  { id: 2, name: 'Sweet Bonanza', img: '/slots/sweet.webp', rtp: 96.48 },
  { id: 3, name: 'Starlight Princess', img: '/slots/star.webp', rtp: 96.5, hot: true },
  { id: 4, name: 'Big Bass Bonanza', img: '/slots/bass.webp', rtp: 96.71 },
  { id: 5, name: 'Wolf Gold', img: '/slots/wolf.webp', rtp: 96.01 },
  { id: 6, name: 'Book of Dead', img: '/slots/book.webp', rtp: 96.21 },
  { id: 7, name: 'Gonzos Quest', img: '/slots/gonzo.webp', rtp: 95.97 },
  { id: 8, name: 'Reactoonz', img: '/slots/react.webp', rtp: 96.51, hot: true },
  { id: 9, name: 'Money Train 3', img: '/slots/money.webp', rtp: 96.1 },
];

export default function SlotVisual() {
  const [cat, setCat] = useState(0);
  const [jackpot, setJackpot] = useState(1_284_750.42);
  const reqRef = useRef(0);

  useEffect(() => {
    const tick = () => {
      setJackpot(j => j + Math.random() * 2.5);
      reqRef.current = requestAnimationFrame(tick);
    };
    reqRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(reqRef.current);
  }, []);

  return (
    <div className="sv">
      <div className="sv-banner">
        <div className="sv-banner__text">
          <h1>Hot Slots</h1>
          <p>Spin to win big jackpots</p>
          <button className="btn-primary">Play Now</button>
        </div>
        <div className="sv-banner__glow" />
      </div>
      <div className="sv-jackpot">
        <span className="sv-jackpot__label">Progressive Jackpot</span>
        <span className="sv-jackpot__value gradient-text">
          &#8369;{jackpot.toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </span>
      </div>
      <div className="sv-cats">
        {CATS.map((c, i) => (
          <span key={c} className={`chip${i === cat ? ' active' : ''}`} onClick={() => setCat(i)}>{c}</span>
        ))}
      </div>
      <h2 className="sv-heading">Popular Slots</h2>
      <div className="sv-grid">
        {SLOTS.map(s => (
          <div key={s.id} className="sv-card">
            <img src={s.img} alt={s.name} loading="lazy" />
            <span className="sv-card__rtp">{s.rtp}% RTP</span>
            {s.hot && <span className="sv-card__hot">HOT</span>}
            <div className="sv-card__overlay"><span>{s.name}</span></div>
          </div>
        ))}
      </div>
    </div>
  );
}
