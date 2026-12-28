import { 
  format, 
  parseISO, 
  isWithinInterval, 
  startOfWeek, 
  endOfWeek, 
  startOfMonth, 
  endOfMonth, 
  startOfQuarter, 
  endOfQuarter, 
  startOfYear, 
  endOfYear,
  subDays,
  startOfDay,
  endOfDay,
} from 'date-fns';
import { vi, enUS } from 'date-fns/locale';
import { DailyLog, PeriodType, CustomDateRange, AggregatedData, Language } from '../types/health';

/**
 * Filter logs based on period selection (Always sorted newest dates first!)
 */
export function filterLogsByPeriod(
  logs: DailyLog[],
  period: PeriodType,
  customRange?: CustomDateRange,
  refDate: Date = new Date()
): DailyLog[] {
  const safeLogs = (Array.isArray(logs) ? logs : []).filter(l => l && typeof l === 'object' && l.date && typeof l.date === 'string');

  if (period === 'all') {
    return [...safeLogs].sort((a, b) => String(b.date).localeCompare(String(a.date)));
  }

  if (period === 'custom' && customRange?.startDate && customRange?.endDate) {
    let start: Date;
    let end: Date;
    try {
      start = startOfDay(parseISO(customRange.startDate));
      end = endOfDay(parseISO(customRange.endDate));
    } catch {
      return [...safeLogs].sort((a, b) => String(b.date).localeCompare(String(a.date)));
    }
    return safeLogs.filter(log => {
      try {
        const d = parseISO(log.date);
        return !isNaN(d.getTime()) && isWithinInterval(d, { start, end });
      } catch {
        return false;
      }
    }).sort((a, b) => String(b.date).localeCompare(String(a.date)));
  }

  let start: Date;
  let end: Date = endOfDay(refDate);

  switch (period) {
    case 'week':
      start = startOfDay(startOfWeek(refDate, { weekStartsOn: 1 }));
      end = endOfDay(endOfWeek(refDate, { weekStartsOn: 1 }));
      break;
    case 'month':
      start = startOfDay(startOfMonth(refDate));
      end = endOfDay(endOfMonth(refDate));
      break;
    case 'quarter':
      start = startOfDay(startOfQuarter(refDate));
      end = endOfDay(endOfQuarter(refDate));
      break;
    case 'year':
      start = startOfDay(startOfYear(refDate));
      end = endOfDay(endOfYear(refDate));
      break;
    default:
      start = startOfDay(subDays(refDate, 30));
      break;
  }

  return safeLogs.filter(log => {
    try {
      const d = parseISO(log.date);
      return !isNaN(d.getTime()) && isWithinInterval(d, { start, end });
    } catch {
      return false;
    }
  }).sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

/**
 * Prepare data for display in charts (Always sorted chronologically ASCENDING: Oldest -> Newest left-to-right)
 */
export function processChartData(logs: DailyLog[]): AggregatedData[] {
  const safeLogs = (Array.isArray(logs) ? logs : []).filter(l => l && typeof l === 'object' && l.date && typeof l.date === 'string');

  // ALWAYS sort chronologically ASCENDING (oldest -> newest) for Left-to-Right Chart timeline!
  const sorted = [...safeLogs].sort((a, b) => String(a.date).localeCompare(String(b.date)));

  return sorted.map(log => {
    let label = log.date;
    try {
      const dateObj = parseISO(log.date);
      if (!isNaN(dateObj.getTime())) {
        label = format(dateObj, 'dd/MM');
      }
    } catch {}

    const caloIn = Number(log.caloIn) || 0;
    const caloOut = Number(log.caloOut) || 0;
    const protein = Number(log.protein) || 0;
    const carbs = Number(log.carbs) || 0;
    const fats = Number(log.fats) || 0;
    const fiber = Number(log.fiber) || 0;
    const workoutDuration = Number(log.workoutDuration) || 0;
    const workoutCalo = Number(log.workoutCalo) || 0;

    const hasCaloIn = hasRecordedNutrition(log);
    const hasCaloOut = hasRecordedTdee(log);
    const hasWorkout = hasRecordedWorkout(log);

    return {
      label,
      dateStr: log.date,
      caloIn,
      caloOut,
      deficit: caloIn - caloOut,
      protein,
      carbs,
      fats,
      fiber,
      workoutDuration,
      workoutCalo,
      count: 1,
      hasCaloIn,
      hasCaloOut,
      hasWorkout,
      caloInPlot: hasCaloIn ? caloIn : null,
      caloOutPlot: hasCaloOut ? caloOut : null,
      proteinPlot: hasCaloIn ? protein : null,
      carbsPlot: hasCaloIn ? carbs : null,
      fatsPlot: hasCaloIn ? fats : null,
      fiberPlot: hasCaloIn ? fiber : null,
      workoutDurationPlot: hasWorkout ? workoutDuration : null,
      workoutCaloPlot: hasWorkout ? workoutCalo : null,
    };
  });
}

/**
 * Check whether nutrition intake was actually recorded for a log
 * (distinguishes unrecorded day from genuine 0 intake).
 */
export function hasRecordedNutrition(
  log?: Pick<DailyLog, 'caloIn' | 'protein' | 'carbs' | 'fats' | 'fiber' | 'meals'> | null
): boolean {
  if (!log) return false;
  return (
    (Number(log.caloIn) || 0) > 0 ||
    (Number(log.protein) || 0) > 0 ||
    (Number(log.carbs) || 0) > 0 ||
    (Number(log.fats) || 0) > 0 ||
    (Number(log.fiber) || 0) > 0 ||
    (Array.isArray(log.meals) && log.meals.length > 0)
  );
}

/**
 * Check whether TDEE expenditure (caloOut > 0) was recorded for a log.
 */
export function hasRecordedTdee(
  log?: Pick<DailyLog, 'caloOut'> | null
): boolean {
  if (!log) return false;
  return (Number(log.caloOut) || 0) > 0;
}

/**
 * Check whether workout activity was recorded for a log.
 */
export function hasRecordedWorkout(
  log?: Pick<DailyLog, 'workoutDuration' | 'workoutCalo' | 'workouts'> | null
): boolean {
  if (!log) return false;
  return (
    (Number(log.workoutDuration) || 0) > 0 ||
    (Number(log.workoutCalo) || 0) > 0 ||
    (Array.isArray(log.workouts) && log.workouts.length > 0)
  );
}

/**
 * A day can only be included in calorie balance / deficit statistics when BOTH
 * nutrition intake (caloIn > 0) and TDEE expenditure (caloOut > 0) are recorded.
 */
export function hasCompleteEnergyBalanceData(
  log?: Pick<DailyLog, 'caloIn' | 'caloOut'> | null
): boolean {
  if (!log) return false;
  return (Number(log.caloIn) || 0) > 0 && (Number(log.caloOut) || 0) > 0;
}

/**
 * Calculate totals and averages strictly over valid recorded days per metric
 * (prevents unrecorded/incomplete days from diluting TDEE, Calo-In, macros, or workout averages as 0).
 */
export function calculateSummary(logs: DailyLog[]) {
  if (logs.length === 0) {
    return {
      totalDays: 0,
      validBalanceDays: 0,
      validCaloInDays: 0,
      validCaloOutDays: 0,
      validWorkoutDays: 0,
      totalDeficit: 0,
      avgCaloIn: 0,
      avgCaloOut: 0,
      avgDeficit: 0,
      avgProtein: 0,
      avgCarbs: 0,
      avgFats: 0,
      avgFiber: 0,
      totalWorkoutDuration: 0,
      avgWorkoutDuration: 0,
      totalWorkoutCalo: 0,
      avgWorkoutCalo: 0,
    };
  }

  const count = logs.length;
  const nutritionLogs = logs.filter(hasRecordedNutrition);
  const tdeeLogs = logs.filter(hasRecordedTdee);
  const workoutLogs = logs.filter(hasRecordedWorkout);
  const validBalanceLogs = logs.filter(hasCompleteEnergyBalanceData);

  const validCaloInDays = nutritionLogs.length;
  const validCaloOutDays = tdeeLogs.length;
  const validWorkoutDays = workoutLogs.length;
  const validBalanceDays = validBalanceLogs.length;

  const totalDeficit = validBalanceLogs.reduce(
    (acc, curr) => acc + ((Number(curr.caloIn) || 0) - (Number(curr.caloOut) || 0)),
    0
  );

  const nutritionSum = nutritionLogs.reduce(
    (acc, curr) => ({
      caloIn: acc.caloIn + (Number(curr.caloIn) || 0),
      protein: acc.protein + (Number(curr.protein) || 0),
      carbs: acc.carbs + (Number(curr.carbs) || 0),
      fats: acc.fats + (Number(curr.fats) || 0),
      fiber: acc.fiber + (Number(curr.fiber) || 0),
    }),
    { caloIn: 0, protein: 0, carbs: 0, fats: 0, fiber: 0 }
  );

  const sumCaloOut = tdeeLogs.reduce((acc, curr) => acc + (Number(curr.caloOut) || 0), 0);
  const workoutSum = workoutLogs.reduce(
    (acc, curr) => ({
      workoutDuration: acc.workoutDuration + (Number(curr.workoutDuration) || 0),
      workoutCalo: acc.workoutCalo + (Number(curr.workoutCalo) || 0),
    }),
    { workoutDuration: 0, workoutCalo: 0 }
  );

  const round1 = (val: number) => Math.round(val * 10) / 10;

  return {
    totalDays: count,
    validBalanceDays,
    validCaloInDays,
    validCaloOutDays,
    validWorkoutDays,
    totalDeficit: Math.round(totalDeficit),
    avgCaloIn: validCaloInDays > 0 ? Math.round(nutritionSum.caloIn / validCaloInDays) : 0,
    avgCaloOut: validCaloOutDays > 0 ? Math.round(sumCaloOut / validCaloOutDays) : 0,
    avgDeficit: validBalanceDays > 0 ? Math.round(totalDeficit / validBalanceDays) : 0,
    avgProtein: validCaloInDays > 0 ? round1(nutritionSum.protein / validCaloInDays) : 0,
    avgCarbs: validCaloInDays > 0 ? round1(nutritionSum.carbs / validCaloInDays) : 0,
    avgFats: validCaloInDays > 0 ? round1(nutritionSum.fats / validCaloInDays) : 0,
    avgFiber: validCaloInDays > 0 ? round1(nutritionSum.fiber / validCaloInDays) : 0,
    totalWorkoutDuration: workoutSum.workoutDuration,
    avgWorkoutDuration: validWorkoutDays > 0 ? Math.round(workoutSum.workoutDuration / validWorkoutDays) : 0,
    totalWorkoutCalo: workoutSum.workoutCalo,
    avgWorkoutCalo: validWorkoutDays > 0 ? Math.round(workoutSum.workoutCalo / validWorkoutDays) : 0,
  };
}

export function formatDateLang(dateStr: string, lang: Language = 'vi'): string {
  try {
    const loc = lang === 'en' ? enUS : vi;
    return format(parseISO(dateStr), 'dd/MM/yyyy (EEE)', { locale: loc });
  } catch {
    return dateStr;
  }
}

/**
 * Format workout duration seconds/minutes to HH:MM:SS or MM:SS format
 * Example: 6332 -> "1:45:32", 2730 -> "45:30"
 */
export function formatWorkoutDurationHMS(val: number): string {
  if (!val || val <= 0) return '0:00';

  let totalSeconds = val;
  // Backward compatibility: if val is <= 300 and integer, it was saved as minutes in older logs
  if (val <= 300 && Number.isInteger(val)) {
    totalSeconds = val * 60;
  }

  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = Math.floor(totalSeconds % 60);

  const pad = (n: number) => String(n).padStart(2, '0');

  if (hours > 0) {
    return `${hours}:${pad(minutes)}:${pad(seconds)}`;
  }
  return `${minutes}:${pad(seconds)}`;
}

/**
 * Convert hours, minutes, seconds into total seconds
 */
export function toTotalSeconds(h = 0, m = 0, s = 0): number {
  const safeH = Math.max(0, Number(h) || 0);
  const safeM = Math.max(0, Number(m) || 0);
  const safeS = Math.max(0, Number(s) || 0);
  return (safeH * 3600) + (safeM * 60) + safeS;
}

/**
 * Break total seconds into { hours, minutes, seconds }
 */
export function breakSeconds(val: number): { hours: number; minutes: number; seconds: number } {
  if (!val || val <= 0) return { hours: 0, minutes: 0, seconds: 0 };
  let totalSeconds = val;
  if (val <= 300 && Number.isInteger(val)) {
    totalSeconds = val * 60;
  }
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = Math.floor(totalSeconds % 60);
  return { hours, minutes, seconds };
}
