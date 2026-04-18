import React from 'react';
import './StepIndicator.scss';

export interface StepIndicatorProps {
  /** 1-indexed current step. */
  current: number;
  /** Labels, one per step. Length determines the dot count. */
  labels: string[];
}

const Check = () => (
  <svg className="step-indicator__dot__check" viewBox="0 0 12 12" aria-hidden>
    <polyline points="2,6 5,9 10,3" />
  </svg>
);

const StepIndicator: React.FC<StepIndicatorProps> = ({ current, labels }) => {
  const total = labels.length;
  return (
    <>
      <div className="step-indicator" aria-label={`Step ${current} of ${total}`}>
        {Array.from({ length: total }, (_, i) => {
          const step = i + 1;
          const state = step < current ? 'done' : step === current ? 'active' : 'pending';
          return (
            <React.Fragment key={step}>
              <div
                className={
                  'step-indicator__dot'
                  + (state === 'active' ? ' step-indicator__dot--active' : '')
                  + (state === 'done'   ? ' step-indicator__dot--done'   : '')
                }
                aria-current={state === 'active' ? 'step' : undefined}
              >
                {state === 'done' ? <Check /> : step}
              </div>
              {step < total && (
                <div className={'step-indicator__bar' + (step < current ? ' step-indicator__bar--done' : '')} />
              )}
            </React.Fragment>
          );
        })}
      </div>
      <div className="step-indicator__label-row" aria-hidden>
        {labels.map((l, i) => (
          <span key={l} className={i + 1 === current ? 'active' : ''}>{l}</span>
        ))}
      </div>
    </>
  );
};

export default StepIndicator;
