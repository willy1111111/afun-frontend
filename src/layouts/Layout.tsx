import React, { useCallback, useState } from 'react';
import { Outlet } from 'react-router-dom';
import AppHeader from '../components/AppHeader';
import BottomNav from '../components/BottomNav';
import WalletSheet from '../components/WalletSheet';
import './Layout.scss';

/**
 * App shell (spec §3).
 *
 * Evolved from the original header/footer/nav triad into:
 *  - `AppHeader`  sticky top bar (logo, brand, balance/login CTA, bell, menu)
 *  - `main.layout-content` scrollable page surface
 *  - `BottomNav`  5-tab fixed nav; wallet tab opens the sheet instead of nav
 *  - `WalletSheet` portal-rendered via BottomSheet
 *
 * Wallet sheet state lives here (the shell) because both the header's balance
 * pill and the nav's wallet tab need to toggle it. Rather than introduce a
 * context just for this one boolean, we lift it to the smallest common
 * ancestor — this layout.
 */
export default function Layout() {
  const [walletOpen, setWalletOpen] = useState(false);

  const openWallet = useCallback(() => setWalletOpen(true), []);
  const closeWallet = useCallback(() => setWalletOpen(false), []);

  return (
    <div className="layout-root">
      <AppHeader onOpenWallet={openWallet} />
      <main className="layout-content">
        <Outlet />
      </main>
      <BottomNav onOpenWallet={openWallet} />
      <WalletSheet open={walletOpen} onClose={closeWallet} />
    </div>
  );
}
