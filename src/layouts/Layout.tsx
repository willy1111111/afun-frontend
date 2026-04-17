import React from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { HomeIcon, CasinoIcon, SportsIcon, PromoIcon, AccountIcon } from '../components/Icons';
import { useBrand } from '../brand/BrandContext';
import './Layout.scss';

const NAV_ITEMS = [
  { path: '/', icon: HomeIcon, label: 'Home' },
  { path: '/casino', icon: CasinoIcon, label: 'Casino' },
  { path: '/sports', icon: SportsIcon, label: 'Sports' },
  { path: '/promo', icon: PromoIcon, label: 'Promo' },
  { path: '/profile', icon: AccountIcon, label: 'Account' },
];

export default function Layout() {
  const nav = useNavigate();
  const loc = useLocation();
  const token = localStorage.getItem('afun_token');
  const brand = useBrand();

  return (
    <div className="afun-layout">
      {/* Header */}
      <header className="afun-header">
        <div className="afun-header__logo" onClick={() => nav('/')}>
          {/* If the tenant didn't set a logoUrl we use the bundled default
              directly — no broken-image flash, no onError swap dance. */}
          <img
            src={brand.logoUrl || '/logo.svg'}
            alt={brand.brandName}
            height="32"
          />
        </div>
        <button className="afun-header__search" onClick={() => nav('/search')} aria-label="Search">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
        </button>
        <div className="afun-header__actions">
          {token ? (
            <button className="btn-primary" style={{ padding: '8px 16px', fontSize: 12 }} onClick={() => nav('/profile')}>My Account</button>
          ) : (
            <>
              <button className="btn-outline" style={{ padding: '8px 16px', fontSize: 12, marginRight: 8 }} onClick={() => nav('/login')}>Login</button>
              <button className="btn-primary" style={{ padding: '8px 16px', fontSize: 12 }} onClick={() => nav('/register')}>Register</button>
            </>
          )}
        </div>
      </header>

      {/* Content */}
      <main className="afun-content">
        <Outlet />
      </main>

      {/* PAGCOR Compliance Footer */}
      <footer className="afun-footer">
        <div>Licensed by PAGCOR | 21+ Only | Play Responsibly</div>
        <div>&copy; 2026 {brand.brandName}. All rights reserved.</div>
      </footer>

      {/* Bottom Navigation */}
      <nav className="afun-bottom-nav">
        {NAV_ITEMS.map((item) => (
          <div
            key={item.path}
            className={`afun-bottom-nav__item ${loc.pathname === item.path ? 'active' : ''}`}
            onClick={() => nav(item.path)}
          >
            <span className="afun-bottom-nav__icon">{item.icon()}</span>
            <span className="afun-bottom-nav__label">{item.label}</span>
          </div>
        ))}
      </nav>
    </div>
  );
}
