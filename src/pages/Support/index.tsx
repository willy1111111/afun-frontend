import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChatIcon, EmailIcon, TelegramIcon, PhoneIcon, HelpIcon } from '../../components/Icons';
import { useBrand } from '../../brand/BrandContext';
import TicketForm, { SubmittedTicket } from '../../components/TicketForm';
import LiveChatSheet from '../../components/LiveChatSheet';
import EmptyState from '../../components/EmptyState';
import { Toast } from '../../components/Overlay';
import './Support.scss';

const CATEGORIES = [
  'Deposit issue',
  'Withdrawal issue',
  'Account / KYC',
  'Bonus question',
  'Game / bet dispute',
  'Technical bug',
  'Other',
];

const STORAGE_KEY = 'afun_tickets_v1';
const WHATSAPP_URL = 'https://wa.me/63XXXXXXXXXX';
const EMAIL_FALLBACK = 'support@afun.com';

// Map a status enum to a human label + accent class for the recent list.
const STATUS_LABEL: Record<SubmittedTicket['status'], string> = {
  open: 'Open',
  in_progress: 'In progress',
  resolved: 'Resolved',
};

function relTime(ts: number): string {
  const diff = Date.now() - ts;
  if (diff < 60_000) return 'just now';
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`;
  const d = new Date(ts);
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

/**
 * Support page — four-channel contact grid, ticket form, and recent-ticket
 * list driven from localStorage. Uses the brand's csLink to deep-link the
 * primary support channel (Telegram / mailto / https) so each tenant lights
 * up its own preferred route.
 */
export default function Support(): JSX.Element {
  const navigate = useNavigate();
  const brand = useBrand();
  const [chatOpen, setChatOpen] = useState(false);
  const [recent, setRecent] = useState<SubmittedTicket[]>([]);

  // Load recent tickets from localStorage on mount; keep in sync with form submits.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setRecent(JSON.parse(raw) as SubmittedTicket[]);
    } catch { /* ignore corrupt storage */ }
  }, []);

  // Resolve the primary chat target from brand config; fall back to in-app chat.
  const csLink = brand.csLink || '';
  const isTelegram = /t\.me\//i.test(csLink);
  const isWhatsApp = /wa\.me\//i.test(csLink);
  const isMailto = /^mailto:/i.test(csLink);

  // Four quick-access contact tiles, ordered by typical response speed.
  const contacts = [
    {
      key: 'chat',
      label: 'Live Chat',
      sub: 'Fastest — ~2 min',
      icon: <ChatIcon />,
      tone: 'primary',
      action: () => setChatOpen(true),
    },
    {
      key: 'telegram',
      label: 'Telegram',
      sub: isTelegram ? 'Open channel' : 'Message us',
      icon: <TelegramIcon />,
      tone: 'telegram',
      action: () => window.open(isTelegram ? csLink : 'https://t.me/afun_support', '_blank', 'noopener'),
    },
    {
      key: 'whatsapp',
      label: 'WhatsApp',
      sub: 'Chat on WhatsApp',
      icon: <PhoneIcon />,
      tone: 'whatsapp',
      action: () => window.open(isWhatsApp ? csLink : WHATSAPP_URL, '_blank', 'noopener'),
    },
    {
      key: 'email',
      label: 'Email',
      sub: 'Reply within 2h',
      icon: <EmailIcon />,
      tone: 'email',
      action: () => {
        const href = isMailto ? csLink : `mailto:${EMAIL_FALLBACK}`;
        window.location.href = href;
      },
    },
  ] as const;

  const onTicketSubmitted = (t: SubmittedTicket) => {
    setRecent(prev => [t, ...prev].slice(0, 20));
    Toast.success(`Ticket ${t.id} submitted — we'll reply to your registered email.`);
  };

  return (
    <div className="sup2">
      <header className="sup2__hero">
        <h1 className="sup2__title">Need help? We're here 24/7.</h1>
        <p className="sup2__sub">
          Send us a message below or reach out through any channel — the support team
          replies within 2 hours (usually under 5 minutes on live chat).
        </p>
      </header>

      <section className="sup2__channels" aria-label="Contact methods">
        {contacts.map(c => (
          <button
            key={c.key}
            type="button"
            className={`sup2__channel sup2__channel--${c.tone}`}
            onClick={c.action}
          >
            <span className="sup2__channel-ico" aria-hidden>{c.icon}</span>
            <span className="sup2__channel-body">
              <span className="sup2__channel-label">{c.label}</span>
              <span className="sup2__channel-sub">{c.sub}</span>
            </span>
            <span className="sup2__channel-arrow" aria-hidden>›</span>
          </button>
        ))}
      </section>

      <section className="sup2__form-card">
        <div className="sup2__form-head">
          <h2 className="sup2__h2">Submit a ticket</h2>
          <button
            type="button"
            className="sup2__help-link"
            onClick={() => navigate('/help')}
          >
            <HelpIcon /> Browse FAQs
          </button>
        </div>
        <TicketForm categories={CATEGORIES} onSubmitted={onTicketSubmitted} />
      </section>

      <section className="sup2__recent">
        <h2 className="sup2__h2">Recent tickets</h2>
        {recent.length === 0 ? (
          <EmptyState
            glyph="📭"
            title="No tickets yet"
            subtitle="Submitted tickets will appear here so you can track their status."
            compact
          />
        ) : (
          <ul className="sup2__ticket-list">
            {recent.map(t => (
              <li key={t.id} className="sup2__ticket">
                <div className="sup2__ticket-top">
                  <span className="sup2__ticket-id">{t.id}</span>
                  <span className={`sup2__ticket-status sup2__ticket-status--${t.status}`}>
                    {STATUS_LABEL[t.status]}
                  </span>
                </div>
                <div className="sup2__ticket-subj">{t.subject}</div>
                <div className="sup2__ticket-meta">
                  <span>{t.category}</span>
                  <span aria-hidden>·</span>
                  <span>{relTime(t.createdAt)}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <LiveChatSheet
        open={chatOpen}
        onClose={() => setChatOpen(false)}
        csLink={csLink}
      />
    </div>
  );
}
