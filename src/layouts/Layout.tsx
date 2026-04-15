import React from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import './Layout.scss';

const NAV_ITEMS = [
  { path: '/', icon: '🏠', label: 'Home' },
  { path: '/casino', icon: '🎰', label: 'Casino' },
  { path: '/sports', icon: '⚽', label: 'Sports' },
  { path: '/promo', icon: '🎁', label: 'Promo' },
  { path: '/profile', icon: '👤', label: 'Account' },
];

export default function Layout() {
  const nav = useNavigate();
  const loc = useLocation();
  const token = localStorage.getItem('afun_token');

  return (
    <div className="afun-layout">
      {/* Header */}
      <header className="afun-header">
        <div className="afun-header__logo" onClick={() => nav('/')}>
          <span className="gradient-text" style={{ fontSize: 20, fontWeight: 800 }}>AFUN</span>
        </div>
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

      {/* Bottom Navigation */}
      <nav className="afun-bottom-nav">
        {NAV_ITEMS.map((item) => (
          <div
            key={item.path}
            className={`afun-bottom-nav__item ${loc.pathname === item.path ? 'active' : ''}`}
            onClick={() => nav(item.path)}
          >
            <span className="afun-bottom-nav__icon">{item.icon}</span>
            <span className="afun-bottom-nav__label">{item.label}</span>
          </div>
        ))}
      </nav>
    </div>
  );
}
