import { cn } from '@/lib/utils';

export function Progress({
  value,
  max = 100,
  label,
  className,
}: {
  value: number;
  max?: number;
  label?: string;
  className?: string;
}) {
  const pct = Math.min(100, Math.max(0, Math.round((value / (max || 1)) * 100)));
  return (
    <div className={cn('space-y-1', className)}>
      {label && (
        <div className="flex justify-between text-xs text-cv-text-secondary">
          <span>{label}</span>
          <span className="font-mono">{pct}%</span>
        </div>
      )}
      <div className="h-2 w-full rounded-full bg-cv-surface-hover overflow-hidden">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#0066FF] to-[#00AAFF] transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
