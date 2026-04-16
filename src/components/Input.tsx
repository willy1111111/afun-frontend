import React, { useRef, useState } from 'react';
import './Input.scss';

interface InputProps {
  label?: string; placeholder?: string; value: string; onChange: (v: string) => void;
  type?: string; icon?: React.ReactNode; error?: string; disabled?: boolean;
}

export function Input({ label, placeholder, value, onChange, type = 'text', icon, error, disabled }: InputProps) {
  const [show, setShow] = useState(false);
  const isPw = type === 'password';
  return (
    <div className={`af-field${error ? ' af-field--error' : ''}${disabled ? ' af-field--disabled' : ''}`}>
      {label && <label className="af-field__label">{label}</label>}
      <div className="af-input">
        {icon && <span className="af-input__icon">{icon}</span>}
        <input className="af-input__el" type={isPw && show ? 'text' : type}
          placeholder={placeholder} value={value} onChange={e => onChange(e.target.value)} disabled={disabled} />
        {isPw && (
          <button type="button" className="af-input__toggle" onClick={() => setShow(!show)} tabIndex={-1}>
            {show ? 'HIDE' : 'SHOW'}
          </button>
        )}
      </div>
      {error && <span className="af-field__error">{error}</span>}
    </div>
  );
}

interface OTPInputProps { length?: number; value: string; onChange: (v: string) => void; }

export function OTPInput({ length = 6, value, onChange }: OTPInputProps) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const chars = value.padEnd(length, '').slice(0, length).split('');
  const set = (i: number, ch: string) => {
    if (ch && !/^\d$/.test(ch)) return;
    const next = [...chars]; next[i] = ch;
    onChange(next.join('').replace(/\s/g, ''));
    if (ch && i < length - 1) refs.current[i + 1]?.focus();
  };
  const onKey = (i: number, e: React.KeyboardEvent) => {
    if (e.key === 'Backspace' && !chars[i] && i > 0) refs.current[i - 1]?.focus();
  };
  return (
    <div className="af-otp">
      {chars.map((ch, i) => (
        <input key={i} ref={el => { refs.current[i] = el; }} className="af-otp__cell"
          type="text" inputMode="numeric" maxLength={1} value={ch.trim()}
          onChange={e => set(i, e.target.value)} onKeyDown={e => onKey(i, e)} />
      ))}
    </div>
  );
}
