import { cn } from '@/lib/utils';

export function Switch({
  checked,
  onChange,
  label,
  disabled = false,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="inline-flex items-center gap-2.5 disabled:opacity-50 cursor-pointer"
    >
      <span
        className={cn(
          'relative inline-flex h-5 w-9 shrink-0 rounded-full border border-transparent transition-colors duration-200',
          checked ? 'bg-cv-primary' : 'bg-cv-border'
        )}
      >
        <span
          className={cn(
            'pointer-events-none inline-block h-4 w-4 rounded-full bg-white shadow-sm transform transition-transform duration-200 mt-0.5',
            checked ? 'translate-x-4 ml-0.5' : 'translate-x-0.5'
          )}
        />
      </span>
      {label && <span className="text-sm text-cv-text-primary">{label}</span>}
    </button>
  );
}
