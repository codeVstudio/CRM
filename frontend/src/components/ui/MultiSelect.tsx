import { useState } from 'react';
import { ChevronDown, Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { SelectOption } from './Select';

export function MultiSelect({
  label,
  options,
  value,
  onChange,
  placeholder = 'Select options...',
}: {
  label?: string;
  options: SelectOption[];
  value: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);

  const toggle = (val: string) => {
    if (value.includes(val)) onChange(value.filter((v) => v !== val));
    else onChange([...value, val]);
  };

  return (
    <div className="relative space-y-1.5">
      {label && <label className="block text-xs font-medium text-cv-text-secondary">{label}</label>}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between px-3.5 py-2 text-sm rounded-xl border border-cv-border bg-cv-surface-subtle text-cv-text-primary cursor-pointer"
      >
        <span className="truncate">
          {value.length === 0 ? (
            <span className="text-cv-text-muted">{placeholder}</span>
          ) : (
            `${value.length} selected`
          )}
        </span>
        <ChevronDown size={15} className="text-cv-text-muted" />
      </button>

      {open && (
        <div className="absolute z-40 mt-1 w-full rounded-xl cv-glass-strong p-1.5 max-h-56 overflow-y-auto">
          {options.map((opt) => {
            const val = String(opt.value);
            const selected = value.includes(val);
            return (
              <button
                key={val}
                type="button"
                onClick={() => toggle(val)}
                className={cn(
                  'w-full flex items-center justify-between px-3 py-1.5 text-sm rounded-lg text-left transition-colors',
                  selected ? 'bg-cv-primary-light text-cv-primary' : 'hover:bg-cv-surface-hover text-cv-text-primary'
                )}
              >
                <span>{opt.label}</span>
                {selected && <Check size={14} />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
