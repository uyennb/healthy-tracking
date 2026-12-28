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
    <div className="glass-card rounded-2xl p-3.5 mb-4 w-full min-w-0 overflow-hidden transition-colors">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
          <SlidersHorizontal className="w-3.5 h-3.5 text-amber-600 dark:text-[#FACC15]" strokeWidth={1.75} />
          <span>{t.periodTitle}</span>
        </div>
      </div>

      {/* Flat Segmented Selector */}
      <div className="grid grid-cols-6 gap-1 bg-slate-900/[0.04] dark:bg-white/[0.03] p-1 rounded-xl w-full min-w-0">
        {periods.map(p => (
          <button
            key={p.id}
            onClick={() => onChangePeriod(p.id)}
            className={`min-w-0 py-1.5 px-1 text-[11px] rounded-lg transition-all text-center truncate ${
              period === p.id
                ? 'glass-btn text-amber-600 dark:text-[#FACC15] font-semibold border-amber-500/45 dark:border-amber-400/45'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 font-normal'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {period === 'custom' && (
        <div className="mt-3 pt-3 border-t border-slate-200/70 dark:border-white/[0.06] grid grid-cols-2 gap-2.5 w-full min-w-0 animate-fadeIn">
          <div className="min-w-0 overflow-hidden">
            <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1 flex items-center gap-1">
              <Calendar className="w-3 h-3 text-amber-600 dark:text-[#FACC15] flex-shrink-0" />
              <span className="truncate">{t.fromDate}</span>
            </label>
            <input
              type="date"
              value={customRange.startDate}
              onChange={e => onChangeCustomRange({ ...customRange, startDate: e.target.value })}
              className="block w-full min-w-0 max-w-full glass-subcard rounded-xl px-2.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 text-center focus:outline-none focus:ring-2 focus:ring-amber-400/40"
            />
          </div>

          <div className="min-w-0 overflow-hidden">
            <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1 flex items-center gap-1">
              <Calendar className="w-3 h-3 text-amber-600 dark:text-[#FACC15] flex-shrink-0" />
              <span className="truncate">{t.toDate}</span>
            </label>
            <input
              type="date"
              value={customRange.endDate}
              onChange={e => onChangeCustomRange({ ...customRange, endDate: e.target.value })}
              className="block w-full min-w-0 max-w-full glass-subcard rounded-xl px-2.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 text-center focus:outline-none focus:ring-2 focus:ring-amber-400/40"
            />
          </div>
        </div>
      )}
    </div>
  );
};
