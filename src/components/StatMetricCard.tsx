interface StatMetricCardProps {
  label: string;
  value: string;
  unit?: string;
  detail?: string;
  accent?: 'rayleigh' | 'rician' | 'neutral';
}

export function StatMetricCard({
  label,
  value,
  unit,
  detail,
  accent = 'neutral',
}: StatMetricCardProps) {
  const accentText =
    accent === 'rayleigh'
      ? 'text-blue-700'
      : accent === 'rician'
        ? 'text-orange-700'
        : 'text-slate-900';

  const indicatorLabel =
    accent === 'rayleigh'
      ? 'Rayleigh (NLOS)'
      : accent === 'rician'
        ? 'Rician (LOS + NLOS)'
        : null;

  return (
    <div className="bg-white border border-slate-200 rounded-lg px-4 py-3.5 flex flex-col justify-between gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-500 truncate">{label}</span>
        {indicatorLabel && (
          <span
            className={`text-[11px] font-medium whitespace-nowrap ${
              accent === 'rayleigh' ? 'text-blue-600' : 'text-orange-600'
            }`}
          >
            {indicatorLabel}
          </span>
        )}
      </div>
      <div className="flex items-baseline gap-1.5">
        <span className={`text-2xl font-mono font-semibold tabular-nums tracking-tight ${accentText}`}>
          {value}
        </span>
        {unit && <span className="text-xs font-mono text-slate-400">{unit}</span>}
      </div>
      {detail && <p className="text-xs text-slate-500 leading-snug">{detail}</p>}
    </div>
  );
}
