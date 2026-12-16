import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';

interface StatCardProps {
  label: string;
  value: string | number;
  delta?: string;
  deltaType?: 'up' | 'down' | 'neutral';
  icon?: ReactNode;
  loading?: boolean;
  onClick?: () => void;
  className?: string;
}

export function StatCard({
  label,
  value,
  delta,
  deltaType = 'neutral',
  icon,
  loading = false,
  onClick,
  className,
}: StatCardProps) {
  if (loading) {
    return (
      <div className={cn('cv-card p-5 space-y-3', className)}>
        <div className="h-3.5 w-24 cv-skeleton" />
        <div className="h-7 w-32 cv-skeleton" />
        <div className="h-3 w-20 cv-skeleton" />
      </div>
    );
  }

  return (
    <div
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      className={cn(
        'cv-card p-5 flex flex-col justify-between gap-3',
        onClick && 'cursor-pointer hover:-translate-y-0.5',
        className
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium uppercase tracking-wider text-cv-text-muted">
          {label}
        </span>
        {icon && (
          <span className="p-2 rounded-lg bg-cv-primary-light text-cv-primary">
            {icon}
          </span>
        )}
      </div>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-2xl font-bold tracking-tight text-cv-text-primary font-mono">
          {value}
        </span>
        {delta && (
          <span
            className={cn(
              'text-xs font-medium px-2 py-0.5 rounded-full',
              deltaType === 'up' && 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
              deltaType === 'down' && 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
              deltaType === 'neutral' && 'bg-cv-surface-hover text-cv-text-secondary'
            )}
          >
            {delta}
          </span>
        )}
      </div>
    </div>
  );
}
