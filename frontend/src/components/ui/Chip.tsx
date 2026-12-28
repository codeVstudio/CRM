import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

export function Chip({
  label,
  onRemove,
  active = false,
  onClick,
  className,
}: {
  label: string;
  onRemove?: () => void;
  active?: boolean;
  onClick?: () => void;
  className?: string;
}) {
  return (
    <span
      onClick={onClick}
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border transition-colors',
        onClick && 'cursor-pointer',
        active
          ? 'bg-cv-primary-light text-cv-primary border-cv-primary-border'
          : 'bg-cv-surface-subtle text-cv-text-secondary border-cv-border',
        className
      )}
    >
      <span>{label}</span>
      {onRemove && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          aria-label={`Remove ${label}`}
          className="hover:text-cv-danger transition-colors"
        >
          <X size={12} />
        </button>
      )}
    </span>
  );
}
