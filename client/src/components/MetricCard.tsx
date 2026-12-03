import React from 'react';

interface MetricCardProps {
  label: string;
  value: number | string;
  subtext?: string;
  icon: React.ElementType;
  trend?: string;
  color?: 'blue' | 'emerald' | 'purple' | 'amber' | 'rose' | 'indigo' | 'slate';
}

export const MetricCard: React.FC<MetricCardProps> = ({
  label,
  value,
  subtext,
  icon: Icon,
  trend,
  color = 'blue',
}) => {
  const accentMap = {
    blue: 'text-blue-400 bg-blue-500/10 border-blue-500/20',
    emerald: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
    purple: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20',
    amber: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
    rose: 'text-rose-400 bg-rose-500/10 border-rose-500/20',
    indigo: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20',
    slate: 'text-slate-400 bg-slate-500/10 border-slate-500/20',
  };

  return (
    <div className="p-4 rounded-xl surface-panel bg-[#0f131d] border border-slate-800/80 transition-colors hover:border-slate-700">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-slate-400 truncate">{label}</span>
        <div className={`p-1.5 rounded-lg border ${accentMap[color]}`}>
          <Icon className="w-3.5 h-3.5" />
        </div>
      </div>
      <div className="mt-2.5 flex items-baseline gap-2">
        <span className="text-2xl font-bold text-adaptive text-white tracking-tight tabular-nums">
          {value}
        </span>
        {trend && <span className="text-[11px] font-semibold text-emerald-400">{trend}</span>}
      </div>
      {subtext && <p className="mt-1 text-[11px] text-slate-500 truncate">{subtext}</p>}
    </div>
  );
};
