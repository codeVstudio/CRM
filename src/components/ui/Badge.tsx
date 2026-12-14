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
    default: 'bg-slate-100 text-slate-700 border-slate-200',
    primary: 'bg-blue-50 text-blue-700 border-blue-200',
    success: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    warning: 'bg-amber-50 text-amber-700 border-amber-200',
    danger: 'bg-rose-50 text-rose-700 border-rose-200',
    neutral: 'bg-slate-50 text-slate-600 border-slate-200',
    purple: 'bg-purple-50 text-purple-700 border-purple-200',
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
