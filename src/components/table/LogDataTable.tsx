import React, { useState } from 'react';
import { Edit2, Trash2, Calendar, Zap, Utensils, X } from 'lucide-react';
import { DailyLog, Language } from '../../types/health';
import { formatDateLang, calculateSummary, formatWorkoutDurationHMS, hasCompleteEnergyBalanceData } from '../../utils/dateUtils';
import { getTranslation } from '../../utils/i18n';
import { SaveToLibraryButton } from '../forms/SaveToLibraryButton';

interface LogDataTableProps {
  logs: DailyLog[];
  onEdit: (log: DailyLog) => void;
  onDelete: (id: string) => void;
  language?: Language;
}

export const LogDataTable: React.FC<LogDataTableProps> = ({
  logs,
  onEdit,
  onDelete,
  language = 'vi',
}) => {
  const t = getTranslation(language);
  const summary = calculateSummary(logs);
  const [inspectingMealsLog, setInspectingMealsLog] = useState<DailyLog | null>(null);

  if (logs.length === 0) {
    return (
      <div className="bg-white dark:bg-[#131822] rounded-2xl p-8 text-center text-slate-400 border border-slate-200/80 dark:border-white/[0.08]">
        <Calendar className="w-10 h-10 mx-auto mb-2 text-slate-300 dark:text-slate-600" />
        <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">{t.tableEmpty}</p>
        <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">{t.tableEmptySub}</p>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-[#131822] rounded-2xl border border-slate-200/80 dark:border-white/[0.08] overflow-hidden mb-6 transition-colors">
      <div className="p-4 bg-slate-50/80 dark:bg-[#0F141D] border-b border-slate-200/70 dark:border-white/[0.06] flex items-center justify-between">
        <div>
          <h3 className="font-extrabold text-slate-900 dark:text-white text-sm">{t.tableTitle}</h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
            {t.tableSubtitle.replace('{count}', String(logs.length))}
          </p>
        </div>
      </div>

      <div className="log-table-wrapper overflow-x-auto w-full">
        <table className="log-table w-full text-left border-collapse text-xs tabular-nums">
          <thead>
            <tr className="bg-slate-100/80 dark:bg-[#0A0D12] text-slate-600 dark:text-slate-400 font-bold border-b border-slate-200 dark:border-white/[0.08]">
              <th className="log-col-date py-2.5 sm:py-3 px-2 sm:px-3 min-w-[95px] whitespace-nowrap">{t.tableDate}</th>
              <th className="log-col-caloin py-2.5 sm:py-3 px-1.5 sm:px-2 text-right text-sky-600 dark:text-[#38BDF8] min-w-[65px] whitespace-nowrap">{t.tableCaloIn}</th>
              <th className="log-col-protein py-2.5 sm:py-3 px-1.5 sm:px-2 text-right text-sky-700 dark:text-sky-400 min-w-[55px] whitespace-nowrap">{t.tableProtein}</th>
              <th className="log-col-carbs py-2.5 sm:py-3 px-1.5 sm:px-2 text-right text-amber-600 dark:text-amber-400 min-w-[55px] whitespace-nowrap">{t.tableCarbs}</th>
              <th className="log-col-fats py-2.5 sm:py-3 px-1.5 sm:px-2 text-right text-rose-500 dark:text-rose-400 min-w-[52px] whitespace-nowrap">{t.tableFats}</th>
              <th className="log-col-fiber py-2.5 sm:py-3 px-1.5 sm:px-2 text-right text-emerald-600 dark:text-[#00E599] min-w-[52px] whitespace-nowrap">{t.tableFiber}</th>
              <th className="log-col-workout py-2.5 sm:py-3 px-1.5 sm:px-2 text-right text-purple-600 dark:text-purple-400 min-w-[62px] whitespace-nowrap">{t.tableWorkoutMin}</th>
              <th className="log-col-burn py-2.5 sm:py-3 px-1.5 sm:px-2 text-right text-cyan-600 dark:text-cyan-400 min-w-[55px] whitespace-nowrap">{t.tableWorkoutCalo}</th>
              <th className="log-col-tdee py-2.5 sm:py-3 px-1.5 sm:px-2 text-right text-rose-600 dark:text-[#FF3B5C] min-w-[65px] whitespace-nowrap">{t.tableTDEE}</th>
              <th className="log-col-deficit py-2.5 sm:py-3 px-1.5 sm:px-2 text-right min-w-[65px] whitespace-nowrap">{t.tableNetDeficit}</th>
              <th className="log-col-actions py-2.5 sm:py-3 px-2 sm:px-3 text-center min-w-[55px] whitespace-nowrap">{t.tableActions}</th>
            </tr>
          </thead>

          {/* Average Row */}
          <tbody className="bg-emerald-50/60 dark:bg-[#00E599]/[0.06] font-bold border-b-2 border-emerald-200 dark:border-[#00E599]/25 text-slate-800 dark:text-slate-100">
            <tr>
              <td className="log-col-date py-2 sm:py-2.5 px-2 sm:px-3 text-emerald-800 dark:text-[#00E599] font-extrabold whitespace-nowrap">
                <div className="flex items-center gap-1">
                  <Zap className="w-3.5 h-3.5 text-emerald-600 dark:text-[#00E599] shrink-0" />
                  <span className="truncate">{t.average}</span>
                </div>
              </td>
              <td className="log-col-caloin py-2 sm:py-2.5 px-1.5 sm:px-2 text-right text-sky-600 dark:text-[#38BDF8]">{summary.avgCaloIn}</td>
              <td className="log-col-protein py-2 sm:py-2.5 px-1.5 sm:px-2 text-right text-sky-700 dark:text-sky-400">{summary.avgProtein}g</td>
              <td className="log-col-carbs py-2 sm:py-2.5 px-1.5 sm:px-2 text-right text-amber-600 dark:text-amber-400">{summary.avgCarbs}g</td>
              <td className="log-col-fats py-2 sm:py-2.5 px-1.5 sm:px-2 text-right text-rose-500 dark:text-rose-400">{summary.avgFats}g</td>
              <td className="log-col-fiber py-2 sm:py-2.5 px-1.5 sm:px-2 text-right text-emerald-600 dark:text-[#00E599]">{summary.avgFiber}g</td>
              <td className="log-col-workout py-2 sm:py-2.5 px-1.5 sm:px-2 text-right text-purple-600 dark:text-purple-400 font-mono">{formatWorkoutDurationHMS(summary.avgWorkoutDuration)}</td>
              <td className="log-col-burn py-2 sm:py-2.5 px-1.5 sm:px-2 text-right text-cyan-600 dark:text-cyan-400">{summary.avgWorkoutCalo}</td>
              <td className="log-col-tdee py-2 sm:py-2.5 px-1.5 sm:px-2 text-right text-rose-600 dark:text-[#FF3B5C]">{summary.avgCaloOut}</td>
              <td className={`log-col-deficit py-2 sm:py-2.5 px-1.5 sm:px-2 text-right font-black ${summary.validBalanceDays === 0 ? 'text-slate-400' : summary.avgDeficit <= 0 ? 'text-emerald-700 dark:text-[#00E599]' : 'text-amber-600 dark:text-amber-400'}`}>
                {summary.validBalanceDays === 0 ? '-' : summary.avgDeficit <= 0 ? `-${Math.abs(summary.avgDeficit)}` : `+${summary.avgDeficit}`}
              </td>
              <td className="log-col-actions py-2 sm:py-2.5 px-2 sm:px-3 text-center text-slate-400 text-[10px]">-</td>
            </tr>
          </tbody>

          {/* Log Rows */}
          <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06] font-medium text-slate-700 dark:text-slate-300">
            {logs.map((log) => {
              const hasValidBalance = hasCompleteEnergyBalanceData(log);
              const deficit = log.caloIn - log.caloOut;
              return (
                <tr key={log.id} className="hover:bg-slate-50/80 dark:hover:bg-white/[0.03] transition">
                  <td className="log-col-date py-2 sm:py-2.5 px-2 sm:px-3 font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                    <div>{formatDateLang(log.date, language)}</div>
                    {log.note && <span className="log-date-note block text-[10px] text-slate-400 dark:text-slate-500 truncate max-w-[120px]">{log.note}</span>}
                    {log.meals && log.meals.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setInspectingMealsLog(log)}
                        className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-[#00E599] bg-emerald-500/10 dark:bg-[#00E599]/10 hover:bg-emerald-500/20 px-1.5 py-0.5 rounded border border-emerald-500/20 dark:border-[#00E599]/25 transition"
                        title="Xem chi tiết các bữa ăn đã nhập"
                      >
                        <Utensils className="w-2.5 h-2.5" />
                        <span>{log.meals.length} món</span>
                      </button>
                    )}
                  </td>
                  <td className="log-col-caloin py-2 sm:py-2.5 px-1.5 sm:px-2 text-right font-bold text-sky-600 dark:text-[#38BDF8]">{log.caloIn.toLocaleString(language === 'vi' ? 'vi-VN' : 'en-US')}</td>
                  <td className="log-col-protein py-2 sm:py-2.5 px-1.5 sm:px-2 text-right font-medium text-sky-700 dark:text-sky-400">{log.protein}g</td>
                  <td className="log-col-carbs py-2 sm:py-2.5 px-1.5 sm:px-2 text-right font-medium text-amber-600 dark:text-amber-400">{log.carbs}g</td>
                  <td className="log-col-fats py-2 sm:py-2.5 px-1.5 sm:px-2 text-right font-medium text-rose-500 dark:text-rose-400">{log.fats}g</td>
                  <td className="log-col-fiber py-2 sm:py-2.5 px-1.5 sm:px-2 text-right font-medium text-emerald-600 dark:text-[#00E599]">{log.fiber}g</td>
                  <td className="log-col-workout py-2 sm:py-2.5 px-1.5 sm:px-2 text-right font-bold text-purple-600 dark:text-purple-400 font-mono">{formatWorkoutDurationHMS(log.workoutDuration)}</td>
                  <td className="log-col-burn py-2 sm:py-2.5 px-1.5 sm:px-2 text-right font-medium text-cyan-600 dark:text-cyan-400">{log.workoutCalo}</td>
                  <td className="log-col-tdee py-2 sm:py-2.5 px-1.5 sm:px-2 text-right font-bold text-rose-600 dark:text-[#FF3B5C]">{log.caloOut.toLocaleString(language === 'vi' ? 'vi-VN' : 'en-US')}</td>
                  <td className={`log-col-deficit py-2 sm:py-2.5 px-1.5 sm:px-2 text-right font-extrabold ${!hasValidBalance ? 'text-slate-300 dark:text-slate-600' : deficit <= 0 ? 'text-emerald-600 dark:text-[#00E599]' : 'text-amber-600 dark:text-amber-400'}`}>
                    {!hasValidBalance ? '-' : deficit <= 0 ? `-${Math.abs(deficit)}` : `+${deficit}`}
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

      {/* Hidden Meal Details iOS Bottom Sheet */}
      {inspectingMealsLog && inspectingMealsLog.meals && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-slate-950/70 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white dark:bg-[#131822] rounded-t-3xl sm:rounded-3xl max-w-md w-full p-4 shadow-2xl border-t sm:border border-slate-200 dark:border-white/10 max-h-[85vh] overflow-y-auto space-y-3 animate-sheetUp">
            <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-white/20 mx-auto sm:hidden" />
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-white/[0.08]">
              <div>
                <h4 className="font-extrabold text-slate-900 dark:text-white text-sm flex items-center gap-1.5">
                  <Utensils className="w-4 h-4 text-emerald-600 dark:text-[#00E599]" />
                  <span>{formatDateLang(inspectingMealsLog.date, language)}</span>
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {inspectingMealsLog.meals.length} bữa ăn · Tổng {inspectingMealsLog.caloIn} kcal
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectingMealsLog(null)}
                className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              {inspectingMealsLog.meals.map(meal => (
                <div key={meal.id} className="bg-slate-50 dark:bg-[#0A0D12] border border-slate-200/80 dark:border-white/[0.08] rounded-2xl p-3 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-xs text-slate-900 dark:text-white">{meal.name}</span>
                    <span className="text-xs font-extrabold text-sky-600 dark:text-[#38BDF8] tabular-nums">{meal.calories} kcal</span>
                  </div>
                  {meal.amountLabel && <p className="text-[10px] text-slate-400 dark:text-slate-500">{meal.amountLabel}</p>}
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 font-medium tabular-nums">
                    P {meal.protein}g · C {meal.carbs}g · F {meal.fats}g · Xơ {meal.fiber}g
                  </p>
                  {meal.ingredients && meal.ingredients.length > 0 && (
                    <div className="pt-1 mt-1 border-t border-slate-200/60 dark:border-white/[0.06] space-y-0.5">
                      {meal.ingredients.map((ing, idx) => (
                        <p key={`${ing.name}-${idx}`} className="text-[10px] text-slate-500 dark:text-slate-400 flex justify-between">
                          <span>• {ing.name} ({ing.grams}g)</span>
                          <span>{ing.calories} kcal</span>
                        </p>
                      ))}
                    </div>
                  )}
                  <div className="pt-1 border-t border-slate-200/60 dark:border-white/[0.06]">
                    <SaveToLibraryButton meal={meal} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
