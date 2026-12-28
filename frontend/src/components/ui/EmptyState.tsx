import React from 'react';
import { cn } from '../../lib/utils';
import { Inbox } from 'lucide-react';
import { Button } from './Button';

interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  actionText?: string;
  onAction?: () => void;
  className?: string;
}

export function EmptyState({
  title,
  description,
  icon,
  actionText,
  onAction,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center text-center p-12 cv-glass-strong rounded-2xl border border-dashed border-cv-border',
        className
      )}
    >
      <div className="w-12 h-12 rounded-2xl bg-cv-surface border border-cv-border flex items-center justify-center text-cv-text-muted mb-4 shadow-2xs">
        {icon || <Inbox size={22} />}
      </div>
      <h3 className="text-base font-semibold text-cv-text-primary">{title}</h3>
      {description && (
        <p className="text-xs text-cv-text-muted max-w-sm mt-1 mb-4">{description}</p>
      )}
      {actionText && onAction && (
        <Button size="sm" onClick={onAction}>
          {actionText}
        </Button>
      )}
    </div>
  );
}
