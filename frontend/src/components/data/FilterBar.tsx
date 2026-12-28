import { Search, SlidersHorizontal } from 'lucide-react';
import type { ReactNode } from 'react';

export interface FilterOption {
  label: string;
  value: string;
}

export function FilterBar({
  search,
  onSearchChange,
  searchPlaceholder = 'Search...',
  filters,
  actions,
}: {
  search: string;
  onSearchChange: (val: string) => void;
  searchPlaceholder?: string;
  filters?: Array<{
    label: string;
    value: string;
    options: FilterOption[];
    onChange: (val: string) => void;
  }>;
  actions?: ReactNode;
}) {
  return (
    <div className="cv-glass rounded-2xl p-3 flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2.5 flex-1">
        <div className="relative min-w-[220px] flex-1 max-w-sm">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-cv-text-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            className="w-full pl-9 pr-3 py-1.5 text-sm rounded-xl border border-cv-border bg-cv-surface-subtle text-cv-text-primary placeholder:text-cv-text-muted focus:outline-none focus:border-cv-primary"
          />
        </div>

        {filters?.map((f) => (
          <div key={f.label} className="inline-flex items-center gap-1.5">
            <SlidersHorizontal size={13} className="text-cv-text-muted" />
            <select
              aria-label={f.label}
              value={f.value}
              onChange={(e) => f.onChange(e.target.value)}
              className="px-2.5 py-1.5 text-xs font-medium rounded-xl border border-cv-border bg-cv-surface-subtle text-cv-text-primary focus:outline-none focus:border-cv-primary"
            >
              {f.options.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>

      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}
