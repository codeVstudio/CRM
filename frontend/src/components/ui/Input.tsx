import type { InputHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';
import { DatePicker } from './DatePicker';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export function Input({ label, error, hint, className, id, type, ...props }: InputProps) {
  if (type === 'date') {
    return (
      <DatePicker
        id={id}
        name={props.name}
        label={label}
        error={error}
        hint={hint}
        placeholder={props.placeholder}
        value={props.value !== undefined ? String(props.value) : undefined}
        defaultValue={props.defaultValue !== undefined ? String(props.defaultValue) : undefined}
        onChange={
          props.onChange
            ? (ev) =>
                props.onChange?.(ev as unknown as React.ChangeEvent<HTMLInputElement>)
            : undefined
        }
        required={props.required}
        disabled={props.disabled}
        min={props.min !== undefined ? String(props.min) : undefined}
        max={props.max !== undefined ? String(props.max) : undefined}
        className={className}
      />
    );
  }

  const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={inputId} className="block text-xs font-medium text-cv-text-secondary">
          {label}
        </label>
      )}
      <input
        id={inputId}
        type={type}
        className={cn(
          'w-full px-3.5 py-2 text-sm rounded-xl border border-cv-border bg-cv-surface-subtle text-cv-text-primary placeholder:text-cv-text-muted transition-colors focus:outline-none focus:border-cv-primary focus:ring-2 focus:ring-cv-primary/15 disabled:opacity-50',
          error && 'border-cv-danger focus:border-cv-danger focus:ring-cv-danger/15',
          className
        )}
        {...props}
      />
      {error && <p className="text-xs text-cv-danger">{error}</p>}
      {!error && hint && <p className="text-xs text-cv-text-muted">{hint}</p>}
    </div>
  );
}
