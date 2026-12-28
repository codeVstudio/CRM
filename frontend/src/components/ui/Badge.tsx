import React from 'react';
import { cn } from '../../lib/utils';

export type BadgeVariant = 
  | 'default'
  | 'primary'
  | 'success'
  | 'warning'
  | 'danger'
  | 'neutral'
  | 'purple';

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  children: React.ReactNode;
  size?: 'sm' | 'md';
}

export function Badge({ 
  variant = 'default', 
  children, 
  size = 'sm', 
  className,
  ...props 
}: BadgeProps) {
  const variantStyles: Record<BadgeVariant, string> = {
    default: 'bg-cv-surface-hover text-cv-text-secondary border-cv-border',
    primary: 'bg-cv-primary-light text-cv-primary border-cv-primary-border',
    success: 'bg-cv-success-light text-cv-success border-cv-success/25',
    warning: 'bg-cv-warning-light text-cv-warning border-cv-warning/25',
    danger: 'bg-cv-danger-light text-cv-danger border-cv-danger/25',
    neutral: 'bg-cv-surface-subtle text-cv-text-muted border-cv-border',
    purple: 'bg-[var(--cv-purple-soft)] text-[var(--cv-purple)] border-[var(--cv-purple)]/25',
  };

  const sizeStyles = {
    sm: 'px-2 py-0.5 text-xs font-medium',
    md: 'px-2.5 py-1 text-xs font-semibold',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border leading-none transition-colors',
        variantStyles[variant],
        sizeStyles[size],
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}

// Helper to auto-map status strings to appropriate variants
export function StatusBadge({ status, className }: { status: string; className?: string }) {
  if (!status) return null;
  const s = status.toLowerCase();

  let variant: BadgeVariant = 'neutral';
  let label = status;

  if (['active', 'paid', 'signed', 'completed', 'approved'].includes(s)) {
    variant = 'success';
  } else if (['in_progress', 'new', 'sent', 'registered'].includes(s)) {
    variant = 'primary';
  } else if (['pending', 'draft', 'due_soon', 'planned', 'todo'].includes(s)) {
    variant = 'warning';
  } else if (['overdue', 'rejected', 'suspended', 'deactivated', 'failed'].includes(s)) {
    variant = 'danger';
  }

  // Format label nicely: e.g. "in_progress" -> "In Progress"
  label = s.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());

  return <Badge variant={variant} className={className}>{label}</Badge>;
}
