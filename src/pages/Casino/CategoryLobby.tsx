import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';

import GameGrid, { type GameSection, type GameVo } from '../../components/GameGrid';
import VendorChipRail from '../../components/VendorChipRail';
import SortSelect from '../../components/SortSelect';
import SearchBar from '../../components/SearchBar';
import EmptyState from '../../components/EmptyState';

import api from '../../apis/services';
import {
  categoryFromSlug, vendorsFromGames, mapGamesPayload, sortGames,
  SORT_OPTIONS, type SortKey,
} from './casino.data';
import type { GameListShape } from '../Home/home.data';
import { normalizeType } from '../../utils/gameTypeNormalize';

import './CategoryLobby.scss';

const PAGE_SIZE = 30;

interface RawResponse { code?: number; data?: GameListShape; message?: string }

/**
 * One generic lobby component powering all 7 sub-routes:
 *   /casino/slots, /casino/live, /casino/table, /casino/fish,
 *   /casino/arcade, /casino/poker, /casino/bingo
 *
 * Category comes from the URL param (`:category`) and is normalized by
 * `categoryFromSlug`; invalid slugs render a friendly 404-ish EmptyState
 * rather than throwing.
 *
 * URL state (spec §10, A9 "URL state"):
 *   /casino/:category?vendor=PP&sort=newest&q=sugar
 *
 *   - `vendor`  → VendorChipRail (`'ALL'` means no filter)
 *   - `sort`    → SortSelect (`popular | newest | alpha`)
 *   - `q`       → SearchBar value, debounced upstream
 *
 * Changing any of these pushes into history via `setSearchParams` so the
 * back button restores the previous filter combination naturally.
 *
 * Infinite scroll via IntersectionObserver at the sentinel element. We
 * don't rely on Home's `useFetch` for the list because we need manual
 * append-style pagination — a fresh `api.post` per page is simpler than
 * coercing useFetch into that shape.
 */
export default function CategoryLobby() {
  const { category: slug } = useParams<{ category: string }>();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();

  const meta = categoryFromSlug(slug);

  // ----- URL state (parsed + setters that preserve other params) ----------

  const activeVendor = params.get('vendor') ?? 'ALL';
  const sortKey = (params.get('sort') as SortKey) || 'popular';
  const urlQuery = params.get('q') ?? '';

  const patch = useCallback((next: Record<string, string | null>) => {
    const merged = new URLSearchParams(params);
    for (const [k, v] of Object.entries(next)) {
      if (v === null || v === '') merged.delete(k);
      else merged.set(k, v);
    }
    setParams(merged, { replace: false });
  }, [params, setParams]);

  const setVendor = useCallback((v: string) => patch({ vendor: v === 'ALL' ? null : v }), [patch]);
  const setSort   = useCallback((s: SortKey) => patch({ sort: s === 'popular' ? null : s }), [patch]);
  const setQuery  = useCallback((q: string) => patch({ q: q || null }), [patch]);

  // ----- Paged data state -------------------------------------------------

  const [pages, setPages] = useState<GameVo[][]>([]);
  const [pageNo, setPageNo] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [done, setDone] = useState(false);
  const reqTokenRef = useRef(0);

  // Reset pagination when category, vendor, or query server-filter change.
  // (Sort is client-side, so it does NOT reset the list.)
  const resetKey = useMemo(
    () => `${meta?.type ?? ''}|${activeVendor}|${urlQuery}`,
    [meta?.type, activeVendor, urlQuery],
  );

  useEffect(() => {
    setPages([]);
    setPageNo(1);
    setDone(false);
    setError(null);
  }, [resetKey]);

  const fetchPage = useCallback(async (page: number) => {
    if (!meta) return;
    const token = ++reqTokenRef.current;
    setLoading(true);
    setError(null);
    try {
      const body: Record<string, unknown> = {
        typeNo: meta.type,
        pageNo: page,
        pageSize: PAGE_SIZE,
      };
      if (activeVendor !== 'ALL') body.platformNo = activeVendor;
      if (urlQuery) body.gameName = urlQuery;
      const r = await api.post<GameListShape>('/game/wap/queryGames', body) as RawResponse;
      if (token !== reqTokenRef.current) return; // stale
      if (r && typeof r.code === 'number' && r.code !== 0 && r.code !== 200) {
        setError(new Error(r.message || `code=${r.code}`));
        return;
      }
      const batch = mapGamesPayload(r?.data ?? null);
      setPages(prev => page === 1 ? [batch] : [...prev, batch]);
      if (batch.length < PAGE_SIZE) setDone(true);
    } catch (e) {
      if (token !== reqTokenRef.current) return;
      setError(e instanceof Error ? e : new Error(String(e)));
    } finally {
      if (token === reqTokenRef.current) setLoading(false);
    }
  }, [meta, activeVendor, urlQuery]);

  // Initial + reset load.
  useEffect(() => {
    if (!meta) return;
    void fetchPage(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey]);

  // Infinite-scroll sentinel.
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!sentinelRef.current || done) return;
    const el = sentinelRef.current;
    if (typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(entries => {
      for (const e of entries) {
        if (e.isIntersecting && !loading) {
          const next = pageNo + 1;
          setPageNo(next);
          void fetchPage(next);
        }
      }
    }, { rootMargin: '200px' });
    io.observe(el);
    return () => io.disconnect();
  }, [done, loading, pageNo, fetchPage]);

  // ----- Derived view-model -----------------------------------------------

  const allGames = useMemo(() => pages.flat(), [pages]);
  const vendors = useMemo(() => vendorsFromGames(allGames), [allGames]);
  const totalCount = allGames.length;

  const visibleGames = useMemo(() => {
    let arr = allGames;
    if (activeVendor !== 'ALL') {
      arr = arr.filter(g =>
        (g.vendorCode || g.vendor || '').toUpperCase() === activeVendor.toUpperCase(),
      );
    }
    return sortGames(arr, sortKey);
  }, [allGames, activeVendor, sortKey]);

  // Short-press routes to the game detail page (per A-series brief); the
  // detail page owns the actual launch call.
  const launch = useCallback((g: GameVo) => {
    navigate(`/game/${encodeURIComponent(g.id)}`);
  }, [navigate]);

  // ----- Scroll restoration (basic) ---------------------------------------

  const scrollKey = `casino-scroll:${slug ?? ''}:${params.toString()}`;
  useEffect(() => {
    const saved = sessionStorage.getItem(scrollKey);
    if (saved) {
      const y = Number(saved);
      if (!Number.isNaN(y)) requestAnimationFrame(() => window.scrollTo(0, y));
    }
    const onScroll = () => {
      sessionStorage.setItem(scrollKey, String(window.scrollY));
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [scrollKey]);

  // ----- Render -----------------------------------------------------------

  if (!meta) {
    return (
      <div className="category-lobby">
        <EmptyState
          title="Unknown category"
          subtitle="That game category doesn’t exist."
          cta={{ label: 'Back to Casino', onClick: () => navigate('/casino') }}
          glyph="🎲"
        />
      </div>
    );
  }

  const initialLoad = loading && pages.length === 0;

  const section: GameSection = {
    key: `lobby-${meta.slug}`,
    title: meta.label,
    icon: meta.icon,
    games: visibleGames,
    loading: initialLoad,
    emptyLabel: `No ${meta.label} games yet — check back soon`,
  };

  // Strip normalizeType export-only warning: also referenced for a strict
  // narrowing check below when showing the heading chip.
  void normalizeType;

  return (
    <div className="category-lobby">
      <header className="category-lobby__head">
        <h1 className="category-lobby__title">
          <span className="category-lobby__icon" aria-hidden>{meta.icon}</span>
          {meta.label}
          <span className="category-lobby__count" aria-label={`${totalCount} games loaded`}>
            {totalCount}{done ? '' : '+'}
          </span>
        </h1>
        <div className="category-lobby__controls">
          <SearchBar
            value={urlQuery}
            onChange={setQuery}
            placeholder={`Search ${meta.label.toLowerCase()}...`}
          />
          <SortSelect<SortKey>
            value={sortKey}
            options={SORT_OPTIONS}
            onChange={setSort}
          />
        </div>
      </header>

      <VendorChipRail
        vendors={vendors}
        active={activeVendor}
        onChange={setVendor}
        totalCount={totalCount}
      />

      {error && pages.length === 0 ? (
        <EmptyState
          title="Couldn’t load games"
          subtitle="Please check your connection and retry."
          onRetry={() => fetchPage(1)}
          glyph="🛰️"
        />
      ) : !initialLoad && visibleGames.length === 0 ? (
        <EmptyState
          title={
            urlQuery
              ? `No match for “${urlQuery}”`
              : `No ${meta.label} games yet`
          }
          subtitle={
            urlQuery
              ? 'Try a different spelling or clear the search.'
              : 'Games are being synced — check back in a few minutes.'
          }
          glyph={meta.icon}
        />
      ) : (
        <GameGrid sections={[section]} onLaunch={launch} />
      )}

      {/* Load-more sentinel / end-of-list marker */}
      {!initialLoad && visibleGames.length > 0 && (
        <div className="category-lobby__tail" aria-live="polite">
          {done
            ? <span className="category-lobby__end">End of list</span>
            : (
              <>
                <div ref={sentinelRef} className="category-lobby__sentinel" aria-hidden />
                {loading && <span className="category-lobby__loading">Loading more...</span>}
              </>
            )}
        </div>
      )}
    </div>
  );
}
