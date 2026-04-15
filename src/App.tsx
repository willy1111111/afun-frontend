import React, { Suspense, lazy } from 'react';
import { Routes, Route } from 'react-router-dom';
import Layout from './layouts/Layout';

const Home = lazy(() => import('./pages/Home'));
const Casino = lazy(() => import('./pages/Casino'));
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const Profile = lazy(() => import('./pages/Profile'));
const Deposit = lazy(() => import('./pages/Deposit'));
const Withdraw = lazy(() => import('./pages/Withdraw'));
const Security = lazy(() => import('./pages/Security'));
const Transactions = lazy(() => import('./pages/Transactions'));
const BetHistory = lazy(() => import('./pages/BetHistory'));

const Loading = () => <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', color: '#2dee88' }}>Loading...</div>;

export default function App() {
  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route element={<Layout />}>
          <Route path="/" element={<Home />} />
          <Route path="/casino" element={<Casino />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/deposit" element={<Deposit />} />
          <Route path="/withdraw" element={<Withdraw />} />
          <Route path="/security" element={<Security />} />
          <Route path="/transactions" element={<Transactions />} />
          <Route path="/bet-history" element={<BetHistory />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
