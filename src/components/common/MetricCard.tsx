import React from 'react';
import { LucideIcon } from 'lucide-react';

interface MetricCardProps {
  title: string;
  value: string | number;
  unit?: string;
  subtitle?: string;
  icon: LucideIcon;
  iconBgColor?: string;
  iconColor?: string;
  badge?: {
    text: string;
    type?: 'positive' | 'negative' | 'neutral';
  };
}

export const MetricCard: React.FC<MetricCardProps> = ({
  title,
  value,
  unit,
  subtitle,
  icon: Icon,
  iconBgColor = 'bg-emerald-500/10 dark:bg-[#00E599]/10',
  iconColor = 'text-emerald-600 dark:text-[#00E599]',
  badge,
}) => {
  return (
    <div className="bg-white dark:bg-[#131822] rounded-2xl p-3.5 border border-slate-200/80 dark:border-white/[0.08] flex flex-col justify-between transition-colors">
      <div className="flex items-start justify-between gap-1.5 mb-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <div className={`w-7 h-7 rounded-lg ${iconBgColor} ${iconColor} flex items-center justify-center flex-shrink-0`}>
            <Icon className="w-3.5 h-3.5" strokeWidth={2} />
          </div>
          <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 line-clamp-1 uppercase tracking-wide">
            {title}
          </span>
        </div>

        {badge && (
          <span
            className={`text-[9px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-md flex-shrink-0 ${
              badge.type === 'positive'
                ? 'bg-emerald-500/15 dark:bg-[#00E599]/15 text-emerald-700 dark:text-[#00E599]'
                : badge.type === 'negative'
                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                : 'bg-slate-100 dark:bg-white/[0.08] text-slate-600 dark:text-slate-400'
            }`}
          >
            {badge.text}
          </span>
        )}
      </div>

      <div>
        <div className="flex items-baseline gap-1 tabular-nums">
          <span className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">{value}</span>
          {unit && <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500">{unit}</span>}
        </div>
        {subtitle && (
          <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 font-semibold leading-snug">
            {subtitle}
          </p>
        )}
      </div>
    </div>
  );
};
