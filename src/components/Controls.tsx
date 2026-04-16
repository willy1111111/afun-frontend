import React from 'react';
import './Controls.scss';

type ToggleProps = { checked: boolean; onChange: (v: boolean) => void; label?: string; disabled?: boolean };
type TabsProps = { items: string[]; active: number; onChange: (i: number) => void };
type ChipsProps = { items: string[]; active: string; onChange: (v: string) => void };

export const Toggle: React.FC<ToggleProps> = ({ checked, onChange, label, disabled }) => (
  <label className={`toggle${disabled ? ' toggle--disabled' : ''}`}>
    <button className={`toggle__track${checked ? ' toggle__track--on' : ''}`}
      role="switch" aria-checked={checked} disabled={disabled}
      onClick={() => onChange(!checked)}>
      <span className="toggle__thumb" />
    </button>
    {label && <span className="toggle__label">{label}</span>}
  </label>
);

export const Tabs: React.FC<TabsProps> = ({ items, active, onChange }) => (
  <div className="tabs" role="tablist">
    {items.map((t, i) => (
      <button key={t} role="tab" aria-selected={i === active}
        className={`tabs__item${i === active ? ' tabs__item--active' : ''}`}
        onClick={() => onChange(i)}>{t}</button>
    ))}
  </div>
);

export const Chips: React.FC<ChipsProps> = ({ items, active, onChange }) => (
  <div className="chips">
    {items.map(c => (
      <button key={c} className={`chips__item${c === active ? ' chips__item--active' : ''}`}
        onClick={() => onChange(c)}>{c}</button>
    ))}
  </div>
);
