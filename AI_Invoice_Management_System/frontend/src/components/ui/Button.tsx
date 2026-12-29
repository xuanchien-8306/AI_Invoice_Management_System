import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '../../utils/format';
import { Icon } from './Icon';

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'danger-soft' | 'ghost';
type ButtonSize = 'sm' | 'md' | 'icon';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: string;
  iconRight?: string;
  loading?: boolean;
  children?: ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-on-primary hover:opacity-95 border border-transparent',
  secondary:
    'bg-surface-card text-on-surface border border-outline-subtle hover:bg-surface-subtle',
  danger: 'bg-error text-on-error hover:opacity-95 border border-transparent',
  'danger-soft':
    'bg-error-container text-on-error-container hover:opacity-90 border border-transparent',
  ghost:
    'bg-transparent text-on-surface-muted hover:bg-surface-subtle hover:text-on-surface border border-transparent',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'px-3 py-1.5 text-label-md gap-1.5',
  md: 'px-4 py-2.5 text-label-lg gap-2',
  icon: 'w-10 h-10 p-0',
};

export function Button({
  variant = 'primary',
  size = 'md',
  icon,
  iconRight,
  loading = false,
  disabled,
  className,
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cn(
        'inline-flex items-center justify-center rounded-md font-label transition-colors duration-state-change ease-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap',
        variantClasses[variant],
        sizeClasses[size],
        className
      )}
      {...rest}
    >
      {loading ? (
        <Icon name="progress_activity" className="animate-spin text-title-lg" />
      ) : icon ? (
        <Icon name={icon} className={size === 'sm' ? 'text-[16px]' : 'text-title-lg'} />
      ) : null}
      {children}
      {iconRight && !loading ? (
        <Icon name={iconRight} className={size === 'sm' ? 'text-[16px]' : 'text-title-lg'} />
      ) : null}
    </button>
  );
}
