import React from 'react';
import { LucideIcon } from 'lucide-react';
import { WhoopBadgeIcon, WhoopBadgeTone } from './WhoopBadgeIcon';

interface MetricCardProps {
  title: string;
  value: string | number;
  unit?: string;
  subtitle?: string;
  icon: LucideIcon;
  tone?: WhoopBadgeTone;
  flat?: boolean;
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
  icon,
  tone = 'blue',
  flat = false,
  badge,
}) => {
  return (
    <div
      className={`flex flex-col justify-between transition-colors ${
        flat ? 'py-1' : 'glass-card rounded-2xl p-3.5'
      }`}
    >
      <div className="flex items-start justify-between gap-1.5 mb-2">
        <div className="flex items-center gap-2 min-w-0">
          <WhoopBadgeIcon icon={icon} tone={tone} size="sm" />
          <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 line-clamp-1">
            {title}
          </span>
        </div>

        {badge && (
          <span
            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border flex-shrink-0 ${
              badge.type === 'positive'
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-[#4ADE80] border-emerald-500/30'
                : badge.type === 'negative'
                ? 'bg-rose-500/15 text-rose-700 dark:text-[#FB7185] border-rose-500/30'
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
          {unit && <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400">{unit}</span>}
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
