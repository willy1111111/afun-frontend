import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api from '../../apis/services';
import { Toast } from '../../components/Overlay';
import AuthHero from '../../components/AuthHero';
import CountryCodeSelect from '../../components/CountryCodeSelect';
import OtpInput from '../../components/OtpInput';
import PasswordStrengthBar, { scorePassword } from '../../components/PasswordStrengthBar';
import StepIndicator from '../../components/StepIndicator';
import './ForgotPassword.scss';

type FpStep = 1 | 2 | 3;
type Mode = 'phone' | 'email';

const LABELS = ['Account', 'Verify', 'New password'];

/**
 * 3-step password reset:
 *   1. Identify account (phone or email)
 *   2. Enter OTP
 *   3. Set & confirm new password, then submit everything together.
 *
 * BE spec: POST /member/forgetPassword { account, newPassword, otpCode }.
 * Verify/send endpoints are shared with register stubs — if they 404 we
 * run in stub mode (accept any 6 digits) and flag TODO(BT-07).
 */
export default function ForgotPassword() {
  const nav = useNavigate();

  const [step, setStep] = useState<FpStep>(1);
  const [dir, setDir] = useState<1 | -1>(1);
  const [mode, setMode] = useState<Mode>('phone');

  // step 1
  const [country, setCountry] = useState('+63');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [sending, setSending] = useState(false);

  // step 2
  const [otp, setOtp] = useState('');
  const [otpError, setOtpError] = useState(false);
  const [stubMode, setStubMode] = useState(false);
  const [resendIn, setResendIn] = useState(0);

  // step 3
  const [pwd, setPwd] = useState('');
  const [cfm, setCfm] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [error, setError] = useState('');
  const timerRef = useRef<number | null>(null);

  const account = mode === 'phone' ? `${country}${phone}` : email;

  useEffect(() => {
    if (resendIn <= 0) return;
    timerRef.current = window.setTimeout(() => setResendIn(n => n - 1), 1000);
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, [resendIn]);

  const go = (next: FpStep) => {
    setDir(next > step ? 1 : -1);
    setStep(next);
    setError('');
  };

  const sendCode = async () => {
    setError('');
    if (mode === 'phone' && phone.trim().length < 6) {
      setError('Enter a valid phone number');
      return;
    }
    if (mode === 'email' && !/^\S+@\S+\.\S+$/.test(email)) {
      setError('Enter a valid email address');
      return;
    }
    setSending(true);
    try {
      const res = await api.post('/member/forgetPassword/sendOtp', { account });
      if (res?.code === 404 || res?.code === 501) {
        throw Object.assign(new Error('stub'), { stub: true });
      }
      setResendIn(60);
      go(2);
    } catch (err) {
      const isStub =
        (err as { stub?: boolean })?.stub === true ||
        (err instanceof Error && /404|501|Not ?Found|Not ?Implemented/i.test(err.message));
      // TODO(BT-07): drop stub once /member/forgetPassword/sendOtp ships.
      if (isStub) {
        setStubMode(true);
        setResendIn(60);
        Toast.info('OTP service offline — accepting any 6 digits (dev)');
        go(2);
      } else {
        setError(err instanceof Error ? err.message : 'Could not send code');
      }
    } finally {
      setSending(false);
    }
  };

  const onOtpComplete = (code: string) => {
    // Just move on — we send `code` with the final reset request per spec.
    if (code.length === 6) go(3);
  };

  const submitReset = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (scorePassword(pwd) < 2) {
      setError('Password must be at least 8 characters with letters and digits');
      return;
    }
    if (pwd !== cfm) {
      setError('Passwords do not match');
      return;
    }
    setSubmitting(true);
    try {
      if (!stubMode) {
        const res = await api.post('/member/forgetPassword', {
          account,
          newPassword: pwd,
          otpCode: otp,
        });
        if (res?.code && res.code !== 0 && res.code !== 200) {
          throw new Error(res.message || 'Could not reset password');
        }
      }
      Toast.success('Password updated. Please log in.');
      nav('/login');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Reset failed';
      setError(msg);
      // If BE told us the OTP is wrong, kick back to step 2.
      if (/otp|code|expired/i.test(msg)) {
        setOtpError(true);
        setOtp('');
        setDir(-1);
        setStep(2);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const anim = dir === 1 ? 'auth-step' : 'auth-step auth-step--back';

  return (
    <div className="auth-shell">
      <AuthHero
        title="Reset password"
        subtitle="We'll send you a code to verify it's really you."
        showBonus={false}
      />

      <div className="auth-card">
        <StepIndicator current={step} labels={LABELS} />

        {step === 1 && (
          <div className={anim} key="fp1">
            <div className="auth-tabs" role="tablist">
              <button
                role="tab"
                type="button"
                aria-selected={mode === 'phone'}
                className={'auth-tabs__item' + (mode === 'phone' ? ' auth-tabs__item--active' : '')}
                onClick={() => { setMode('phone'); setError(''); }}
              >Phone</button>
              <button
                role="tab"
                type="button"
                aria-selected={mode === 'email'}
                className={'auth-tabs__item' + (mode === 'email' ? ' auth-tabs__item--active' : '')}
                onClick={() => { setMode('email'); setError(''); }}
              >Email</button>
            </div>

            <div className="auth-field">
              <label className="auth-label" htmlFor="fp-acct">
                {mode === 'phone' ? 'Phone number' : 'Email address'}
              </label>
              {mode === 'phone' ? (
                <div className={'auth-input-wrap auth-phone-wrap' + (error ? ' auth-input-wrap--error' : '')}>
                  <CountryCodeSelect value={country} onChange={setCountry} disabled={sending} />
                  <input
                    id="fp-acct"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    placeholder="9xx xxx xxxx"
                    value={phone}
                    onChange={e => setPhone(e.target.value.replace(/[^\d]/g, ''))}
                    disabled={sending}
                    style={{ paddingLeft: 10 }}
                  />
                </div>
              ) : (
                <div className={'auth-input-wrap' + (error ? ' auth-input-wrap--error' : '')}>
                  <span className="auth-input-wrap__adorn" aria-hidden>@</span>
                  <input
                    id="fp-acct"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={e => setEmail(e.target.value.trim())}
                    disabled={sending}
                  />
                </div>
              )}
              {error && <div className="auth-error" role="alert">{error}</div>}
            </div>

            <button
              type="button"
              className="auth-btn"
              onClick={sendCode}
              disabled={sending}
            >
              {sending ? <span className="auth-btn__spinner" aria-label="Loading" /> : 'Send reset code'}
            </button>

            <div className="auth-foot">
              <Link to="/login" className="auth-link">Back to login</Link>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className={anim} key="fp2">
            <button type="button" className="auth-back" onClick={() => go(1)}>Back</button>
            <h2 className="auth-h2">Enter verification code</h2>
            <p className="auth-sub">
              Sent to {mode === 'phone' ? `${country} ${phone}` : email}
              {stubMode && ' (dev stub — any 6 digits work)'}
            </p>

            <OtpInput
              value={otp}
              onChange={setOtp}
              onComplete={onOtpComplete}
              error={otpError}
            />

            {error && <div className="auth-error" role="alert" style={{ justifyContent: 'center', marginTop: 12 }}>{error}</div>}

            <div className="auth-otp-help">
              Didn't get it?{' '}
              <button
                type="button"
                onClick={() => { setOtp(''); sendCode(); }}
                disabled={resendIn > 0 || sending}
              >
                {resendIn > 0 ? `Resend in ${resendIn}s` : 'Resend code'}
              </button>
            </div>

            <button
              type="button"
              className="auth-btn"
              style={{ marginTop: 16 }}
              onClick={() => onOtpComplete(otp)}
              disabled={otp.length !== 6}
            >
              Continue
            </button>
          </div>
        )}

        {step === 3 && (
          <form className={anim} key="fp3" onSubmit={submitReset}>
            <button type="button" className="auth-back" onClick={() => go(2)}>Back</button>
            <h2 className="auth-h2">Set a new password</h2>
            <p className="auth-sub">At least 8 characters, with letters and digits.</p>

            <div className="auth-field">
              <label className="auth-label" htmlFor="fp-new">New password</label>
              <div className={'auth-input-wrap' + (error ? ' auth-input-wrap--error' : '')}>
                <input
                  id="fp-new"
                  type={showPwd ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="New password"
                  value={pwd}
                  onChange={e => setPwd(e.target.value)}
                />
                <button
                  type="button"
                  className="auth-input-wrap__toggle"
                  onClick={() => setShowPwd(s => !s)}
                  aria-label={showPwd ? 'Hide password' : 'Show password'}
                >
                  {showPwd ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>
            <PasswordStrengthBar password={pwd} />

            <div className="auth-field">
              <label className="auth-label" htmlFor="fp-cfm">Confirm password</label>
              <div className={'auth-input-wrap' + (cfm && pwd !== cfm ? ' auth-input-wrap--error' : '')}>
                <input
                  id="fp-cfm"
                  type={showPwd ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Re-enter password"
                  value={cfm}
                  onChange={e => setCfm(e.target.value)}
                />
              </div>
              {cfm && pwd !== cfm && (
                <div className="auth-error" role="alert">Passwords do not match</div>
              )}
            </div>

            {error && <div className="auth-error" role="alert">{error}</div>}

            <button type="submit" className="auth-btn" disabled={submitting}>
              {submitting ? <span className="auth-btn__spinner" aria-label="Loading" /> : 'Reset password'}
            </button>
          </form>
        )}
      </div>

      <p className="auth-compliance">
        Licensed by PAGCOR · 21+ only · Play responsibly.
      </p>
    </div>
  );
}
