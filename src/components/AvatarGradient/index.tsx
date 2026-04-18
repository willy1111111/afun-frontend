import React, { useMemo } from 'react';
import './AvatarGradient.scss';

export interface AvatarGradientProps {
  /** Display name — first 2 letters used for initials. */
  name?: string | null;
  /** Explicit image — if present, used instead of initials. */
  src?: string | null;
  /** Pixel size (square). Default 56. */
  size?: number;
  /** Optional CSS class. */
  className?: string;
  /** Aria-label override (defaults to `Avatar for {name}`). */
  ariaLabel?: string;
}

/**
 * Gradient initials avatar.
 *
 * BC.Game mobile pattern: if the user has no uploaded photo, show a
 * brand-colored gradient disc with the first two letters of their nickname in
 * bold white. Falls back to a neutral dot when the name is missing (edge case
 * during first login before `/member/myInfo` resolves).
 *
 * Gradient is deterministic per name so it stays stable across re-renders and
 * across sessions — a user's avatar disc shouldn't flicker on each render.
 */
const GRADIENTS: Array<[string, string]> = [
  ['#FF6B35', '#96e974'], // brand
  ['#3b82f6', '#8b5cf6'], // blue-violet
  ['#f59e0b', '#ef4444'], // amber-red
  ['#22c55e', '#14b8a6'], // green-teal
  ['#ec4899', '#f43f5e'], // pink-rose
  ['#6366f1', '#06b6d4'], // indigo-cyan
];

function pickGradient(seed: string): [string, string] {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return GRADIENTS[Math.abs(hash) % GRADIENTS.length];
}

function initialsOf(name?: string | null): string {
  if (!name) return '?';
  const trimmed = name.trim();
  if (!trimmed) return '?';
  // Prefer first 2 alphanumeric chars; skip emoji/unicode separators.
  const letters = trimmed.replace(/[^\p{L}\p{N}]/gu, '');
  if (letters.length === 0) return trimmed[0].toUpperCase();
  return letters.slice(0, 2).toUpperCase();
}

export const AvatarGradient: React.FC<AvatarGradientProps> = ({
  name, src, size = 56, className, ariaLabel,
}) => {
  const initials = useMemo(() => initialsOf(name), [name]);
  const [g1, g2] = useMemo(() => pickGradient(name || 'default'), [name]);
  const style: React.CSSProperties = {
    width: size,
    height: size,
    fontSize: Math.round(size * 0.38),
    background: src ? undefined : `linear-gradient(135deg, ${g1}, ${g2})`,
  };
  return (
    <div
      className={`avatar-gradient${className ? ` ${className}` : ''}`}
      style={style}
      role="img"
      aria-label={ariaLabel || `Avatar for ${name || 'user'}`}
    >
      {src
        ? <img src={src} alt="" loading="lazy" onError={e => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }} />
        : <span aria-hidden>{initials}</span>}
    </div>
  );
};

export default AvatarGradient;
