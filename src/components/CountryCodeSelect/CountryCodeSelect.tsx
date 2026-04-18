import React, { useState } from 'react';
import './CountryCodeSelect.scss';

export interface Country {
  code: string;   // dial code, with leading `+` (e.g. `+63`)
  iso: string;    // ISO-2 (e.g. `PH`) — used as the React key
  name: string;   // display label in the dropdown
  flag: string;   // flag emoji
}

/**
 * Curated list covering AFUN's active Southeast-Asia markets plus a few
 * expat-heavy origins. Ordered with PH first because Philippines is our
 * primary GEO (default selection).
 */
export const COUNTRIES: Country[] = [
  { iso: 'PH', code: '+63', name: 'Philippines', flag: '\uD83C\uDDF5\uD83C\uDDED' },
  { iso: 'TH', code: '+66', name: 'Thailand',    flag: '\uD83C\uDDF9\uD83C\uDDED' },
  { iso: 'ID', code: '+62', name: 'Indonesia',   flag: '\uD83C\uDDEE\uD83C\uDDE9' },
  { iso: 'VN', code: '+84', name: 'Vietnam',     flag: '\uD83C\uDDFB\uD83C\uDDF3' },
  { iso: 'MY', code: '+60', name: 'Malaysia',    flag: '\uD83C\uDDF2\uD83C\uDDFE' },
  { iso: 'SG', code: '+65', name: 'Singapore',   flag: '\uD83C\uDDF8\uD83C\uDDEC' },
  { iso: 'IN', code: '+91', name: 'India',       flag: '\uD83C\uDDEE\uD83C\uDDF3' },
  { iso: 'CN', code: '+86', name: 'China',       flag: '\uD83C\uDDE8\uD83C\uDDF3' },
];

export interface CountryCodeSelectProps {
  value: string;  // dial code (e.g. `+63`)
  onChange: (code: string) => void;
  disabled?: boolean;
}

const CountryCodeSelect: React.FC<CountryCodeSelectProps> = ({ value, onChange, disabled }) => {
  const [open, setOpen] = useState(false);
  const current = COUNTRIES.find(c => c.code === value) ?? COUNTRIES[0];

  return (
    <>
      {open && <div className="country-select__backdrop" onClick={() => setOpen(false)} />}
      <div className={'country-select' + (open ? ' country-select--open' : '')}>
        <button
          type="button"
          className="country-select__trigger"
          onClick={() => setOpen(o => !o)}
          disabled={disabled}
          aria-haspopup="listbox"
          aria-expanded={open}
        >
          <span className="country-select__trigger__flag" aria-hidden>{current.flag}</span>
          <span className="country-select__trigger__code">{current.code}</span>
          <span className="country-select__trigger__caret" aria-hidden />
        </button>
        {open && (
          <div className="country-select__menu" role="listbox">
            {COUNTRIES.map(c => (
              <button
                key={c.iso}
                type="button"
                className="country-select__option"
                role="option"
                aria-selected={c.code === value}
                onClick={() => { onChange(c.code); setOpen(false); }}
              >
                <span className="country-select__option__flag" aria-hidden>{c.flag}</span>
                <span className="country-select__option__name">{c.name}</span>
                <span className="country-select__option__code">{c.code}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </>
  );
};

export default CountryCodeSelect;
