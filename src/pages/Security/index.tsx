import React, { useCallback, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import api from '../../apis/services';
import { useBrand } from '../../brand/BrandContext';
import { useFetch } from '../../hooks/useFetch';
import BottomSheet from '../../components/BottomSheet';
import SecurityCard from '../../components/SecurityCard';
import PasswordForm from '../../components/PasswordForm';
import ScoreRing from '../../components/ScoreRing';
import { Toast } from '../../components/Overlay';
import { LockIcon, ShieldIcon, BellIcon, PhoneIcon, EmailIcon, HistoryIcon, CheckIcon } from '../../components/Icons';
import {
  computeSecurityScore, daysSince, read2faEnabled, write2faEnabled,
  SecurityMemberInfo,
} from './sections';
import TwoFactorSheet from './TwoFactorSheet';
import LoginHistorySection from './LoginHistorySection';
import SessionsSection from './SessionsSection';
import './Security.scss';

/**
 * Security page (brief §1) — rebuilt from the 50-LOC shell into a
 * BC.Game-parity card grid.
 *
 * Six sections, each a `SecurityCard`:
 *   1. Password               POST /member/updateLoginPassword
 *   2. Payment password       POST /member/updateWithdrawPassword
 *   3. 2FA                    localStorage flag (TODO(BT-2FA): wire BE)
 *   4. Login history          POST /member/remote/login/days/page (stub BE)
 *   5. Active sessions        localStorage list (TODO: /member/logout-other)
 *   6. Security score         computed from the above booleans (no BE call)
 *
 * The page loads in a single `useFetch('/member/myInfo')`; everything else
 * derives from the member record. Each mutating action opens a BottomSheet.
 */

type SheetKind = 'pwd' | 'pay' | 'tfa' | 'history' | 'sessions' | null;

export default function Security() {
  const nav = useNavigate();
  // V6.2 PRD §9.3 — when the user was deep-linked here from the
  // withdraw flow (no-PIN block card), bounce them back to
  // `/withdraw` after a successful PIN set so the flow doesn't
  // dead-end at the Security page. Path is whitelisted to
  // `/withdraw` to avoid an open-redirect footgun.
  const [sp] = useSearchParams();
  const returnTo = (() => {
    const r = sp.get('returnTo') ?? '';
    return r === '/withdraw' ? '/withdraw' : null;
  })();
  const brand = useBrand();
  const { data: info, refetch } = useFetch<SecurityMemberInfo>('/member/myInfo');
  const [sheet, setSheet] = useState<SheetKind>(null);

  const account = info?.account || '';
  const tfaEnabled = useMemo(() => read2faEnabled(account), [account]);

  const phoneVerified = !!(info?.mobile || info?.telephone || info?.phone);
  const emailVerified = !!info?.email && /.+@.+\..+/.test(info.email);
  const passwordSet = !info?.initPwdRequired;
  const payPasswordSet = !!info?.withdraw;

  const { score, tips } = useMemo(
    () => computeSecurityScore({
      passwordSet, payPasswordSet, tfaEnabled, phoneVerified, emailVerified,
    }),
    [passwordSet, payPasswordSet, tfaEnabled, phoneVerified, emailVerified],
  );

  const closeSheet = useCallback(() => setSheet(null), []);

  const submitLogin = useCallback(
    async ({ oldPassword, newPassword }: { oldPassword: string; newPassword: string }) => {
      const r = await api.post('/member/updateLoginPassword', { oldPassword, newPassword });
      if (r && r.code !== 0 && r.code !== 200) throw new Error(r.message || 'Update failed');
      Toast.success('Password updated');
      closeSheet();
      refetch();
    },
    [closeSheet, refetch],
  );

  const submitPay = useCallback(
    async ({ oldPassword, newPassword }: { oldPassword: string; newPassword: string }) => {
      const body: Record<string, string> = {
        password: newPassword,
        confirmPassword: newPassword,
      };
      if (payPasswordSet && oldPassword) body.oldWithdrawPassword = oldPassword;
      const r = await api.post('/member/updateWithdrawPassword', body);
      if (r && r.code !== 0 && r.code !== 200) throw new Error(r.message || 'Update failed');
      Toast.success(payPasswordSet ? 'Payment PIN updated' : 'Payment PIN set');
      closeSheet();
      refetch();
      // Return to the withdraw flow after a short delay so the user
      // sees the success toast before the route jumps.
      if (returnTo) {
        window.setTimeout(() => nav(returnTo, { replace: true }), 600);
      }
    },
    [payPasswordSet, closeSheet, refetch, returnTo, nav],
  );

  const toggleTfa = useCallback(() => {
    if (!account) { Toast.info('Load your profile first'); return; }
    if (tfaEnabled) {
      write2faEnabled(account, false);
      Toast.success('2FA disabled');
      refetch();
      return;
    }
    setSheet('tfa');
  }, [account, tfaEnabled, refetch]);

  const lastChangedDays = daysSince(info?.lastLoginTime);
  const pwdSub = passwordSet
    ? (lastChangedDays != null ? `Last login ${lastChangedDays}d ago` : 'Keep it strong and unique')
    : 'No password on file — set one now';
  const paySub = payPasswordSet ? 'Required for withdrawals' : 'Not set — required to withdraw';

  return (
    <div className="sec2-page">
      <header className="sec2-hdr">
        <button className="sec2-back" onClick={() => nav(-1)} aria-label="Back">&lsaquo;</button>
        <h1>Security</h1>
      </header>

      <ScoreRing score={score} tips={tips} caption="Keep your account safe" />

      <div className="sec2-section-title">Sign-in</div>

      <SecurityCard
        icon={<LockIcon />}
        title="Login password"
        subtitle={pwdSub}
        statusColor={passwordSet ? 'good' : 'bad'}
        action={<button className="sec2-chip" onClick={() => setSheet('pwd')}>{passwordSet ? 'Change' : 'Set'}</button>}
      />

      <SecurityCard
        icon={<ShieldIcon />}
        title="Payment PIN"
        subtitle={paySub}
        statusColor={payPasswordSet ? 'good' : 'warn'}
        action={<button className="sec2-chip" onClick={() => setSheet('pay')}>{payPasswordSet ? 'Change' : 'Set'}</button>}
      />

      <SecurityCard
        icon={<BellIcon />}
        title="Two-factor authentication"
        subtitle={tfaEnabled ? 'Authenticator app is active' : 'Add a 2nd step at sign-in'}
        statusColor={tfaEnabled ? 'good' : 'warn'}
        action={
          <div className={`sec2-toggle ${tfaEnabled ? 'on' : ''}`} onClick={toggleTfa} role="switch" aria-checked={tfaEnabled}>
            <div className="sec2-toggle__dot" />
          </div>
        }
      />

      <div className="sec2-section-title">Account bindings</div>

      <SecurityCard
        icon={<PhoneIcon />}
        title="Phone"
        subtitle={phoneVerified ? (info?.mobile || info?.telephone || '') : 'Verify your number'}
        action={<span className={`sec2-badge ${phoneVerified ? 'ok' : 'off'}`}>{phoneVerified ? 'Verified' : 'Add'}</span>}
        onClick={!phoneVerified ? () => nav('/account') : undefined}
      />
      <SecurityCard
        icon={<EmailIcon />}
        title="Email"
        subtitle={emailVerified ? info!.email : 'Link an email for recovery'}
        action={<span className={`sec2-badge ${emailVerified ? 'ok' : 'off'}`}>{emailVerified ? 'Verified' : 'Add'}</span>}
        onClick={!emailVerified ? () => nav('/account') : undefined}
      />

      <div className="sec2-section-title">Activity</div>

      <SecurityCard
        icon={<HistoryIcon />}
        title="Login history"
        subtitle="See the last 10 sign-ins"
        action={<span className="sec2-arrow">&rsaquo;</span>}
        onClick={() => setSheet('history')}
      />
      <SecurityCard
        icon={<CheckIcon />}
        title="Active sessions"
        subtitle="Devices currently signed in"
        action={<span className="sec2-arrow">&rsaquo;</span>}
        onClick={() => setSheet('sessions')}
      />

      <BottomSheet open={sheet === 'pwd'} onClose={closeSheet} title="Change login password">
        <PasswordForm
          requireOld={passwordSet}
          onSubmit={submitLogin}
          onCancel={closeSheet}
          submitLabel={passwordSet ? 'Update password' : 'Set password'}
        />
      </BottomSheet>

      <BottomSheet open={sheet === 'pay'} onClose={closeSheet} title={payPasswordSet ? 'Change payment PIN' : 'Set payment PIN'}>
        <PasswordForm
          requireOld={payPasswordSet}
          digitsOnly
          minLength={6}
          onSubmit={submitPay}
          onCancel={closeSheet}
          submitLabel={payPasswordSet ? 'Update PIN' : 'Set PIN'}
        />
      </BottomSheet>

      <BottomSheet open={sheet === 'tfa'} onClose={closeSheet} title="Enable two-factor auth" snapPoints={['full']}>
        <TwoFactorSheet
          account={account || 'player'}
          brand={brand.brandName || 'AFUN'}
          onConfirmed={() => { write2faEnabled(account, true); Toast.success('2FA enabled'); closeSheet(); refetch(); }}
        />
      </BottomSheet>

      <BottomSheet open={sheet === 'history'} onClose={closeSheet} title="Login history" snapPoints={['full']}>
        <LoginHistorySection />
      </BottomSheet>

      <BottomSheet open={sheet === 'sessions'} onClose={closeSheet} title="Active sessions">
        <SessionsSection onChanged={refetch} />
      </BottomSheet>
    </div>
  );
}
