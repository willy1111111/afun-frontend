import React, { useCallback, useEffect, useRef } from 'react';
import './OtpInput.scss';

export interface OtpInputProps {
  /** Controlled OTP value. Always length <= `length`, digits only. */
  value: string;
  /** Fires on every edit. Parent is responsible for clamping / trimming. */
  onChange: (next: string) => void;
  /** Fires once the user enters the final digit. */
  onComplete?: (code: string) => void;
  /** Number of boxes. Defaults to 6. */
  length?: number;
  /** Shakes the boxes and turns them red. Parent clears after a beat. */
  error?: boolean;
  /** Disable all inputs (e.g. while verifying). */
  disabled?: boolean;
  /** Auto-focus the first box on mount. Defaults to true. */
  autoFocus?: boolean;
}

/**
 * 6-box OTP input with auto-advance, backspace retreat, and paste support.
 * Numeric-only by design — any non-digit is silently dropped to mirror the
 * native keypad behaviour on iOS/Android. Completion fires exactly once per
 * filled state transition so parents can kick off verification without
 * debouncing.
 */
const OtpInput: React.FC<OtpInputProps> = ({
  value,
  onChange,
  onComplete,
  length = 6,
  error = false,
  disabled = false,
  autoFocus = true,
}) => {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const firedForRef = useRef<string>('');

  // Pad + strip so we always operate on an N-length array of chars.
  const chars = Array.from({ length }, (_, i) => value[i] ?? '');

  useEffect(() => {
    if (autoFocus) refs.current[0]?.focus();
  }, [autoFocus]);

  // Emit `onComplete` once per unique filled code.
  useEffect(() => {
    if (value.length === length && /^\d+$/.test(value) && firedForRef.current !== value) {
      firedForRef.current = value;
      onComplete?.(value);
    } else if (value.length < length) {
      firedForRef.current = '';
    }
  }, [value, length, onComplete]);

  const focusAt = useCallback((i: number) => {
    const clamped = Math.max(0, Math.min(length - 1, i));
    refs.current[clamped]?.focus();
    refs.current[clamped]?.select();
  }, [length]);

  const writeAt = useCallback((i: number, digit: string) => {
    const next = (value.slice(0, i) + digit + value.slice(i + 1)).slice(0, length);
    onChange(next);
  }, [value, length, onChange]);

  const handleChange = (i: number) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/\D/g, '');
    if (!raw) return;
    // If user pasted/typed multiple chars into one box, distribute across
    // subsequent boxes (common when Android SMS autofill dumps full code).
    if (raw.length > 1) {
      const next = (value.slice(0, i) + raw).slice(0, length);
      onChange(next);
      focusAt(Math.min(i + raw.length, length - 1));
      return;
    }
    writeAt(i, raw);
    if (i < length - 1) focusAt(i + 1);
  };

  const handleKeyDown = (i: number) => (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (chars[i]) {
        writeAt(i, '');
      } else if (i > 0) {
        writeAt(i - 1, '');
        focusAt(i - 1);
      }
      e.preventDefault();
      return;
    }
    if (e.key === 'ArrowLeft') { focusAt(i - 1); e.preventDefault(); }
    if (e.key === 'ArrowRight') { focusAt(i + 1); e.preventDefault(); }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, length);
    if (!pasted) return;
    e.preventDefault();
    onChange(pasted);
    focusAt(Math.min(pasted.length, length - 1));
  };

  return (
    <div className="otp-input" role="group" aria-label="One-time code">
      {chars.map((c, i) => (
        <input
          key={i}
          ref={el => { refs.current[i] = el; }}
          className={
            'otp-input__box'
            + (c ? ' otp-input__box--filled' : '')
            + (error ? ' otp-input__box--error' : '')
          }
          type="text"
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          maxLength={length /* allow paste-into-first-box */}
          value={c}
          disabled={disabled}
          aria-label={`Digit ${i + 1}`}
          onChange={handleChange(i)}
          onKeyDown={handleKeyDown(i)}
          onPaste={handlePaste}
          onFocus={(e) => e.currentTarget.select()}
        />
      ))}
    </div>
  );
};

export default OtpInput;
