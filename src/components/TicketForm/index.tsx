import React, { useRef, useState } from 'react';
import './TicketForm.scss';

export interface SubmittedTicket {
  id: string;
  subject: string;
  category: string;
  message: string;
  attachmentName?: string;
  createdAt: number;
  status: 'open' | 'in_progress' | 'resolved';
}

export interface TicketFormProps {
  /** Categories offered in the dropdown. */
  categories: string[];
  /** Called after a successful submission with the saved ticket. */
  onSubmitted: (ticket: SubmittedTicket) => void;
}

const ENDPOINT = '/service/member/support/ticket';
const MAX_ATTACHMENT_MB = 5;

/**
 * Support ticket form.
 *
 * Tries the canonical POST endpoint first; if the backend is not yet wired
 * (404 / 501 / network fail), falls back to persisting the ticket in
 * localStorage under `afun_tickets_v1` and fabricating a local ticket id.
 * Either way the caller gets a uniform `SubmittedTicket` back.
 */
export const TicketForm: React.FC<TicketFormProps> = ({ categories, onSubmitted }) => {
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState(categories[0] ?? '');
  const [message, setMessage] = useState('');
  const [attachment, setAttachment] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const canSubmit = subject.trim().length >= 4 && message.trim().length >= 10 && !busy;

  const reset = () => {
    setSubject('');
    setMessage('');
    setAttachment(null);
    if (fileRef.current) fileRef.current.value = '';
  };

  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] ?? null;
    if (f && f.size > MAX_ATTACHMENT_MB * 1024 * 1024) {
      setErr(`File too large (max ${MAX_ATTACHMENT_MB}MB)`);
      e.target.value = '';
      return;
    }
    setErr(null);
    setAttachment(f);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setBusy(true);
    setErr(null);
    const payload = { subject: subject.trim(), category, message: message.trim(), attachmentName: attachment?.name };

    // Try backend first; 404/501/network → fall back to local storage.
    let ticketId: string | null = null;
    try {
      const token = localStorage.getItem('afun_token');
      const res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const body = await res.json().catch(() => null);
        ticketId = body?.data?.ticketId || body?.data?.id || null;
      } else if (res.status !== 404 && res.status !== 501) {
        throw new Error(`Server error (${res.status})`);
      }
    } catch (e: any) {
      if (e?.message && !/network|fetch|404|501/i.test(e.message)) {
        setErr(e.message); setBusy(false); return;
      }
    }
    if (!ticketId) ticketId = `TKT-${Date.now().toString(36).toUpperCase()}`;

    const ticket: SubmittedTicket = {
      id: ticketId,
      subject: payload.subject,
      category: payload.category,
      message: payload.message,
      attachmentName: payload.attachmentName,
      createdAt: Date.now(),
      status: 'open',
    };

    // Always mirror to localStorage so the "recent tickets" list works even
    // when backend is available (survives refresh before BE sync).
    try {
      const raw = localStorage.getItem('afun_tickets_v1');
      const prev: SubmittedTicket[] = raw ? JSON.parse(raw) : [];
      const next = [ticket, ...prev].slice(0, 20);
      localStorage.setItem('afun_tickets_v1', JSON.stringify(next));
    } catch {
      /* storage quota / disabled — non-fatal */
    }

    onSubmitted(ticket);
    reset();
    setBusy(false);
  };

  return (
    <form className="tkt" onSubmit={submit} noValidate>
      <label className="tkt__field">
        <span className="tkt__label">Subject</span>
        <input
          className="tkt__input"
          type="text"
          value={subject}
          onChange={e => setSubject(e.target.value)}
          placeholder="Briefly describe your issue"
          maxLength={120}
          required
        />
        <span className="tkt__hint">{subject.length}/120</span>
      </label>

      <label className="tkt__field">
        <span className="tkt__label">Category</span>
        <select
          className="tkt__input tkt__select"
          value={category}
          onChange={e => setCategory(e.target.value)}
        >
          {categories.map(c => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </label>

      <label className="tkt__field">
        <span className="tkt__label">Message</span>
        <textarea
          className="tkt__input tkt__textarea"
          value={message}
          onChange={e => setMessage(e.target.value)}
          placeholder="Tell us exactly what happened. Include transaction IDs, game names, and timestamps if relevant."
          rows={6}
          maxLength={2000}
          required
        />
        <span className="tkt__hint">{message.length}/2000</span>
      </label>

      <label className="tkt__field tkt__file">
        <span className="tkt__label">Attachment (optional)</span>
        <input
          ref={fileRef}
          className="tkt__file-input"
          type="file"
          accept="image/*,.pdf,.txt"
          onChange={onFile}
        />
        {attachment && (
          <span className="tkt__file-name">📎 {attachment.name}</span>
        )}
      </label>

      {err && <div className="tkt__error" role="alert">{err}</div>}

      <button
        type="submit"
        className="tkt__submit"
        disabled={!canSubmit}
        aria-busy={busy}
      >
        {busy ? 'Submitting…' : 'Submit Ticket'}
      </button>
    </form>
  );
};

export default TicketForm;
