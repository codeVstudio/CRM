import React from 'react';
import { cn } from '../../lib/utils';
import { TrendingUp, TrendingDown } from 'lucide-react';

export type MetricColor = 'blue' | 'emerald' | 'purple' | 'amber';

interface MetricCardProps {
  title: string;
  value: string | number;
  icon: React.ReactNode;
  trend?: string;
  trendLabel?: string;
  trendDirection?: 'up' | 'down' | 'neutral';
  color?: MetricColor;
  className?: string;
  sparklineData?: number[];
}

export function MetricCard({
  title,
  value,
  icon,
  trend,
  trendLabel,
  trendDirection = 'up',
  color = 'blue',
  className,
  sparklineData,
}: MetricCardProps) {
  const colorSchemes = {
    blue: {
      iconBg: 'bg-cv-primary-light text-cv-primary',
      sparklineStroke: 'var(--cv-chart-1)',
      sparklineFill: 'var(--cv-accent-soft)',
      trendColor: 'text-cv-success',
    },
    emerald: {
      iconBg: 'bg-cv-success-light text-cv-success',
      sparklineStroke: 'var(--cv-success)',
      sparklineFill: 'var(--cv-success-soft)',
      trendColor: 'text-cv-success',
    },
    purple: {
      iconBg: 'bg-[var(--cv-purple-soft)] text-[var(--cv-purple)]',
      sparklineStroke: 'var(--cv-purple)',
      sparklineFill: 'var(--cv-purple-soft)',
      trendColor: 'text-cv-success',
    },
    amber: {
      iconBg: 'bg-cv-warning-light text-cv-warning',
      sparklineStroke: 'var(--cv-warning)',
      sparklineFill: 'var(--cv-warning-soft)',
      trendColor: 'text-cv-warning',
    },
  };

  const scheme = colorSchemes[color];

  // Only calculate SVG path if real sparkline data exists
  const hasSparkline = sparklineData && sparklineData.length > 1;
  let pathD = '';
  let areaD = '';
  const width = 84;
  const height = 30;

  if (hasSparkline) {
    const min = Math.min(...sparklineData);
    const max = Math.max(...sparklineData) || 1;
    const range = max - min || 1;

    const coords = sparklineData.map((val, idx) => {
      const x = (idx / (sparklineData.length - 1)) * width;
      const y = height - ((val - min) / range) * (height - 6) - 3;
      return `${x},${y}`;
    });

    pathD = `M ${coords.join(' L ')}`;
    areaD = `${pathD} L ${width},${height} L 0,${height} Z`;
  }

  return (
    <div
      className={cn(
        'cv-card p-5 transition-all duration-200 hover:border-cv-primary-border hover:shadow-sm flex flex-col justify-between relative overflow-hidden',
        className
      )}
    >
      <div className="flex items-start gap-3.5 mb-2">
        <div className={cn('w-11 h-11 rounded-xl flex items-center justify-center shrink-0 shadow-2xs', scheme.iconBg)}>
          {icon}
        </div>
        <div>
          <span className="text-xs font-medium text-cv-text-muted block leading-tight">{title}</span>
          <span className="text-2xl font-bold text-cv-text-primary tracking-tight mt-0.5 block">
            {value}
          </span>
        </div>
      </div>

      <div className="flex items-end justify-between mt-2 pt-1 min-h-[28px]">
        {trend ? (
          <div className="flex items-center gap-1.5 text-xs">
            <span className={cn('inline-flex items-center font-semibold gap-0.5', scheme.trendColor)}>
              {trendDirection === 'up' ? (
                <TrendingUp size={13} />
              ) : trendDirection === 'down' ? (
                <TrendingDown size={13} />
              ) : null}
              {trend}
            </span>
            {trendLabel && (
              <span className="text-cv-text-muted font-normal">{trendLabel}</span>
            )}
          </div>
        ) : (
          <span className="text-[11px] text-cv-text-muted">Current active count</span>
        )}

        {/* Real sparkline curve only if data exists */}
        {hasSparkline ? (
          <div className="w-20 h-7 shrink-0">
            <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full overflow-visible">
              <path d={areaD} fill={scheme.sparklineFill} />
              <path
                d={pathD}
                fill="none"
                stroke={scheme.sparklineStroke}
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        ) : null}
      </div>
    </div>
  );
}
