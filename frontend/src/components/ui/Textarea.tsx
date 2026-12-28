import type { TextareaHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
}

export function Textarea({ label, error, className, id, ...props }: TextareaProps) {
  const areaId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={areaId} className="block text-xs font-medium text-cv-text-secondary">
          {label}
        </label>
      )}
      <textarea
        id={areaId}
        className={cn(
          'w-full px-3.5 py-2.5 text-sm rounded-xl border border-cv-border bg-cv-surface-subtle text-cv-text-primary placeholder:text-cv-text-muted transition-colors focus:outline-none focus:border-cv-primary focus:ring-2 focus:ring-cv-primary/15 min-h-[88px]',
          error && 'border-cv-danger',
          className
        )}
        {...props}
      />
      {error && <p className="text-xs text-cv-danger">{error}</p>}
    </div>
  );
}
