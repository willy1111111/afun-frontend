import React, { useState } from 'react';
import { useBrand } from '../../brand/BrandContext';
import { COUNTRIES } from '../CountryCodeSelect/CountryCodeSelect';
import './AuthHero.scss';

export interface AuthHeroProps {
  title: string;
  subtitle?: string;
  /** Show the welcome-bonus pill. Defaults to true. */
  showBonus?: boolean;
  /** Show the trust/social-proof line. Defaults to true. */
  showSocial?: boolean;
}

const LANGS = [
  { code: 'en', label: 'EN', flag: '\uD83C\uDDFA\uD83C\uDDF8' }, // US
  { code: 'tl', label: 'TL', flag: '\uD83C\uDDF5\uD83C\uDDED' }, // PH
  { code: 'th', label: 'TH', flag: '\uD83C\uDDF9\uD83C\uDDED' }, // TH
  { code: 'zh', label: 'ZH', flag: '\uD83C\uDDE8\uD83C\uDDF3' }, // CN
];

/**
 * Branded gradient hero strip shared by Login / Register / ForgotPassword.
 * Relies on BrandContext for tenant-specific copy so the same component
 * stays multi-tenant across white-labels. All visuals are CSS — no image
 * assets required beyond the optional logoUrl from site-config.
 */
const AuthHero: React.FC<AuthHeroProps> = ({ title, subtitle, showBonus = true, showSocial = true }) => {
  const brand = useBrand();
  const [langOpen, setLangOpen] = useState(false);
  const [lang, setLang] = useState(LANGS[0]);
  // `--phone` default for country pill on the hero. Keeps mobile-first vibe.
  const defaultCountry = COUNTRIES[0];

  return (
    <div className="auth-hero">
      <div className="auth-hero__topbar">
        <div className="auth-hero__brand">
          {brand.logoUrl
            ? <img src={brand.logoUrl} alt={brand.brandName} />
            : <span>{brand.brandName || 'AFUN'}</span>}
        </div>
        <div style={{ position: 'relative' }}>
          <button
            type="button"
            className="auth-hero__lang"
            onClick={() => setLangOpen(o => !o)}
            aria-label="Change language"
            aria-haspopup="listbox"
          >
            <span className="auth-hero__lang__flag" aria-hidden>{lang.flag}</span>
            <span>{lang.label}</span>
            <span aria-hidden style={{ fontSize: 9, opacity: 0.85 }}>▾</span>
          </button>
          {langOpen && (
            <>
              <div
                style={{ position: 'fixed', inset: 0, zIndex: 15 }}
                onClick={() => setLangOpen(false)}
              />
              <div
                role="listbox"
                style={{
                  position: 'absolute', top: 'calc(100% + 6px)', right: 0,
                  background: 'var(--color-bg-elevated)',
                  border: '1px solid var(--color-border-default)',
                  borderRadius: 'var(--radius-lg)', padding: 4, minWidth: 120,
                  boxShadow: 'var(--shadow-modal)', zIndex: 20,
                }}
              >
                {LANGS.map(l => (
                  <button
                    key={l.code}
                    type="button"
                    role="option"
                    aria-selected={l.code === lang.code}
                    onClick={() => { setLang(l); setLangOpen(false); }}
                    style={{
                      display: 'flex', gap: 8, alignItems: 'center', width: '100%',
                      background: 'transparent', border: 'none', color: '#fff',
                      padding: '8px 10px', borderRadius: 8, cursor: 'pointer',
                      fontSize: 13, textAlign: 'left',
                    }}
                  >
                    <span aria-hidden>{l.flag}</span>
                    <span>{l.label}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      <h1 className="auth-hero__title">{title}</h1>
      {subtitle && <p className="auth-hero__subtitle">{subtitle}</p>}

      {showBonus && (
        <div className="auth-hero__bonus" title={`Country: ${defaultCountry.name}`}>
          <span className="auth-hero__bonus__spark" aria-hidden>✨</span>
          <span>Welcome bonus up to</span>
          <span className="auth-hero__bonus__amount">{brand.welcomeBonus}</span>
        </div>
      )}

      {showSocial && (
        <div className="auth-hero__social">
          <span className="auth-hero__social__avatars" aria-hidden>
            <span>J</span><span>M</span><span>A</span>
          </span>
          <span>Trusted by 100,000+ players</span>
        </div>
      )}
    </div>
  );
};

export default AuthHero;
