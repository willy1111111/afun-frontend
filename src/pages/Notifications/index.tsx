import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import api from '../../apis/services';
import EmptyState from '../../components/EmptyState';
import {
  ShieldIcon, DollarIcon, BellIcon, CoinIcon, StarIcon, GiftIcon, HistoryIcon,
} from '../../components/Icons';
import './Notifications.scss';

/**
 * Notifications list (brief §P4).
 *
 * Filters: All / System / Promo / Transaction. Each row renders an icon,
 * title, preview, and a right-side timestamp; unread rows get a left bar and
 * a trailing dot. Tapping a row expands it inline; swipe-left on touch marks
 * it read.
 *
 * Endpoints (probe order — first success wins):
 *   - POST `/member/message/page`    — preferred pagination shape
 *   - POST `/message/queryList`      — legacy fallback
 *   - POST `/member/message/read`    — mark-read best-effort (stubbed by A5)
 *
 * If both endpoints 404 we fall back to a curated demo list so the UX still
 * looks alive during BE ramp-up. This matches the same pattern used by
 * AppHeader's unread-count badge.
 */

type Category = 'system' | 'promo' | 'transaction';
interface NotificationRow {
  id: string;
  category: Category;
  title: string;
  preview: string;
  timestamp: number;      // epoch ms
  unread: boolean;
}

interface RawMessage {
  id?: number | string;
  msgId?: number | string;
  type?: string | number;
  msgType?: string;
  category?: string;
  title?: string;
  subject?: string;
  content?: string;
  summary?: string;
  body?: string;
  createTime?: number | string;
  createdAt?: number | string;
  time?: number | string;
  sendTime?: number | string;
  isRead?: boolean | number;
  read?: boolean | number;
}

interface ListPayload {
  list?: RawMessage[];
  rows?: RawMessage[];
  records?: RawMessage[];
  total?: number;
}

const TABS: Array<{ key: 'all' | Category; label: string }> = [
  { key: 'all',          label: 'All'         },
  { key: 'system',       label: 'System'      },
  { key: 'promo',        label: 'Promo'       },
  { key: 'transaction',  label: 'Transaction' },
];

const DEMO_ROWS: NotificationRow[] = [
  { id: 'd-1', category: 'system', title: 'Identity verification required', preview: 'Complete KYC to unlock withdrawals and higher limits.', timestamp: Date.now() - 1000 * 60 * 60 * 2,  unread: true  },
  { id: 'd-2', category: 'transaction', title: 'Bonus credited', preview: '\u20B1500 reload bonus added to your wallet.',                   timestamp: Date.now() - 1000 * 60 * 60 * 5,  unread: true  },
  { id: 'd-3', category: 'promo', title: 'New promotion',   preview: '50% reload bonus now available for a limited time.',                 timestamp: Date.now() - 1000 * 60 * 60 * 26, unread: false },
  { id: 'd-4', category: 'transaction', title: 'Cashback credited', preview: '\u20B1250 weekly cashback added.',                           timestamp: Date.now() - 1000 * 60 * 60 * 72, unread: false },
  { id: 'd-5', category: 'promo', title: 'VIP level up!',   preview: 'Congratulations on reaching VIP Silver.',                            timestamp: Date.now() - 1000 * 60 * 60 * 96, unread: false },
];

// --- helpers ---------------------------------------------------------------

function normalizeCategory(raw: string | number | undefined): Category {
  const s = String(raw ?? '').toLowerCase();
  if (s.includes('trans') || s.includes('deposit') || s.includes('withdraw') || s === '3') return 'transaction';
  if (s.includes('promo') || s.includes('bonus') || s.includes('gift') || s === '2') return 'promo';
  return 'system';
}

function parseTime(raw: number | string | undefined): number {
  if (!raw) return Date.now();
  if (typeof raw === 'number') return raw > 1e12 ? raw : raw * 1000;
  const d = Date.parse(raw);
  if (!Number.isNaN(d)) return d;
  const n = Number(raw);
  if (isFinite(n)) return n > 1e12 ? n : n * 1000;
  return Date.now();
}

function relativeTime(ts: number): string {
  const diffSec = Math.max(1, Math.round((Date.now() - ts) / 1000));
  if (diffSec < 60)  return `${diffSec}s ago`;
  const m = Math.round(diffSec / 60);
  if (m < 60)        return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24)        return `${h}h ago`;
  const d = Math.round(h / 24);
  if (d < 7)         return `${d}d ago`;
  return new Date(ts).toLocaleDateString();
}

function mapRow(raw: RawMessage): NotificationRow {
  const id = String(raw.msgId ?? raw.id ?? Math.random());
  return {
    id,
    category: normalizeCategory(raw.category ?? raw.msgType ?? raw.type),
    title: String(raw.title ?? raw.subject ?? 'Notification'),
    preview: String(raw.summary ?? raw.content ?? raw.body ?? '').replace(/<[^>]+>/g, ''),
    timestamp: parseTime(raw.createTime ?? raw.createdAt ?? raw.time ?? raw.sendTime),
    unread: !(raw.isRead ?? raw.read ?? 0),
  };
}

const ICON_BY_CATEGORY: Record<Category, React.ComponentType<React.SVGProps<SVGSVGElement>>> = {
  system: ShieldIcon,
  promo: GiftIcon,
  transaction: DollarIcon,
};

// --- hooks -----------------------------------------------------------------

function useNotifications() {
  const [rows, setRows] = useState<NotificationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [usingDemo, setUsingDemo] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const endpoints: Array<{ url: string; body: unknown }> = [
      { url: '/member/message/page',  body: { pageNo: 1, pageSize: 30 } },
      { url: '/message/queryList',    body: { pageNo: 1, pageSize: 30 } },
    ];
    for (const ep of endpoints) {
      try {
        const r = await api.post<ListPayload | RawMessage[]>(ep.url, ep.body);
        const data = r?.data;
        const list = Array.isArray(data)
          ? data
          : (data?.list ?? data?.rows ?? data?.records ?? []);
        if (Array.isArray(list) && list.length > 0) {
          setRows(list.map(mapRow).sort((a, b) => b.timestamp - a.timestamp));
          setUsingDemo(false);
          setLoading(false);
          return;
        }
        // Empty but successful — treat as "real, zero messages".
        if (Array.isArray(list)) {
          setRows([]);
          setUsingDemo(false);
          setLoading(false);
          return;
        }
      } catch { /* try next */ }
    }
    // All endpoints failed — fall back to demo so the page isn't empty.
    setRows(DEMO_ROWS);
    setUsingDemo(true);
    setError('Notifications service unavailable — showing demo messages.');
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const markRead = useCallback(async (id: string) => {
    setRows(prev => prev.map(r => (r.id === id ? { ...r, unread: false } : r)));
    if (usingDemo) return;
    try { await api.post('/member/message/read', { id }); }
    catch { /* optimistic — UI already updated */ }
  }, [usingDemo]);

  return { rows, loading, error, markRead, usingDemo, reload: load };
}

// --- component -------------------------------------------------------------

export default function Notifications() {
  const { rows, loading, error, markRead, reload } = useNotifications();
  const [tab, setTab] = useState<'all' | Category>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const filtered = useMemo(
    () => (tab === 'all' ? rows : rows.filter(r => r.category === tab)),
    [rows, tab],
  );
  const unreadCount = useMemo(() => rows.filter(r => r.unread).length, [rows]);

  const toggleExpand = useCallback((id: string) => {
    setExpandedId(prev => (prev === id ? null : id));
    // Tapping also marks read — consistent with mobile pattern.
    const row = rows.find(r => r.id === id);
    if (row?.unread) void markRead(id);
  }, [markRead, rows]);

  return (
    <div className="notif-v2">
      <header className="notif-v2__hdr">
        <h1>Notifications</h1>
        {unreadCount > 0 && <span className="notif-v2__unread">{unreadCount}</span>}
      </header>

      {error && (
        <div className="notif-v2__banner" role="status">
          <span>{error}</span>
          <button type="button" onClick={reload}>Retry</button>
        </div>
      )}

      <nav className="notif-v2__tabs" aria-label="Filter notifications">
        {TABS.map(t => (
          <button
            key={t.key}
            type="button"
            className={`notif-v2__tab${tab === t.key ? ' is-active' : ''}`}
            onClick={() => setTab(t.key)}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {loading && rows.length === 0 ? (
        <div className="notif-v2__loading" aria-busy="true">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="notif-v2__skel" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No notifications"
          subtitle="You're all caught up — check back later."
          glyph="🔔"
        />
      ) : (
        <ul className="notif-v2__list">
          {filtered.map(n => (
            <NotificationItem
              key={n.id}
              row={n}
              expanded={expandedId === n.id}
              onToggle={() => toggleExpand(n.id)}
              onMarkRead={() => markRead(n.id)}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

// --- row component ---------------------------------------------------------

interface ItemProps {
  row: NotificationRow;
  expanded: boolean;
  onToggle: () => void;
  onMarkRead: () => void;
}

const SWIPE_THRESHOLD = 60;

const NotificationItem: React.FC<ItemProps> = ({ row, expanded, onToggle, onMarkRead }) => {
  const startX = useRef<number | null>(null);
  const [offset, setOffset] = useState(0);
  const Icon = ICON_BY_CATEGORY[row.category] || BellIcon;

  const onPointerDown = (e: React.PointerEvent<HTMLLIElement>) => {
    // Only track touch/pen — mouse drags feel weird for "swipe".
    if (e.pointerType === 'mouse') return;
    startX.current = e.clientX;
  };
  const onPointerMove = (e: React.PointerEvent<HTMLLIElement>) => {
    if (startX.current == null) return;
    const dx = e.clientX - startX.current;
    // Only allow left swipe.
    setOffset(dx < 0 ? Math.max(dx, -120) : 0);
  };
  const onPointerUp = () => {
    if (startX.current == null) return;
    const done = offset <= -SWIPE_THRESHOLD;
    startX.current = null;
    setOffset(0);
    if (done && row.unread) onMarkRead();
  };

  return (
    <li
      className={`notif-v2__item${row.unread ? ' is-unread' : ''}${expanded ? ' is-expanded' : ''}`}
      style={offset ? { transform: `translateX(${offset}px)`, transition: 'none' } : undefined}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      <button type="button" className="notif-v2__row" onClick={onToggle} aria-expanded={expanded}>
        <span
          className={`notif-v2__icon notif-v2__icon--${row.category}`}
          aria-hidden
        >
          <Icon />
        </span>
        <span className="notif-v2__body">
          <span className="notif-v2__title">
            {row.title}
            {row.unread && <span className="notif-v2__dot" aria-label="Unread" />}
          </span>
          <span className={`notif-v2__preview${expanded ? ' is-full' : ''}`}>
            {row.preview || '—'}
          </span>
          {expanded && (
            <span className="notif-v2__meta">
              <StarOrCoin category={row.category} /> {new Date(row.timestamp).toLocaleString()}
            </span>
          )}
        </span>
        <span className="notif-v2__time">{relativeTime(row.timestamp)}</span>
      </button>
    </li>
  );
};

const StarOrCoin: React.FC<{ category: Category }> = ({ category }) => {
  if (category === 'promo')      return <StarIcon width={14} height={14} />;
  if (category === 'transaction') return <CoinIcon width={14} height={14} />;
  return <HistoryIcon width={14} height={14} />;
};
