import type { ScoreTip } from '../../components/ScoreRing';

/**
 * Shape of what `/member/myInfo` returns to the Security page — a superset of
 * what we actually need. Extra keys are ignored.
 *
 * None of these are guaranteed populated (some legacy accounts carry no
 * telephone or email), so every consumer must null-check.
 */
export interface SecurityMemberInfo {
  account?: string;
  email?: string;
  phone?: string;
  mobile?: string;
  telephone?: string;
  /** BE surfaces `withdraw: bool` meaning "pay password set". */
  withdraw?: boolean;
  /** BE surfaces `initPwdRequired` true when password is empty. */
  initPwdRequired?: boolean;
  lastLoginTime?: number | string;
  /** Local-only flag: keyed under `afun_2fa_${account}` in localStorage. */
}

export interface LoginHistoryRow {
  loginDate?: string;
  loginTime?: string | number;
  ip?: string;
  device?: string;
  userAgent?: string;
  location?: string;
}

/**
 * Security score — brief §6:
 *   +15 password set
 *   +25 payment (withdraw) password set
 *   +25 2FA enabled
 *   +25 phone verified (telephone/mobile present)
 *   +10 email verified
 * Capped at 100.
 */
export interface ScoreInputs {
  passwordSet: boolean;
  payPasswordSet: boolean;
  tfaEnabled: boolean;
  phoneVerified: boolean;
  emailVerified: boolean;
}

export function computeSecurityScore(x: ScoreInputs): { score: number; tips: ScoreTip[] } {
  const tips: ScoreTip[] = [
    { key: 'pwd',   label: 'Set a login password',        points: 15, done: x.passwordSet },
    { key: 'pay',   label: 'Set a payment (withdraw) PIN', points: 25, done: x.payPasswordSet },
    { key: 'tfa',   label: 'Enable two-factor auth',       points: 25, done: x.tfaEnabled },
    { key: 'phone', label: 'Verify phone number',          points: 25, done: x.phoneVerified },
    { key: 'email', label: 'Verify email address',         points: 10, done: x.emailVerified },
  ];
  const raw = tips.reduce((acc, t) => acc + (t.done ? t.points : 0), 0);
  return { score: Math.min(100, raw), tips };
}

/** `192.168.4.23` → `192.168.*.*` — spare the user a full IP in the UI. */
export function maskIp(ip?: string): string {
  if (!ip) return '\u2014';
  const parts = ip.split('.');
  if (parts.length !== 4) return ip.length > 6 ? `${ip.slice(0, 3)}\u2026${ip.slice(-3)}` : ip;
  return `${parts[0]}.${parts[1]}.*.*`;
}

export function formatTs(raw?: string | number): string {
  if (raw == null || raw === '') return '\u2014';
  const n = typeof raw === 'number' ? raw : Number(raw);
  const d = Number.isFinite(n) && n > 0 ? new Date(n) : new Date(String(raw));
  if (isNaN(d.getTime())) return String(raw);
  return d.toLocaleString();
}

/** Days since a millisecond timestamp, rounded down. */
export function daysSince(ms?: number | string | null): number | null {
  if (!ms) return null;
  const n = typeof ms === 'number' ? ms : Number(ms);
  if (!Number.isFinite(n) || n <= 0) return null;
  const diff = Date.now() - n;
  if (diff < 0) return 0;
  return Math.floor(diff / 86_400_000);
}

const TFA_KEY_PREFIX = 'afun_2fa_';
const SESS_KEY_PREFIX = 'afun_sess_';

export function read2faEnabled(account?: string | null): boolean {
  if (!account) return false;
  try { return localStorage.getItem(TFA_KEY_PREFIX + account) === '1'; } catch { return false; }
}

export function write2faEnabled(account: string, on: boolean): void {
  try {
    if (on) localStorage.setItem(TFA_KEY_PREFIX + account, '1');
    else localStorage.removeItem(TFA_KEY_PREFIX + account);
  } catch { /* ignore */ }
}

/**
 * Generate 8 4-character hex recovery codes. Not cryptographically random
 * by itself (uses `Math.random`) — TODO(BT-2FA) swap to crypto.getRandomValues
 * once the backend exposes stored codes for real.
 */
export function generateRecoveryCodes(): string[] {
  const out: string[] = [];
  for (let i = 0; i < 8; i++) {
    const a = Math.floor(Math.random() * 0xffff).toString(16).padStart(4, '0');
    const b = Math.floor(Math.random() * 0xffff).toString(16).padStart(4, '0');
    out.push(`${a}-${b}`.toUpperCase());
  }
  return out;
}

/** otpauth:// URI for any standard TOTP app. */
export function buildTotpUri(account: string, brand: string): string {
  // Secret is a stub; when BE wires this up, fetch it from an endpoint.
  const seed = (account + brand).replace(/\s+/g, '');
  // ASCII letters/digits only — a valid-looking base32 placeholder.
  const secret = Array.from(seed.toUpperCase()).filter(c => /[A-Z2-7]/.test(c)).join('').padEnd(16, 'A').slice(0, 16);
  const label = encodeURIComponent(`${brand}:${account}`);
  const issuer = encodeURIComponent(brand);
  return `otpauth://totp/${label}?secret=${secret}&issuer=${issuer}&algorithm=SHA1&digits=6&period=30`;
}

export const LOCAL_SESSION_KEY = SESS_KEY_PREFIX + 'list';
