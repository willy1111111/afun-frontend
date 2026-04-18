import React, { Suspense, lazy } from 'react';
import { Routes, Route } from 'react-router-dom';
import Layout from './layouts/Layout';

// Phase 1
const Home = lazy(() => import('./pages/Home'));
const Casino = lazy(() => import('./pages/Casino'));
const CasinoCategory = lazy(() => import('./pages/Casino/CategoryLobby'));
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const Welcome = lazy(() => import('./pages/Welcome'));
const Profile = lazy(() => import('./pages/Profile'));
// Phase 2
const Deposit = lazy(() => import('./pages/Deposit'));
const Withdraw = lazy(() => import('./pages/Withdraw'));
// V6 withdrawal mainline — success + history + detail split out so each
// has its own URL (deep-linkable, share-able from a support chat).
const WithdrawSuccess = lazy(() => import('./pages/WithdrawSuccess'));
const WithdrawHistory = lazy(() => import('./pages/WithdrawHistory'));
const WithdrawDetail = lazy(() => import('./pages/WithdrawDetail'));
const Security = lazy(() => import('./pages/Security'));
const Transactions = lazy(() => import('./pages/Transactions'));
const BetHistory = lazy(() => import('./pages/BetHistory'));
// Phase 3
const VIP = lazy(() => import('./pages/VIP'));
const Invite = lazy(() => import('./pages/Invite'));
const Promo = lazy(() => import('./pages/Promo'));
// V11 P1 Step 1 · generic activity skeleton page, rendered at
// `/promo/:activityKey`. See docs/v11-p1-execution-plan.md.
const PromoActivityPage = lazy(() => import('./pages/Promo/ActivityPage'));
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
const BankCards = lazy(() => import('./pages/BankCards'));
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
const DailyRewards = lazy(() => import('./pages/DailyRewards'));
const Tournaments = lazy(() => import('./pages/Tournaments'));
const TournamentDetail = lazy(() => import('./pages/Tournaments/TournamentDetail'));
const Favorites = lazy(() => import('./pages/Favorites'));

const Loading = () => <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', color: 'var(--brand-primary, #2dee88)' }}>Loading...</div>;

export default function App() {
  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        {/* Standalone registration-success landing page (PRD §10). Rendered
            outside the app Layout so the post-signup moment is focused on
            the primary CTA; Register step 3 keeps its own inline variant. */}
        <Route path="/welcome" element={<Welcome />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route element={<Layout />}>
          <Route path="/" element={<Home />} />
          <Route path="/casino" element={<Casino />} />
          {/* Sub-lobby — keep BELOW `/casino` so the bare landing wins. */}
          <Route path="/casino/:category" element={<CasinoCategory />} />
          <Route path="/sports" element={<Sports />} />
          <Route path="/lottery" element={<Lottery />} />
          <Route path="/promo" element={<Promo />} />
          {/* Alias: BottomNav + Home + spec §2 use /promotions canonically. */}
          <Route path="/promotions" element={<Promo />} />
          {/* V11 P1 Step 1 — unified activity skeleton page. Any adapter
              registered in `pages/Promo/adapters/registry.ts` renders here;
              unknown keys show a "not found" error. See
              docs/v11-p0-4-h5-activity-page-skeleton.md §2. */}
          <Route path="/promo/:activityKey" element={<PromoActivityPage />} />
          <Route path="/promo/:activityKey/history" element={<PromoActivityPage />} />
          <Route path="/promo/:activityKey/rules" element={<PromoActivityPage />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/deposit" element={<Deposit />} />
          <Route path="/withdraw" element={<Withdraw />} />
          <Route path="/withdraw/success" element={<WithdrawSuccess />} />
          <Route path="/withdraw/history" element={<WithdrawHistory />} />
          <Route path="/withdraw/:orderNo" element={<WithdrawDetail />} />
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
          <Route path="/profile/bank-cards" element={<BankCards />} />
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
          <Route path="/daily-rewards" element={<DailyRewards />} />
          <Route path="/tournaments" element={<Tournaments />} />
          <Route path="/tournaments/:id" element={<TournamentDetail />} />
          <Route path="/favorites" element={<Favorites />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}
