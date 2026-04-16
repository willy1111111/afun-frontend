import React, { useState } from 'react';
import './Cards.scss';

type GameCardProps = {
  id: string; name: string; logo: string; vendor: string;
  onPlay: (id: string) => void;
};

export const GameCard: React.FC<GameCardProps> = ({ id, name, logo, vendor, onPlay }) => {
  const [err, setErr] = useState(false);
  return (
    <div className="game-card" onClick={() => onPlay(id)}>
      {err ? (
        <div className="game-card__fallback">{name}</div>
      ) : (
        <img className="game-card__img" src={logo} alt={name} onError={() => setErr(true)} />
      )}
      <span className="game-card__vendor">{vendor}</span>
      <div className="game-card__overlay"><span>{name}</span></div>
    </div>
  );
};

type EmptyStateProps = {
  icon: 'search' | 'bets' | 'notifications' | 'wallet';
  title: string; subtitle: string;
};

export const EmptyState: React.FC<EmptyStateProps> = ({ icon, title, subtitle }) => (
  <div className="empty-state">
    <img src={`/illustrations/empty-${icon}.svg`} alt="" className="empty-state__icon" />
    <h3 className="empty-state__title">{title}</h3>
    <p className="empty-state__subtitle">{subtitle}</p>
  </div>
);
