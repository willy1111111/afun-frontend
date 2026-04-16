import { useState, useEffect, useCallback } from 'react';
import api from '../../apis/services';
import { SkeletonGrid } from '../../components/Skeleton';
import './Casino.scss';

interface Game { gameId: string; gameName: string; logo: string; platformNo: string; platformName: string }
interface Platform { platformNo: string; platformName: string }

// Map tab names to catalog category_code
const CATEGORIES = [
  { label: 'All', code: '' },
  { label: 'Slots', code: 'SLOTS' },
  { label: 'Live Casino', code: 'LIVE' },
  { label: 'Table Games', code: 'TABLE' },
  { label: 'Fishing', code: 'FISH' },
  { label: 'Arcade', code: 'ARCADE' },
  { label: 'Poker', code: 'POKER' },
  { label: 'Bingo', code: 'BINGO' },
];

export default function Casino() {
  const [category, setCategory] = useState('');
  const [platforms, setPlatforms] = useState<Platform[]>([]);
  const [platNo, setPlatNo] = useState('');
  const [games, setGames] = useState<Game[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);

  // Load platforms (filtered by selected category's vendors)
  useEffect(() => {
    api.get<Platform[]>('/game/wap/home/queryPlatformList').then(r => setPlatforms(r.data ?? []));
  }, []);

  const fetchGames = useCallback(async () => {
    setLoading(true);
    const r = await api.post<Game[]>('/game/wap/home/p/queryIndexGameList', {
      typeNo: category || undefined,
      platformNo: platNo || undefined,
      pageSize: 60,
    });
    setGames(r.data ?? []);
    setLoading(false);
  }, [category, platNo]);

  useEffect(() => { fetchGames(); }, [fetchGames]);

  // Filter by search locally
  const filtered = search
    ? games.filter(g => (g.gameName || '').toLowerCase().includes(search.toLowerCase()))
    : games;

  // Get unique vendors from current game list (for sub-filter)
  const visibleVendors = [...new Set(games.map(g => g.platformNo))];
  const vendorPlatforms = platforms.filter(p => !platNo || visibleVendors.includes(p.platformNo));

  const launch = async (gameId: string) => {
    const r = await api.post<{ gameUrl: string }>('/game/wap/home/launchGame', { gameId });
    if (r.data?.gameUrl) window.open(r.data.gameUrl, '_blank');
  };

  return (
    <div className="casino-page">
      {/* Search */}
      <div className="casino-search">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6b7280" strokeWidth="2">
          <circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" />
        </svg>
        <input placeholder="Search games..." value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      {/* Level 1: Game Type */}
      <div className="casino-tabs">
        {CATEGORIES.map(c => (
          <span key={c.code} className={`tab${category === c.code ? ' active' : ''}`}
            onClick={() => { setCategory(c.code); setPlatNo(''); }}>{c.label}</span>
        ))}
      </div>

      {/* Level 2: Vendor/Provider */}
      <div className="casino-vendors">
        <span className={`chip${!platNo ? ' active' : ''}`} onClick={() => setPlatNo('')}>All Providers</span>
        {platforms.map(p => (
          <span key={p.platformNo} className={`chip${platNo === p.platformNo ? ' active' : ''}`}
            onClick={() => setPlatNo(p.platformNo)}>{p.platformName}</span>
        ))}
      </div>

      {/* Level 3: Games */}
      {loading ? <SkeletonGrid count={9} /> : (
        <div className="casino-grid">
          {filtered.map(g => (
            <div key={g.gameId} className="game-card" onClick={() => launch(g.gameId)}>
              <img src={g.logo} alt={g.gameName} loading="lazy"
                onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }} />
              <span className="vendor-badge">{g.platformName || g.platformNo}</span>
              <div className="game-overlay"><span>{g.gameName}</span></div>
            </div>
          ))}
          {!filtered.length && <p className="casino-empty">No games found</p>}
        </div>
      )}
    </div>
  );
}
