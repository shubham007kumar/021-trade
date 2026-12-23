import type { ComponentPropsWithRef } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/cn';

export type ButtonVariant = 'primary' | 'buy' | 'sell' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'icon';

export interface ButtonProps extends ComponentPropsWithRef<'button'> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary: 'bg-accent text-on-accent hover:bg-accent-hover border border-transparent',
  buy: 'bg-profit-fill text-white hover:bg-profit-fill-hover border border-transparent',
  sell: 'bg-loss-fill text-white hover:bg-loss-fill-hover border border-transparent',
  secondary:
    'bg-surface-2 text-fg-primary hover:bg-surface-3 border border-border-strong',
  ghost:
    'bg-transparent text-fg-secondary hover:bg-surface-2 hover:text-fg-primary border border-transparent',
  danger: 'bg-loss-fill text-white hover:bg-loss-fill-hover border border-transparent',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-8 px-2.5 text-[12px] leading-4 gap-1.5',
  md: 'h-9 px-3.5 text-[13px] leading-5 gap-2',
  icon: 'h-8 w-8 p-0',
};

export function Button({
  variant = 'secondary',
  size = 'md',
  isLoading = false,
  disabled,
  type = 'button',
  className,
  children,
  ...props
}: ButtonProps) {
  const isDisabled = disabled || isLoading;

  return (
    <button
      type={type}
      disabled={isDisabled}
      aria-busy={isLoading || undefined}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-[6px] font-medium whitespace-nowrap transition-colors',
        'cursor-pointer select-none',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 focus-visible:ring-offset-1 focus-visible:ring-offset-canvas',
        'disabled:opacity-55 disabled:cursor-not-allowed',
        variantClasses[variant],
        sizeClasses[size],
        className
      )}
      {...props}
    >
      {isLoading ? (
        <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" strokeWidth={1.75} aria-hidden="true" />
      ) : null}
      {children}
    </button>
  );
}
