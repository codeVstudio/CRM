import type { InputHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: string;
}

export function Checkbox({ label, className, id, ...props }: CheckboxProps) {
  const boxId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);
  return (
    <label htmlFor={boxId} className={cn('inline-flex items-center gap-2 cursor-pointer select-none', className)}>
      <input
        id={boxId}
        type="checkbox"
        className="h-4 w-4 rounded border-cv-border text-cv-primary focus:ring-cv-primary/30 accent-[var(--cv-accent)]"
        {...props}
      />
      {label && <span className="text-sm text-cv-text-primary">{label}</span>}
    </label>
  );
}
