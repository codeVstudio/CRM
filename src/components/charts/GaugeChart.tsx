export function GaugeChart({
  value,
  max = 100,
  label,
}: {
  value: number;
  max?: number;
  label?: string;
}) {
  const pct = Math.min(100, Math.max(0, Math.round((value / (max || 1)) * 100)));
  const r = 42;
  const halfC = Math.PI * r;
  const offset = halfC - (pct / 100) * halfC;

  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 110 65" className="w-36 h-20">
        <path
          d="M 13 55 A 42 42 0 0 1 97 55"
          fill="none"
          stroke="var(--cv-border)"
          strokeWidth="10"
          strokeLinecap="round"
        />
        <path
          d="M 13 55 A 42 42 0 0 1 97 55"
          fill="none"
          stroke="var(--brand-blue)"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={halfC}
          strokeDashoffset={offset}
        />
        <text
          x="55"
          y="50"
          textAnchor="middle"
          className="fill-[var(--cv-text-primary)] text-sm font-bold font-mono"
        >
          {pct}%
        </text>
      </svg>
      {label && <span className="text-xs text-cv-text-muted -mt-1">{label}</span>}
    </div>
  );
}
