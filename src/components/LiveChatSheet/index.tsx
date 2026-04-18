import React, { useCallback, useEffect, useRef, useState } from 'react';
import BottomSheet from '../BottomSheet';
import { SendIcon, TelegramIcon } from '../Icons';
import './LiveChatSheet.scss';

type Sender = 'bot' | 'user';
interface Msg { id: number; from: Sender; text: string; ts: number }

export interface LiveChatSheetProps {
  open: boolean;
  onClose: () => void;
  /** brand.csLink — if it points at t.me/... we show a "Open Telegram" jump. */
  csLink?: string;
  /** Nickname if logged in; used in the bot's opener for a warmer feel. */
  nickname?: string;
}

const QUICK_REPLIES = [
  { key: 'deposit', label: 'Deposit', reply: 'Most deposits arrive in under 2 minutes. Can you share the reference number or a screenshot of the payment confirmation?' },
  { key: 'withdraw', label: 'Withdraw', reply: 'Withdrawals are processed within 24 hours for new accounts. What is the transaction ID you are asking about?' },
  { key: 'game', label: 'Game issue', reply: 'Sorry to hear that. Please tell me the game name and approximate time — we can pull the server log and verify the round.' },
] as const;

// Milliseconds between auto-script lines; tuned for a natural typing cadence.
const OPENER_DELAY = 700;

/**
 * Chat bottom sheet: a nicely-paced auto-greeter plus quick-reply chips.
 *
 * This is intentionally not a real WebSocket — it is a "concierge stub" that
 * triages common questions and, for live answers, hands off to Telegram (if
 * brand.csLink is a t.me link). We echo user text with a canned "an agent
 * will reply soon" so the UX feels alive without promising live chat.
 */
export const LiveChatSheet: React.FC<LiveChatSheetProps> = ({
  open,
  onClose,
  csLink,
  nickname,
}) => {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [minimized, setMinimized] = useState(false);
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const idRef = useRef(0);
  const nextId = () => ++idRef.current;

  const isTelegram = Boolean(csLink && /t\.me\//i.test(csLink));

  // Seed the scripted opener the first time the sheet opens.
  useEffect(() => {
    if (!open || messages.length > 0) return;
    const greet = nickname
      ? `Hi ${nickname}! I'm the AFUN assistant. How can I help today?`
      : `Hi! I'm the AFUN assistant. How can I help today?`;
    const t1 = window.setTimeout(() => push('bot', greet), 120);
    const t2 = window.setTimeout(
      () => push('bot', 'Pick a quick topic below, or type your question — our agents are standing by 24/7.'),
      120 + OPENER_DELAY,
    );
    return () => { window.clearTimeout(t1); window.clearTimeout(t2); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Auto-scroll to the newest bubble.
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  const push = useCallback((from: Sender, text: string) => {
    setMessages(prev => [...prev, { id: nextId(), from, text, ts: Date.now() }]);
  }, []);

  const handleQuick = (q: typeof QUICK_REPLIES[number]) => {
    push('user', q.label);
    window.setTimeout(() => push('bot', q.reply), 450);
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text) return;
    push('user', text);
    setInput('');
    window.setTimeout(
      () => push('bot', 'Thanks — an agent will pick this up shortly. You can also reach us instantly on Telegram.'),
      650,
    );
  };

  const reset = () => {
    setMessages([]);
    setInput('');
  };

  // Clear transcript when the sheet is closed so reopening feels fresh.
  useEffect(() => { if (!open) reset(); }, [open]);

  return (
    <BottomSheet open={open} onClose={onClose} snapPoints={['auto']}>
      <div className={`lcs${minimized ? ' lcs--min' : ''}`}>
        <header className="lcs__header">
          <div className="lcs__identity">
            <span className="lcs__avatar" aria-hidden>A</span>
            <div>
              <div className="lcs__name">AFUN Support</div>
              <div className="lcs__status">
                <span className="lcs__dot" aria-hidden /> Online · replies in ~2 min
              </div>
            </div>
          </div>
          <div className="lcs__controls">
            <button
              type="button"
              className="lcs__ctrl"
              onClick={() => setMinimized(m => !m)}
              aria-label={minimized ? 'Expand chat' : 'Minimize chat'}
            >
              {minimized ? '▴' : '▾'}
            </button>
            <button
              type="button"
              className="lcs__ctrl"
              onClick={onClose}
              aria-label="Close chat"
            >
              ×
            </button>
          </div>
        </header>

        {!minimized && isTelegram && (
          <a className="lcs__tg" href={csLink} target="_blank" rel="noopener noreferrer">
            <span className="lcs__tg-ico"><TelegramIcon /></span>
            <span className="lcs__tg-copy">
              <strong>Open Telegram</strong>
              <span>Fastest route to a live agent.</span>
            </span>
            <span className="lcs__tg-arrow">→</span>
          </a>
        )}

        {!minimized && (
          <>
            <div className="lcs__scroll" ref={scrollerRef}>
              {messages.map(m => (
                <div key={m.id} className={`lcs__bubble lcs__bubble--${m.from}`}>
                  {m.text}
                </div>
              ))}
            </div>

            <div className="lcs__quick">
              {QUICK_REPLIES.map(q => (
                <button
                  key={q.key}
                  type="button"
                  className="lcs__chip"
                  onClick={() => handleQuick(q)}
                >
                  {q.label}
                </button>
              ))}
            </div>

            <form className="lcs__compose" onSubmit={handleSend}>
              <input
                type="text"
                className="lcs__input"
                value={input}
                onChange={e => setInput(e.target.value)}
                placeholder="Type a message…"
                maxLength={500}
              />
              <button
                type="submit"
                className="lcs__send"
                disabled={!input.trim()}
                aria-label="Send"
              >
                <SendIcon />
              </button>
            </form>
          </>
        )}
      </div>
    </BottomSheet>
  );
};

export default LiveChatSheet;
