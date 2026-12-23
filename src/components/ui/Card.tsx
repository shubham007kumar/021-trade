import type { ComponentPropsWithRef } from 'react';
import { cn } from '@/lib/cn';

export interface CardProps extends ComponentPropsWithRef<'div'> {
  subtle?: boolean;
}

export function Card({ subtle = false, className, ...props }: CardProps) {
  return (
    <div
      className={cn(
        'bg-surface-1 border rounded-[8px]',
        subtle ? 'border-border-subtle' : 'border-border-strong',
        className
      )}
      {...props}
    />
  );
}

export function CardHeader({ className, ...props }: ComponentPropsWithRef<'div'>) {
  return (
    <div
      className={cn(
        'flex items-center justify-between gap-3 px-4 py-3 border-b border-border-subtle',
        className
      )}
      {...props}
    />
  );
}

export function CardTitle({ className, ...props }: ComponentPropsWithRef<'h3'>) {
  return (
    <h3
      className={cn('text-[14px] font-semibold leading-5 text-fg-primary tracking-[-0.01em]', className)}
      {...props}
    />
  );
}

export function CardContent({ className, ...props }: ComponentPropsWithRef<'div'>) {
  return <div className={cn('p-4', className)} {...props} />;
}
