import { useState, useEffect, useCallback } from 'react';
import api from '../../apis/services';
import { SkeletonGrid } from '../../components/Skeleton';
import './Casino.scss';

interface Game { id: string; name: string; logo: string; platformName: string }
interface Platform { platformNo: string; platformName: string }
const TABS = ['All', 'Slots', 'Live Casino', 'Table Games', 'Fishing', 'Lottery'];

export default function Casino() {
  const [tab, setTab] = useState('');
  const [platforms, setPlatforms] = useState<Platform[]>([]);
  const [platNo, setPlatNo] = useState('');
  const [games, setGames] = useState<Game[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.get<Platform[]>('/game/wap/home/queryPlatformList').then(r => setPlatforms(r.data ?? []));
  }, []);

  const fetchGames = useCallback(async () => {
    setLoading(true);
    const r = await api.post<Game[]>('/game/wap/home/p/queryIndexGameList', {
      typeNo: tab || undefined, platformNo: platNo || undefined,
    });
    let list = r.data ?? [];
    if (search) list = list.filter((g: Game) => g.gameName?.toLowerCase().includes(search.toLowerCase()));
    setGames(list); setLoading(false);
  }, [tab, platNo, search]);

  useEffect(() => { fetchGames(); }, [fetchGames]);

  const filtered = search ? games.filter(g => g.name.toLowerCase().includes(search.toLowerCase())) : games;

  const launch = async (gameId: string) => {
    const r = await api.post<{ gameUrl: string }>('/game/wap/home/launchGame', { gameId });
    if (r.data?.gameUrl) window.open(r.data.gameUrl, '_blank');
  };

  return (
    <div className="casino-page">
      <div className="casino-search">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6b7280" strokeWidth="2">
          <circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" />
        </svg>
        <input placeholder="Search games..." value={search} onChange={e => setSearch(e.target.value)} />
      </div>
      <div className="casino-tabs">
        {TABS.map((t, i) => (
          <span key={t} className={`tab${i === tab ? ' active' : ''}`} onClick={() => setTab(i)}>{t}</span>
        ))}
      </div>
      <div className="casino-vendors">
        <span className={`chip${!platNo ? ' active' : ''}`} onClick={() => setPlatNo('')}>All</span>
        {platforms.map(p => (
          <span key={p.platformNo} className={`chip${platNo === p.platformNo ? ' active' : ''}`}
            onClick={() => setPlatNo(p.platformNo)}>{p.platformName}</span>
        ))}
      </div>
      {loading ? <SkeletonGrid count={9} /> : (
        <div className="casino-grid">
          {filtered.map(g => (
            <div key={g.id} className="game-card" onClick={() => launch(g.id)}>
              <img src={g.logo} alt={g.name} loading="lazy" />
              <span className="vendor-badge">{g.platformName}</span>
              <div className="game-overlay"><span>{g.name}</span></div>
            </div>
          ))}
          {!filtered.length && <p className="casino-empty">No games found</p>}
        </div>
      )}
    </div>
  );
}
