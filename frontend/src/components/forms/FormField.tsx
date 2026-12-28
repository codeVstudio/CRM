import type { ReactNode } from 'react';

export function FormField({
  label,
  required,
  error,
  hint,
  children,
}: {
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-medium text-cv-text-secondary">
        {label}
        {required && <span className="text-cv-danger ml-0.5">*</span>}
      </label>
      {children}
      {error && <p className="text-xs text-cv-danger">{error}</p>}
      {!error && hint && <p className="text-xs text-cv-text-muted">{hint}</p>}
    </div>
  );
}
