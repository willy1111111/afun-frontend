import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api from '../../apis/services';
import { Toast } from '../../components/Overlay';
import AuthHero from '../../components/AuthHero';
import CountryCodeSelect from '../../components/CountryCodeSelect';
import { track } from '../../utils/track';
import './Login.scss';

type LoginTab = 'account' | 'phone' | 'email';

/**
 * Conversion-optimised login page.
 *
 *   · Hero strip with tenant-aware welcome-bonus copy.
 *   · Phone / Email toggle — same endpoint, `loginType` discriminator.
 *   · Inline errors (no toast spam) + success toast on navigation.
 *   · "Remember me" persists the last-used account in localStorage so the
 *     next visit auto-fills. Token lifetime is not affected — that's BE.
 *   · Google SSO placeholder is disabled until BE wires the OAuth redirect
 *     (tracked as BT-SSO-01). Tooltip informs the user.
 */
export default function Login() {
  const nav = useNavigate();
  const { t } = useTranslation();

  const [tab, setTab] = useState<LoginTab>('account');
  const [country, setCountry] = useState('+63');
  const [acct, setAcct] = useState('');      // generic username/email/phone (no country prefix)
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  // Which field the error is about — lets us render the inline message next
  // to the offending input rather than always under password (PRD §12.2).
  const [errorField, setErrorField] = useState<'identifier' | 'password' | null>(null);
  // §10 #35: trigger shake animation on auth failure.
  const [shakeSeq, setShakeSeq] = useState(0);

  // Pre-fill from "remember me" on mount + page-view tracking (PRD §13).
  useEffect(() => {
    track('login_view');
    try {
      const saved = JSON.parse(localStorage.getItem('afun_remembered') || 'null') as
        | { tab: LoginTab; acct?: string; phone?: string; email?: string; country?: string } | null;
      if (saved) {
        setTab(saved.tab);
        if (saved.acct) setAcct(saved.acct);
        if (saved.phone) setPhone(saved.phone);
        if (saved.email) setEmail(saved.email);
        if (saved.country) setCountry(saved.country);
      }
    } catch {
      /* ignore malformed localStorage */
    }
  }, []);

  // Cheap client-side validity so we can disable the primary CTA until
  // the user has typed enough to make a submit reasonable.
  const isValid =
    password.length >= 6 && (
      tab === 'account' ? acct.trim().length >= 3
      : tab === 'phone'   ? phone.trim().length >= 6
                          : /^\S+@\S+\.\S+$/.test(email)
    );

  const switchTab = (next: LoginTab) => {
    if (tab === next) return;
    track('login_click_tab', { tab: next });
    setTab(next);
    setError('');
    setErrorField(null);
  };

  const fail = (field: 'identifier' | 'password', msg: string) => {
    setError(msg);
    setErrorField(field);
  };

  // Account-mode accepts username / phone / email freely — BE looks up
  // t_customer.account regardless of format. Phone/Email tabs exist for
  // users who want explicit guidance + country-code helper.
  const identifier =
    tab === 'phone' ? `${country}${phone}`
    : tab === 'email' ? email
    : acct.trim();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setErrorField(null);
    track('login_click_submit', { tab });

    if (tab === 'account' && acct.trim().length < 3) {
      fail('identifier', t('auth.errAccountMin'));
      return;
    }
    if (tab === 'phone' && phone.trim().length < 6) {
      fail('identifier', t('auth.errPhoneInvalid'));
      return;
    }
    if (tab === 'email' && !/^\S+@\S+\.\S+$/.test(email)) {
      fail('identifier', t('auth.errEmailInvalid'));
      return;
    }
    if (password.length < 6) {
      fail('password', t('auth.errPasswordMin'));
      return;
    }

    setLoading(true);
    try {
      const data = await api.post<{ accessToken?: string; token?: string }>(
        '/member/login',
        { account: identifier, password, loginType: tab },
      );
      if (data?.code && data.code !== 200 && data.code !== 0) {
        throw new Error(data.message || t('auth.errLoginFailed'));
      }
      const token = data?.data?.accessToken ?? data?.data?.token;
      if (!token) throw new Error('Login succeeded but no token returned');
      localStorage.setItem('afun_token', token);

      if (remember) {
        localStorage.setItem('afun_remembered', JSON.stringify({
          tab, acct, phone, email, country,
        }));
      } else {
        localStorage.removeItem('afun_remembered');
      }

      const displayAccount = tab === 'phone' ? phone : tab === 'email' ? email : acct;
      track('login_submit_success', { tab });
      Toast.success(t('auth.welcomeBackUser', { name: displayAccount }));
      nav('/');
    } catch (err) {
      const msg = err instanceof Error ? err.message : t('auth.errLoginFailed');
      track('login_submit_fail', { tab, reason: msg });
      // Server-side rejections surface on the password field — BE can't
      // reliably say which of the two is wrong, but the password row is
      // the "last touched" and has the shake, so attach the error there.
      fail('password', msg);
      setShakeSeq(s => s + 1); // §10 #35: trigger shake on failure
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-shell">
      <AuthHero
        title={t('auth.welcomeBack')}
        subtitle={t('auth.welcomeBackSub')}
      />

      <div className={`auth-card${shakeSeq ? ' auth-card--shake' : ''}`} key={`shake-${shakeSeq}`}>
        {/* PRD §8.2.B: 3 tabs with explicitly unequal weight. The active
            tab is brand-primary + larger, the inactive tabs are muted/smaller
            so Account (default) visually dominates on first paint. */}
        <div className="auth-tabs auth-tabs--unequal" role="tablist">
          <button
            role="tab"
            aria-selected={tab === 'account'}
            type="button"
            className={'auth-tabs__item' + (tab === 'account' ? ' auth-tabs__item--active' : '')}
            onClick={() => switchTab('account')}
          >{t('auth.tabAccount')}</button>
          <button
            role="tab"
            aria-selected={tab === 'phone'}
            type="button"
            className={'auth-tabs__item' + (tab === 'phone' ? ' auth-tabs__item--active' : '')}
            onClick={() => switchTab('phone')}
          >{t('auth.tabPhone')}</button>
          <button
            role="tab"
            aria-selected={tab === 'email'}
            type="button"
            className={'auth-tabs__item' + (tab === 'email' ? ' auth-tabs__item--active' : '')}
            onClick={() => switchTab('email')}
          >{t('auth.tabEmail')}</button>
        </div>

        <form onSubmit={submit} noValidate>
          <div className="auth-field auth-step" key={tab /* re-animate on tab switch */}>
            <label className="auth-label" htmlFor="acct">
              {tab === 'phone' ? t('auth.labelPhone') : tab === 'email' ? t('auth.labelEmail') : t('auth.labelAccount')}
            </label>
            {tab === 'account' ? (
              <div className={'auth-input-wrap' + (errorField === 'identifier' ? ' auth-input-wrap--error' : '') + (loading ? ' auth-input-wrap--disabled' : '')}>
                <input
                  id="acct"
                  type="text"
                  inputMode="text"
                  autoComplete="username"
                  placeholder={t('auth.placeholderAccount')}
                  value={acct}
                  onChange={e => setAcct(e.target.value)}
                  disabled={loading}
                />
              </div>
            ) : tab === 'phone' ? (
              <div className={'auth-input-wrap auth-phone-wrap' + (errorField === 'identifier' ? ' auth-input-wrap--error' : '') + (loading ? ' auth-input-wrap--disabled' : '')}>
                <CountryCodeSelect value={country} onChange={setCountry} disabled={loading} />
                <input
                  id="acct"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  placeholder={t('auth.placeholderPhone')}
                  value={phone}
                  onChange={e => setPhone(e.target.value.replace(/[^\d]/g, ''))}
                  disabled={loading}
                  style={{ paddingLeft: 10 }}
                />
              </div>
            ) : (
              <div className={'auth-input-wrap' + (errorField === 'identifier' ? ' auth-input-wrap--error' : '') + (loading ? ' auth-input-wrap--disabled' : '')}>
                <span className="auth-input-wrap__adorn" aria-hidden>@</span>
                <input
                  id="acct"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  placeholder={t('auth.placeholderEmail')}
                  value={email}
                  onChange={e => setEmail(e.target.value.trim())}
                  disabled={loading}
                />
              </div>
            )}
            {errorField === 'identifier' && (
              <div className="auth-error" role="alert">{error}</div>
            )}
          </div>

          <div className="auth-field">
            <label className="auth-label" htmlFor="pwd">{t('auth.labelPassword')}</label>
            <div className={'auth-input-wrap' + (errorField === 'password' ? ' auth-input-wrap--error' : '') + (loading ? ' auth-input-wrap--disabled' : '')}>
              <input
                id="pwd"
                type={showPwd ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder={t('auth.placeholderPassword')}
                value={password}
                onChange={e => setPassword(e.target.value)}
                disabled={loading}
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
            {errorField === 'password' && (
              <div className="auth-error" role="alert">{error}</div>
            )}
          </div>

          <div className="auth-row">
            <label className="auth-remember">
              <input
                type="checkbox"
                checked={remember}
                onChange={e => setRemember(e.target.checked)}
              />
              <span className="auth-remember__box" aria-hidden />
              <span>{t('auth.rememberMe')}</span>
            </label>
            <Link
              to="/forgot-password"
              className="auth-link"
              onClick={() => track('login_click_forgot')}
            >{t('auth.forgotPassword')}</Link>
          </div>

          {/* PRD §8.2.E: single page-level primary action. Disabled while
              form is invalid (grey) or while submitting (spinner). */}
          <button
            type="submit"
            className="auth-btn"
            disabled={loading || !isValid}
            aria-disabled={loading || !isValid}
          >
            {loading ? <span className="auth-btn__spinner" aria-label={t('common.loading')} /> : t('common.login')}
          </button>

          {/* PRD §8.2.F: Google login is de-emphasised while the real OAuth
              redirect is still pending BE (BT-SSO-01). Smaller footprint,
              outline-only styling, explicit "Coming soon" badge. */}
          <button
            type="button"
            className="auth-google auth-google--deemph"
            data-coming="true"
            onClick={() => Toast.info(t('auth.googleComingSoon'))}
            title={t('auth.googleComingSoon')}
            aria-label={t('auth.continueWithGoogle') + ' — ' + t('auth.googleComingSoon')}
          >
            <svg className="auth-google__g" viewBox="0 0 48 48" aria-hidden>
              <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.4 29.2 35.5 24 35.5c-6.3 0-11.5-5.1-11.5-11.5S17.7 12.5 24 12.5c2.9 0 5.5 1 7.6 2.8l5.7-5.7C33.8 6.2 29.1 4.5 24 4.5 13.2 4.5 4.5 13.2 4.5 24S13.2 43.5 24 43.5 43.5 34.8 43.5 24c0-1.2-.1-2.3-.4-3.5z"/>
              <path fill="#FF3D00" d="M6.3 14.1l6.6 4.8C14.6 15.3 19 12.5 24 12.5c2.9 0 5.5 1 7.6 2.8l5.7-5.7C33.8 6.2 29.1 4.5 24 4.5 16.3 4.5 9.7 8.4 6.3 14.1z"/>
              <path fill="#4CAF50" d="M24 43.5c5 0 9.6-1.7 13.2-4.7l-6.1-5c-2 1.4-4.5 2.2-7.1 2.2-5.1 0-9.5-3.1-11.3-7.5l-6.6 5C9.5 39.4 16.2 43.5 24 43.5z"/>
              <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.3-2.3 4.2-4.2 5.6l6.1 5C40.8 35.9 43.5 30.4 43.5 24c0-1.2-.1-2.3-.4-3.5z"/>
            </svg>
            <span className="auth-google__label">{t('auth.continueWithGoogle')}</span>
          </button>

          {/* PRD §8.2.G: register guidance — visually stronger than Google,
              weaker than the primary Log in CTA. Dedicated card so users
              without accounts are not stuck on this page. */}
          <div className="auth-register-block">
            <p className="auth-register-block__hint">{t('auth.registerHint')}</p>
            <Link
              to="/register"
              className="auth-register-block__cta"
              onClick={() => track('login_click_register')}
            >
              {t('auth.createAccountCta')}
              <span aria-hidden> →</span>
            </Link>
          </div>
        </form>
      </div>

      <p className="auth-compliance">
        {t('auth.compliance')}
        {' '}<Link to="/terms" className="auth-link">{t('auth.termsLink')}</Link>.
      </p>
    </div>
  );
}
