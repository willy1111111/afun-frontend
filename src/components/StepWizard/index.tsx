import React from 'react';
import './StepWizard.scss';

export interface StepWizardStep {
  key: string;
  label: string;
}

export interface StepWizardProps {
  steps: StepWizardStep[];
  /** Zero-based current index. */
  current: number;
  /** Optional jump-to — only enabled for completed steps to avoid skipping ahead. */
  onJump?: (index: number) => void;
  className?: string;
}

/**
 * Reusable step indicator (dots + labels + progress bar between).
 *
 * Shared between the KYC multi-step form and other future flows (Withdraw
 * confirm, Onboarding). Pure render — the parent owns step state.
 *
 * Accessibility:
 *   - Each dot is a `<li>` inside an `<ol aria-label="Progress">`.
 *   - The active step carries `aria-current="step"`.
 *   - Clickable dots (past steps, when `onJump` provided) render as `<button>`s
 *     with an explicit `aria-label`.
 */
export const StepWizard: React.FC<StepWizardProps> = ({
  steps, current, onJump, className,
}) => {
  return (
    <ol
      className={`step-wizard${className ? ` ${className}` : ''}`}
      aria-label="Progress"
    >
      {steps.map((s, i) => {
        const done = i < current;
        const active = i === current;
        const state = done ? 'done' : active ? 'active' : 'pending';
        const canJump = done && !!onJump;
        return (
          <li
            key={s.key}
            className={`step-wizard__step step-wizard__step--${state}`}
            aria-current={active ? 'step' : undefined}
          >
            {canJump ? (
              <button
                type="button"
                className="step-wizard__dot"
                onClick={() => onJump!(i)}
                aria-label={`Go to step ${i + 1}: ${s.label}`}
              >
                {done ? '\u2713' : i + 1}
              </button>
            ) : (
              <span className="step-wizard__dot" aria-hidden>
                {done ? '\u2713' : i + 1}
              </span>
            )}
            {i < steps.length - 1 && (
              <span
                className={`step-wizard__line${done ? ' step-wizard__line--done' : ''}`}
                aria-hidden
              />
            )}
            <span className="step-wizard__label">{s.label}</span>
          </li>
        );
      })}
    </ol>
  );
};

export default StepWizard;
