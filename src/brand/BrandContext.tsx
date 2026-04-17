import React, { createContext, useContext, useEffect, useState } from 'react';

/**
 * Per-tenant white-label configuration.
 *
 * Populated at boot by GET /service/public/site-config (no auth — resolved
 * server-side from Host header). Falls back to DEFAULT_CONFIG if the backend
 * is unreachable or the response is malformed so the site still renders.
 */
export interface BrandConfig {
  brandName: string;
  logoUrl: string;
  primaryColor: string;
  welcomeBonus: string;
  currencySymbol: string;
  csLink: string;
  loaded: boolean;
}

export const DEFAULT_CONFIG: BrandConfig = {
  brandName: 'AFUN',
  logoUrl: '/logo.svg',
  primaryColor: '#2dee88',
  welcomeBonus: '\u20B1500',
  currencySymbol: '\u20B1',
  csLink: '',
  loaded: false,
};

const BrandContext = createContext<BrandConfig>(DEFAULT_CONFIG);

/** Read the current brand config from anywhere in the tree. */
export function useBrand(): BrandConfig {
  return useContext(BrandContext);
}

/**
 * Fetch `/service/public/site-config` once at app boot and expose the result
 * via context. On failure we keep defaults and log a warning.
 *
 * Side-effects (document.title, `--brand-primary` CSS var) are applied
 * whenever the config changes so the rest of the UI can consume them via
 * CSS without needing to subscribe to the context.
 */
export function BrandProvider({ children }: { children: React.ReactNode }) {
  const [config, setConfig] = useState<BrandConfig>(DEFAULT_CONFIG);

  useEffect(() => {
    let cancelled = false;
    fetch('/service/public/site-config', { headers: { 'Content-Type': 'application/json' } })
      .then(r => r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`)))
      .then(body => {
        if (cancelled) return;
        const d = body?.data || {};
        const next: BrandConfig = {
          brandName: d.brandName || DEFAULT_CONFIG.brandName,
          logoUrl: d.logoUrl || d.logo || DEFAULT_CONFIG.logoUrl,
          primaryColor: d.primaryColor || d.themeColor || DEFAULT_CONFIG.primaryColor,
          welcomeBonus: d.welcomeBonus || DEFAULT_CONFIG.welcomeBonus,
          currencySymbol: d.currencySymbol || DEFAULT_CONFIG.currencySymbol,
          csLink: d.csLink || '',
          loaded: true,
        };
        setConfig(next);
      })
      .catch(err => {
        // Keep defaults; log once so ops can see misconfigured tenants.
        // eslint-disable-next-line no-console
        console.warn('[brand] site-config load failed, using defaults:', err);
        setConfig({ ...DEFAULT_CONFIG, loaded: true });
      });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!config.loaded) return;
    document.title = `${config.brandName} Casino`;
    document.documentElement.style.setProperty('--brand-primary', config.primaryColor);
  }, [config.loaded, config.brandName, config.primaryColor]);

  return <BrandContext.Provider value={config}>{children}</BrandContext.Provider>;
}
