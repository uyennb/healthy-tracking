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
  iconBgColor = 'bg-teal-500/12 dark:bg-teal-400/15',
  iconColor = 'text-teal-600 dark:text-teal-300',
  badge,
}) => {
  return (
    <div className="glass-card rounded-2xl p-3.5 flex flex-col justify-between transition-colors">
      <div className="flex items-start justify-between gap-1.5 mb-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <div className={`w-7 h-7 rounded-xl ${iconBgColor} ${iconColor} border border-white/25 dark:border-white/10 flex items-center justify-center flex-shrink-0`}>
            <Icon className="w-3.5 h-3.5" strokeWidth={1.85} />
          </div>
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 line-clamp-1">
            {title}
          </span>
        </div>

        {badge && (
          <span
            className={`text-[10px] font-medium px-2 py-0.5 rounded-full border flex-shrink-0 ${
              badge.type === 'positive'
                ? 'bg-teal-500/12 dark:bg-teal-400/15 text-teal-700 dark:text-teal-300 border-teal-500/20'
                : badge.type === 'negative'
                ? 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/20'
                : 'bg-slate-200/60 dark:bg-white/[0.08] text-slate-600 dark:text-slate-300 border-slate-300/40 dark:border-white/10'
            }`}
          >
            {badge.text}
          </span>
        )}
      </div>

      <div>
        <div className="flex items-baseline gap-1 tabular-nums">
          <span className="text-xl font-semibold text-slate-900 dark:text-white tracking-tight">{value}</span>
          {unit && <span className="text-[11px] font-normal text-slate-400 dark:text-slate-400">{unit}</span>}
        </div>
        {subtitle && (
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 font-normal leading-snug">
            {subtitle}
          </p>
        )}
      </div>
    </div>
  );
};
