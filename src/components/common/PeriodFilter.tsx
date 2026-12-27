import React from 'react';
import { Calendar, SlidersHorizontal } from 'lucide-react';
import { PeriodType, CustomDateRange, Language } from '../../types/health';
import { getTranslation } from '../../utils/i18n';

interface PeriodFilterProps {
  period: PeriodType;
  onChangePeriod: (period: PeriodType) => void;
  customRange: CustomDateRange;
  onChangeCustomRange: (range: CustomDateRange) => void;
  language?: Language;
}

export const PeriodFilter: React.FC<PeriodFilterProps> = ({
  period,
  onChangePeriod,
  customRange,
  onChangeCustomRange,
  language = 'vi',
}) => {
  const t = getTranslation(language);

  const periods: { id: PeriodType; label: string }[] = [
    { id: 'all', label: t.periodAll },
    { id: 'week', label: t.periodWeek },
    { id: 'month', label: t.periodMonth },
    { id: 'quarter', label: t.periodQuarter },
    { id: 'year', label: t.periodYear },
    { id: 'custom', label: t.periodCustom },
  ];

  return (
    <div className="glass-card rounded-2xl p-3.5 mb-4 transition-colors">
      <div className="flex items-center justify-between mb-2.5">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
          <SlidersHorizontal className="w-3.5 h-3.5 text-teal-600 dark:text-teal-300" strokeWidth={1.85} />
          <span>{t.periodTitle}</span>
        </div>
        {period !== 'custom' && (
          <span className="text-[10px] text-slate-500 dark:text-slate-400 glass-subcard px-2 py-0.5 rounded-full font-normal">
            {t.autoUpdate}
          </span>
        )}
      </div>

      {/* Glass Segmented Selector */}
      <div className="grid grid-cols-6 gap-1 glass-subcard p-1 rounded-xl">
        {periods.map(p => (
          <button
            key={p.id}
            onClick={() => onChangePeriod(p.id)}
            className={`py-1.5 text-[11px] rounded-lg transition-all text-center truncate ${
              period === p.id
                ? 'glass-btn text-teal-700 dark:text-teal-300 font-semibold'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 font-normal'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {period === 'custom' && (
        <div className="mt-3 pt-3 border-t border-slate-200/70 dark:border-white/[0.06] grid grid-cols-2 gap-2 animate-fadeIn">
          <div>
            <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1 flex items-center gap-1">
              <Calendar className="w-3 h-3 text-teal-600 dark:text-teal-300" /> {t.fromDate}
            </label>
            <input
              type="date"
              value={customRange.startDate}
              onChange={e => onChangeCustomRange({ ...customRange, startDate: e.target.value })}
              className="w-full glass-subcard rounded-xl px-2.5 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-400/35"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1 flex items-center gap-1">
              <Calendar className="w-3 h-3 text-teal-600 dark:text-teal-300" /> {t.toDate}
            </label>
            <input
              type="date"
              value={customRange.endDate}
              onChange={e => onChangeCustomRange({ ...customRange, endDate: e.target.value })}
              className="w-full glass-subcard rounded-xl px-2.5 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-400/35"
            />
          </div>
        </div>
      )}
    </div>
  );
};
