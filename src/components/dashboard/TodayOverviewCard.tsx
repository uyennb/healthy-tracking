import React, { useEffect, useState } from 'react';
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
import { DailyLog, Language, UserProfile } from '../../types/health';
import { formatWorkoutDurationHMS, hasCompleteEnergyBalanceData } from '../../utils/dateUtils';
import { estimateRealtimeTdee } from '../../utils/tdeeUtils';
import { getTranslation } from '../../utils/i18n';
import { WhoopBadgeIcon } from '../common/WhoopBadgeIcon';

interface TodayOverviewCardProps {
  logs: DailyLog[];
  profile?: UserProfile;
  language?: Language;
  whoopConnected?: boolean;
  isSyncingWhoop?: boolean;
  onRefreshWhoop?: () => void;
  onEditLog?: (log: DailyLog) => void;
}

type RingDemoMode = 'real' | '45' | '85' | '112';

const RING_DEMO_PRESETS: Record<
  Exclude<RingDemoMode, 'real'>,
  {
    ratio: number;
    protein: number;
    carbs: number;
    fats: number;
    fiber: number;
    workoutDuration: number;
    workoutCalo: number;
  }
> = {
  '45': {
    ratio: 0.45,
    protein: 78,
    carbs: 95,
    fats: 28,
    fiber: 18,
    workoutDuration: 2700,
    workoutCalo: 320,
  },
  '85': {
    ratio: 0.85,
    protein: 112,
    carbs: 165,
    fats: 52,
    fiber: 24,
    workoutDuration: 3600,
    workoutCalo: 410,
  },
  '112': {
    ratio: 1.12,
    protein: 125,
    carbs: 235,
    fats: 78,
    fiber: 21,
    workoutDuration: 1800,
    workoutCalo: 210,
  },
};

export const TodayOverviewCard: React.FC<TodayOverviewCardProps> = ({
  logs,
  profile,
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
  const [demoMode, setDemoMode] = useState<RingDemoMode>('real');
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60000);
    return () => window.clearInterval(id);
  }, []);

  const dayLog = logs.find(l => l.date === selectedDate && !l.deletedAt);
  const demo = demoMode === 'real' ? null : RING_DEMO_PRESETS[demoMode];
  const isToday = selectedDate === todayStr;

  const workoutDuration = demo ? demo.workoutDuration : dayLog?.workoutDuration || 0;
  const workoutCalo = demo ? demo.workoutCalo : dayLog?.workoutCalo || 0;

  const liveTdeeEstimate = estimateRealtimeTdee(profile, workoutCalo, now);
  const savedCaloOut = dayLog?.caloOut || 0;
  const isEstimatedLiveTdee = demo !== null || (isToday && savedCaloOut <= 0);
  const caloOut = demo
    ? liveTdeeEstimate.realtimeTdee
    : savedCaloOut > 0
    ? savedCaloOut
    : isToday
    ? liveTdeeEstimate.realtimeTdee
    : 0;

  const caloIn = demo ? Math.round(caloOut * demo.ratio) : dayLog?.caloIn || 0;
  const protein = demo ? demo.protein : dayLog?.protein || 0;
  const carbs = demo ? demo.carbs : dayLog?.carbs || 0;
  const fats = demo ? demo.fats : dayLog?.fats || 0;
  const fiber = demo ? demo.fiber : dayLog?.fiber || 0;
  const workoutDurationVal = workoutDuration;
  const workoutCaloVal = workoutCalo;
  const meals = demo ? [] : dayLog?.meals || [];

  const hasAnyData = Boolean(demo || dayLog);
  const hasValidBalance = hasCompleteEnergyBalanceData({ caloIn, caloOut });
  const netBalance = caloIn - caloOut;
  const isDeficit = netBalance <= 0;

  // Dual-ring geometry: outer primary ring (0-100%) + inner overflow lap (>100%)
  const radius = 48;
  const circumference = 2 * Math.PI * radius;
  const rawRatio = caloOut > 0 ? caloIn / caloOut : caloIn > 0 ? 0.5 : 0;
  const clampedRatio = Math.min(1, Math.max(0, rawRatio));
  const dashOffset = circumference * (1 - clampedRatio);

  const innerRadius = 38;
  const innerCircumference = 2 * Math.PI * innerRadius;
  const overflowRatio = rawRatio > 1 ? Math.min(1, rawRatio - 1) : 0;
  const innerDashOffset = innerCircumference * (1 - overflowRatio);

  // Strict Deficit = Green, Surplus (>100%) = Red (no 85% yellow warning zone)
  const ringGradId = !hasValidBalance
    ? caloIn > 0
      ? 'ringGold'
      : caloOut > 0
      ? 'ringEmerald'
      : 'ringMuted'
    : rawRatio > 1
    ? 'ringCoral'
    : 'ringEmerald';

  const shiftDay = (delta: number) => {
    setDemoMode('real');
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

  const macroBars = [
    {
      label: 'Protein',
      val: protein,
      ref: 130,
      bar: 'bg-gradient-to-r from-[#38BDF8] to-[#3B82F6]',
      text: 'text-blue-600 dark:text-[#60A5FA]',
    },
    {
      label: 'Carbs',
      val: carbs,
      ref: 200,
      bar: 'bg-gradient-to-r from-[#FDE047] to-[#EAB308]',
      text: 'text-amber-600 dark:text-[#FACC15]',
    },
    {
      label: 'Fats',
      val: fats,
      ref: 70,
      bar: 'bg-gradient-to-r from-[#FB7185] to-[#F43F5E]',
      text: 'text-rose-600 dark:text-[#FB7185]',
    },
    {
      label: 'Fiber',
      val: fiber,
      ref: 28,
      bar: 'bg-gradient-to-r from-[#4ADE80] to-[#22C55E]',
      text: 'text-emerald-600 dark:text-[#4ADE80]',
    },
  ];

  return (
    <div className="glass-card rounded-3xl p-4 sm:p-5 mb-4 space-y-3.5 transition-colors">
      {/* Top Row: Live Status + Date Stepper + WHOOP Refresh */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            {isToday && (
              <span className="w-2 h-2 rounded-full bg-[#22C55E] shadow-[0_0_8px_rgba(34,197,94,0.85)] flex-shrink-0" />
            )}
            <h2 className="text-xs font-semibold text-slate-800 dark:text-white uppercase tracking-wider truncate">
              {isToday ? (isVI ? 'Hôm nay' : 'Today') : (isVI ? 'Theo ngày' : 'Daily')}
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
              className="px-2.5 py-1.5 rounded-xl glass-btn text-amber-600 dark:text-[#FACC15] text-[11px] font-medium flex items-center gap-1 active:scale-95 disabled:opacity-50"
              title={isVI ? 'Đồng bộ WHOOP' : 'Sync WHOOP'}
            >
              {isSyncingWhoop ? (
                <RefreshCw className="w-3 h-3 animate-spin" />
              ) : (
                <Watch className="w-3 h-3" strokeWidth={1.75} />
              )}
              <span className="hidden xs:inline">WHOOP</span>
            </button>
          )}

          {dayLog && onEditLog && !demo && (
            <button
              type="button"
              onClick={() => onEditLog(dayLog)}
              className="p-1.5 rounded-xl glass-btn text-slate-600 dark:text-slate-200 active:scale-95"
              title={t.editTooltip}
            >
              <Edit2 className="w-3.5 h-3.5" strokeWidth={1.7} />
            </button>
          )}

          <div className="flex items-center glass-subcard rounded-xl p-0.5">
            <button
              type="button"
              onClick={() => shiftDay(-1)}
              className="p-1 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-white/10 transition"
              title={isVI ? 'Ngày trước' : 'Prev'}
            >
              <ChevronLeft className="w-3.5 h-3.5" strokeWidth={1.8} />
            </button>
            {!isToday && (
              <button
                type="button"
                onClick={() => {
                  setDemoMode('real');
                  setSelectedDate(todayStr);
                }}
                className="px-1.5 text-[10px] font-semibold text-amber-600 dark:text-[#FACC15] hover:underline"
              >
                {isVI ? 'Hôm nay' : 'Today'}
              </button>
            )}
            <button
              type="button"
              disabled={selectedDate >= todayStr}
              onClick={() => shiftDay(1)}
              className="p-1 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-white/10 transition disabled:opacity-30"
              title={isVI ? 'Ngày sau' : 'Next'}
            >
              <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.8} />
            </button>
          </div>
        </div>
      </div>

      {/* Interactive Ring Progress Preview Bar */}
      <div className="flex items-center justify-between gap-2 px-1">
        <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
          {isVI ? 'Thử tiến độ vòng:' : 'Ring demo:'}
        </span>
        <div className="flex items-center gap-1 glass-subcard p-0.5 rounded-lg">
          {([
            { id: 'real', label: isVI ? 'Thật' : 'Live' },
            { id: '45', label: '45%' },
            { id: '85', label: '85%' },
            { id: '112', label: '112%' },
          ] as { id: RingDemoMode; label: string }[]).map(opt => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setDemoMode(opt.id)}
              className={`px-2 py-0.5 rounded-md text-[10px] transition ${
                demoMode === opt.id
                  ? 'glass-btn text-amber-600 dark:text-[#FACC15] font-semibold'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Hero Apple Fitness / WHOOP Activity Ring + Calo-In / TDEE Split */}
      <div className="flex items-center gap-4 glass-subcard rounded-2xl p-3.5">
        {/* Animated Dual-Lap SVG Energy Ring */}
        <div className="relative w-[116px] h-[116px] flex-shrink-0 flex items-center justify-center">
          <svg className="w-full h-full" viewBox="0 0 120 120">
            <defs>
              <linearGradient id="ringEmerald" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#4ADE80" />
                <stop offset="100%" stopColor="#16A34A" />
              </linearGradient>
              <linearGradient id="ringGold" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FDE047" />
                <stop offset="100%" stopColor="#EAB308" />
              </linearGradient>
              <linearGradient id="ringBlue" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#60A5FA" />
                <stop offset="100%" stopColor="#2563EB" />
              </linearGradient>
              <linearGradient id="ringCoral" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FB7185" />
                <stop offset="100%" stopColor="#E11D48" />
              </linearGradient>
              <linearGradient id="ringMuted" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#64748B" />
                <stop offset="100%" stopColor="#475569" />
              </linearGradient>
            </defs>

            {/* Primary Outer Track */}
            <circle
              cx="60"
              cy="60"
              r={radius}
              fill="none"
              className="stroke-slate-200/90 dark:stroke-white/[0.08]"
              strokeWidth="9.5"
            />
            {/* Primary Outer Progress Arc */}
            <circle
              cx="60"
              cy="60"
              r={radius}
              fill="none"
              stroke={`url(#${ringGradId})`}
              strokeWidth="9.5"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              transform="rotate(-90 60 60)"
              style={{
                transition: 'stroke-dashoffset 0.7s cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            />
            {/* Overflow Secondary Inner Lap when >100% */}
            {overflowRatio > 0 && (
              <circle
                cx="60"
                cy="60"
                r={innerRadius}
                fill="none"
                stroke="#FB7185"
                strokeWidth="4.5"
                strokeLinecap="round"
                strokeDasharray={innerCircumference}
                strokeDashoffset={innerDashOffset}
                transform="rotate(-90 60 60)"
                style={{
                  transition: 'stroke-dashoffset 0.7s cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              />
            )}
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2 tabular-nums">
            <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
              {!hasValidBalance
                ? (caloIn > 0 ? (isVI ? 'Chờ TDEE' : 'No TDEE') : caloOut > 0 ? (isVI ? 'Chờ ăn' : 'No In') : 'Balance')
                : isDeficit
                ? t.deficitLabel
                : t.surplusLabel}
            </span>
            <span
              className={`text-lg font-semibold leading-tight tracking-tight ${
                !hasValidBalance
                  ? 'text-slate-500 dark:text-slate-300'
                  : rawRatio > 1
                  ? 'text-rose-600 dark:text-[#FB7185]'
                  : 'text-emerald-600 dark:text-[#4ADE80]'
              }`}
            >
              {!hasValidBalance
                ? '--'
                : `${isDeficit ? '-' : '+'}${Math.abs(netBalance).toLocaleString(numLoc)}`}
            </span>
            <span className="text-[9px] font-normal text-slate-400 dark:text-slate-400">
              {caloOut > 0 && caloIn > 0 ? `${Math.round(rawRatio * 100)}% TDEE` : 'kcal'}
            </span>
          </div>
        </div>

        {/* Right Telemetry Stack */}
        <div className="flex-1 min-w-0 space-y-2.5 tabular-nums">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <span className="w-2 h-2 rounded-full bg-[#F59E0B] shadow-[0_0_8px_rgba(245,158,11,0.75)]" />
                <span>{isVI ? 'Nạp vào' : 'Calo-In'}</span>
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
                className="text-[11px] font-medium text-amber-600 dark:text-[#FACC15] glass-btn px-2.5 py-1 rounded-xl flex items-center gap-1 active:scale-95 flex-shrink-0"
              >
                <Utensils className="w-3 h-3" strokeWidth={1.75} />
                <span>{meals.length} {isVI ? 'món' : 'items'}</span>
              </button>
            )}
          </div>

          <div className="h-px bg-slate-200/70 dark:bg-white/[0.08]" />

          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <span className="w-2 h-2 rounded-full bg-[#F43F5E] shadow-[0_0_8px_rgba(244,63,94,0.75)]" />
                <span>TDEE</span>
                {isEstimatedLiveTdee && (
                  <span className="text-[9px] font-normal normal-case tracking-normal text-slate-400 dark:text-slate-400">
                    ({isVI ? `đến ${liveTdeeEstimate.timeLabel}` : `by ${liveTdeeEstimate.timeLabel}`})
                  </span>
                )}
              </div>
              <div className="text-[19px] font-semibold text-slate-900 dark:text-white leading-tight mt-0.5">
                {isEstimatedLiveTdee ? `~${caloOut.toLocaleString(numLoc)}` : caloOut.toLocaleString(numLoc)}{' '}
                <span className="text-[11px] font-normal text-slate-400">kcal</span>
              </div>
            </div>

            {(dayLog?.whoopSyncedAt || demo) && (
              <span className="text-[9px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-[#FACC15] border border-amber-500/30">
                {demo ? 'DEMO' : 'WHOOP'}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Garmin-style Crisp Macro Progress Bars */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 tabular-nums">
        {macroBars.map(m => {
          const pct = Math.min(100, Math.round((m.val / m.ref) * 100));
          return (
            <div key={m.label} className="glass-subcard rounded-xl p-2.5 space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-medium text-slate-500 dark:text-slate-400">{m.label}</span>
                <span className={`font-semibold text-xs ${m.text}`}>{m.val}g</span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-200/80 dark:bg-white/[0.09] overflow-hidden">
                <div
                  className={`h-full rounded-full ${m.bar} transition-all duration-500`}
                  style={{ width: `${m.val > 0 ? Math.max(6, pct) : 0}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Minimal Workout Strain Row with WHOOP Badge */}
      <div className="flex items-center justify-between glass-subcard rounded-xl px-3 py-2 tabular-nums">
        <div className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200">
          <WhoopBadgeIcon icon={Dumbbell} tone="violet" size="sm" />
          <span>{isVI ? 'Tập luyện' : 'Workout'}</span>
        </div>
        <div className="flex items-center gap-3 text-xs">
          <span className="font-mono font-semibold text-violet-600 dark:text-[#A78BFA]">
            {formatWorkoutDurationHMS(workoutDurationVal)}
          </span>
          <span className="text-slate-300 dark:text-white/15">|</span>
          <span className="font-medium text-slate-600 dark:text-slate-300">
            ~{workoutCaloVal.toLocaleString(numLoc)} kcal
          </span>
        </div>
      </div>

      {!hasAnyData && (
        <p className="text-[11px] text-center text-slate-400 dark:text-slate-400 font-normal">
          {isVI ? 'Bấm (+) để ghi nhận hôm nay' : 'Tap (+) to log today'}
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
                  <Utensils className="w-4 h-4 text-amber-600 dark:text-[#FACC15]" strokeWidth={1.75} />
                  <span>{isVI ? `Bữa ăn ${formattedDate}` : `Meals ${formattedDate}`}</span>
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {caloIn} kcal · P {protein}g · C {carbs}g · F {fats}g · Xơ {fiber}g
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
                    <span className="text-xs font-semibold text-amber-600 dark:text-[#FACC15] tabular-nums">{meal.calories} kcal</span>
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
                    <SaveToLibraryButton meal={meal} language={language} />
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
