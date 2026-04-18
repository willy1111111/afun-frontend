import React from 'react';
import './SecurityCard.scss';

/**
 * SecurityCard — BC.Game-style row used across /security and /account.
 *
 * Composition over configuration: the card itself is a chrome wrapper with an
 * icon + title + subtitle slot; the right-hand affordance (button, toggle,
 * badge, nothing) is passed in as `action`. This keeps variant count in one
 * place instead of growing props.
 */
export interface SecurityCardProps {
  icon?: React.ReactNode;
  title: string;
  subtitle?: React.ReactNode;
  /** Right-aligned affordance — button / toggle / badge / text. */
  action?: React.ReactNode;
  /** Optional status-dot color — renders a small pill left of `action`. */
  statusColor?: 'good' | 'warn' | 'bad' | 'none';
  /** If passed, the whole card becomes clickable (for "drill-in" cards). */
  onClick?: () => void;
}

const STATUS_LABELS: Record<NonNullable<SecurityCardProps['statusColor']>, string> = {
  good: 'Secure',
  warn: 'Review',
  bad: 'At risk',
  none: '',
};

export const SecurityCard: React.FC<SecurityCardProps> = ({
  icon,
  title,
  subtitle,
  action,
  statusColor = 'none',
  onClick,
}) => {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      className={`sec-card2${onClick ? ' sec-card2--btn' : ''}`}
      onClick={onClick}
    >
      {icon && <span className="sec-card2__icon">{icon}</span>}
      <div className="sec-card2__body">
        <div className="sec-card2__title-row">
          <span className="sec-card2__title">{title}</span>
          {statusColor !== 'none' && (
            <span className={`sec-card2__status sec-card2__status--${statusColor}`}>
              {STATUS_LABELS[statusColor]}
            </span>
          )}
        </div>
        {subtitle && <div className="sec-card2__sub">{subtitle}</div>}
      </div>
      {action && <div className="sec-card2__action">{action}</div>}
    </Tag>
  );
};

export default SecurityCard;
