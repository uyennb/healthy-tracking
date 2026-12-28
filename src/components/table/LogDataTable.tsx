import React, { useMemo, useState } from 'react';
import { Edit2, Trash2, Calendar, Zap, Utensils, ArrowUpDown, LayoutList, Table as TableIcon, Dumbbell } from 'lucide-react';
import { DailyLog, Language } from '../../types/health';
import {
  formatDateLang,
  calculateSummary,
  formatWorkoutDurationHMS,
  hasCompleteEnergyBalanceData,
  hasRecordedNutrition,
  hasRecordedTdee,
  hasRecordedWorkout,
} from '../../utils/dateUtils';
import { getTranslation } from '../../utils/i18n';
import { MealsDetailModal } from '../meals/MealsDetailModal';

type TableSortKey = 'date' | 'caloIn' | 'caloOut' | 'deficit' | 'workoutDuration';

interface LogDataTableProps {
  logs: DailyLog[];
  totalLogsCount?: number;
  onEdit: (log: DailyLog) => void;
  onUpdateLog?: (updatedLog: DailyLog) => void;
  onDelete: (id: string) => void;
  onResetPeriod?: () => void;
  language?: Language;
}

export const LogDataTable: React.FC<LogDataTableProps> = ({
  logs,
  totalLogsCount,
  onEdit,
  onUpdateLog,
  onDelete,
  onResetPeriod,
  language = 'vi',
}) => {
  const t = getTranslation(language);
  const isVI = language === 'vi';
  const summary = calculateSummary(logs);
  const [inspectingMealsLogId, setInspectingMealsLogId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'cards' | 'table'>(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'cards' : 'table'
  );
  const [sortKey, setSortKey] = useState<TableSortKey>('date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const inspectingMealsLog = inspectingMealsLogId
    ? logs.find(l => l.id === inspectingMealsLogId) || null
    : null;

  const sortedLogs = useMemo(() => {
    const arr = [...logs];
    const dir = sortDir === 'asc' ? 1 : -1;
    arr.sort((a, b) => {
      if (sortKey === 'date') {
        return a.date.localeCompare(b.date) * dir;
      }
      if (sortKey === 'deficit') {
        const va = hasCompleteEnergyBalanceData(a) ? a.caloIn - a.caloOut : (dir === 1 ? Number.MAX_SAFE_INTEGER : Number.MIN_SAFE_INTEGER);
        const vb = hasCompleteEnergyBalanceData(b) ? b.caloIn - b.caloOut : (dir === 1 ? Number.MAX_SAFE_INTEGER : Number.MIN_SAFE_INTEGER);
        return (va - vb) * dir;
      }
      const va = Number(a[sortKey] || 0);
      const vb = Number(b[sortKey] || 0);
      return (va - vb) * dir;
    });
    return arr;
  }, [logs, sortKey, sortDir]);

  const toggleSort = (key: TableSortKey) => {
    if (sortKey === key) {
      setSortDir(prev => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
  };

  if (logs.length === 0) {
    return (
      <div className="bg-white dark:bg-[#131822] rounded-2xl p-8 text-center text-slate-400 border border-slate-200/80 dark:border-white/[0.08]">
        <Calendar className="w-10 h-10 mx-auto mb-2 text-slate-300 dark:text-slate-600" />
        <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
          {totalLogsCount && totalLogsCount > 0
            ? (language === 'vi' ? 'Chưa có dữ liệu trong giai đoạn này' : 'No records in this period')
            : t.tableEmpty}
        </p>
        <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
          {totalLogsCount && totalLogsCount > 0
            ? (language === 'vi'
                ? `Bạn có ${totalLogsCount} ngày dữ liệu ở giai đoạn khác.`
                : `You have ${totalLogsCount} logged days in another range.`)
            : t.tableEmptySub}
        </p>
        {totalLogsCount && totalLogsCount > 0 && onResetPeriod && (
          <button
            type="button"
            onClick={onResetPeriod}
            className="mt-3 px-3.5 py-2 rounded-xl glass-btn-primary text-xs font-semibold active:scale-95"
          >
            {language === 'vi' ? 'Xem Tất cả giai đoạn' : 'Show All Time'}
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="glass-card rounded-2xl overflow-hidden mb-6 transition-colors">
      <div className="p-4 bg-slate-50/60 dark:bg-white/[0.03] border-b border-slate-200/70 dark:border-white/[0.07] flex items-center justify-between gap-2 flex-wrap">
        <div>
          <h3 className="font-semibold text-slate-900 dark:text-white text-sm">{t.tableTitle}</h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 font-normal">
            {t.tableSubtitle.replace('{count}', String(logs.length))}
          </p>
        </div>

        <div className="flex items-center gap-1 glass-subcard p-1 rounded-xl">
          <button
            type="button"
            onClick={() => setViewMode('cards')}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] transition ${
              viewMode === 'cards'
                ? 'glass-btn-primary font-semibold'
                : 'text-slate-600 dark:text-slate-300 font-medium'
            }`}
          >
            <LayoutList className="w-3 h-3" />
            <span>{isVI ? 'Thẻ ngày' : 'Cards'}</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] transition ${
              viewMode === 'table'
                ? 'glass-btn-primary font-semibold'
                : 'text-slate-600 dark:text-slate-300 font-medium'
            }`}
          >
            <TableIcon className="w-3 h-3" />
            <span>{isVI ? 'Bảng đầy đủ' : 'Full Table'}</span>
          </button>
        </div>
      </div>

      {viewMode === 'cards' ? (
        <div className="p-3 space-y-2.5">
          {/* Compact Period Averages Card */}
          <div className="glass-subcard rounded-2xl p-3 border border-emerald-500/25 flex items-center justify-between gap-2 text-xs tabular-nums flex-wrap">
            <span className="inline-flex items-center gap-1 font-bold text-emerald-700 dark:text-[#34D399]">
              <Zap className="w-3.5 h-3.5" />
              {t.average}
            </span>
            <div className="flex items-center gap-3 text-[11px]">
              <span className="text-sky-600 dark:text-[#38BDF8] font-semibold">
                In: {summary.validCaloInDays > 0 ? summary.avgCaloIn : '--'}
              </span>
              <span className="text-rose-600 dark:text-[#FB7185] font-semibold">
                TDEE: {summary.validCaloOutDays > 0 ? summary.avgCaloOut : '--'}
              </span>
              <span
                className={`font-bold ${
                  summary.validBalanceDays === 0
                    ? 'text-slate-400'
                    : summary.avgDeficit <= 0
                    ? 'text-emerald-600 dark:text-[#34D399]'
                    : 'text-amber-600 dark:text-[#FACC15]'
                }`}
              >
                {summary.validBalanceDays === 0
                  ? '--'
                  : summary.avgDeficit <= 0
                  ? `-${Math.abs(summary.avgDeficit)}`
                  : `+${summary.avgDeficit}`}
              </span>
            </div>
          </div>

          {sortedLogs.map(log => {
            const hasNutri = hasRecordedNutrition(log);
            const hasTdee = hasRecordedTdee(log);
            const hasWo = hasRecordedWorkout(log);
            const hasValidBalance = hasCompleteEnergyBalanceData(log);
            const deficit = log.caloIn - log.caloOut;
            const numLoc = isVI ? 'vi-VN' : 'en-US';

            return (
              <div key={log.id} className="glass-subcard rounded-2xl p-3.5 space-y-2 tabular-nums">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        {formatDateLang(log.date, language)}
                      </span>
                      {log.meals && log.meals.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setInspectingMealsLogId(log.id)}
                          className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-700 dark:text-[#FACC15] bg-amber-500/12 px-2 py-0.5 rounded-lg border border-amber-500/25"
                        >
                          <Utensils className="w-2.5 h-2.5" />
                          <span>
                            {log.meals.length} {isVI ? 'bữa' : 'meals'}
                          </span>
                        </button>
                      )}
                    </div>
                    {log.note && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {log.note}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1 flex-shrink-0">
                    <button
                      type="button"
                      onClick={() => onEdit(log)}
                      className="p-1.5 rounded-lg glass-btn text-slate-500 dark:text-slate-300 hover:text-emerald-500"
                      title={t.editTooltip}
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(t.confirmDelete)) onDelete(log.id);
                      }}
                      className="p-1.5 rounded-lg glass-btn text-slate-400 hover:text-rose-500"
                      title={t.deleteTooltip}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                  <div className="glass-card rounded-xl py-1.5 px-2">
                    <span className="block text-[9px] uppercase text-slate-400">Calo-In</span>
                    <span className="text-xs font-bold text-amber-600 dark:text-[#FACC15]">
                      {hasNutri ? log.caloIn.toLocaleString(numLoc) : '--'}
                    </span>
                  </div>
                  <div className="glass-card rounded-xl py-1.5 px-2">
                    <span className="block text-[9px] uppercase text-slate-400">TDEE</span>
                    <span className="text-xs font-bold text-rose-600 dark:text-[#FB7185]">
                      {hasTdee ? log.caloOut.toLocaleString(numLoc) : '--'}
                    </span>
                  </div>
                  <div className="glass-card rounded-xl py-1.5 px-2">
                    <span className="block text-[9px] uppercase text-slate-400">
                      {isVI ? 'Cân bằng' : 'Balance'}
                    </span>
                    <span
                      className={`text-xs font-bold ${
                        !hasValidBalance
                          ? 'text-slate-400'
                          : deficit <= 0
                          ? 'text-emerald-600 dark:text-[#34D399]'
                          : 'text-rose-600 dark:text-[#FB7185]'
                      }`}
                    >
                      {!hasValidBalance ? '--' : deficit <= 0 ? `-${Math.abs(deficit)}` : `+${deficit}`}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 text-[11px] pt-1 border-t border-slate-200/60 dark:border-white/[0.06] flex-wrap">
                  <div className="flex items-center gap-2.5">
                    <span className="text-sky-600 dark:text-[#38BDF8] font-medium">
                      P {hasNutri ? `${log.protein}g` : '--'}
                    </span>
                    <span className="text-amber-600 dark:text-[#FACC15] font-medium">
                      C {hasNutri ? `${log.carbs}g` : '--'}
                    </span>
                    <span className="text-orange-500 dark:text-[#FB923C] font-medium">
                      F {hasNutri ? `${log.fats}g` : '--'}
                    </span>
                    <span className="text-emerald-600 dark:text-[#34D399] font-medium">
                      {isVI ? 'Xơ' : 'Fib'} {hasNutri ? `${log.fiber}g` : '--'}
                    </span>
                  </div>

                  {hasWo && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-mono text-slate-600 dark:text-slate-300">
                      <Dumbbell className="w-3 h-3 text-amber-600 dark:text-[#FACC15]" />
                      {formatWorkoutDurationHMS(log.workoutDuration)} · {log.workoutCalo} kcal
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
      <div className="log-table-wrapper overflow-x-auto w-full">
        <table className="log-table w-full text-left border-collapse text-xs tabular-nums">
          <thead>
            <tr className="bg-slate-100/70 dark:bg-[#0D1424]/70 text-slate-600 dark:text-slate-400 font-medium border-b border-slate-200/80 dark:border-white/[0.08]">
              <th className="log-col-date py-2.5 sm:py-3 px-2 sm:px-3 min-w-[95px] whitespace-nowrap">
                <button type="button" onClick={() => toggleSort('date')} className="inline-flex items-center gap-1 hover:text-amber-500">
                  <span>{t.tableDate}</span>
                  <ArrowUpDown className={`w-2.5 h-2.5 ${sortKey === 'date' ? 'text-amber-500' : 'opacity-40'}`} />
                </button>
              </th>
              <th className="log-col-caloin py-2.5 sm:py-3 px-1.5 sm:px-2 text-right text-sky-600 dark:text-sky-300 min-w-[65px] whitespace-nowrap">
                <button type="button" onClick={() => toggleSort('caloIn')} className="inline-flex items-center justify-end gap-1 ml-auto hover:text-amber-500">
                  <span>{t.tableCaloIn}</span>
                  <ArrowUpDown className={`w-2.5 h-2.5 ${sortKey === 'caloIn' ? 'text-amber-500' : 'opacity-40'}`} />
                </button>
              </th>
              <th className="log-col-protein py-2.5 sm:py-3 px-1.5 sm:px-2 text-right text-sky-600 dark:text-sky-300 min-w-[55px] whitespace-nowrap">{t.tableProtein}</th>
              <th className="log-col-carbs py-2.5 sm:py-3 px-1.5 sm:px-2 text-right text-amber-600 dark:text-amber-300 min-w-[55px] whitespace-nowrap">{t.tableCarbs}</th>
              <th className="log-col-fats py-2.5 sm:py-3 px-1.5 sm:px-2 text-right text-orange-500 dark:text-[#FB923C] min-w-[52px] whitespace-nowrap">{t.tableFats}</th>
              <th className="log-col-fiber py-2.5 sm:py-3 px-1.5 sm:px-2 text-right text-emerald-600 dark:text-[#34D399] min-w-[52px] whitespace-nowrap">{t.tableFiber}</th>
              <th className="log-col-workout py-2.5 sm:py-3 px-1.5 sm:px-2 text-right text-purple-600 dark:text-purple-300 min-w-[62px] whitespace-nowrap">
                <button type="button" onClick={() => toggleSort('workoutDuration')} className="inline-flex items-center justify-end gap-1 ml-auto hover:text-amber-500">
                  <span>{t.tableWorkoutMin}</span>
                  <ArrowUpDown className={`w-2.5 h-2.5 ${sortKey === 'workoutDuration' ? 'text-amber-500' : 'opacity-40'}`} />
                </button>
              </th>
              <th className="log-col-burn py-2.5 sm:py-3 px-1.5 sm:px-2 text-right text-cyan-600 dark:text-cyan-300 min-w-[55px] whitespace-nowrap">{t.tableWorkoutCalo}</th>
              <th className="log-col-tdee py-2.5 sm:py-3 px-1.5 sm:px-2 text-right text-rose-500 dark:text-rose-300 min-w-[65px] whitespace-nowrap">
                <button type="button" onClick={() => toggleSort('caloOut')} className="inline-flex items-center justify-end gap-1 ml-auto hover:text-amber-500">
                  <span>{t.tableTDEE}</span>
                  <ArrowUpDown className={`w-2.5 h-2.5 ${sortKey === 'caloOut' ? 'text-amber-500' : 'opacity-40'}`} />
                </button>
              </th>
              <th className="log-col-deficit py-2.5 sm:py-3 px-1.5 sm:px-2 text-right min-w-[65px] whitespace-nowrap">
                <button type="button" onClick={() => toggleSort('deficit')} className="inline-flex items-center justify-end gap-1 ml-auto hover:text-amber-500">
                  <span>{t.tableNetDeficit}</span>
                  <ArrowUpDown className={`w-2.5 h-2.5 ${sortKey === 'deficit' ? 'text-amber-500' : 'opacity-40'}`} />
                </button>
              </th>
              <th className="log-col-actions py-2.5 sm:py-3 px-2 sm:px-3 text-center min-w-[55px] whitespace-nowrap">{t.tableActions}</th>
            </tr>
          </thead>

          {/* Average Row */}
          <tbody className="bg-teal-500/8 dark:bg-teal-400/[0.07] font-semibold border-b-2 border-teal-500/25 text-slate-800 dark:text-slate-100">
            <tr>
              <td className="log-col-date py-2 sm:py-2.5 px-2 sm:px-3 text-emerald-800 dark:text-[#00E599] font-extrabold whitespace-nowrap">
                <div className="flex items-center gap-1">
                  <Zap className="w-3.5 h-3.5 text-emerald-600 dark:text-[#00E599] shrink-0" />
                  <span className="truncate">{t.average}</span>
                </div>
              </td>
              <td className="log-col-caloin py-2 sm:py-2.5 px-1.5 sm:px-2 text-right text-sky-600 dark:text-[#38BDF8]">
                {summary.validCaloInDays > 0 ? summary.avgCaloIn : '--'}
              </td>
              <td className="log-col-protein py-2 sm:py-2.5 px-1.5 sm:px-2 text-right text-sky-700 dark:text-sky-400">
                {summary.validCaloInDays > 0 ? `${summary.avgProtein}g` : '--'}
              </td>
              <td className="log-col-carbs py-2 sm:py-2.5 px-1.5 sm:px-2 text-right text-amber-600 dark:text-amber-400">
                {summary.validCaloInDays > 0 ? `${summary.avgCarbs}g` : '--'}
              </td>
              <td className="log-col-fats py-2 sm:py-2.5 px-1.5 sm:px-2 text-right text-orange-500 dark:text-[#FB923C]">
                {summary.validCaloInDays > 0 ? `${summary.avgFats}g` : '--'}
              </td>
              <td className="log-col-fiber py-2 sm:py-2.5 px-1.5 sm:px-2 text-right text-emerald-600 dark:text-[#34D399]">
                {summary.validCaloInDays > 0 ? `${summary.avgFiber}g` : '--'}
              </td>
              <td className="log-col-workout py-2 sm:py-2.5 px-1.5 sm:px-2 text-right text-purple-600 dark:text-purple-400 font-mono">
                {summary.validWorkoutDays > 0 ? formatWorkoutDurationHMS(summary.avgWorkoutDuration) : '--'}
              </td>
              <td className="log-col-burn py-2 sm:py-2.5 px-1.5 sm:px-2 text-right text-cyan-600 dark:text-cyan-400">
                {summary.validWorkoutDays > 0 ? summary.avgWorkoutCalo : '--'}
              </td>
              <td className="log-col-tdee py-2 sm:py-2.5 px-1.5 sm:px-2 text-right text-rose-600 dark:text-[#FF3B5C]">
                {summary.validCaloOutDays > 0 ? summary.avgCaloOut : '--'}
              </td>
              <td className={`log-col-deficit py-2 sm:py-2.5 px-1.5 sm:px-2 text-right font-black ${summary.validBalanceDays === 0 ? 'text-slate-400' : summary.avgDeficit <= 0 ? 'text-emerald-700 dark:text-[#00E599]' : 'text-amber-600 dark:text-amber-400'}`}>
                {summary.validBalanceDays === 0 ? '--' : summary.avgDeficit <= 0 ? `-${Math.abs(summary.avgDeficit)}` : `+${summary.avgDeficit}`}
              </td>
              <td className="log-col-actions py-2 sm:py-2.5 px-2 sm:px-3 text-center text-slate-400 text-[10px]">-</td>
            </tr>
          </tbody>

          {/* Log Rows */}
          <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06] font-medium text-slate-700 dark:text-slate-300">
            {sortedLogs.map((log) => {
              const hasNutri = hasRecordedNutrition(log);
              const hasTdee = hasRecordedTdee(log);
              const hasWo = hasRecordedWorkout(log);
              const hasValidBalance = hasCompleteEnergyBalanceData(log);
              const deficit = log.caloIn - log.caloOut;
              const numLoc = language === 'vi' ? 'vi-VN' : 'en-US';
              return (
                <tr key={log.id} className="hover:bg-slate-50/80 dark:hover:bg-white/[0.03] transition">
                  <td className="log-col-date py-2 sm:py-2.5 px-2 sm:px-3 font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                    <div>{formatDateLang(log.date, language)}</div>
                    {log.note && <span className="log-date-note block text-[10px] text-slate-400 dark:text-slate-500 truncate max-w-[120px]">{log.note}</span>}
                    {log.meals && log.meals.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setInspectingMealsLogId(log.id)}
                        className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-medium text-amber-700 dark:text-[#FACC15] bg-amber-500/12 hover:bg-amber-500/20 px-1.5 py-0.5 rounded border border-amber-500/25 transition"
                        title={language === 'vi' ? 'Xem & sửa bữa ăn' : 'View & edit meals'}
                      >
                        <Utensils className="w-2.5 h-2.5" />
                        <span>{log.meals.length}</span>
                      </button>
                    )}
                  </td>
                  <td className="log-col-caloin py-2 sm:py-2.5 px-1.5 sm:px-2 text-right font-bold text-sky-600 dark:text-[#38BDF8]">
                    {hasNutri ? log.caloIn.toLocaleString(numLoc) : <span className="text-slate-400 font-normal">--</span>}
                  </td>
                  <td className="log-col-protein py-2 sm:py-2.5 px-1.5 sm:px-2 text-right font-medium text-sky-700 dark:text-sky-400">
                    {hasNutri ? `${log.protein}g` : <span className="text-slate-400 font-normal">--</span>}
                  </td>
                  <td className="log-col-carbs py-2 sm:py-2.5 px-1.5 sm:px-2 text-right font-medium text-amber-600 dark:text-amber-400">
                    {hasNutri ? `${log.carbs}g` : <span className="text-slate-400 font-normal">--</span>}
                  </td>
                  <td className="log-col-fats py-2 sm:py-2.5 px-1.5 sm:px-2 text-right font-medium text-orange-500 dark:text-[#FB923C]">
                    {hasNutri ? `${log.fats}g` : <span className="text-slate-400 font-normal">--</span>}
                  </td>
                  <td className="log-col-fiber py-2 sm:py-2.5 px-1.5 sm:px-2 text-right font-medium text-emerald-600 dark:text-[#34D399]">
                    {hasNutri ? `${log.fiber}g` : <span className="text-slate-400 font-normal">--</span>}
                  </td>
                  <td className="log-col-workout py-2 sm:py-2.5 px-1.5 sm:px-2 text-right font-bold text-purple-600 dark:text-purple-400 font-mono">
                    {hasWo ? formatWorkoutDurationHMS(log.workoutDuration) : <span className="text-slate-400 font-normal">--</span>}
                  </td>
                  <td className="log-col-burn py-2 sm:py-2.5 px-1.5 sm:px-2 text-right font-medium text-cyan-600 dark:text-cyan-400">
                    {hasWo ? log.workoutCalo : <span className="text-slate-400 font-normal">--</span>}
                  </td>
                  <td className="log-col-tdee py-2 sm:py-2.5 px-1.5 sm:px-2 text-right font-bold text-rose-600 dark:text-[#FF3B5C]">
                    {hasTdee ? log.caloOut.toLocaleString(numLoc) : <span className="text-slate-400 font-normal">--</span>}
                  </td>
                  <td className={`log-col-deficit py-2 sm:py-2.5 px-1.5 sm:px-2 text-right font-extrabold ${!hasValidBalance ? 'text-slate-400 dark:text-slate-500' : deficit <= 0 ? 'text-emerald-600 dark:text-[#00E599]' : 'text-amber-600 dark:text-amber-400'}`}>
                    {!hasValidBalance ? '--' : deficit <= 0 ? `-${Math.abs(deficit)}` : `+${deficit}`}
                  </td>
                  <td className="log-col-actions py-2 sm:py-2.5 px-2 sm:px-3 text-center whitespace-nowrap">
                    <div className="flex items-center justify-center gap-0.5 sm:gap-1">
                      <button
                        onClick={() => onEdit(log)}
                        className="log-action-btn p-1 sm:p-1.5 rounded-lg text-slate-400 hover:text-emerald-600 dark:hover:text-[#00E599] hover:bg-emerald-50 dark:hover:bg-[#00E599]/10 transition"
                        title={t.editTooltip}
                      >
                        <Edit2 className="log-action-icon w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => {
                          if (window.confirm(t.confirmDelete)) {
                            onDelete(log.id);
                          }
                        }}
                        className="log-action-btn p-1 sm:p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition"
                        title={t.deleteTooltip}
                      >
                        <Trash2 className="log-action-icon w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      )}

      {/* Meal Breakdown & Inline Editor Bottom Sheet */}
      {inspectingMealsLog && inspectingMealsLog.meals && inspectingMealsLog.meals.length > 0 && (
        <MealsDetailModal
          log={inspectingMealsLog}
          dateTitle={formatDateLang(inspectingMealsLog.date, language)}
          language={language}
          onUpdateLog={onUpdateLog}
          onClose={() => setInspectingMealsLogId(null)}
        />
      )}
    </div>
  );
};
