import { useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

export function Accordion({
  title,
  subtitle,
  defaultOpen = false,
  children,
}: {
  title: string;
  subtitle?: string;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="cv-card overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between px-4 py-3.5 text-left hover:bg-cv-surface-hover transition-colors cursor-pointer"
      >
        <div>
          <span className="text-sm font-semibold text-cv-text-primary">{title}</span>
          {subtitle && <p className="text-xs text-cv-text-muted mt-0.5">{subtitle}</p>}
        </div>
        <ChevronDown
          size={16}
          className={cn('text-cv-text-muted transition-transform duration-200', open && 'rotate-180')}
        />
      </button>
      {open && <div className="px-4 pb-4 pt-1 border-t border-cv-border">{children}</div>}
    </div>
  );
}
