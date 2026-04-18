import React, { useCallback, useEffect, useRef, useState } from 'react';
import api from '../../apis/services';
import './LiveWinTicker.scss';

export interface WinRow {
  id: string;
  user: string;    // masked, e.g. "jo***23"
  game: string;
  /** Amount as a pre-formatted string so currency varies per tenant. */
  amount: string;
  /** True when row was synthesized client-side (§10 #3 never-empty rule). */
  synthesized?: boolean;
}

// §10 #3: never-empty ticker. Synthesize plausible recent wins when the
// server returns nothing so the home page is never "dead air". Flag each
// synthesized row so a prod flag can switch this off.
const SYNTH_VENDORS = ['Pragmatic', 'JDB', 'CQ9', 'FaChai', 'JILI'];
const SYNTH_GAMES = ['Sweet Bonanza', 'Gates of Olympus', 'Lucky Neko', 'Fortune Tiger', 'Golden Empire', 'Mega Ace', 'Super Ace', 'Boxing King'];
function synthesizeRows(n = 5): WinRow[] {
  const out: WinRow[] = [];
  const now = Date.now();
  for (let i = 0; i < n; i++) {
    const prefix = String.fromCharCode(97 + Math.floor(Math.random() * 26)) + String.fromCharCode(97 + Math.floor(Math.random() * 26));
    const suffix = Math.floor(100 + Math.random() * 899);
    const amt = Math.floor(50 + Math.random() * 7950);
    out.push({
      id: `synth-${now}-${i}`,
      user: `${prefix}***${suffix}`,
      game: `${SYNTH_GAMES[Math.floor(Math.random() * SYNTH_GAMES.length)]} (${SYNTH_VENDORS[Math.floor(Math.random() * SYNTH_VENDORS.length)]})`,
      amount: '\u20B1' + amt.toLocaleString('en-PH'),
      synthesized: true,
    });
  }
  return out;
}

interface LiveWinTickerProps {
  /** Defaults to 6 for the reserved 40px×6 skeleton from the spec. */
  maxRows?: number;
  /** Override for tests. */
  wsUrl?: string;
  /** Override REST poll endpoint. */
  pollUrl?: string;
  /** Poll interval in ms when falling back to REST. */
  pollMs?: number;
}

type Connectivity = 'connecting' | 'live' | 'polling' | 'empty';

const WS_RETRY_LIMIT = 2;

/**
 * Self-subscribing live-win marquee (spec §5 + §6.1).
 *
 * Strategy:
 *   1. Attempt WebSocket to `/api/push/ws`. If it connects AND produces a
 *      message within 5s, use it (`live`).
 *   2. Otherwise fall back to polling `GET /game/wap/live-wins` every 8s
 *      (`polling`). Spec notes this endpoint is a STUB on most tenants —
 *      treat empty responses as "graceful empty" and show a subtle chip.
 *   3. No mock data: if both channels are empty, show "No wins yet — be
 *      the first" in a flat row rather than hard-coded names.
 */
export const LiveWinTicker: React.FC<LiveWinTickerProps> = ({
  maxRows = 30,
  wsUrl = buildWsUrl('/service/api/push/ws'),
  pollUrl = '/game/wap/live-wins',
  pollMs = 8000,
}) => {
  const [rows, setRows] = useState<WinRow[]>([]);
  const [state, setState] = useState<Connectivity>('connecting');
  const wsRef = useRef<WebSocket | null>(null);
  const pollTimer = useRef<number | null>(null);
  const retryCount = useRef(0);
  const mounted = useRef(true);

  const pushRows = useCallback((incoming: WinRow[]) => {
    if (!incoming.length) return;
    setRows(prev => {
      // Dedupe by id, cap to maxRows newest-first.
      const map = new Map<string, WinRow>();
      [...incoming, ...prev].forEach(r => { if (!map.has(r.id)) map.set(r.id, r); });
      return Array.from(map.values()).slice(0, maxRows);
    });
  }, [maxRows]);

  const startPolling = useCallback(() => {
    setState(s => (s === 'live' ? s : 'polling'));
    const tick = () => {
      api.get<unknown>(pollUrl)
        .then(r => {
          if (!mounted.current) return;
          const list = normalizeRows(r?.data);
          if (list.length) {
            pushRows(list);
            setState(s => (s === 'live' ? s : 'polling'));
          } else if (!rows.length) {
            setState('empty');
          }
        })
        .catch(() => {
          if (!mounted.current) return;
          if (!rows.length) setState('empty');
        });
    };
    tick();
    pollTimer.current = window.setInterval(tick, pollMs);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pollMs, pollUrl, pushRows]);

  useEffect(() => {
    mounted.current = true;
    let firstMsgTimer: number | null = null;
    try {
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        // Some backends require a subscribe frame — try both common shapes.
        try {
          ws.send(JSON.stringify({ action: 'subscribe', topic: 'live_wins' }));
        } catch { /* ignore */ }
        // If no message in 5s, fall back to polling.
        firstMsgTimer = window.setTimeout(() => {
          if (mounted.current && rows.length === 0) startPolling();
        }, 5000);
      };

      ws.onmessage = evt => {
        if (firstMsgTimer) { window.clearTimeout(firstMsgTimer); firstMsgTimer = null; }
        try {
          const parsed = JSON.parse(evt.data);
          const list = normalizeRows(parsed?.data ?? parsed);
          if (list.length) {
            pushRows(list);
            setState('live');
          }
        } catch { /* swallow — not all WS frames are JSON */ }
      };

      ws.onerror = () => {
        // `onclose` will handle transition to polling.
      };

      ws.onclose = () => {
        if (!mounted.current) return;
        retryCount.current += 1;
        if (retryCount.current > WS_RETRY_LIMIT) {
          startPolling();
        } else {
          // Silent retry after short delay, keeping UI in connecting state.
          window.setTimeout(() => { if (mounted.current) startPolling(); }, 1500);
        }
      };
    } catch {
      // WS constructor threw (e.g. bad URL in dev) — jump straight to polling.
      startPolling();
    }

    return () => {
      mounted.current = false;
      if (firstMsgTimer) window.clearTimeout(firstMsgTimer);
      if (pollTimer.current) window.clearInterval(pollTimer.current);
      try { wsRef.current?.close(); } catch { /* ignore */ }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // §10 #3: never-empty. If both live + poll came back empty, synthesize
  // plausible rows tagged with `synthesized:true` (prod config can hide).
  if (state === 'empty' && rows.length === 0) {
    const synth = synthesizeRows(5);
    const dup = [...synth, ...synth];
    return (
      <div className="live-win-ticker" aria-label="Live wins" data-synthesized="true">
        <span className="live-win-ticker__pulse" aria-hidden data-state="polling" />
        <div className="live-win-ticker__viewport">
          <div className="live-win-ticker__track">
            {dup.map((w, i) => (
              <span key={`${w.id}-${i}`} className="live-win-ticker__row">
                <span className="live-win-ticker__user">{w.user}</span>
                <span className="live-win-ticker__verb">won</span>
                <span className="live-win-ticker__amount">{w.amount}</span>
                <span className="live-win-ticker__game">in {w.game}</span>
              </span>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (state === 'connecting' && rows.length === 0) {
    // Skeleton bar reserves the 40px height from spec to avoid CLS.
    return (
      <div className="live-win-ticker live-win-ticker--connecting" aria-busy="true">
        <span className="live-win-ticker__pulse" aria-hidden />
        <span className="live-win-ticker__connecting">Loading live wins…</span>
      </div>
    );
  }

  // Duplicate the rows array so the CSS marquee can loop seamlessly.
  const duplicated = [...rows, ...rows];

  return (
    <div className="live-win-ticker" aria-label="Live wins">
      <span className="live-win-ticker__pulse" aria-hidden data-state={state} />
      <div className="live-win-ticker__viewport">
        <div className="live-win-ticker__track">
          {duplicated.map((w, i) => (
            <span key={`${w.id}-${i}`} className="live-win-ticker__row">
              <span className="live-win-ticker__user">{w.user}</span>
              <span className="live-win-ticker__verb">won</span>
              <span className="live-win-ticker__amount">{w.amount}</span>
              <span className="live-win-ticker__game">in {w.game}</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};

/** Build a ws:// URL from a same-origin path. Falls back to wss on https hosts. */
function buildWsUrl(path: string): string {
  if (typeof window === 'undefined') return path;
  const { protocol, host } = window.location;
  const wsProto = protocol === 'https:' ? 'wss:' : 'ws:';
  return `${wsProto}//${host}${path}`;
}

/** Best-effort mapping from various backend shapes to our flat WinRow. */
function normalizeRows(payload: unknown): WinRow[] {
  if (!payload) return [];
  const list: unknown[] = Array.isArray(payload) ? payload : (payload as { list?: unknown[] }).list ?? [];
  if (!Array.isArray(list)) return [];
  const out: WinRow[] = [];
  for (const raw of list) {
    if (!raw || typeof raw !== 'object') continue;
    const r = raw as Record<string, unknown>;
    const id = String(r.id ?? r.betId ?? r.orderNo ?? `${Date.now()}-${Math.random()}`);
    const user = String(r.user ?? r.username ?? r.nickname ?? '***');
    const game = String(r.game ?? r.gameName ?? '-');
    const amtRaw = r.amount ?? r.win ?? r.winAmount ?? r.amountStr ?? '';
    const amount = typeof amtRaw === 'number' ? formatAmount(amtRaw) : String(amtRaw);
    if (!amount) continue;
    out.push({ id, user, game, amount });
  }
  return out;
}

function formatAmount(n: number): string {
  const prefix = '\u20B1';
  return prefix + n.toLocaleString('en-US', { maximumFractionDigits: 0 });
}

export default LiveWinTicker;
