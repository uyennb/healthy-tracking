import React, { useState } from 'react';
import { SaveToLibraryButton } from '../forms/SaveToLibraryButton';
import {
  Flame,
  Zap,
  Dumbbell,
  Scale,
  ChevronLeft,
  ChevronRight,
  Calendar,
  Utensils,
  Watch,
  RefreshCw,
  Edit2,
  X,
} from 'lucide-react';
import { addDays, format, parseISO } from 'date-fns';
import { DailyLog, Language } from '../../types/health';
import { formatWorkoutDurationHMS } from '../../utils/dateUtils';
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
  const netBalance = caloIn - caloOut;
  const isDeficit = netBalance <= 0;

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

  return (
    <div className="bg-white rounded-3xl p-4 shadow-sm border border-emerald-100 mb-4 space-y-3">
      {/* Top Row: Today Header + Date Stepper + Optional WHOOP Refresh */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-emerald-500 to-teal-500 text-white flex items-center justify-center shadow-sm flex-shrink-0">
            <Calendar className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h2 className="text-xs font-black text-slate-800 uppercase tracking-wider truncate">
                {isToday ? (isVI ? 'Theo Dõi Hôm Nay' : "Today's Summary") : (isVI ? 'Theo Dõi Trong Ngày' : 'Daily Summary')}
              </h2>
              {isToday && (
                <span className="text-[10px] font-extrabold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded-md border border-emerald-200">
                  Live
                </span>
              )}
            </div>
            <p className="text-[11px] font-semibold text-slate-400">{formattedDate}</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-shrink-0">
          {whoopConnected && onRefreshWhoop && (
            <button
              type="button"
              disabled={isSyncingWhoop}
              onClick={onRefreshWhoop}
              className="p-1.5 rounded-xl bg-slate-900 text-emerald-400 hover:bg-slate-800 transition disabled:opacity-50"
              title={isVI ? 'Đồng bộ WHOOP mới nhất' : 'Sync latest WHOOP'}
            >
              {isSyncingWhoop ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Watch className="w-3.5 h-3.5" />
              )}
            </button>
          )}

          {dayLog && onEditLog && (
            <button
              type="button"
              onClick={() => onEditLog(dayLog)}
              className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition"
              title={t.editTooltip}
            >
              <Edit2 className="w-3.5 h-3.5" />
            </button>
          )}

          <div className="flex items-center bg-slate-100 rounded-xl p-0.5">
            <button
              type="button"
              onClick={() => shiftDay(-1)}
              className="p-1 rounded-lg text-slate-600 hover:bg-white transition"
              title={isVI ? 'Ngày trước' : 'Previous day'}
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            {!isToday && (
              <button
                type="button"
                onClick={() => setSelectedDate(todayStr)}
                className="px-1.5 text-[10px] font-extrabold text-emerald-700 hover:underline"
              >
                {isVI ? 'Hôm nay' : 'Today'}
              </button>
            )}
            <button
              type="button"
              disabled={selectedDate >= todayStr}
              onClick={() => shiftDay(1)}
              className="p-1 rounded-lg text-slate-600 hover:bg-white transition disabled:opacity-30"
              title={isVI ? 'Ngày sau' : 'Next day'}
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Daily Metrics Grid */}
      <div className="grid grid-cols-2 gap-2.5">
        {/* Calo In */}
        <div className="bg-indigo-50/70 border border-indigo-100 rounded-2xl p-3">
          <div className="flex items-center justify-between gap-1 mb-1">
            <span className="text-[11px] font-bold text-indigo-800 flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-indigo-600" />
              {isVI ? 'Đã nạp (Calo-In)' : 'Calorie Intake'}
            </span>
            {meals.length > 0 && (
              <button
                type="button"
                onClick={() => setShowMealsModal(true)}
                className="text-[10px] font-extrabold text-emerald-700 bg-white px-1.5 py-0.5 rounded-md border border-emerald-200 flex items-center gap-0.5 hover:bg-emerald-50"
              >
                <Utensils className="w-2.5 h-2.5" />
                <span>{meals.length}</span>
              </button>
            )}
          </div>
          <div className="text-lg font-black text-indigo-700 leading-tight">
            {caloIn.toLocaleString(numLoc)} <span className="text-xs font-semibold text-indigo-500">kcal</span>
          </div>
        </div>

        {/* TDEE Out */}
        <div className="bg-rose-50/70 border border-rose-100 rounded-2xl p-3">
          <div className="text-[11px] font-bold text-rose-800 flex items-center gap-1 mb-1">
            <Flame className="w-3.5 h-3.5 text-rose-600" />
            <span>{isVI ? 'Tiêu thụ (TDEE)' : 'TDEE Out'}</span>
          </div>
          <div className="text-lg font-black text-rose-700 leading-tight">
            {caloOut.toLocaleString(numLoc)} <span className="text-xs font-semibold text-rose-500">kcal</span>
          </div>
        </div>

        {/* Auto-calculated Net Balance */}
        <div
          className={`rounded-2xl p-3 border ${
            !hasAnyData || caloIn <= 0 || caloOut <= 0
              ? 'bg-slate-50 border-slate-200'
              : isDeficit
              ? 'bg-emerald-50/80 border-emerald-200'
              : 'bg-amber-50/80 border-amber-200'
          }`}
        >
          <div className="flex items-center justify-between gap-1 mb-1">
            <span className="text-[11px] font-bold text-slate-700 flex items-center gap-1">
              <Scale className="w-3.5 h-3.5 text-emerald-600" />
              {isVI ? 'Cân bằng Calo' : 'Net Balance'}
            </span>
            {hasAnyData && caloIn > 0 && caloOut > 0 ? (
              <span
                className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded-md ${
                  isDeficit ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
                }`}
              >
                {isDeficit ? t.deficitLabel : t.surplusLabel}
              </span>
            ) : (caloIn > 0 || caloOut > 0) ? (
              <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-md bg-slate-200/70 text-slate-600">
                {caloIn <= 0
                  ? (isVI ? 'Chưa có Calo-In' : 'No Calo-In')
                  : (isVI ? 'Chờ TDEE WHOOP' : 'Needs TDEE')}
              </span>
            ) : null}
          </div>
          <div
            className={`text-base font-black leading-tight ${
              !hasAnyData || caloIn <= 0 || caloOut <= 0
                ? 'text-slate-500'
                : isDeficit
                ? 'text-emerald-700'
                : 'text-amber-700'
            }`}
          >
            {!hasAnyData || caloIn <= 0 || caloOut <= 0
              ? '-- kcal'
              : isDeficit
              ? `-${Math.abs(netBalance).toLocaleString(numLoc)} kcal`
              : `+${netBalance.toLocaleString(numLoc)} kcal`}
          </div>
        </div>

        {/* Daily Workout */}
        <div className="bg-purple-50/70 border border-purple-100 rounded-2xl p-3">
          <div className="text-[11px] font-bold text-purple-800 flex items-center gap-1 mb-1">
            <Dumbbell className="w-3.5 h-3.5 text-purple-600" />
            <span>{isVI ? 'Tập luyện' : 'Workout'}</span>
          </div>
          <div className="text-base font-black text-purple-700 leading-tight font-mono">
            {formatWorkoutDurationHMS(workoutDuration)}
          </div>
          <div className="text-[10px] font-semibold text-purple-600 mt-0.5">
            {isVI ? `Đốt ~${workoutCalo.toLocaleString(numLoc)} kcal` : `Burned ~${workoutCalo.toLocaleString(numLoc)} kcal`}
          </div>
        </div>
      </div>

      {/* Daily Macros Breakdown */}
      <div className="grid grid-cols-4 gap-2 text-center">
        <div className="bg-blue-50/70 p-2 rounded-xl border border-blue-100">
          <span className="block text-[10px] font-bold text-blue-700">Protein</span>
          <span className="text-sm font-extrabold text-blue-600">{protein}g</span>
        </div>
        <div className="bg-amber-50/70 p-2 rounded-xl border border-amber-100">
          <span className="block text-[10px] font-bold text-amber-700">Carbs</span>
          <span className="text-sm font-extrabold text-amber-600">{carbs}g</span>
        </div>
        <div className="bg-pink-50/70 p-2 rounded-xl border border-pink-100">
          <span className="block text-[10px] font-bold text-pink-700">Fats</span>
          <span className="text-sm font-extrabold text-pink-600">{fats}g</span>
        </div>
        <div className="bg-emerald-50/70 p-2 rounded-xl border border-emerald-100">
          <span className="block text-[10px] font-bold text-emerald-700">Fiber</span>
          <span className="text-sm font-extrabold text-emerald-600">{fiber}g</span>
        </div>
      </div>

      {!hasAnyData && (
        <p className="text-[11px] text-center text-slate-400 font-medium">
          {isVI ? 'Chưa có dữ liệu ngày này — bấm (+) bên dưới để nhập bữa ăn.' : 'No data yet — tap (+) below to log a meal.'}
        </p>
      )}

      {/* Hidden Meal Details Modal (only shown when user clicks the meal count badge) */}
      {showMealsModal && meals.length > 0 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-md w-full p-4 shadow-2xl border border-slate-100 max-h-[85vh] overflow-y-auto space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div>
                <h4 className="font-extrabold text-slate-800 text-sm flex items-center gap-1.5">
                  <Utensils className="w-4 h-4 text-emerald-600" />
                  <span>{isVI ? `Bữa ăn ngày ${formattedDate}` : `Meals (${formattedDate})`}</span>
                </h4>
                <p className="text-[11px] text-slate-500">
                  {isVI ? 'Tổng:' : 'Total:'} {caloIn} kcal · P {protein}g · C {carbs}g · F {fats}g · Xơ {fiber}g
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowMealsModal(false)}
                className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              {meals.map(meal => (
                <div key={meal.id} className="bg-slate-50 border border-slate-200/80 rounded-2xl p-3 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-xs text-slate-800">{meal.name}</span>
                    <span className="text-xs font-extrabold text-indigo-600">{meal.calories} kcal</span>
                  </div>
                  {meal.amountLabel && <p className="text-[10px] text-slate-400">{meal.amountLabel}</p>}
                  <p className="text-[11px] text-slate-600 font-medium">
                    P {meal.protein}g · C {meal.carbs}g · F {meal.fats}g · Xơ {meal.fiber}g
                  </p>
                  {meal.ingredients && meal.ingredients.length > 0 && (
                    <div className="pt-1 mt-1 border-t border-slate-200/60 space-y-0.5">
                      {meal.ingredients.map((ing, idx) => (
                        <p key={`${ing.name}-${idx}`} className="text-[10px] text-slate-500 flex justify-between">
                          <span>• {ing.name} ({ing.grams}g)</span>
                          <span>{ing.calories} kcal</span>
                        </p>
                      ))}
                    </div>
                  )}
                  <div className="pt-1 border-t border-slate-200/60">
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
