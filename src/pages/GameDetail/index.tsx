import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../apis/services';
import './GameDetail.scss';

interface Game { id: string; name: string; logo: string; platformName: string; rtp?: number; category?: string; volatility?: string }

export default function GameDetail() {
  const { id } = useParams<{ id: string }>();
  const nav = useNavigate();
  const [game, setGame] = useState<Game | null>(null);
  const [similar, setSimilar] = useState<Game[]>([]);

  useEffect(() => {
    if (!id) return;
    api.post<Game>('/game/wap/home/queryGameDetail', { gameId: id }).then(r => setGame(r.data)).catch(() => {});
    api.post<Game[]>('/game/wap/home/p/queryIndexGameList', { gameId: id }).then(r => setSimilar((r.data ?? []).filter(g => g.id !== id).slice(0, 6))).catch(() => {});
  }, [id]);

  const [launching, setLaunching] = useState(false);
  const [error, setError] = useState('');
  const launch = async (demo?: boolean) => {
    const token = localStorage.getItem('afun_token');
    if (!token) {
      nav('/login');
      return;
    }
    setLaunching(true);
    setError('');
    try {
      const r = await api.post<any>('/game/wap/home/launchGame', { gameId: id, demo });
      const url = typeof r.data === 'string' ? r.data : r.data?.gameUrl;
      if (url) {
        window.location.href = url;
      } else {
        setError(r.message || 'Failed to launch game');
      }
    } catch (e: any) {
      setError(e.message || 'Network error');
    } finally {
      setLaunching(false);
    }
  };

  if (!game) return <div className="gd-loading">Loading...</div>;
  const rtp = game.rtp ?? 96.5;

  return (
    <div className="game-detail">
      <div className="gd-banner">
        <img src={game.logo} alt={game.name} />
        <div className="gd-banner__overlay" />
      </div>
      <div className="gd-body">
        <h1 className="gd-title">{game.name}</h1>
        <span className="gd-vendor">{game.platformName}</span>
        <div className="gd-rtp">
          <span className="gd-rtp__label">RTP</span>
          <span className="gd-rtp__value">{rtp}%</span>
          <div className="gd-rtp__bar"><div style={{ width: `${rtp}%` }} /></div>
        </div>
        <div className="gd-actions">
          <button className="btn-play" onClick={() => launch()} disabled={launching}>{launching ? 'Loading...' : 'Play Now'}</button>
          <button className="btn-demo" onClick={() => launch(true)} disabled={launching}>Demo</button>
        </div>
        {error && <div style={{ color: 'var(--color-error)', padding: '8px 0', fontSize: 13 }}>{error}</div>}
        <div className="gd-info">
          {[['Provider', game.platformName], ['Category', game.category ?? 'Slots'], ['RTP', `${rtp}%`], ['Volatility', game.volatility ?? 'Medium']].map(([k, v]) => (
            <div key={k} className="gd-info__item"><span className="gd-info__k">{k}</span><span className="gd-info__v">{v}</span></div>
          ))}
        </div>
        {similar.length > 0 && <>
          <h2 className="gd-section">Similar Games</h2>
          <div className="gd-similar">
            {similar.map(g => (
              <div key={g.id} className="gd-card" onClick={() => nav(`/game/${g.id}`)}>
                <img src={g.logo} alt={g.name} loading="lazy" />
                <span className="gd-card__name">{g.name}</span>
                <span className="gd-card__rtp">RTP {g.rtp ?? 96.5}%</span>
              </div>
            ))}
          </div>
        </>}
      </div>
    </div>
  );
}
