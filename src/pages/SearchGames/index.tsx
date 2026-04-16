import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../apis/services';
import { SkeletonGrid } from '../../components/Skeleton';
import './SearchGames.scss';

interface Game { id: string; name: string; logo: string; platformName: string; hotFlag?: number; newFlag?: number }
const TABS = ['All / Lahat', 'Slots', 'Live Casino', 'Fishing / Pangisda', 'Lottery'];
const SK = 'afun_recent_searches';

export default function SearchGames() {
  const nav = useNavigate(), inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState(''), [tab, setTab] = useState(0);
  const [games, setGames] = useState<Game[]>([]), [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true), [loading, setLoading] = useState(false);
  const [recent, setRecent] = useState<string[]>(() => JSON.parse(localStorage.getItem(SK) || '[]'));

  const fetchGames = async (q: string, t: number, p: number, append = false) => {
    setLoading(true);
    const r = await api.post<Game[]>('/game/wap/home/p/queryIndexGameList', {
      gameName: q || undefined, typeNo: t || undefined, pageNo: p, pageSize: 18,
    });
    const list = r.data ?? [];
    setGames(prev => append ? [...prev, ...list] : list);
    setHasMore(list.length >= 18); setLoading(false);
  };

  useEffect(() => { fetchGames(query, tab, 1); setPage(1); }, [query, tab]);
  useEffect(() => { inputRef.current?.focus(); }, []);

  const search = (q: string) => {
    setQuery(q);
    if (!q.trim() || recent.includes(q.trim())) return;
    const next = [q.trim(), ...recent].slice(0, 8);
    setRecent(next); localStorage.setItem(SK, JSON.stringify(next));
  };
  const loadMore = () => { const p = page + 1; setPage(p); fetchGames(query, tab, p, true); };

  return (
    <div className="sg">
      <div className="sg-bar">
        <svg onClick={() => nav(-1)} width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2"><path d="M15 18l-6-6 6-6"/></svg>
        <div className="sg-input">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6b7280" strokeWidth="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
          <input ref={inputRef} placeholder="Search games..." value={query} onChange={e => search(e.target.value)} />
          {query && <svg onClick={() => setQuery('')} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6b7280" strokeWidth="2"><path d="M18 6 6 18M6 6l12 12"/></svg>}
        </div>
      </div>
      {!query && recent.length > 0 && <div className="sg-recent">
        <span className="sg-label">Recent</span>
        <div className="sg-tags">{recent.map(r => <span key={r} className="sg-tag" onClick={() => search(r)}>{r}</span>)}</div>
      </div>}
      <div className="sg-tabs">{TABS.map((t, i) => <span key={t} className={`sg-tab${i === tab ? ' active' : ''}`} onClick={() => setTab(i)}>{t}</span>)}</div>
      {query && <p className="sg-count">{games.length}+ results for &ldquo;{query}&rdquo;</p>}
      <div className="sg-grid">
        {loading && !games.length ? <SkeletonGrid count={6} /> : <>
          {games.map(g => (
            <div key={g.id} className="sg-card">
              <img src={g.logo} alt={g.name} loading="lazy" />
              {g.hotFlag === 1 && <span className="sg-badge hot">HOT</span>}
              {g.newFlag === 1 && <span className="sg-badge new">NEW</span>}
              <span className="sg-vendor">{g.platformName}</span>
              <div className="sg-name">{g.name}</div>
            </div>))}
          {!loading && !games.length && <p className="sg-empty">No games found</p>}
        </>}
      </div>
      {hasMore && games.length > 0 && <button className="sg-more" onClick={loadMore} disabled={loading}>{loading ? 'Loading...' : 'Load More / Magpakita pa'}</button>}
    </div>
  );
}
