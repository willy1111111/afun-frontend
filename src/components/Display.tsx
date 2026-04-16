import React from 'react';
import './Display.scss';

type BadgeType = 'hot' | 'new' | 'live' | 'success' | 'warning' | 'error';
export const Badge: React.FC<{ type: BadgeType; children: React.ReactNode }> = ({ type, children }) => (
  <span className={`badge badge--${type}`}>{children}</span>
);

type AvatarSize = 'sm' | 'md' | 'lg';
export const Avatar: React.FC<{ name: string; src?: string; size?: AvatarSize }> = ({ name, src, size = 'md' }) => {
  const initials = name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
  return (
    <div className={`avatar avatar--${size}`}>
      {src ? <img src={src} alt={name} /> : <span>{initials}</span>}
    </div>
  );
};

type ProgressBarProps = { percent: number; color?: string; height?: number };
export const ProgressBar: React.FC<ProgressBarProps> = ({ percent, color, height = 6 }) => (
  <div className="progress-track" style={{ height }}>
    <div
      className="progress-fill"
      style={{ width: `${Math.min(100, Math.max(0, percent))}%`, ...(color ? { background: color } : {}) }}
    />
  </div>
);
