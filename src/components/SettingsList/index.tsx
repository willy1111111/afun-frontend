import React from 'react';
import './SettingsList.scss';

export interface SettingsListItem {
  key: string;
  icon?: React.ReactNode;
  label: string;
  /** Optional right-aligned badge (chip, count, status). */
  badge?: React.ReactNode;
  /** Optional right-aligned caption text (sub-label). */
  caption?: string;
  /** Click handler — if absent the row is rendered non-interactive. */
  onClick?: () => void;
  /** Force hide the chevron even when `onClick` is supplied. */
  hideChevron?: boolean;
  /** Tint for destructive actions (e.g. Logout). */
  destructive?: boolean;
  /** Disable the row (still renders, no click). */
  disabled?: boolean;
}

export interface SettingsListProps {
  items: SettingsListItem[];
  className?: string;
  /** Optional section heading displayed above the list. */
  title?: string;
}

/**
 * Vertical clickable list (BC.Game "settings" style).
 *
 * Each row: icon + label (+ optional caption) + optional right badge + chevron.
 * Interactive rows are buttons for a11y; non-interactive rows are `<li>`s.
 * Rounded group border — first/last rows round the corners; middle rows share
 * a hairline divider.
 */
export const SettingsList: React.FC<SettingsListProps> = ({ items, className, title }) => (
  <section className={`settings-list${className ? ` ${className}` : ''}`} aria-label={title}>
    {title && <h3 className="settings-list__title">{title}</h3>}
    <ul className="settings-list__group" role="list">
      {items.map(item => {
        const interactive = !!item.onClick && !item.disabled;
        const showChevron = interactive && !item.hideChevron;
        const className =
          `settings-list__row${item.destructive ? ' settings-list__row--destructive' : ''}` +
          `${interactive ? ' settings-list__row--interactive' : ''}` +
          `${item.disabled ? ' settings-list__row--disabled' : ''}`;
        const inner = (
          <>
            {item.icon && <span className="settings-list__icon" aria-hidden>{item.icon}</span>}
            <span className="settings-list__label">{item.label}</span>
            {item.caption && <span className="settings-list__caption">{item.caption}</span>}
            {item.badge && <span className="settings-list__badge">{item.badge}</span>}
            {showChevron && <span className="settings-list__chevron" aria-hidden>{'\u203A'}</span>}
          </>
        );
        return (
          <li key={item.key} className="settings-list__item">
            {interactive ? (
              <button
                type="button"
                className={className}
                onClick={item.onClick}
                disabled={item.disabled}
              >
                {inner}
              </button>
            ) : (
              <div className={className}>{inner}</div>
            )}
          </li>
        );
      })}
    </ul>
  </section>
);

export default SettingsList;
