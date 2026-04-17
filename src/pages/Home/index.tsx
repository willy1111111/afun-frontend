import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../apis/services';
import { SkeletonGrid } from '../../components/Skeleton';
import { DepositIcon, WithdrawIcon, VIPIcon, InviteIcon } from '../../components/Icons';
import { useBrand } from '../../brand/BrandContext';
import './Home.scss';

interface Game { id: number; gameId: any; gameName: string; logo: string; platformName: string; platformNo: string }
interface Platform { id: number; name: string; logo: string; platformName?: string; platformNo?: string }
interface GameType { typeId: number; typeNo: string; typeName: string }

// Banner templates — `amount` is filled in at render time from the tenant's
// white-label config so the welcome bonus + invite reward reflect the brand.
const buildBanners = (welcomeBonus: string) => [
  {
    headline: 'Welcome Bonus',
    amount: '\u20B110,000',
    subtitle: 'Bonus sa Pagpasok',
    terms: 'Min deposit \u20B1500. 20x wagering. T&C apply.',
    accentColor: 'var(--brand-primary, #2dee88)',
    gradientBg: 'linear-gradient(135deg, #1a3a2a 0%, #0d2818 100%)',
    accentGradient: 'linear-gradient(135deg, var(--brand-primary, #2dee88), #96e974)',
    variant: 'welcome' as const,
  },
  {
    headline: 'Daily Cashback 5%',
    amount: '5%',
    subtitle: 'Get back 5% on all losses',
    terms: 'Credited daily. No max cashback. T&C apply.',
    accentColor: '#ffd700',
    gradientBg: 'linear-gradient(135deg, #2d1b4e 0%, #1a0f33 100%)',
    accentGradient: 'linear-gradient(135deg, #ffd700, #ffaa00)',
    variant: 'cashback' as const,
  },
  {
    headline: 'Invite & Earn',
    amount: welcomeBonus,
    subtitle: 'Share with friends, earn commission',
    terms: 'Per qualified referral. Unlimited invites. T&C apply.',
    accentColor: 'var(--brand-primary, #2dee88)',
    gradientBg: 'linear-gradient(135deg, #1e3a5f 0%, #0d1f33 100%)',
    accentGradient: 'linear-gradient(135deg, var(--brand-primary, #2dee88), #00d4ff)',
    variant: 'invite' as const,
  },
];
const ACTIONS = [
  { icon: DepositIcon, label: 'Deposit', path: '/deposit' },
  { icon: WithdrawIcon, label: 'Withdraw', path: '/withdraw' },
  { icon: VIPIcon, label: 'VIP', path: '/vip' },
  { icon: InviteIcon, label: 'Invite', path: '/invite' },
];
// Fallback tabs if API returns empty — matches ZF catalog category_code
const FALLBACK_TYPES: GameType[] = [
  { typeId: 0, typeNo: '', typeName: 'Hot' },
  { typeId: 1, typeNo: 'SLOTS', typeName: 'Slots' },
  { typeId: 2, typeNo: 'LIVE', typeName: 'Live Casino' },
  { typeId: 3, typeNo: 'TABLE', typeName: 'Table Games' },
  { typeId: 4, typeNo: 'FISH', typeName: 'Fishing' },
  { typeId: 5, typeNo: 'ARCADE', typeName: 'Arcade' },
  { typeId: 6, typeNo: 'POKER', typeName: 'Poker' },
  { typeId: 7, typeNo: 'BINGO', typeName: 'Bingo' },
];

const LIVE_WINNERS = [
  { user: 'jo***23', game: 'Sweet Bonanza', amount: '\u20B112,500' },
  { user: 'ma***88', game: 'Gates of Olympus', amount: '\u20B18,320' },
  { user: 'ki***05', game: 'Starlight Princess', amount: '\u20B125,100' },
  { user: 'al***77', game: 'Sugar Rush', amount: '\u20B13,750' },
  { user: 'de***41', game: 'Wild West Gold', amount: '\u20B115,800' },
  { user: 'sa***19', game: 'Big Bass Splash', amount: '\u20B16,420' },
  { user: 'ri***62', game: 'Dog House Megaways', amount: '\u20B141,200' },
  { user: 'lu***30', game: 'Fruit Party', amount: '\u20B19,880' },
  { user: 'pa***56', game: 'Madame Destiny', amount: '\u20B118,650' },
  { user: 'ch***14', game: 'Book of Dead', amount: '\u20B17,200' },
];

export default function Home() {
  const navigate = useNavigate();
  const brand = useBrand();
  const BANNERS = useMemo(() => buildBanners(brand.welcomeBonus), [brand.welcomeBonus]);
  const [games, setGames] = useState<Game[]>([]);
  const [platforms, setPlatforms] = useState<Platform[]>([]);
  const [gameTypes, setGameTypes] = useState<GameType[]>(FALLBACK_TYPES);
  const [activeType, setActiveType] = useState('');
  const [dot, setDot] = useState(0);
  const [loading, setLoading] = useState(true);

  // Load game types + platforms on mount
  useEffect(() => {
    api.get<GameType[]>('/game/wap/home/p/queryGameTypeList').then(r => {
      if (r.data?.length) {
        setGameTypes([{ typeId: 0, typeNo: '', typeName: 'Hot' }, ...r.data]);
      }
    }).catch(() => {});
    api.get<Platform[]>('/game/wap/home/queryPlatformList').then(r => setPlatforms(r.data || [])).catch(() => {});
  }, []);

  // Fetch games when activeType changes
  useEffect(() => {
    setLoading(true);
    api.post<Game[]>('/game/wap/home/p/queryIndexGameList', {
      typeNo: activeType || undefined,
      pageSize: 60,
    }).then(r => setGames(r.data || [])).catch(() => {}).finally(() => setLoading(false));
  }, [activeType]);

  useEffect(() => {
    const t = setInterval(() => setDot(d => (d + 1) % BANNERS.length), 3000);
    return () => clearInterval(t);
  }, []);

  return (
    <div className="home">
      {/* Banner Carousel */}
      <div
        className={`banner banner--${BANNERS[dot].variant}`}
        style={{ background: BANNERS[dot].gradientBg }}
      >
        <div className="banner__content">
          <span className="banner__headline">{BANNERS[dot].headline}</span>
          <span
            className="banner__amount"
            style={{
              backgroundImage: BANNERS[dot].accentGradient,
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}
          >
            {BANNERS[dot].amount}
          </span>
          <span className="banner__subtitle">{BANNERS[dot].subtitle}</span>
          <span className="banner__terms">{BANNERS[dot].terms}</span>
        </div>
        <div className="banner__dots">
          {BANNERS.map((_, i) => (
            <span
              key={i}
              className={`dot${i === dot ? ' active' : ''}`}
              onClick={() => setDot(i)}
            />
          ))}
        </div>
      </div>

      {/* Live Winners Ticker */}
      <div className="live-winners">
        <div className="live-winners__track">
          {[...LIVE_WINNERS, ...LIVE_WINNERS].map((w, i) => (
            <span key={i} className="live-winners__item">
              {w.user} won <span className="live-winners__amount">{w.amount}</span> in {w.game}
            </span>
          ))}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="actions">
        {ACTIONS.map(a => (
          <div key={a.label} className="actions__card" onClick={() => navigate(a.path)}>
            <span className="actions__icon">{a.icon()}</span>
            <span className="actions__label">{a.label}</span>
          </div>
        ))}
      </div>

      {/* Category Tabs */}
      <div className="tabs">
        {gameTypes.map(t => (
          <span key={t.typeNo} className={`tabs__item${activeType === t.typeNo ? ' active' : ''}`}
            onClick={() => setActiveType(t.typeNo)}>{t.typeName}</span>
        ))}
      </div>

      {/* Game Grid */}
      {loading ? <SkeletonGrid count={6} /> : (
        <div className="games">
          {games.map(g => (
            <div key={g.gameId ?? g.id} className="games__card" onClick={() => navigate(`/game/${g.gameId ?? g.id}`)}>
              <img src={g.logo} alt={g.gameName} className="games__img" loading="lazy"
                onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }} />
              <span className="games__vendor">{g.platformName || g.platformNo}</span>
              <div className="games__info"><span className="games__name">{g.gameName}</span></div>
            </div>
          ))}
          {!games.length && <p style={{ color: 'var(--color-text-secondary)', textAlign: 'center', padding: 40 }}>No games found</p>}
        </div>
      )}

      {/* Provider Scroll */}
      <h3 className="section-title">Game Providers</h3>
      <div className="providers">
        {platforms.map(p => (
          <div key={p.id ?? p.platformNo} className="providers__card" onClick={() => navigate('/casino')}>
            {p.logo ? <img src={p.logo} alt={p.platformName || p.name} className="providers__logo" /> : <span className="providers__name">{p.platformName || p.name}</span>}
          </div>
        ))}
      </div>
    </div>
  );
}
