import React, { Suspense, lazy } from 'react';
import { Routes, Route } from 'react-router-dom';
import Layout from './layouts/Layout';

// Phase 1
const Home = lazy(() => import('./pages/Home'));
const Casino = lazy(() => import('./pages/Casino'));
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const Profile = lazy(() => import('./pages/Profile'));
// Phase 2
const Deposit = lazy(() => import('./pages/Deposit'));
const Withdraw = lazy(() => import('./pages/Withdraw'));
const Security = lazy(() => import('./pages/Security'));
const Transactions = lazy(() => import('./pages/Transactions'));
const BetHistory = lazy(() => import('./pages/BetHistory'));
// Phase 3
const VIP = lazy(() => import('./pages/VIP'));
const Invite = lazy(() => import('./pages/Invite'));
const Promo = lazy(() => import('./pages/Promo'));
const BonusHistory = lazy(() => import('./pages/BonusHistory'));
const Settings = lazy(() => import('./pages/Settings'));
// Phase 4
const Help = lazy(() => import('./pages/Help'));
const Support = lazy(() => import('./pages/Support'));
const Notifications = lazy(() => import('./pages/Notifications'));
const Sports = lazy(() => import('./pages/Sports'));
const Lottery = lazy(() => import('./pages/Lottery'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const NotFound = lazy(() => import('./pages/NotFound'));
// Phase 5
const AccountManagement = lazy(() => import('./pages/AccountManagement'));
const KYC = lazy(() => import('./pages/KYC'));
const SearchGames = lazy(() => import('./pages/SearchGames'));
const DepositError = lazy(() => import('./pages/DepositError'));
const PaymentSuccess = lazy(() => import('./pages/PaymentSuccess'));
const GameDetail = lazy(() => import('./pages/GameDetail'));
const MatchDetail = lazy(() => import('./pages/MatchDetail'));
const BettingUpdates = lazy(() => import('./pages/BettingUpdates'));
const SlotVisual = lazy(() => import('./pages/SlotVisual'));
const ResponsibleGaming = lazy(() => import('./pages/ResponsibleGaming'));
const Terms = lazy(() => import('./pages/Terms'));

const Loading = () => <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', color: 'var(--brand-primary, #2dee88)' }}>Loading...</div>;

export default function App() {
  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route element={<Layout />}>
          <Route path="/" element={<Home />} />
          <Route path="/casino" element={<Casino />} />
          <Route path="/sports" element={<Sports />} />
          <Route path="/lottery" element={<Lottery />} />
          <Route path="/promo" element={<Promo />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/deposit" element={<Deposit />} />
          <Route path="/withdraw" element={<Withdraw />} />
          <Route path="/security" element={<Security />} />
          <Route path="/transactions" element={<Transactions />} />
          <Route path="/bet-history" element={<BetHistory />} />
          <Route path="/vip" element={<VIP />} />
          <Route path="/invite" element={<Invite />} />
          <Route path="/bonus-history" element={<BonusHistory />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/help" element={<Help />} />
          <Route path="/support" element={<Support />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/account" element={<AccountManagement />} />
          <Route path="/kyc" element={<KYC />} />
          <Route path="/search" element={<SearchGames />} />
          <Route path="/deposit/error" element={<DepositError />} />
          <Route path="/payment/success" element={<PaymentSuccess />} />
          <Route path="/game/:id" element={<GameDetail />} />
          <Route path="/match/:id" element={<MatchDetail />} />
          <Route path="/betting-updates" element={<BettingUpdates />} />
          <Route path="/slots" element={<SlotVisual />} />
          <Route path="/responsible-gaming" element={<ResponsibleGaming />} />
          <Route path="/terms" element={<Terms />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}
