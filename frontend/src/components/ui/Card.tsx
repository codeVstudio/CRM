import React from 'react';
import { cn } from '../../lib/utils';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  hoverable?: boolean;
}

export function Card({ children, className, hoverable = false, ...props }: CardProps) {
  return (
    <div
      className={cn(
        'cv-glass-strong border border-cv-border rounded-2xl shadow-xs transition-all duration-200',
        hoverable && 'hover:border-cv-primary-border hover:shadow-sm',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  subtitle,
  action,
  icon,
  className,
}: {
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  action?: React.ReactNode;
  icon?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('p-6 pb-4 flex items-start justify-between gap-4 border-b border-cv-border', className)}>
      <div className="flex items-center gap-3">
        {icon && <div className="text-cv-text-muted shrink-0">{icon}</div>}
        <div>
          {title && <h3 className="text-base font-semibold text-cv-text-primary tracking-tight">{title}</h3>}
          {subtitle && <p className="text-xs text-cv-text-muted mt-0.5">{subtitle}</p>}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function CardContent({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn('p-6', className)}>{children}</div>;
}
