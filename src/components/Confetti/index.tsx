import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import './Confetti.scss';

/**
 * Confetti — pure-CSS particle burst fired on a transient flag.
 *
 * No external library. Particles are short-lived DOM nodes styled by CSS
 * keyframes. The component unmounts itself 1200ms after `trigger` flips so
 * we don't leak divs into the tree.
 */
export interface ConfettiProps {
  trigger: number; // changed ref → fires a burst
  count?: number;
}

const COLORS = ['#FFD700', '#F7B500', '#FF6B35', '#2dee88', '#ec4899', '#6366f1', '#00D26A'];

export const Confetti: React.FC<ConfettiProps> = ({ trigger, count = 36 }) => {
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (!trigger) return;
    setActive(trigger);
    const t = window.setTimeout(() => setActive(0), 1300);
    return () => window.clearTimeout(t);
  }, [trigger]);

  if (!active) return null;

  const particles = Array.from({ length: count }, (_, i) => {
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.3;
    const dist = 120 + Math.random() * 180;
    const dx = Math.cos(angle) * dist;
    const dy = Math.sin(angle) * dist;
    const rot = 360 + Math.random() * 540;
    const color = COLORS[i % COLORS.length];
    const delay = Math.random() * 60;
    const style: React.CSSProperties = {
      background: color,
      ['--dx' as any]: `${dx.toFixed(1)}px`,
      ['--dy' as any]: `${dy.toFixed(1)}px`,
      ['--rot' as any]: `${rot.toFixed(0)}deg`,
      animationDelay: `${delay}ms`,
    };
    return <span key={`${active}-${i}`} className="confetti__p" style={style} aria-hidden />;
  });

  return createPortal(
    <div className="confetti" aria-hidden>{particles}</div>,
    document.body,
  );
};

export default Confetti;
