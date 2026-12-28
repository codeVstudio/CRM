import type { ChartPoint } from './LineChart';

export function BarChart({
  data,
  height = 180,
}: {
  data: ChartPoint[];
  height?: number;
}) {
  if (data.length === 0) {
    return <div className="h-32 flex items-center justify-center text-xs text-cv-text-muted">No chart data</div>;
  }

  const max = Math.max(...data.map((d) => d.value), 1);

  return (
    <div className="flex items-end gap-3 w-full" style={{ height }}>
      {data.map((item) => {
        const pct = Math.max(6, Math.round((item.value / max) * 100));
        return (
          <div key={item.label} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
            <span className="text-[10px] font-mono text-cv-text-muted">{item.value}</span>
            <div
              className="w-full max-w-[36px] rounded-t-lg transition-all duration-300"
              style={{
                height: `${pct}%`,
                background: 'linear-gradient(to top, var(--cv-chart-1), var(--cv-chart-2))',
              }}
              title={`${item.label}: ${item.value}`}
            />
            <span className="text-[11px] text-cv-text-secondary truncate max-w-full">{item.label}</span>
          </div>
        );
      })}
    </div>
  );
}
