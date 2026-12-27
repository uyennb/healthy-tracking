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
    <div className="bg-white dark:bg-[#131822] rounded-2xl p-3.5 border border-slate-200/80 dark:border-white/[0.08] mb-4 transition-colors">
      <div className="flex items-center justify-between mb-2.5">
        <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
          <SlidersHorizontal className="w-3.5 h-3.5 text-emerald-600 dark:text-[#00E599]" strokeWidth={2} />
          <span>{t.periodTitle}</span>
        </div>
        {period !== 'custom' && (
          <span className="text-[10px] text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-white/[0.06] px-2 py-0.5 rounded-md font-semibold">
            {t.autoUpdate}
          </span>
        )}
      </div>

      {/* iOS / Garmin Segmented Selector */}
      <div className="grid grid-cols-6 gap-1 bg-slate-100 dark:bg-[#0A0D12] p-1 rounded-xl border border-slate-200/60 dark:border-white/[0.05]">
        {periods.map(p => (
          <button
            key={p.id}
            onClick={() => onChangePeriod(p.id)}
            className={`py-1.5 text-[11px] rounded-lg transition-all text-center truncate ${
              period === p.id
                ? 'bg-white dark:bg-[#1A2130] text-slate-900 dark:text-[#00E599] shadow-sm font-extrabold'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 font-semibold'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {period === 'custom' && (
        <div className="mt-3 pt-3 border-t border-slate-100 dark:border-white/[0.06] grid grid-cols-2 gap-2 animate-fadeIn">
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1 flex items-center gap-1">
              <Calendar className="w-3 h-3 text-emerald-600 dark:text-[#00E599]" /> {t.fromDate}
            </label>
            <input
              type="date"
              value={customRange.startDate}
              onChange={e => onChangeCustomRange({ ...customRange, startDate: e.target.value })}
              className="w-full bg-slate-50 dark:bg-[#0A0D12] border border-slate-200 dark:border-white/[0.08] rounded-xl px-2.5 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#00E599]/30 focus:border-[#00E599]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1 flex items-center gap-1">
              <Calendar className="w-3 h-3 text-emerald-600 dark:text-[#00E599]" /> {t.toDate}
            </label>
            <input
              type="date"
              value={customRange.endDate}
              onChange={e => onChangeCustomRange({ ...customRange, endDate: e.target.value })}
              className="w-full bg-slate-50 dark:bg-[#0A0D12] border border-slate-200 dark:border-white/[0.08] rounded-xl px-2.5 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#00E599]/30 focus:border-[#00E599]"
            />
          </div>
        </div>
      )}
    </div>
  );
};
