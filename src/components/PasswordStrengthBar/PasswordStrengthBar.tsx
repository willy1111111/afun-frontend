import React from 'react';
import './PasswordStrengthBar.scss';

export type PasswordStrength = 0 | 1 | 2 | 3;

/**
 * Minimal heuristic scoring — we do NOT use zxcvbn to keep the dependency
 * graph flat. Bucketed into 3 segments:
 *
 *   0 → empty       (no bar)
 *   1 → weak red    (fails minimum)
 *   2 → medium amber (meets minimum, lacks variety)
 *   3 → strong green (length + 3 of 4 char classes)
 */
export function scorePassword(pw: string): PasswordStrength {
  if (!pw) return 0;
  const len = pw.length;
  const classes = [
    /[a-z]/.test(pw),
    /[A-Z]/.test(pw),
    /\d/.test(pw),
    /[^A-Za-z0-9]/.test(pw),
  ].filter(Boolean).length;

  if (len < 8 || classes < 2) return 1;
  if (len >= 10 && classes >= 3) return 3;
  return 2;
}

export interface PasswordStrengthBarProps {
  password: string;
  /** Render the label text. Defaults to true. */
  showLabel?: boolean;
}

const LABELS: Record<PasswordStrength, string> = {
  0: 'Enter a password',
  1: 'Weak — add more characters',
  2: 'Medium — mix letters and numbers',
  3: 'Strong password',
};

const BUCKET: Record<Exclude<PasswordStrength, 0>, 'weak' | 'med' | 'strong'> = {
  1: 'weak',
  2: 'med',
  3: 'strong',
};

const PasswordStrengthBar: React.FC<PasswordStrengthBarProps> = ({ password, showLabel = true }) => {
  const score = scorePassword(password);
  const bucket = score === 0 ? null : BUCKET[score];

  return (
    <div className="pw-strength" aria-live="polite">
      <div className="pw-strength__bars" aria-hidden>
        {[1, 2, 3].map(i => {
          const on = score >= i;
          const cls = 'pw-strength__seg'
            + (on && bucket ? ` pw-strength__seg--on pw-strength__seg--${bucket}` : '');
          return <span key={i} className={cls} />;
        })}
      </div>
      {showLabel && (
        <span className={'pw-strength__label' + (bucket ? ` pw-strength__label--${bucket}` : '')}>
          {LABELS[score]}
        </span>
      )}
    </div>
  );
};

export default PasswordStrengthBar;
