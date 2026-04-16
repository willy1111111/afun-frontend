import React from 'react';
import './Button.scss';

type ButtonProps = {
  variant?: 'primary' | 'outline' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
  loading?: boolean;
  disabled?: boolean;
  icon?: React.ReactNode;
  children?: React.ReactNode;
  onClick?: React.MouseEventHandler<HTMLButtonElement>;
};

const Spinner = () => (
  <svg className="btn-spinner" width="16" height="16" viewBox="0 0 16 16" fill="none">
    <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="2" opacity=".3" />
    <path d="M14 8a6 6 0 00-6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary', size = 'md', fullWidth, loading, disabled, icon, children, onClick,
}) => (
  <button
    className={`btn btn--${variant} btn--${size}${fullWidth ? ' btn--full' : ''}`}
    disabled={disabled || loading}
    onClick={onClick}
  >
    {loading ? <Spinner /> : icon && <span className="btn-icon">{icon}</span>}
    {children && <span>{children}</span>}
  </button>
);
