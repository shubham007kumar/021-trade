import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center px-6 py-12 text-center',
        className
      )}
    >
      <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-full bg-surface-2 text-fg-muted">
        {icon}
      </div>
      <h3 className="text-[14px] font-semibold leading-5 text-fg-primary">{title}</h3>
      <p className="mt-1 max-w-xs text-[13px] leading-5 text-fg-muted">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
