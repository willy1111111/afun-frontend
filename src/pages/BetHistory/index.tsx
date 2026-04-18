import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../apis/services';
import BetRow, { BetDTO, BetStatus } from '../../components/BetRow';
import EmptyState from '../../components/EmptyState';
import FirstPlayFeedback from '../../components/FirstPlayFeedback';
import { track } from '../../utils/track';
import './BetHistory.scss';

type VendorKey = 'all' | 'CASINO' | 'LIVE' | 'SLOTS';
type StatusKey = 'all' | 'WON' | 'LOST' | 'PENDING';
type RangeKey = 'today' | '7d' | '30d';

const VENDORS: { key: VendorKey; label: string }[] = [
  { key: 'all',    label: 'All' },
  { key: 'CASINO', label: 'Casino' },
  { key: 'LIVE',   label: 'Live' },
  { key: 'SLOTS',  label: 'Slots' },
];
const STATUSES: { key: StatusKey; label: string }[] = [
  { key: 'all',     label: 'All status' },
  { key: 'WON',     label: 'Won' },
  { key: 'LOST',    label: 'Lost' },
  { key: 'PENDING', label: 'Pending' },
];
const RANGES: { key: RangeKey; label: string; days: number }[] = [
  { key: 'today', label: 'Today',   days: 0 },
  { key: '7d',    label: '7 Days',  days: 7 },
  { key: '30d',   label: '30 Days', days: 30 },
];

const PAGE_SIZE = 20;

function isoDate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function statusFromApi(raw: any): BetStatus {
  const s = String(raw ?? '').toUpperCase();
  if (s === '1' || s === 'WON' || s === 'WIN') return 'WON';
  if (s === '2' || s === 'LOST' || s === 'LOSE') return 'LOST';
  if (s === '3' || s === 'VOID' || s === 'CANCEL' || s === 'CANCELLED') return 'VOID';
  return 'PENDING';
}

function normaliseBet(row: any, idx: number): BetDTO {
  const bet = Number(row.betAmount ?? row.bet ?? row.amount ?? 0);
  const win = Number(row.winAmount ?? row.payoutAmount ?? row.win ?? 0);
  return {
    id: row.id ?? row.orderNo ?? `${idx}-${row.betTime ?? Date.now()}`,
    gameName: row.gameName ?? row.gameTitle ?? 'Unknown game',
    vendorName: row.vendorName ?? row.platformName ?? row.aggreName,
    thumbUrl: row.gameIcon ?? row.iconUrl ?? row.imgUrl,
    betAmount: isFinite(bet) ? bet : 0,
    winAmount: isFinite(win) ? win : 0,
    betTime: row.betTime ?? row.createTime ?? row.time ?? Date.now(),
    status: statusFromApi(row.status),
  };
}

function money(n: number): string {
  return `\u20B1${Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function BetHistory() {
  const nav = useNavigate();
  const [vendor, setVendor] = useState<VendorKey>('all');
  const [status, setStatus] = useState<StatusKey>('all');
  const [range, setRange] = useState<RangeKey>('7d');
  const [bets, setBets] = useState<BetDTO[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const latestRowRef = useRef<HTMLDivElement | null>(null);

  // First-play PRD §16 — log a view event once per mount so we can see
  // "did users actually open bet history after their first game" in the
  // funnel. Ref-guarded against React 18 strict-mode double-invoke.
  const viewedRef = useRef(false);
  useEffect(() => {
    if (viewedRef.current) return;
    viewedRef.current = true;
    track('bet_record_view', {});
  }, []);

  const dateBounds = useMemo(() => {
    const days = RANGES.find(r => r.key === range)!.days;
    const end = new Date();
    const start = new Date(); start.setDate(end.getDate() - days);
    return { start: isoDate(start), end: isoDate(end) };
  }, [range]);

  // Reset on filter change
  useEffect(() => {
    setBets([]);
    setPage(1);
    setHasMore(true);
    setError(null);
  }, [vendor, status, range]);

  const fetchPage = useCallback(async (pageNum: number) => {
    setLoading(true);
    setError(null);
    const body: any = {
      startTime: dateBounds.start,
      endTime:   dateBounds.end,
      pageNum,
      pageSize:  PAGE_SIZE,
    };
    if (vendor !== 'all')  body.gameType = vendor;
    if (status !== 'all')  body.status   = status;

    // Two-step probe — same pattern as Transactions: HTTP 404 on the primary
    // endpoint used to throw a SyntaxError out of resp.json() and short-
    // circuit the fallback. Wrapping each probe in its own try lets the
    // alt endpoint actually run when a tenant (wj02 today) only exposes
    // one of them.
    let resp: any = null;
    try {
      resp = await api.post<any>('/gamebet/wap/queryGameBetList', body);
    } catch { /* fall through */ }
    if (!resp || (resp.code !== 200 && resp.code !== 0)) {
      try {
        resp = await api.post<any>('/member/betOrder/queryPage', body);
      } catch {
        setError('Network error — please retry');
        setHasMore(false);
        setLoading(false);
        return;
      }
    }
    if (!resp || (resp.code !== 200 && resp.code !== 0)) {
      setError(resp?.message || 'Failed to load bets');
      setHasMore(false);
      setLoading(false);
      return;
    }
    const raw = resp.data;
    const list: any[] = Array.isArray(raw) ? raw : (raw?.records ?? raw?.list ?? []);
    const mapped = list.map(normaliseBet);
    setBets(prev => pageNum === 1 ? mapped : [...prev, ...mapped]);
    setHasMore(mapped.length >= PAGE_SIZE);
    setLoading(false);
  }, [dateBounds.start, dateBounds.end, vendor, status]);

  useEffect(() => { fetchPage(page); }, [fetchPage, page]);

  // Infinite scroll
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasMore || loading) return;
    const io = new IntersectionObserver(entries => {
      if (entries[0]?.isIntersecting) setPage(p => p + 1);
    }, { rootMargin: '200px' });
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore, loading]);

  // Summary over loaded rows only (informational, not authoritative)
  const summary = useMemo(() => {
    let totalBet = 0, totalWin = 0;
    for (const b of bets) { totalBet += b.betAmount; totalWin += b.winAmount; }
    return { totalBet, totalWin, net: totalWin - totalBet };
  }, [bets]);

  // First-play PRD §13.2B — when the user lands on this page right after
  // their first bet, they care most about the latest row. Compute its id
  // (most recent by betTime) and scroll it into view on first paint so the
  // post-play moment has visible evidence instead of a blind list header.
  const latestBetId = useMemo(() => {
    if (!bets.length) return null;
    let topIdx = 0;
    let topTime = Number(bets[0].betTime) || 0;
    for (let i = 1; i < bets.length; i++) {
      const t = Number(bets[i].betTime) || 0;
      if (t > topTime) { topTime = t; topIdx = i; }
    }
    return String(bets[topIdx].id);
  }, [bets]);

  const scrolledToLatestRef = useRef(false);
  useEffect(() => {
    // Scroll only once per mount, and only when we actually found a row.
    if (scrolledToLatestRef.current) return;
    if (!latestRowRef.current) return;
    scrolledToLatestRef.current = true;
    latestRowRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    track('bet_record_click_latest', { betId: latestBetId });
  }, [latestBetId]);

  return (
    <div className="bh-page">
      <header className="bh-page__hdr">
        <button className="bh-page__back" aria-label="Back" onClick={() => nav(-1)}>&larr;</button>
        <h1>Bet History</h1>
      </header>

      {/* First-play PRD §12 — banner auto-hides when no pending record.
          Mounted here so users who click "View bet record" in the Home
          banner still get the feedback context on arrival (the click
          handler clears the record, but if they navigate here via the
          Profile menu first, the record is still live for display). */}
      <FirstPlayFeedback />

      <div className="bh-page__tabs" role="tablist" aria-label="Vendor">
        {VENDORS.map(v => (
          <button
            key={v.key}
            role="tab"
            aria-selected={vendor === v.key}
            className={`bh-page__tab${vendor === v.key ? ' is-active' : ''}`}
            onClick={() => setVendor(v.key)}
          >
            {v.label}
          </button>
        ))}
      </div>

      <div className="bh-page__subfilters">
        <select className="bh-page__select" value={status} onChange={e => setStatus(e.target.value as StatusKey)} aria-label="Status filter">
          {STATUSES.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
        </select>
        <div className="bh-page__ranges" role="group" aria-label="Date range">
          {RANGES.map(r => (
            <button
              key={r.key}
              className={`bh-page__range${range === r.key ? ' is-active' : ''}`}
              onClick={() => setRange(r.key)}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {bets.length > 0 && (
        <div className="bh-page__summary">
          <div>
            <span className="bh-page__summary-lbl">Total bets</span>
            <span className="bh-page__summary-val">{money(summary.totalBet)}</span>
          </div>
          <div>
            <span className="bh-page__summary-lbl">Total wins</span>
            <span className="bh-page__summary-val is-win">{money(summary.totalWin)}</span>
          </div>
          <div>
            <span className="bh-page__summary-lbl">Net P/L</span>
            <span className={`bh-page__summary-val ${summary.net >= 0 ? 'is-win' : 'is-lose'}`}>
              {summary.net >= 0 ? '+' : '\u2212'}{money(summary.net)}
            </span>
          </div>
        </div>
      )}

      {error && (
        <div className="bh-page__error">
          {error}
          <button type="button" onClick={() => { setPage(1); fetchPage(1); }}>Retry</button>
        </div>
      )}

      <div className="bh-page__list">
        {bets.map(b => {
          const isLatest = String(b.id) === latestBetId;
          // First-play PRD §13.2B — wrap the latest row so we can both
          // decorate it (the gold "Latest" chip via CSS ::before) and
          // scroll to it on mount. Other rows use a plain wrapper so
          // the list DOM shape stays symmetric.
          return (
            <div
              key={String(b.id)}
              ref={isLatest ? latestRowRef : undefined}
              className={`bh-page__row${isLatest ? ' bh-page__row--latest' : ''}`}
            >
              {isLatest && (
                <span className="bh-page__latest-chip" aria-label="Most recent bet">
                  Latest
                </span>
              )}
              <BetRow bet={b} />
            </div>
          );
        })}
        {loading && bets.length === 0 && (
          <div className="bh-page__skeleton" aria-busy="true">
            {Array.from({ length: 5 }, (_, i) => <div key={i} className="bh-page__skeleton-row" />)}
          </div>
        )}
        {!loading && bets.length === 0 && !error && (
          // First-play PRD §13.2C — empty state copy must invite the user
          // back into the play link, not read like an error.
          <EmptyState
            glyph="🎰"
            title="You haven’t placed a bet yet"
            subtitle="Start your first game now — your bets will appear here."
            cta={{ label: 'Start your first game', onClick: () => nav('/casino') }}
          />
        )}
        <div ref={sentinelRef} className="bh-page__sentinel" aria-hidden />
        {loading && bets.length > 0 && <div className="bh-page__loading-more">Loading…</div>}
        {!hasMore && bets.length > 0 && <div className="bh-page__end">— end —</div>}
      </div>
    </div>
  );
}
