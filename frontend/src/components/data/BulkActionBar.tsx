import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { Button } from '../ui/Button';

export function BulkActionBar({
  selectedCount,
  onClear,
  actions,
}: {
  selectedCount: number;
  onClear: () => void;
  actions: ReactNode;
}) {
  if (selectedCount === 0) return null;

  return (
    <div className="cv-glass-strong rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 border-cv-primary-border">
      <div className="flex items-center gap-2 text-sm">
        <span className="px-2 py-0.5 rounded-full bg-cv-btn-primary text-white text-xs font-mono font-semibold">
          {selectedCount}
        </span>
        <span className="font-medium text-cv-text-primary">selected</span>
        <Button size="sm" variant="ghost" onClick={onClear} icon={<X size={13} />}>
          Clear
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-2">{actions}</div>
    </div>
  );
}
