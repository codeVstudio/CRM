import type { ChartPoint } from './LineChart';

export function FunnelChart({ data }: { data: ChartPoint[] }) {
  const max = Math.max(...data.map((d) => d.value), 1);

  return (
    <div className="space-y-2.5">
      {data.map((stage, idx) => {
        const pct = Math.max(12, Math.round((stage.value / max) * 100));
        return (
          <div key={stage.label} className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="font-medium text-cv-text-primary">{stage.label}</span>
              <span className="font-mono text-cv-text-muted">{stage.value}</span>
            </div>
            <div className="h-6 rounded-lg bg-cv-surface-hover flex items-center px-1">
              <div
                className="h-4 rounded-md transition-all duration-300"
                style={{
                  width: `${pct}%`,
                  background: `linear-gradient(90deg, var(--cv-chart-3) 0%, var(--cv-chart-1) ${Math.min(100, 40 + idx * 15)}%, var(--cv-chart-2) 100%)`,
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
