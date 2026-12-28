import { cn } from '@/lib/utils';

export interface SuggestionChip {
  id: string;
  label: string;
  command: string;
}

export function SuggestionChips({
  chips,
  onSelect,
  className,
}: {
  chips: SuggestionChip[];
  onSelect: (command: string) => void;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-wrap items-center justify-center gap-2', className)}>
      {chips.map((chip) => (
        <button
          key={chip.id}
          type="button"
          onClick={() => onSelect(chip.command)}
          className="px-3.5 py-1.5 text-xs font-medium rounded-full cv-glass text-cv-text-secondary hover:text-cv-primary hover:border-cv-primary-border transition-all duration-150 cursor-pointer"
        >
          {chip.label}
        </button>
      ))}
    </div>
  );
}
