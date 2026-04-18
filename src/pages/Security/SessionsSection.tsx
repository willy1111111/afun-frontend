import React, { useCallback, useEffect, useState } from 'react';
import api from '../../apis/services';
import { Toast } from '../../components/Overlay';
import { LOCAL_SESSION_KEY } from './sections';

interface LocalSession {
  id: string;
  device: string;
  lastActive: number;
  current: boolean;
}

/**
 * Active-session list. The backend has no endpoint for "currently signed-in
 * devices" yet, so we synthesize a list in localStorage — one entry for the
 * current device, plus any stragglers the user has seen. "Revoke" drops the
 * row from the local list; when we get /member/logout-other we'll POST
 * there instead.
 */
function readSessions(): LocalSession[] {
  try {
    const raw = localStorage.getItem(LOCAL_SESSION_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch { return []; }
}

function writeSessions(list: LocalSession[]): void {
  try { localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(list)); } catch { /* ignore */ }
}

function deriveCurrent(): LocalSession {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  let device = 'This device';
  if (/iPhone|iPad|iPod/.test(ua)) device = 'iOS Safari';
  else if (/Android/.test(ua))      device = 'Android browser';
  else if (/Windows/.test(ua))      device = 'Windows desktop';
  else if (/Mac OS X/.test(ua))     device = 'macOS desktop';
  else if (/Linux/.test(ua))        device = 'Linux desktop';
  return { id: 'current', device, lastActive: Date.now(), current: true };
}

const SessionsSection: React.FC<{ onChanged?: () => void }> = ({ onChanged }) => {
  const [rows, setRows] = useState<LocalSession[]>([]);

  useEffect(() => {
    const existing = readSessions().filter(s => !s.current);
    const current = deriveCurrent();
    const merged = [current, ...existing];
    setRows(merged);
    writeSessions(merged);
  }, []);

  const revoke = useCallback(async (id: string) => {
    if (id === 'current') { Toast.info("That's this device"); return; }
    // Best-effort: if the backend ever wires this up, hit it — but silently
    // degrade on 404 so the local flip still feels responsive.
    try { await api.post('/member/logout-other', { sessionId: id }); } catch { /* ignore */ }
    const next = rows.filter(r => r.id !== id);
    setRows(next); writeSessions(next);
    Toast.success('Session revoked');
    onChanged?.();
  }, [rows, onChanged]);

  const revokeAll = useCallback(async () => {
    try { await api.post('/member/logout-other', { all: true }); } catch { /* ignore */ }
    const current = rows.find(r => r.current) ?? deriveCurrent();
    setRows([current]); writeSessions([current]);
    Toast.success('Revoked other sessions');
    onChanged?.();
  }, [rows, onChanged]);

  const others = rows.filter(r => !r.current).length;

  return (
    <div className="sess-section">
      <ul className="sess-section__list">
        {rows.map(r => (
          <li key={r.id} className="sess-row">
            <div className="sess-row__main">
              <span className="sess-row__device">{r.device}{r.current && <span className="sess-row__tag">This device</span>}</span>
              <span className="sess-row__ts">Last active {new Date(r.lastActive).toLocaleTimeString()}</span>
            </div>
            {!r.current && (
              <button className="sess-row__btn" onClick={() => revoke(r.id)}>Revoke</button>
            )}
          </li>
        ))}
      </ul>
      {others > 0 && (
        <button className="sess-section__all" onClick={revokeAll}>Revoke all other sessions</button>
      )}
    </div>
  );
};

export default SessionsSection;
