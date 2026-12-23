import type { ComponentPropsWithRef } from 'react';
import { cn } from '@/lib/cn';

export type BadgeVariant = 'neutral' | 'accent' | 'profit' | 'loss' | 'warning' | 'info';

export interface BadgeProps extends ComponentPropsWithRef<'span'> {
  variant?: BadgeVariant;
}

const variantClasses: Record<BadgeVariant, string> = {
  neutral: 'bg-surface-2 text-fg-secondary border border-border-subtle',
  accent: 'bg-accent-soft text-accent-text',
  profit: 'bg-profit-soft text-profit',
  loss: 'bg-loss-soft text-loss',
  warning: 'bg-warning-soft text-warning',
  info: 'bg-info-soft text-info',
};

export function Badge({ variant = 'neutral', className, children, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'rounded-full text-[11px] font-semibold leading-[14px] tracking-[0.02em] px-2 py-0.5 inline-flex items-center gap-1 whitespace-nowrap',
        variantClasses[variant],
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}
