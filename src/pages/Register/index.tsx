import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api from '../../apis/services';
import { Toast } from '../../components/Overlay';
import AuthHero from '../../components/AuthHero';
import CountryCodeSelect from '../../components/CountryCodeSelect';
import OtpInput from '../../components/OtpInput';
import PasswordStrengthBar, { scorePassword } from '../../components/PasswordStrengthBar';
import StepIndicator from '../../components/StepIndicator';
import Confetti from '../../components/Confetti';
import { useBrand } from '../../brand/BrandContext';
import { track } from '../../utils/track';
import './Register.scss';

type Step = 1 | 2 | 3; // 3 = 完成 / 承接页

/**
 * 3-step registration wizard per H5 conversion PRD §9.
 *
 *   1. 手机号 — country code + phone + OTP (§9.3)
 *   2. 密码设置 — password + confirm, pre-shown rules (§9.4)
 *   3. 完成 / 承接页 — reward card + deposit/games CTAs (§9.5 + §10)
 *
 * Currency + optional referral code live inside step 2 (compact row) so the
 * user never lands on a "one more thing" page. The final step is purely a
 * handoff experience driving first-deposit or first-game.
 *
 * Wizard progress mirrors to `?step=N` so browser-back navigates step-by-step.
 */
export default function Register() {
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const brand = useBrand();
  const { t } = useTranslation();

  // Register supports two modes:
  //   - 'account' (default): username-based, 1 form → done. No SMS/OTP.
  //     Picked as default because the SMS backend is mock-only in V1 —
  //     real phone users can't receive codes, so forcing them into OTP
  //     is a dead-end. Username is the fastest real path.
  //   - 'phone': original 3-step OTP flow for future markets with real SMS.
  const [mode, setMode] = useState<'account' | 'phone'>('account');

  const STEP_LABELS = [
    t('register.stepPhone'),
    t('register.stepPassword'),
    t('register.stepDone'),
  ];
  const STEP_LABELS_ACCOUNT = [
    t('register.stepAccount', 'Account'),
    t('register.stepDone'),
  ];
  const CURRENCIES = ['PHP', 'THB', 'IDR', 'VND', 'USD'];

  const urlStep = Math.max(1, Math.min(3, Number(params.get('step') || 1))) as Step;
  const [step, setStep] = useState<Step>(urlStep);
  // `+1` = forward, `-1` = back — feeds slide animation direction.
  const [dir, setDir] = useState<1 | -1>(1);

  // ---- Step 1 (account mode): username ----
  const [username, setUsername] = useState('');

  // ---- Step 1 (phone mode): phone / OTP ----
  const [country, setCountry] = useState('+63');
  const [phone, setPhone] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpError, setOtpError] = useState(false);
  const [otpStubMode, setOtpStubMode] = useState(false);    // BE not wired — accept any 6 digits
  const [captcha, setCaptcha] = useState('');               // dev captcha when stubbed
  const [otpSent, setOtpSent] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);

  // ---- Step 2: password + compact currency/referral ----
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [agree, setAgree] = useState(false);
  const [currency, setCurrency] = useState('PHP');
  const [invite, setInvite] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [error, setError] = useState('');
  const timerRef = useRef<number | null>(null);

  // One-time view event per PRD §13.
  const viewedRef = useRef(false);
  useEffect(() => {
    if (viewedRef.current) return;
    viewedRef.current = true;
    track('register_view');
  }, []);

  const fullPhone = useMemo(() => `${country}${phone}`, [country, phone]);

  // Keep URL in sync with wizard step.
  useEffect(() => {
    const currentUrlStep = Number(params.get('step') || 1);
    if (currentUrlStep !== step) {
      setParams({ step: String(step) }, { replace: false });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  // Sync from browser back/forward.
  useEffect(() => {
    const fromUrl = Math.max(1, Math.min(3, Number(params.get('step') || 1))) as Step;
    if (fromUrl !== step) {
      setDir(fromUrl < step ? -1 : 1);
      setStep(fromUrl);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  // Resend cooldown countdown.
  useEffect(() => {
    if (resendIn <= 0) return;
    timerRef.current = window.setTimeout(() => setResendIn(n => n - 1), 1000);
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, [resendIn]);

  const go = (next: Step) => {
    setDir(next > step ? 1 : -1);
    setStep(next);
    setError('');
  };

  const sendOtp = async () => {
    setError('');
    if (phone.trim().length < 6) {
      setError(t('register.errPhoneInvalid'));
      return;
    }
    track('register_sendOtp', { country });
    setSending(true);
    try {
      const res = await api.post('/member/register/sendOtp', { phone: fullPhone });
      if (res?.code === 404 || res?.code === 501) {
        throw Object.assign(new Error('stub'), { stub: true });
      }
      setOtpSent(true);
      setResendIn(60);
      track('register_step1_submit_phone', { country });
    } catch (err) {
      const isStub =
        (err as { stub?: boolean })?.stub === true ||
        (err instanceof Error && /404|501|Not ?Found|Not ?Implemented/i.test(err.message));
      // TODO(BT-06): remove stub branch once /member/register/sendOtp ships.
      if (isStub) {
        setOtpStubMode(true);
        setOtpSent(true);
        setResendIn(60);
        Toast.info(t('register.otpStubToast'));
        track('register_step1_submit_phone', { country, stub: true });
      } else {
        setError(err instanceof Error ? err.message : t('register.errSendFailed'));
      }
    } finally {
      setSending(false);
    }
  };

  const verifyOtp = async (code: string) => {
    if (code.length !== 6) return;
    setVerifying(true);
    setOtpError(false);
    track('register_verifyOtp');
    try {
      if (otpStubMode) {
        if (!captcha.trim()) {
          setOtpError(true);
          throw new Error(t('register.errStubCaptcha'));
        }
      } else {
        const res = await api.post('/member/register/verifyOtp', {
          phone: fullPhone,
          code,
        });
        if (res?.code && res.code !== 0 && res.code !== 200) {
          setOtpError(true);
          throw new Error(res.message || t('register.errOtpInvalid'));
        }
      }
      go(2);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('register.errOtpInvalid'));
      setTimeout(() => { setOtpCode(''); setOtpError(false); }, 600);
    } finally {
      setVerifying(false);
    }
  };

  // Step 2 submit = validate password + finalise registration in one shot,
  // then land on step 3 as a pure handoff page.
  const submitPassword = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const len = password.length;
    if (len < 6 || len > 20) {
      setError(t('register.errPwdLength'));
      return;
    }
    if (scorePassword(password) < 2) {
      setError(t('register.errPwdWeak'));
      return;
    }
    if (password !== confirm) {
      setError(t('register.errPwdMismatch'));
      return;
    }
    if (!agree) {
      setError(t('register.errTerms'));
      return;
    }

    track('register_step2_submit_password');
    setSubmitting(true);
    try {
      const body: Record<string, unknown> = {
        account: fullPhone,
        phone: fullPhone,
        country,
        password,
        currency,
      };
      if (otpCode.trim()) body.otpCode = otpCode.trim();
      if (invite.trim()) body.inviteCode = invite.trim();
      const res = await api.post<{ accessToken?: string; token?: string }>(
        '/member/register',
        body,
      );
      if (res?.code && res.code !== 0 && res.code !== 200) {
        throw new Error(res.message || t('register.errRegisterFailed'));
      }
      // Auto-login if BE returns a token.
      const token = res?.data?.accessToken ?? res?.data?.token;
      if (token) localStorage.setItem('afun_token', token);
      track('register_complete');
      go(3);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('register.errRegisterFailed'));
    } finally {
      setSubmitting(false);
    }
  };

  // Account-mode submit: a single form posts {account, password} with
  // no phone / no OTP. BE `register()` already skips OTP when no phone
  // identifier is supplied (rustbc-member/src/service/core.rs:181).
  const submitAccountMode = async () => {
    setError('');
    const u = username.trim();
    if (u.length < 3) {
      setError(t('register.errUsernameMin', 'Username must be at least 3 characters'));
      return;
    }
    if (!/^[a-zA-Z0-9_]{3,20}$/.test(u)) {
      setError(t('register.errUsernameFormat', '3-20 chars, letters / digits / underscore only'));
      return;
    }
    if (password.length < 6 || password.length > 20) {
      setError(t('register.errPwdLength'));
      return;
    }
    if (scorePassword(password) < 2) {
      setError(t('register.errPwdWeak'));
      return;
    }
    if (password !== confirm) {
      setError(t('register.errPwdMismatch'));
      return;
    }
    if (!agree) {
      setError(t('register.errTerms'));
      return;
    }

    track('register_step2_submit_password', { mode: 'account' });
    setSubmitting(true);
    try {
      const body: Record<string, unknown> = {
        account: u,
        password,
        currency,
      };
      if (invite.trim()) body.inviteCode = invite.trim();
      const res = await api.post<{ accessToken?: string; token?: string }>(
        '/member/register',
        body,
      );
      if (res?.code && res.code !== 0 && res.code !== 200) {
        throw new Error(res.message || t('register.errRegisterFailed'));
      }
      const token = res?.data?.accessToken ?? res?.data?.token;
      if (token) localStorage.setItem('afun_token', token);
      track('register_complete', { mode: 'account' });
      go(3);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('register.errRegisterFailed'));
    } finally {
      setSubmitting(false);
    }
  };

  const goDeposit = () => {
    track('register_complete_click_deposit');
    nav('/deposit');
  };
  const goGames = () => {
    track('register_complete_click_games');
    nav('/casino');
  };

  const anim = dir === 1 ? 'auth-step' : 'auth-step auth-step--back';

  const heroTitle = step === 3
    ? t('register.heroTitleDone')
    : t('register.heroTitle');
  const heroSub = step === 3 ? undefined : t('register.heroSub');

  return (
    <div className="auth-shell">
      <AuthHero title={heroTitle} subtitle={heroSub} />

      <div className="auth-card">
        {step !== 3 && (
          <>
            {/* Mode tabs: Account (no OTP, default) / Phone (full OTP flow) */}
            <div className="auth-tabs auth-tabs--unequal" role="tablist" style={{ marginBottom: 12 }}>
              <button
                role="tab"
                type="button"
                aria-selected={mode === 'account'}
                className={'auth-tabs__item' + (mode === 'account' ? ' auth-tabs__item--active' : '')}
                onClick={() => { setMode('account'); setError(''); go(1); }}
              >{t('register.tabAccount', 'Username')}</button>
              <button
                role="tab"
                type="button"
                aria-selected={mode === 'phone'}
                className={'auth-tabs__item' + (mode === 'phone' ? ' auth-tabs__item--active' : '')}
                onClick={() => { setMode('phone'); setError(''); go(1); }}
              >{t('register.tabPhone', 'Phone')}</button>
            </div>
            <StepIndicator
              current={mode === 'account' ? Math.min(step, 2) as Step : step}
              labels={mode === 'account' ? STEP_LABELS_ACCOUNT : STEP_LABELS}
            />
          </>
        )}

        {/* ===================== Account mode ===================== */}
        {mode === 'account' && step === 1 && (
          <div className={anim} key="s1-acct">
            <h2 className="auth-h2">{t('register.step1TitleAccount', 'Create your account')}</h2>
            <p className="auth-sub">{t('register.step1SubAccount', 'Pick a username and password — you can link a phone later.')}</p>

            <div className="auth-field">
              <label className="auth-label" htmlFor="reg-username">
                {t('register.usernameLabel', 'Username')}
              </label>
              <div className={'auth-input-wrap' + (error ? ' auth-input-wrap--error' : '')}>
                <input
                  id="reg-username"
                  type="text"
                  inputMode="text"
                  autoComplete="username"
                  placeholder={t('register.usernamePlaceholder', '3-20 chars, letters / digits / _')}
                  value={username}
                  onChange={e => setUsername(e.target.value.replace(/[^a-zA-Z0-9_]/g, ''))}
                  maxLength={20}
                  disabled={submitting}
                />
              </div>
              <div className="auth-helper">{t('register.usernameHelper', 'This is how you log in. Choose something memorable.')}</div>
            </div>

            <div className="auth-field" role="group" aria-labelledby="reg-pwd-rules-a">
              <label className="auth-label" htmlFor="reg-password-a">
                {t('register.step2Title')}
              </label>
              <div id="reg-pwd-rules-a" className="auth-rules">
                <div>· {t('register.pwdRuleLength')}</div>
                <div>· {t('register.pwdRuleMix')}</div>
              </div>
              <div className={'auth-input-wrap' + (error ? ' auth-input-wrap--error' : '')}>
                <input
                  id="reg-password-a"
                  type={showPwd ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder={t('register.pwdPlaceholder')}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  disabled={submitting}
                />
                <button
                  type="button"
                  className="auth-input-wrap__toggle"
                  onClick={() => setShowPwd(s => !s)}
                  aria-label={showPwd ? 'Hide password' : 'Show password'}
                >{showPwd ? 'Hide' : 'Show'}</button>
              </div>
              <PasswordStrengthBar score={scorePassword(password)} />
            </div>

            <div className="auth-field">
              <label className="auth-label" htmlFor="reg-confirm-a">
                {t('register.confirmLabel')}
              </label>
              <div className={'auth-input-wrap' + (error ? ' auth-input-wrap--error' : '')}>
                <input
                  id="reg-confirm-a"
                  type="password"
                  autoComplete="new-password"
                  placeholder={t('register.confirmPlaceholder')}
                  value={confirm}
                  onChange={e => setConfirm(e.target.value)}
                  disabled={submitting}
                />
              </div>
            </div>

            <div className="auth-field">
              <label className="auth-label">{t('register.currencyLabel')}</label>
              <div className="auth-chips" role="radiogroup">
                {CURRENCIES.map(c => (
                  <button
                    key={c}
                    type="button"
                    role="radio"
                    aria-checked={currency === c}
                    className={'auth-chip' + (currency === c ? ' auth-chip--active' : '')}
                    onClick={() => setCurrency(c)}
                    disabled={submitting}
                  >{c}</button>
                ))}
              </div>
            </div>

            <div className="auth-field">
              <label className="auth-label" htmlFor="reg-invite-a">
                {t('register.inviteLabel')}
              </label>
              <div className="auth-input-wrap">
                <input
                  id="reg-invite-a"
                  type="text"
                  autoComplete="off"
                  placeholder={t('register.invitePlaceholder')}
                  value={invite}
                  onChange={e => setInvite(e.target.value.trim())}
                  disabled={submitting}
                />
              </div>
            </div>

            <label className="auth-remember" style={{ marginTop: 12 }}>
              <input
                type="checkbox"
                checked={agree}
                onChange={e => setAgree(e.target.checked)}
                disabled={submitting}
              />
              <span className="auth-remember__box" aria-hidden />
              <span>
                {t('register.termsPrefix')}{' '}
                <Link to="/terms" className="auth-link">{t('register.termsLink', 'Terms & Conditions')}</Link>
                {t('register.termsSuffix')}
              </span>
            </label>

            {error && <div className="auth-error" role="alert" style={{ marginTop: 8 }}>{error}</div>}

            <button
              type="button"
              className="auth-btn"
              onClick={submitAccountMode}
              disabled={submitting || !username || !password || !confirm || !agree}
              style={{ marginTop: 16 }}
            >
              {submitting ? <span className="auth-btn__spinner" aria-label="Loading" /> : t('register.claimCta', 'Create account')}
            </button>
          </div>
        )}

        {/* ---------- Step 1 (phone mode): 手机号验证 ---------- */}
        {mode === 'phone' && step === 1 && (
          <div className={anim} key="s1">
            <h2 className="auth-h2">{t('register.step1Title')}</h2>
            <p className="auth-sub">{t('register.step1Sub')}</p>

            <div className="auth-field">
              <label className="auth-label" htmlFor="reg-phone">
                {t('register.phoneLabel')}
              </label>
              <div className={'auth-input-wrap auth-phone-wrap' + (error && !otpSent ? ' auth-input-wrap--error' : '')}>
                <CountryCodeSelect value={country} onChange={setCountry} disabled={otpSent || sending} />
                <input
                  id="reg-phone"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  placeholder="9xx xxx xxxx"
                  value={phone}
                  onChange={e => setPhone(e.target.value.replace(/[^\d]/g, ''))}
                  disabled={otpSent || sending}
                  style={{ paddingLeft: 10 }}
                />
              </div>
              {/* Always-on helper copy under the phone field (PRD §9.3). */}
              <div className="auth-helper">{t('register.phoneHelper')}</div>
              {error && !otpSent && <div className="auth-error" role="alert">{error}</div>}
            </div>

            {!otpSent ? (
              <>
                <button
                  type="button"
                  className="auth-btn"
                  onClick={sendOtp}
                  disabled={sending || phone.length < 6}
                >
                  {sending ? (
                    <span className="auth-btn__spinner" aria-label={t('common.loading')} />
                  ) : (
                    t('register.sendCode')
                  )}
                </button>
                {sending && (
                  <div className="auth-helper auth-helper--center">
                    {t('register.sendingHint')}
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="auth-field">
                  <label className="auth-label">{t('register.otpLabel')}</label>
                  <OtpInput
                    value={otpCode}
                    onChange={setOtpCode}
                    onComplete={verifyOtp}
                    error={otpError}
                    disabled={verifying}
                  />
                </div>

                {otpStubMode && (
                  <div className="auth-field" style={{ marginTop: 14 }}>
                    <label className="auth-label" htmlFor="reg-cap">
                      {t('register.devCaptchaLabel')}
                    </label>
                    <div className="auth-input-wrap">
                      <input
                        id="reg-cap"
                        type="text"
                        placeholder={t('register.devCaptchaPlaceholder')}
                        value={captcha}
                        onChange={e => setCaptcha(e.target.value)}
                      />
                    </div>
                  </div>
                )}

                {error && <div className="auth-error" role="alert">{error}</div>}

                <div className="auth-otp-help">
                  {t('register.didntGetIt')}{' '}
                  <button
                    type="button"
                    onClick={() => { setOtpCode(''); sendOtp(); }}
                    disabled={resendIn > 0 || sending}
                  >
                    {resendIn > 0
                      ? t('register.resendIn', { sec: resendIn })
                      : t('register.resend')}
                  </button>
                </div>

                <button
                  type="button"
                  className="auth-btn auth-btn--ghost"
                  style={{ marginTop: 16 }}
                  onClick={() => { setOtpSent(false); setOtpCode(''); setError(''); setOtpStubMode(false); }}
                >
                  {t('register.changeNumber')}
                </button>
              </>
            )}

            <div className="auth-foot">
              <span>{t('auth.alreadyHaveAccount')}</span>
              <Link to="/login" className="auth-link">{t('common.login')}</Link>
            </div>
          </div>
        )}

        {/* ---------- Step 2: 密码设置 ---------- */}
        {step === 2 && (
          <form className={anim} key="s2" onSubmit={submitPassword}>
            <button type="button" className="auth-back" onClick={() => go(1)}>
              {t('common.back')}
            </button>
            <h2 className="auth-h2">{t('register.step2Title')}</h2>
            <p className="auth-sub">{t('register.step2Sub')}</p>

            {/* Password rules shown BEFORE input (PRD §9.4). */}
            <ul className="auth-rules" aria-label={t('register.pwdRulesAria')}>
              <li>{t('register.pwdRuleLength')}</li>
              <li>{t('register.pwdRuleMix')}</li>
            </ul>

            <div className="auth-field">
              <label className="auth-label" htmlFor="reg-pwd">
                {t('auth.labelPassword')}
              </label>
              <div className={'auth-input-wrap' + (error ? ' auth-input-wrap--error' : '')}>
                <input
                  id="reg-pwd"
                  type={showPwd ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder={t('register.pwdPlaceholder')}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  maxLength={20}
                />
                <button
                  type="button"
                  className="auth-input-wrap__toggle"
                  onClick={() => setShowPwd(s => !s)}
                  aria-label={showPwd ? t('auth.hidePassword') : t('auth.showPassword')}
                >
                  {showPwd ? t('auth.hidePassword') : t('auth.showPassword')}
                </button>
              </div>
            </div>
            <PasswordStrengthBar password={password} />

            <div className="auth-field">
              <label className="auth-label" htmlFor="reg-cfm">
                {t('register.confirmLabel')}
              </label>
              <div className={
                'auth-input-wrap'
                + (confirm && password !== confirm ? ' auth-input-wrap--error' : '')
              }>
                <input
                  id="reg-cfm"
                  type={showPwd ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder={t('register.confirmPlaceholder')}
                  value={confirm}
                  onChange={e => setConfirm(e.target.value)}
                  maxLength={20}
                />
              </div>
              {confirm && password !== confirm && (
                <div className="auth-error" role="alert">{t('register.errPwdMismatch')}</div>
              )}
            </div>

            {/* Compact currency row — inline to preserve the 3-step model. */}
            <div className="auth-field">
              <label className="auth-label">{t('register.currencyLabel')}</label>
              <div className="auth-chip-row">
                {CURRENCIES.map(c => (
                  <button
                    type="button"
                    key={c}
                    className={'auth-chip' + (currency === c ? ' auth-chip--active' : '')}
                    onClick={() => setCurrency(c)}
                  >{c}</button>
                ))}
              </div>
            </div>

            {/* Optional invite code — collapsed feel via subdued label. */}
            <div className="auth-field">
              <label className="auth-label" htmlFor="reg-inv">
                {t('register.inviteLabel')}
              </label>
              <div className="auth-input-wrap">
                <input
                  id="reg-inv"
                  type="text"
                  placeholder={t('register.invitePlaceholder')}
                  value={invite}
                  onChange={e => setInvite(e.target.value.toUpperCase())}
                  maxLength={24}
                />
              </div>
            </div>

            <label className="auth-terms">
              <input type="checkbox" checked={agree} onChange={e => setAgree(e.target.checked)} />
              <span className="auth-terms__box" aria-hidden />
              <span>
                {t('register.termsPrefix')}{' '}
                <Link to="/terms">{t('auth.termsLink')}</Link>{' '}
                {t('register.termsAnd')}{' '}
                <Link to="/responsible-gaming">{t('register.responsibleGaming')}</Link>
                {t('register.termsSuffix')}
              </span>
            </label>

            {error && <div className="auth-error" role="alert">{error}</div>}

            <button type="submit" className="auth-btn" disabled={submitting}>
              {submitting
                ? <span className="auth-btn__spinner" aria-label={t('common.loading')} />
                : t('register.claimCta')}
            </button>
          </form>
        )}

        {/* ---------- Step 3: 完成 / 承接页 (PRD §9.5 + §10) ---------- */}
        {step === 3 && (
          <div className={anim + ' auth-success'} key="s3" style={{ position: 'relative' }}>
            <Confetti trigger={1} count={30} />
            <div className="auth-success__check" aria-hidden>
              <svg viewBox="0 0 48 48">
                <polyline points="12,25 21,34 36,16" />
              </svg>
            </div>
            <h2 className="auth-success__title">{t('register.doneTitle')}</h2>
            <p className="auth-success__msg">
              {t('register.doneWelcome', { brand: brand.brandName })}
            </p>

            {/* Reward card — 3-layer hierarchy (PRD §7.2.A):
                (1) headline: amount credited  (2) sub: first-deposit boost
                (3) note: unlock hint after deposit. */}
            <div className="reg-reward-card reg-reward-card--tiered" role="group" aria-label={t('register.rewardAria')}>
              <div className="reg-reward-card__head">
                <span className="reg-reward-card__badge">{t('register.rewardBadge')}</span>
                <span className="reg-reward-card__gift" aria-hidden>🎁</span>
              </div>
              <div className="reg-reward-card__title">
                {t('register.rewardTitle', { amount: brand.welcomeBonus, defaultValue: '{{amount}} credited' })}
              </div>
              <div className="reg-reward-card__sub">
                {t('register.rewardSub', 'Up to 100% bonus on your first deposit')}
              </div>
              <div className="reg-reward-card__note">
                {t('register.rewardNote', 'All benefits unlock automatically after deposit')}
              </div>
            </div>

            {/* New-user benefits */}
            <ul className="reg-benefits" aria-label={t('register.benefitsAria')}>
              <li>{t('register.benefitBonus', { amount: brand.welcomeBonus })}</li>
              <li>{t('register.benefitFirstDeposit')}</li>
              <li>{t('register.benefitRakeback')}</li>
            </ul>

            {/* Primary + secondary CTAs (PRD §9.5) */}
            <div className="reg-cta-stack">
              <button type="button" className="auth-btn" onClick={goDeposit}>
                {t('register.ctaDeposit')}
              </button>
              <button type="button" className="auth-btn auth-btn--ghost" onClick={goGames}>
                {t('register.ctaGames')}
              </button>
            </div>

            <p className="reg-unlock-hint">{t('register.unlockHint')}</p>
          </div>
        )}
      </div>

      {step !== 3 && (
        <p className="auth-compliance">{t('register.compliance')}</p>
      )}
    </div>
  );
}
