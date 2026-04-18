import React, { useCallback, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useFetch } from '../../hooks/useFetch';
import GameTile from '../../components/GameTile';
import type { GameVo } from '../../components/GameTile/types';
import EmptyState from '../../components/EmptyState';
import './Favorites.scss';

/**
 * `/favorites` page — full grid of the member's saved games with an in-page
 * vendor filter + name search. Logged-out users are offered a login CTA
 * since the backend would 401 anyway.
 *
 * Tile heart-toggle drives the list via `onFavoriteChange`: when an item
 * is un-favorited we refetch so the row disappears on the next render.
 * On mobile the tile is full-width enough that swipe-to-remove is a
 * gratuitous extra; the always-visible heart already serves the same role.
 */

interface FavoriteRow {
  gameNo?: string;
  platformNo?: string;
  gameName?: string;
  logo?: string;
  addedAt?: number;
}

function coerceList(v: unknown): FavoriteRow[] {
  if (!v) return [];
  if (Array.isArray(v)) return v as FavoriteRow[];
  const o = v as { data?: FavoriteRow[]; list?: FavoriteRow[] };
  return o.data ?? o.list ?? [];
}

function toGameVo(g: FavoriteRow): GameVo {
  return {
    id: String(g.gameNo ?? Math.random()),
    gameNo: g.gameNo,
    title: g.gameName || 'Game',
    vendor: g.platformNo || '',
    vendorCode: g.platformNo,
    imgUrl: g.logo || '',
    isFavorite: true,
  };
}

export default function Favorites() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [vendorFilter, setVendorFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  const token = typeof window !== 'undefined' ? window.localStorage.getItem('afun_token') : null;
  // The list endpoint caps at 100 rows, so page 1 @ size 100 is "all".
  const fav = useFetch<unknown>(
    token ? '/member/favorite/list?pageIndex=1&pageSize=100' : null,
    { method: 'GET' },
  );

  const rows = useMemo(() => coerceList(fav.data), [fav.data]);

  const vendors = useMemo(() => {
    const set = new Set<string>();
    for (const r of rows) if (r.platformNo) set.add(r.platformNo);
    return Array.from(set).sort();
  }, [rows]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (vendorFilter !== 'all' && r.platformNo !== vendorFilter) return false;
      if (q && !(r.gameName || '').toLowerCase().includes(q)) return false;
      return true;
    });
  }, [rows, search, vendorFilter]);

  const games = useMemo(() => filtered.map(toGameVo), [filtered]);

  const launch = useCallback((g: GameVo) => {
    navigate(`/game/${encodeURIComponent(g.gameNo || g.id)}`);
  }, [navigate]);

  // Heart-toggle is owned by the tile; a remove (next === false) triggers a
  // refetch so the row falls out of the list.
  const onFavoriteChange = useCallback((_g: GameVo, next: boolean) => {
    if (!next) fav.refetch();
  }, [fav]);

  if (!token) {
    return (
      <div className="favorites">
        <EmptyState
          title={t('favorites.loginNeededTitle')}
          subtitle={t('favorites.loginNeededSub')}
          glyph="🔐"
          cta={{ label: t('common.login'), onClick: () => navigate('/login') }}
        />
      </div>
    );
  }

  return (
    <div className="favorites">
      <header className="favorites__header">
        <h1 className="favorites__title">
          <span aria-hidden>❤️</span> {t('home.myFavorites')}
          <span className="favorites__count" aria-hidden>{rows.length}</span>
        </h1>
      </header>

      <div className="favorites__controls">
        <input
          type="search"
          className="favorites__search"
          placeholder={t('common.search')}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label={t('common.search')}
        />
        {vendors.length > 1 && (
          <select
            className="favorites__vendor"
            value={vendorFilter}
            onChange={(e) => setVendorFilter(e.target.value)}
            aria-label={t('favorites.filterByVendor')}
          >
            <option value="all">{t('favorites.allVendors')}</option>
            {vendors.map((v) => <option key={v} value={v}>{v}</option>)}
          </select>
        )}
      </div>

      {fav.loading && rows.length === 0 ? (
        <div className="favorites__loading" aria-busy="true">
          {t('common.loading')}
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          title={t('favorites.emptyTitle')}
          subtitle={t('favorites.emptySub')}
          glyph="💔"
          cta={{ label: t('home.casino'), onClick: () => navigate('/casino') }}
        />
      ) : games.length === 0 ? (
        <EmptyState
          title={t('favorites.noMatches')}
          subtitle={t('favorites.noMatchesSub')}
          glyph="🔎"
          compact
        />
      ) : (
        <div className="favorites__grid">
          {games.map((g) => (
            <GameTile
              key={g.id}
              game={g}
              onLaunch={launch}
              onFavoriteChange={onFavoriteChange}
            />
          ))}
        </div>
      )}
    </div>
  );
}
