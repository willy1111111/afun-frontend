import React, { useMemo } from 'react';
import './AmountChipRow.scss';

export type AmountChipValue = number | 'custom' | 'max';

export interface AmountChip {
  /** Preset amount in yuan (PHP). `'custom'` opens a free-form input row; `'max'` fills with cap. */
  value: AmountChipValue;
  /** Optional override label. Defaults to currency-formatted preset. */
  label?: string;
}

export interface AmountChipRowProps {
  chips: AmountChip[];
  /** Currently typed amount as string (controlled). Empty = nothing picked. */
  value: string;
  onChange: (next: string) => void;
  /** Used for Max chip; ignored otherwise. */
  cap?: number;
  currency?: string;
  className?: string;
  /**
   * Optional first-deposit bonus %. When > 0, each numeric chip shows a
   * small "+₱X bonus" hint underneath so the user can read the reward math
   * before committing (PRD §10.3 B).
   */
  bonusPercent?: number;
}

/**
 * Preset chip rail + amount input controller (spec §6.10 / §6.11).
 *
 * Shared between Deposit and Withdraw — the only axis that varies is the chip
 * set, so chips come in as props rather than being baked in. The component
 * owns NO state; Deposit/Withdraw keep the amount string so validation logic
 * (min/max/cap) lives where it belongs — at the page edge, not in the chip.
 *
 * Touch-target spec: 56px tall per A10 brief.
 */
export const AmountChipRow: React.FC<AmountChipRowProps> = ({
  chips,
  value,
  onChange,
  cap,
  currency = '\u20B1',
  className,
  bonusPercent = 0,
}) => {
  const activeNumeric = useMemo(() => {
    const n = Number(value);
    return isFinite(n) && value !== '' ? n : null;
  }, [value]);

  const handleChipClick = (chip: AmountChip) => {
    if (chip.value === 'custom') {
      // Custom clears so the user's next keystroke replaces the preset.
      onChange('');
      return;
    }
    if (chip.value === 'max') {
      onChange(cap != null ? String(cap) : '');
      return;
    }
    onChange(String(chip.value));
  };

  const isActive = (chip: AmountChip): boolean => {
    if (chip.value === 'custom') {
      // Custom is active when value doesn't match any numeric preset AND isn't empty.
      if (!value) return false;
      return !chips.some(c => typeof c.value === 'number' && String(c.value) === value);
    }
    if (chip.value === 'max') return cap != null && activeNumeric === cap;
    return activeNumeric === chip.value;
  };

  const renderLabel = (chip: AmountChip): string => {
    if (chip.label) return chip.label;
    if (chip.value === 'custom') return 'Custom';
    if (chip.value === 'max') return 'Max';
    return `${currency}${chip.value.toLocaleString()}`;
  };

  const renderBonusHint = (chip: AmountChip): string | null => {
    if (bonusPercent <= 0) return null;
    if (typeof chip.value !== 'number') return null;
    const bonus = Math.round((chip.value * bonusPercent) / 100);
    if (bonus <= 0) return null;
    return `+${currency}${bonus.toLocaleString()} bonus`;
  };

  return (
    <div className={`amount-chip-row${className ? ` ${className}` : ''}`} role="radiogroup" aria-label="Quick amount">
      {chips.map((chip, i) => {
        const hint = renderBonusHint(chip);
        return (
          <button
            key={`${chip.value}-${i}`}
            type="button"
            role="radio"
            aria-checked={isActive(chip)}
            className={`amount-chip-row__chip${isActive(chip) ? ' is-active' : ''}${hint ? ' has-hint' : ''}`}
            onClick={() => handleChipClick(chip)}
          >
            <span className="amount-chip-row__chip-label">{renderLabel(chip)}</span>
            {hint && <span className="amount-chip-row__chip-hint">{hint}</span>}
          </button>
        );
      })}
    </div>
  );
};

export default AmountChipRow;
