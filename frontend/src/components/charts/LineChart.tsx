export interface ChartPoint {
  label: string;
  value: number;
}

export function LineChart({
  data,
  height = 180,
  color = 'var(--brand-blue)',
}: {
  data: ChartPoint[];
  height?: number;
  color?: string;
}) {
  if (data.length === 0) {
    return <div className="h-32 flex items-center justify-center text-xs text-cv-text-muted">No chart data</div>;
  }

  const width = 500;
  const pad = 24;
  const max = Math.max(...data.map((d) => d.value), 1);
  const pts = data.map((d, i) => ({
    x: pad + (i * (width - pad * 2)) / Math.max(data.length - 1, 1),
    y: height - pad - (d.value / max) * (height - pad * 2),
    ...d,
  }));

  const pathD = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  const areaD = `${pathD} L ${pts[pts.length - 1].x} ${height - pad} L ${pts[0].x} ${height - pad} Z`;

  return (
    <div className="w-full">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto overflow-visible">
        <defs>
          <linearGradient id="cvLineFill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.24" />
            <stop offset="100%" stopColor={color} stopOpacity="0.01" />
          </linearGradient>
        </defs>
        <path d={areaD} fill="url(#cvLineFill)" />
        <path d={pathD} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" />
        {pts.map((p) => (
          <g key={p.label}>
            <circle cx={p.x} cy={p.y} r="3.5" fill="var(--cv-surface-solid)" stroke={color} strokeWidth="2" />
            <text
              x={p.x}
              y={height - 4}
              textAnchor="middle"
              className="fill-[var(--cv-text-muted)] text-[10px] font-mono"
            >
              {p.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}
