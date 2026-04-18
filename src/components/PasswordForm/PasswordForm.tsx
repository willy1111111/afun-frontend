import React, { useMemo, useState } from 'react';
import PasswordStrengthBar from '../PasswordStrengthBar';
import './PasswordForm.scss';

/**
 * PasswordForm — shared change-password UI for login + withdraw pins.
 *
 * The same 3-field layout (old / new / confirm) applies to both, but
 * validation rules differ slightly:
 *   - `requireOld` — false on first-time withdraw pin set.
 *   - `digitsOnly` — true for a 6-digit withdraw pin.
 *   - `minLength`  — 6 for login, 6 for pin.
 *
 * Submission is owned by the caller: we surface {old, next} via `onSubmit`
 * and let them hit the right endpoint. Errors rendered inline from the
 * string returned by `onSubmit` (or thrown).
 */
export interface PasswordFormProps {
  title?: string;
  requireOld?: boolean;
  digitsOnly?: boolean;
  minLength?: number;
  submitLabel?: string;
  onSubmit: (args: { oldPassword: string; newPassword: string }) => Promise<void>;
  onCancel?: () => void;
}

export const PasswordForm: React.FC<PasswordFormProps> = ({
  title,
  requireOld = true,
  digitsOnly = false,
  minLength = 6,
  submitLabel = 'Save',
  onSubmit,
  onCancel,
}) => {
  const [oldPwd, setOldPwd] = useState('');
  const [nextPwd, setNextPwd] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const showStrength = useMemo(() => !digitsOnly && nextPwd.length > 0, [nextPwd, digitsOnly]);

  const validate = (): string | null => {
    if (requireOld && !oldPwd) return 'Enter your current password';
    if (nextPwd.length < minLength) return `New value must be at least ${minLength} characters`;
    if (digitsOnly && !/^\d+$/.test(nextPwd)) return 'Must be digits only';
    if (nextPwd !== confirm) return 'Values do not match';
    if (requireOld && nextPwd === oldPwd) return 'New value must differ from the old one';
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = validate();
    if (v) { setErr(v); return; }
    setBusy(true); setErr(null);
    try {
      await onSubmit({ oldPassword: oldPwd, newPassword: nextPwd });
      setOldPwd(''); setNextPwd(''); setConfirm('');
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Submit failed');
    } finally { setBusy(false); }
  };

  const inputType = show ? 'text' : 'password';
  const inputMode = digitsOnly ? 'numeric' : 'text';

  return (
    <form className="pwd-form" onSubmit={handleSubmit}>
      {title && <h3 className="pwd-form__title">{title}</h3>}

      {requireOld && (
        <label className="pwd-form__field">
          <span>Current</span>
          <input
            className="pwd-form__input"
            type={inputType}
            inputMode={inputMode}
            autoComplete="current-password"
            value={oldPwd}
            onChange={e => setOldPwd(e.target.value)}
          />
        </label>
      )}

      <label className="pwd-form__field">
        <span>New</span>
        <input
          className="pwd-form__input"
          type={inputType}
          inputMode={inputMode}
          autoComplete="new-password"
          value={nextPwd}
          onChange={e => setNextPwd(e.target.value)}
        />
      </label>
      {showStrength && <PasswordStrengthBar password={nextPwd} />}

      <label className="pwd-form__field">
        <span>Confirm</span>
        <input
          className="pwd-form__input"
          type={inputType}
          inputMode={inputMode}
          autoComplete="new-password"
          value={confirm}
          onChange={e => setConfirm(e.target.value)}
        />
      </label>

      <label className="pwd-form__show">
        <input type="checkbox" checked={show} onChange={e => setShow(e.target.checked)} />
        <span>Show values</span>
      </label>

      {err && <div className="pwd-form__err" role="alert">{err}</div>}

      <div className="pwd-form__actions">
        {onCancel && (
          <button type="button" className="pwd-form__btn pwd-form__btn--ghost" onClick={onCancel}>
            Cancel
          </button>
        )}
        <button type="submit" className="pwd-form__btn" disabled={busy}>
          {busy ? 'Saving\u2026' : submitLabel}
        </button>
      </div>
    </form>
  );
};

export default PasswordForm;
