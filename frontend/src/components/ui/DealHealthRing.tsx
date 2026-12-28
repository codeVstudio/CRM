import { cn } from '../../lib/utils';

export interface DealHealthFactors {
  activityRecencyDays: number;
  stageAgeDays: number;
  valueScore: number; // 0-25
  responseTimeHours: number;
}

export function computeDealHealth(factors: DealHealthFactors): {
  score: number;
  label: 'Healthy' | 'Watch' | 'At Risk';
  colorClass: string;
  strokeColor: string;
} {
  const recencyPts = Math.max(0, 30 - factors.activityRecencyDays * 2.5);
  const stagePts = Math.max(0, 25 - factors.stageAgeDays * 0.8);
  const responsePts = Math.max(0, 20 - factors.responseTimeHours * 0.5);
  const score = Math.min(
    100,
    Math.max(0, Math.round(recencyPts + stagePts + factors.valueScore + responsePts))
  );

  if (score >= 70) {
    return {
      score,
      label: 'Healthy',
      colorClass: 'text-emerald-600 dark:text-emerald-400',
      strokeColor: '#10b981',
    };
  }
  if (score >= 45) {
    return {
      score,
      label: 'Watch',
      colorClass: 'text-amber-600 dark:text-amber-400',
      strokeColor: '#f59e0b',
    };
  }
  return {
    score,
    label: 'At Risk',
    colorClass: 'text-rose-600 dark:text-rose-400',
    strokeColor: '#ef4444',
  };
}

interface DealHealthRingProps {
  score: number;
  size?: number;
  showLabel?: boolean;
  className?: string;
}

export function DealHealthRing({
  score,
  size = 36,
  showLabel = false,
  className,
}: DealHealthRingProps) {
  const clamped = Math.min(100, Math.max(0, score));
  const strokeWidth = 3.5;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  const strokeColor =
    clamped >= 70 ? '#10b981' : clamped >= 45 ? '#f59e0b' : '#ef4444';
  const label = clamped >= 70 ? 'Healthy' : clamped >= 45 ? 'Watch' : 'At Risk';

  return (
    <div
      className={cn('inline-flex items-center gap-2', className)}
      title={`Deal Health: ${clamped}/100 (${label})`}
    >
      <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--cv-border)"
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
            className="transition-all duration-300"
          />
        </svg>
        <span className="absolute text-[10px] font-semibold font-mono text-cv-text-primary">
          {clamped}
        </span>
      </div>
      {showLabel && (
        <span className="text-xs font-medium text-cv-text-secondary">{label}</span>
      )}
    </div>
  );
}
