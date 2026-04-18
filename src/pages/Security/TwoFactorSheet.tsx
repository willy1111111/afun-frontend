import React, { useMemo, useState } from 'react';
import QRCode from '../../components/QRCode';
import { Toast } from '../../components/Overlay';
import { buildTotpUri, generateRecoveryCodes } from './sections';

export interface TwoFactorSheetProps {
  account: string;
  brand: string;
  onConfirmed: () => void;
}

/**
 * Enable-2FA sheet body. Three steps:
 *   1. Scan QR + show manual secret.
 *   2. Display 8 recovery codes. User MUST copy before continuing.
 *   3. Enter 6-digit code to confirm.
 *
 * Backend is absent — TODO(BT-2FA). We stub "verify" by accepting any
 * 6-digit string so the flow can be exercised e2e; the caller flips a
 * localStorage flag to persist the enabled state per-account.
 */
const TwoFactorSheet: React.FC<TwoFactorSheetProps> = ({ account, brand, onConfirmed }) => {
  const uri = useMemo(() => buildTotpUri(account, brand), [account, brand]);
  const secret = useMemo(() => uri.match(/secret=([^&]+)/)?.[1] ?? '', [uri]);
  const codes = useMemo(() => generateRecoveryCodes(), []);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [otp, setOtp] = useState('');

  const copyCodes = async () => {
    try {
      await navigator.clipboard.writeText(codes.join('\n'));
      Toast.success('Recovery codes copied');
    } catch {
      Toast.info('Copy manually — clipboard blocked');
    }
  };

  const confirm = () => {
    if (!/^\d{6}$/.test(otp)) { Toast.error('Enter the 6-digit code from your app'); return; }
    // TODO(BT-2FA): POST /member/totp/verify { code: otp } once BE exists.
    onConfirmed();
  };

  return (
    <div className="tfa-sheet">
      {step === 1 && (
        <>
          <p className="tfa-sheet__hint">
            Scan this QR in Google Authenticator, Authy, or any TOTP app.
          </p>
          <div className="tfa-sheet__qr"><QRCode text={uri} size={176} /></div>
          <div className="tfa-sheet__secret">
            <span>Manual key</span>
            <code>{secret}</code>
          </div>
          <button className="tfa-sheet__btn" onClick={() => setStep(2)}>Next: Recovery codes</button>
        </>
      )}

      {step === 2 && (
        <>
          <p className="tfa-sheet__hint">
            Save these. Each can be used <strong>once</strong> if you lose the authenticator app.
          </p>
          <ul className="tfa-sheet__codes">
            {codes.map(c => <li key={c}><code>{c}</code></li>)}
          </ul>
          <div className="tfa-sheet__row">
            <button className="tfa-sheet__btn tfa-sheet__btn--ghost" onClick={copyCodes}>Copy all</button>
            <button className="tfa-sheet__btn" onClick={() => setStep(3)}>I've saved them</button>
          </div>
        </>
      )}

      {step === 3 && (
        <>
          <p className="tfa-sheet__hint">Enter the 6-digit code from your authenticator to confirm.</p>
          <input
            className="tfa-sheet__otp"
            inputMode="numeric" maxLength={6} autoFocus
            value={otp} onChange={e => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder="000000"
          />
          <button className="tfa-sheet__btn" onClick={confirm}>Enable 2FA</button>
        </>
      )}
    </div>
  );
};

export default TwoFactorSheet;
