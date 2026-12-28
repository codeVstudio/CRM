export interface DonutSlice {
  label: string;
  value: number;
  color?: string;
}

const DEFAULT_COLORS = [
  'var(--cv-chart-1)',
  'var(--cv-chart-2)',
  'var(--cv-chart-3)',
  'var(--cv-chart-4)',
  'var(--cv-chart-5)',
  'var(--cv-chart-6)',
];

export function DonutChart({
  data,
  size = 140,
  centerLabel,
}: {
  data: DonutSlice[];
  size?: number;
  centerLabel?: string;
}) {
  const total = data.reduce((acc, d) => acc + d.value, 0) || 1;
  const r = 46;
  const c = 2 * Math.PI * r;

  const segments = data.reduce<
    Array<{ slice: DonutSlice; len: number; dashOffset: number; color: string }>
  >((acc, slice, idx) => {
    const prevSum = acc.reduce((s, item) => s + item.len, 0);
    const len = (slice.value / total) * c;
    acc.push({
      slice,
      len,
      dashOffset: -prevSum,
      color: slice.color || DEFAULT_COLORS[idx % DEFAULT_COLORS.length],
    });
    return acc;
  }, []);

  return (
    <div className="flex flex-wrap items-center gap-6">
      <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
        <svg viewBox="0 0 120 120" className="-rotate-90 w-full h-full">
          {segments.map((seg) => (
            <circle
              key={seg.slice.label}
              cx="60"
              cy="60"
              r={r}
              fill="none"
              stroke={seg.color}
              strokeWidth="14"
              strokeDasharray={`${seg.len} ${c - seg.len}`}
              strokeDashoffset={seg.dashOffset}
            />
          ))}
        </svg>
        {centerLabel && (
          <span className="absolute text-sm font-bold font-mono text-cv-text-primary">{centerLabel}</span>
        )}
      </div>
      <div className="space-y-1.5 text-xs">
        {segments.map((seg) => (
          <div key={seg.slice.label} className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: seg.color }} />
            <span className="text-cv-text-secondary">{seg.slice.label}</span>
            <span className="font-mono font-semibold text-cv-text-primary">{seg.slice.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
