import React, { useState } from 'react';
import { SaveToLibraryButton } from '../forms/SaveToLibraryButton';
import {
  Dumbbell,
  ChevronLeft,
  ChevronRight,
  Utensils,
  Watch,
  RefreshCw,
  Edit2,
  X,
} from 'lucide-react';
import { addDays, format, parseISO } from 'date-fns';
import { DailyLog, Language } from '../../types/health';
import { formatWorkoutDurationHMS, hasCompleteEnergyBalanceData } from '../../utils/dateUtils';
import { getTranslation } from '../../utils/i18n';

interface TodayOverviewCardProps {
  logs: DailyLog[];
  language?: Language;
  whoopConnected?: boolean;
  isSyncingWhoop?: boolean;
  onRefreshWhoop?: () => void;
  onEditLog?: (log: DailyLog) => void;
}

export const TodayOverviewCard: React.FC<TodayOverviewCardProps> = ({
  logs,
  language = 'vi',
  whoopConnected = false,
  isSyncingWhoop = false,
  onRefreshWhoop,
  onEditLog,
}) => {
  const t = getTranslation(language);
  const isVI = language === 'vi';
  const numLoc = isVI ? 'vi-VN' : 'en-US';

  const todayStr = format(new Date(), 'yyyy-MM-dd');
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [showMealsModal, setShowMealsModal] = useState<boolean>(false);

  const dayLog = logs.find(l => l.date === selectedDate && !l.deletedAt);

  const caloIn = dayLog?.caloIn || 0;
  const caloOut = dayLog?.caloOut || 0;
  const protein = dayLog?.protein || 0;
  const carbs = dayLog?.carbs || 0;
  const fats = dayLog?.fats || 0;
  const fiber = dayLog?.fiber || 0;
  const workoutDuration = dayLog?.workoutDuration || 0;
  const workoutCalo = dayLog?.workoutCalo || 0;
  const meals = dayLog?.meals || [];

  const hasAnyData = Boolean(dayLog);
  const hasValidBalance = hasCompleteEnergyBalanceData({ caloIn, caloOut });
  const netBalance = caloIn - caloOut;
  const isDeficit = netBalance <= 0;

  // SVG Ring calculation (Apple Fitness / WHOOP Gauge)
  const radius = 48;
  const circumference = 2 * Math.PI * radius;
  const intakeRatio =
    caloOut > 0
      ? Math.min(1, Math.max(0.04, caloIn / caloOut))
      : caloIn > 0
      ? 0.55
      : 0;
  const dashOffset = circumference * (1 - intakeRatio);

  const ringStroke = !hasValidBalance
    ? caloIn > 0
      ? '#38BDF8'
      : caloOut > 0
      ? '#FF3B5C'
      : '#64748B'
    : isDeficit
    ? '#00E599'
    : '#F59E0B';

  const shiftDay = (delta: number) => {
    try {
      const next = format(addDays(parseISO(selectedDate), delta), 'yyyy-MM-dd');
      setSelectedDate(next);
    } catch {}
  };

  const formattedDate = (() => {
    try {
      return format(parseISO(selectedDate), 'dd/MM/yyyy');
    } catch {
      return selectedDate;
    }
  })();

  const isToday = selectedDate === todayStr;

  const macroBars = [
    { label: 'Protein', val: protein, ref: 130, bar: 'bg-[#38BDF8]', text: 'text-sky-600 dark:text-[#38BDF8]' },
    { label: 'Carbs', val: carbs, ref: 200, bar: 'bg-[#F59E0B]', text: 'text-amber-600 dark:text-[#F59E0B]' },
    { label: 'Fats', val: fats, ref: 70, bar: 'bg-[#FB7185]', text: 'text-rose-500 dark:text-[#FB7185]' },
    { label: 'Fiber', val: fiber, ref: 28, bar: 'bg-[#00E599]', text: 'text-emerald-600 dark:text-[#00E599]' },
  ];

  return (
    <div className="bg-white dark:bg-[#131822] rounded-3xl p-4 sm:p-5 border border-slate-200/80 dark:border-white/[0.08] mb-4 space-y-4 transition-colors">
      {/* Top Row: Live Status + Date Stepper + Quick WHOOP Sync */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            {isToday && (
              <span className="w-2 h-2 rounded-full bg-[#00E599] shadow-[0_0_8px_rgba(0,229,153,0.8)] flex-shrink-0" />
            )}
            <h2 className="text-xs font-extrabold text-slate-800 dark:text-white uppercase tracking-wider truncate">
              {isToday ? (isVI ? 'Hôm nay' : 'Today') : (isVI ? 'Theo dõi ngày' : 'Daily Log')}
            </h2>
            <span className="text-[11px] font-bold text-slate-400 dark:text-slate-500 tabular-nums">
              {formattedDate}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-shrink-0">
          {whoopConnected && onRefreshWhoop && (
            <button
              type="button"
              disabled={isSyncingWhoop}
              onClick={onRefreshWhoop}
              className="px-2 py-1.5 rounded-xl bg-slate-900 dark:bg-[#0A0D12] text-[#00E599] hover:bg-slate-800 border border-slate-800 dark:border-white/10 text-[10px] font-extrabold flex items-center gap-1 transition active:scale-95 disabled:opacity-50"
              title={isVI ? 'Đồng bộ WHOOP mới nhất' : 'Sync latest WHOOP'}
            >
              {isSyncingWhoop ? (
                <RefreshCw className="w-3 h-3 animate-spin" />
              ) : (
                <Watch className="w-3 h-3" />
              )}
              <span className="hidden xs:inline">WHOOP</span>
            </button>
          )}

          {dayLog && onEditLog && (
            <button
              type="button"
              onClick={() => onEditLog(dayLog)}
              className="p-1.5 rounded-xl bg-slate-100 dark:bg-[#1A2130] hover:bg-slate-200 dark:hover:bg-[#222B3E] text-slate-600 dark:text-slate-300 border border-slate-200/60 dark:border-white/[0.06] transition"
              title={t.editTooltip}
            >
              <Edit2 className="w-3.5 h-3.5" strokeWidth={1.85} />
            </button>
          )}

          <div className="flex items-center bg-slate-100 dark:bg-[#0A0D12] rounded-xl p-0.5 border border-slate-200/60 dark:border-white/[0.06]">
            <button
              type="button"
              onClick={() => shiftDay(-1)}
              className="p-1 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-[#1A2130] transition"
              title={isVI ? 'Ngày trước' : 'Previous day'}
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            {!isToday && (
              <button
                type="button"
                onClick={() => setSelectedDate(todayStr)}
                className="px-1.5 text-[10px] font-extrabold text-emerald-700 dark:text-[#00E599] hover:underline"
              >
                {isVI ? 'Hôm nay' : 'Today'}
              </button>
            )}
            <button
              type="button"
              disabled={selectedDate >= todayStr}
              onClick={() => shiftDay(1)}
              className="p-1 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-[#1A2130] transition disabled:opacity-30"
              title={isVI ? 'Ngày sau' : 'Next day'}
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Hero Apple Fitness / WHOOP Activity Ring + Calo-In / TDEE Split */}
      <div className="flex items-center gap-4 bg-slate-50/90 dark:bg-[#0A0D12]/90 rounded-2xl p-3.5 border border-slate-200/70 dark:border-white/[0.06]">
        {/* Animated SVG Energy Ring */}
        <div className="relative w-[114px] h-[114px] flex-shrink-0 flex items-center justify-center">
          <svg className="w-full h-full" viewBox="0 0 120 120">
            <circle
              cx="60"
              cy="60"
              r={radius}
              fill="none"
              className="stroke-slate-200/90 dark:stroke-white/[0.08]"
              strokeWidth="10"
            />
            <circle
              cx="60"
              cy="60"
              r={radius}
              fill="none"
              stroke={ringStroke}
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              transform="rotate(-90 60 60)"
              style={{
                transition: 'stroke-dashoffset 0.75s cubic-bezier(0.22, 1, 0.36, 1), stroke 0.3s ease',
                filter: hasValidBalance ? `drop-shadow(0 0 6px ${ringStroke}55)` : undefined,
              }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2 tabular-nums">
            <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              {!hasValidBalance
                ? (caloIn > 0 ? (isVI ? 'Chờ TDEE' : 'No TDEE') : caloOut > 0 ? (isVI ? 'Chờ ăn' : 'No Intake') : 'Balance')
                : isDeficit
                ? t.deficitLabel
                : t.surplusLabel}
            </span>
            <span
              className={`text-lg font-black leading-tight tracking-tight ${
                !hasValidBalance
                  ? 'text-slate-500 dark:text-slate-400'
                  : isDeficit
                  ? 'text-emerald-600 dark:text-[#00E599]'
                  : 'text-amber-600 dark:text-amber-400'
              }`}
            >
              {!hasValidBalance
                ? '--'
                : `${isDeficit ? '-' : '+'}${Math.abs(netBalance).toLocaleString(numLoc)}`}
            </span>
            <span className="text-[9px] font-semibold text-slate-400 dark:text-slate-500">kcal</span>
          </div>
        </div>

        {/* Right Telemetry Stack */}
        <div className="flex-1 min-w-0 space-y-2.5 tabular-nums">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <span className="w-2 h-2 rounded-full bg-[#38BDF8]" />
                <span>{isVI ? 'Nạp vào (In)' : 'Calo-In'}</span>
              </div>
              <div className="text-lg font-extrabold text-slate-900 dark:text-white leading-tight mt-0.5">
                {caloIn.toLocaleString(numLoc)}{' '}
                <span className="text-[11px] font-semibold text-slate-400">kcal</span>
              </div>
            </div>

            {meals.length > 0 && (
              <button
                type="button"
                onClick={() => setShowMealsModal(true)}
                className="text-[10px] font-extrabold text-emerald-700 dark:text-[#00E599] bg-white dark:bg-[#131822] px-2 py-1 rounded-lg border border-slate-200 dark:border-white/10 flex items-center gap-1 hover:border-emerald-400 transition active:scale-95 flex-shrink-0"
              >
                <Utensils className="w-3 h-3" />
                <span>{meals.length} món</span>
              </button>
            )}
          </div>

          <div className="h-px bg-slate-200/70 dark:bg-white/[0.06]" />

          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <span className="w-2 h-2 rounded-full bg-[#FF3B5C]" />
                <span>{isVI ? 'Tiêu thụ (TDEE)' : 'TDEE Out'}</span>
              </div>
              <div className="text-lg font-extrabold text-slate-900 dark:text-white leading-tight mt-0.5">
                {caloOut.toLocaleString(numLoc)}{' '}
                <span className="text-[11px] font-semibold text-slate-400">kcal</span>
              </div>
            </div>

            {dayLog?.whoopSyncedAt && (
              <span className="text-[9px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#00E599]/10 text-emerald-700 dark:text-[#00E599] border border-[#00E599]/20">
                WHOOP
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Garmin-style Macro Progress Bars */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 tabular-nums">
        {macroBars.map(m => {
          const pct = Math.min(100, Math.round((m.val / m.ref) * 100));
          return (
            <div key={m.label} className="bg-slate-50/80 dark:bg-[#0A0D12]/80 rounded-xl p-2.5 border border-slate-200/60 dark:border-white/[0.06] space-y-1.5">
              <div className="flex items-center justify-between text-[10px]">
                <span className="font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">{m.label}</span>
                <span className={`font-black text-xs ${m.text}`}>{m.val}g</span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-200/80 dark:bg-white/[0.08] overflow-hidden">
                <div
                  className={`h-full rounded-full ${m.bar} transition-all duration-500`}
                  style={{ width: `${m.val > 0 ? Math.max(6, pct) : 0}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Minimal Workout Strain Row */}
      <div className="flex items-center justify-between bg-slate-50/80 dark:bg-[#0A0D12]/80 rounded-xl px-3.5 py-2.5 border border-slate-200/60 dark:border-white/[0.06] tabular-nums">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
          <Dumbbell className="w-4 h-4 text-purple-600 dark:text-purple-400" strokeWidth={2} />
          <span>{isVI ? 'Luyện tập' : 'Workout'}</span>
        </div>
        <div className="flex items-center gap-3 text-xs">
          <span className="font-mono font-extrabold text-purple-600 dark:text-purple-400">
            {formatWorkoutDurationHMS(workoutDuration)}
          </span>
          <span className="text-slate-300 dark:text-white/15">|</span>
          <span className="font-bold text-slate-600 dark:text-slate-300">
            ~{workoutCalo.toLocaleString(numLoc)} kcal
          </span>
        </div>
      </div>

      {!hasAnyData && (
        <p className="text-[11px] text-center text-slate-400 dark:text-slate-500 font-medium">
          {isVI ? 'Chưa có dữ liệu ngày này — bấm (+) bên dưới để nhập bữa ăn.' : 'No data yet — tap (+) below to log a meal.'}
        </p>
      )}

      {/* Hidden Meal Details iOS Bottom Sheet */}
      {showMealsModal && meals.length > 0 && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-slate-950/70 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white dark:bg-[#131822] rounded-t-3xl sm:rounded-3xl max-w-md w-full p-4 shadow-2xl border-t sm:border border-slate-200 dark:border-white/10 max-h-[85vh] overflow-y-auto space-y-3 animate-sheetUp">
            <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-white/20 mx-auto sm:hidden" />
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-white/[0.08]">
              <div>
                <h4 className="font-extrabold text-slate-900 dark:text-white text-sm flex items-center gap-1.5">
                  <Utensils className="w-4 h-4 text-emerald-600 dark:text-[#00E599]" />
                  <span>{isVI ? `Bữa ăn ngày ${formattedDate}` : `Meals (${formattedDate})`}</span>
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {isVI ? 'Tổng:' : 'Total:'} {caloIn} kcal · P {protein}g · C {carbs}g · F {fats}g · Xơ {fiber}g
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowMealsModal(false)}
                className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              {meals.map(meal => (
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
