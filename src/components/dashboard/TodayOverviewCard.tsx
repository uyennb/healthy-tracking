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

  // SVG Ring calculation with luminous linearGradient
  const radius = 48;
  const circumference = 2 * Math.PI * radius;
  const intakeRatio =
    caloOut > 0
      ? Math.min(1, Math.max(0.05, caloIn / caloOut))
      : caloIn > 0
      ? 0.55
      : 0;
  const dashOffset = circumference * (1 - intakeRatio);

  const ringGradId = !hasValidBalance
    ? caloIn > 0
      ? 'ringSky'
      : caloOut > 0
      ? 'ringCoral'
      : 'ringMuted'
    : isDeficit
    ? 'ringAqua'
    : 'ringAmber';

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
    {
      label: 'Protein',
      val: protein,
      ref: 130,
      bar: 'bg-gradient-to-r from-sky-400 to-cyan-300 shadow-[0_0_10px_rgba(56,189,248,0.35)]',
      text: 'text-sky-600 dark:text-sky-300',
    },
    {
      label: 'Carbs',
      val: carbs,
      ref: 200,
      bar: 'bg-gradient-to-r from-amber-400 to-yellow-300 shadow-[0_0_10px_rgba(251,191,36,0.35)]',
      text: 'text-amber-600 dark:text-amber-300',
    },
    {
      label: 'Fats',
      val: fats,
      ref: 70,
      bar: 'bg-gradient-to-r from-rose-400 to-pink-300 shadow-[0_0_10px_rgba(251,113,133,0.35)]',
      text: 'text-rose-500 dark:text-rose-300',
    },
    {
      label: 'Fiber',
      val: fiber,
      ref: 28,
      bar: 'bg-gradient-to-r from-emerald-400 to-teal-300 shadow-[0_0_10px_rgba(45,212,191,0.35)]',
      text: 'text-teal-600 dark:text-teal-300',
    },
  ];

  return (
    <div className="glass-card rounded-3xl p-4 sm:p-5 mb-4 space-y-4 transition-colors">
      {/* Top Row: Live Status + Date Stepper + Quick WHOOP Refresh */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            {isToday && (
              <span className="w-2 h-2 rounded-full bg-teal-400 shadow-[0_0_8px_rgba(45,212,191,0.85)] flex-shrink-0" />
            )}
            <h2 className="text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider truncate">
              {isToday ? (isVI ? 'Hôm nay' : 'Today') : (isVI ? 'Theo dõi ngày' : 'Daily Log')}
            </h2>
            <span className="text-xs font-medium text-slate-400 dark:text-slate-400 tabular-nums">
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
              className="px-2.5 py-1.5 rounded-xl glass-btn text-teal-600 dark:text-teal-300 text-[11px] font-medium flex items-center gap-1 active:scale-95 disabled:opacity-50"
              title={isVI ? 'Đồng bộ WHOOP mới nhất' : 'Sync latest WHOOP'}
            >
              {isSyncingWhoop ? (
                <RefreshCw className="w-3 h-3 animate-spin" />
              ) : (
                <Watch className="w-3 h-3" strokeWidth={1.85} />
              )}
              <span className="hidden xs:inline">WHOOP</span>
            </button>
          )}

          {dayLog && onEditLog && (
            <button
              type="button"
              onClick={() => onEditLog(dayLog)}
              className="p-1.5 rounded-xl glass-btn text-slate-600 dark:text-slate-200 active:scale-95"
              title={t.editTooltip}
            >
              <Edit2 className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
          )}

          <div className="flex items-center glass-subcard rounded-xl p-0.5">
            <button
              type="button"
              onClick={() => shiftDay(-1)}
              className="p-1 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-white/10 transition"
              title={isVI ? 'Ngày trước' : 'Previous day'}
            >
              <ChevronLeft className="w-3.5 h-3.5" strokeWidth={1.85} />
            </button>
            {!isToday && (
              <button
                type="button"
                onClick={() => setSelectedDate(todayStr)}
                className="px-1.5 text-[10px] font-semibold text-teal-600 dark:text-teal-300 hover:underline"
              >
                {isVI ? 'Hôm nay' : 'Today'}
              </button>
            )}
            <button
              type="button"
              disabled={selectedDate >= todayStr}
              onClick={() => shiftDay(1)}
              className="p-1 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-white/10 transition disabled:opacity-30"
              title={isVI ? 'Ngày sau' : 'Next day'}
            >
              <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.85} />
            </button>
          </div>
        </div>
      </div>

      {/* Hero Luminous Activity Ring + Calo-In / TDEE Split */}
      <div className="flex items-center gap-4 glass-subcard rounded-2xl p-3.5">
        {/* Animated SVG Energy Ring with crystal gradients */}
        <div className="relative w-[114px] h-[114px] flex-shrink-0 flex items-center justify-center">
          <svg className="w-full h-full" viewBox="0 0 120 120">
            <defs>
              <linearGradient id="ringAqua" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#5EEAD4" />
                <stop offset="100%" stopColor="#34D399" />
              </linearGradient>
              <linearGradient id="ringAmber" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FDE047" />
                <stop offset="100%" stopColor="#FB923C" />
              </linearGradient>
              <linearGradient id="ringSky" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#7DD3FC" />
                <stop offset="100%" stopColor="#60A5FA" />
              </linearGradient>
              <linearGradient id="ringCoral" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FDA4AF" />
                <stop offset="100%" stopColor="#FB7185" />
              </linearGradient>
              <linearGradient id="ringMuted" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#94A3B8" />
                <stop offset="100%" stopColor="#64748B" />
              </linearGradient>
            </defs>

            <circle
              cx="60"
              cy="60"
              r={radius}
              fill="none"
              className="stroke-slate-200/80 dark:stroke-white/[0.08]"
              strokeWidth="9"
            />
            <circle
              cx="60"
              cy="60"
              r={radius}
              fill="none"
              stroke={`url(#${ringGradId})`}
              strokeWidth="9"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              transform="rotate(-90 60 60)"
              style={{
                transition: 'stroke-dashoffset 0.75s cubic-bezier(0.22, 1, 0.36, 1)',
                filter: hasValidBalance ? 'drop-shadow(0 0 8px rgba(94, 234, 212, 0.35))' : undefined,
              }}
            />
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2 tabular-nums">
            <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400 dark:text-slate-400">
              {!hasValidBalance
                ? (caloIn > 0 ? (isVI ? 'Chờ TDEE' : 'No TDEE') : caloOut > 0 ? (isVI ? 'Chờ ăn' : 'No Intake') : 'Balance')
                : isDeficit
                ? t.deficitLabel
                : t.surplusLabel}
            </span>
            <span
              className={`text-lg font-bold leading-tight tracking-tight ${
                !hasValidBalance
                  ? 'text-slate-500 dark:text-slate-300'
                  : isDeficit
                  ? 'text-teal-600 dark:text-teal-300'
                  : 'text-amber-500 dark:text-amber-300'
              }`}
            >
              {!hasValidBalance
                ? '--'
                : `${isDeficit ? '-' : '+'}${Math.abs(netBalance).toLocaleString(numLoc)}`}
            </span>
            <span className="text-[9px] font-normal text-slate-400 dark:text-slate-400">kcal</span>
          </div>
        </div>

        {/* Right Telemetry Stack */}
        <div className="flex-1 min-w-0 space-y-2.5 tabular-nums">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <span className="w-2 h-2 rounded-full bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.65)]" />
                <span>{isVI ? 'Nạp vào (In)' : 'Calo-In'}</span>
              </div>
              <div className="text-[19px] font-semibold text-slate-900 dark:text-white leading-tight mt-0.5">
                {caloIn.toLocaleString(numLoc)}{' '}
                <span className="text-[11px] font-normal text-slate-400">kcal</span>
              </div>
            </div>

            {meals.length > 0 && (
              <button
                type="button"
                onClick={() => setShowMealsModal(true)}
                className="text-[11px] font-medium text-teal-700 dark:text-teal-300 glass-btn px-2.5 py-1 rounded-xl flex items-center gap-1 active:scale-95 flex-shrink-0"
              >
                <Utensils className="w-3 h-3" strokeWidth={1.85} />
                <span>{meals.length} món</span>
              </button>
            )}
          </div>

          <div className="h-px bg-slate-200/70 dark:bg-white/[0.07]" />

          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <span className="w-2 h-2 rounded-full bg-rose-400 shadow-[0_0_8px_rgba(251,113,133,0.65)]" />
                <span>{isVI ? 'Tiêu thụ (TDEE)' : 'TDEE Out'}</span>
              </div>
              <div className="text-[19px] font-semibold text-slate-900 dark:text-white leading-tight mt-0.5">
                {caloOut.toLocaleString(numLoc)}{' '}
                <span className="text-[11px] font-normal text-slate-400">kcal</span>
              </div>
            </div>

            {dayLog?.whoopSyncedAt && (
              <span className="text-[9px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-teal-500/12 dark:bg-teal-400/15 text-teal-700 dark:text-teal-300 border border-teal-500/20">
                WHOOP
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Garmin-style Luminous Macro Progress Bars */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 tabular-nums">
        {macroBars.map(m => {
          const pct = Math.min(100, Math.round((m.val / m.ref) * 100));
          return (
            <div key={m.label} className="glass-subcard rounded-xl p-2.5 space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-medium text-slate-500 dark:text-slate-400">{m.label}</span>
                <span className={`font-semibold text-xs ${m.text}`}>{m.val}g</span>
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
      <div className="flex items-center justify-between glass-subcard rounded-xl px-3.5 py-2.5 tabular-nums">
        <div className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200">
          <Dumbbell className="w-4 h-4 text-purple-500 dark:text-purple-300" strokeWidth={1.85} />
          <span>{isVI ? 'Luyện tập' : 'Workout'}</span>
        </div>
        <div className="flex items-center gap-3 text-xs">
          <span className="font-mono font-semibold text-purple-600 dark:text-purple-300">
            {formatWorkoutDurationHMS(workoutDuration)}
          </span>
          <span className="text-slate-300 dark:text-white/15">|</span>
          <span className="font-medium text-slate-600 dark:text-slate-300">
            ~{workoutCalo.toLocaleString(numLoc)} kcal
          </span>
        </div>
      </div>

      {!hasAnyData && (
        <p className="text-[11px] text-center text-slate-400 dark:text-slate-400 font-normal">
          {isVI ? 'Chưa có dữ liệu ngày này — bấm (+) bên dưới để nhập bữa ăn.' : 'No data yet — tap (+) below to log a meal.'}
        </p>
      )}

      {/* Hidden Meal Details iOS Bottom Sheet */}
      {showMealsModal && meals.length > 0 && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-slate-950/65 backdrop-blur-md animate-fadeIn">
          <div className="glass-card rounded-t-3xl sm:rounded-3xl max-w-md w-full p-4 max-h-[85vh] overflow-y-auto space-y-3 animate-sheetUp">
            <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-white/25 mx-auto sm:hidden" />
            <div className="flex items-center justify-between pb-2 border-b border-slate-200/70 dark:border-white/[0.08]">
              <div>
                <h4 className="font-semibold text-slate-900 dark:text-white text-sm flex items-center gap-1.5">
                  <Utensils className="w-4 h-4 text-teal-600 dark:text-teal-300" strokeWidth={1.85} />
                  <span>{isVI ? `Bữa ăn ngày ${formattedDate}` : `Meals (${formattedDate})`}</span>
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {isVI ? 'Tổng:' : 'Total:'} {caloIn} kcal · P {protein}g · C {carbs}g · F {fats}g · Xơ {fiber}g
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowMealsModal(false)}
                className="p-1.5 rounded-full glass-btn text-slate-500 dark:text-slate-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              {meals.map(meal => (
                <div key={meal.id} className="glass-subcard rounded-2xl p-3 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-xs text-slate-900 dark:text-white">{meal.name}</span>
                    <span className="text-xs font-semibold text-sky-600 dark:text-sky-300 tabular-nums">{meal.calories} kcal</span>
                  </div>
                  {meal.amountLabel && <p className="text-[10px] text-slate-400 dark:text-slate-500">{meal.amountLabel}</p>}
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 font-normal tabular-nums">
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
