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
  addDays,
  addWeeks,
  addMonths,
  addYears,
  startOfDay,
  endOfDay,
} from 'date-fns';
import { vi, enUS } from 'date-fns/locale';
import { DailyLog, PeriodType, ChartsPeriodMode, ChartGranularity, CustomDateRange, AggregatedData, Language, UserGoals, GoalHistoryRecord } from '../types/health';
import { isGenuineDemoSampleLog } from './syncEngine';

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

export interface CalendarPeriodBounds {
  mode: ChartsPeriodMode;
  offset: number;
  startDate: string; // 'YYYY-MM-DD' inclusive
  endDateExclusive: string; // 'YYYY-MM-DD' exclusive
  endDateInclusive: string; // 'YYYY-MM-DD' inclusive
  year: number;
  monthKey: string; // 'YYYY-MM'
  labelVi: string;
  labelEn: string;
}

/**
 * Computes exact local calendar bounds `[startDate, endDateExclusive)` for Charts
 * week (Mon-Sun), month, and year modes with prev/next offset stepping.
 */
export function getCalendarPeriodBounds(
  mode: ChartsPeriodMode,
  offset = 0,
  refDate: Date = new Date()
): CalendarPeriodBounds {
  if (mode === 'week') {
    const shifted = addWeeks(refDate, offset);
    const startDt = startOfWeek(shifted, { weekStartsOn: 1 });
    const endIncDt = addDays(startDt, 6);
    const endExcDt = addDays(startDt, 7);
    const startDate = format(startDt, 'yyyy-MM-dd');
    const endDateInclusive = format(endIncDt, 'yyyy-MM-dd');
    const endDateExclusive = format(endExcDt, 'yyyy-MM-dd');
    const sameYear = startDt.getFullYear() === endIncDt.getFullYear();
    const labelVi = sameYear
      ? `Tuần ${format(startDt, 'dd/MM')} – ${format(endIncDt, 'dd/MM/yyyy')}`
      : `Tuần ${format(startDt, 'dd/MM/yyyy')} – ${format(endIncDt, 'dd/MM/yyyy')}`;
    const labelEn = sameYear
      ? `${format(startDt, 'dd MMM')} – ${format(endIncDt, 'dd MMM yyyy')}`
      : `${format(startDt, 'dd MMM yyyy')} – ${format(endIncDt, 'dd MMM yyyy')}`;
    return {
      mode,
      offset,
      startDate,
      endDateExclusive,
      endDateInclusive,
      year: endIncDt.getFullYear(),
      monthKey: format(endIncDt, 'yyyy-MM'),
      labelVi,
      labelEn,
    };
  }

  if (mode === 'month') {
    const shifted = addMonths(refDate, offset);
    const startDt = startOfMonth(shifted);
    const endIncDt = endOfMonth(shifted);
    const endExcDt = startOfMonth(addMonths(startDt, 1));
    const startDate = format(startDt, 'yyyy-MM-dd');
    const endDateInclusive = format(endIncDt, 'yyyy-MM-dd');
    const endDateExclusive = format(endExcDt, 'yyyy-MM-dd');
    return {
      mode,
      offset,
      startDate,
      endDateExclusive,
      endDateInclusive,
      year: startDt.getFullYear(),
      monthKey: format(startDt, 'yyyy-MM'),
      labelVi: `Tháng ${format(startDt, 'MM/yyyy')}`,
      labelEn: format(startDt, 'MMMM yyyy'),
    };
  }

  const shifted = addYears(refDate, offset);
  const startDt = startOfYear(shifted);
  const endIncDt = endOfYear(shifted);
  const endExcDt = startOfYear(addYears(startDt, 1));
  return {
    mode: 'year',
    offset,
    startDate: format(startDt, 'yyyy-MM-dd'),
    endDateExclusive: format(endExcDt, 'yyyy-MM-dd'),
    endDateInclusive: format(endIncDt, 'yyyy-MM-dd'),
    year: startDt.getFullYear(),
    monthKey: format(startDt, 'yyyy-MM'),
    labelVi: `Năm ${format(startDt, 'yyyy')}`,
    labelEn: format(startDt, 'yyyy'),
  };
}

/**
 * Filters logs strictly within `[startDate, endDateExclusive)` (newest first, matching filterLogsByPeriod).
 */
export function filterLogsByDateRange(
  logs: DailyLog[],
  startDate: string,
  endDateExclusive: string
): DailyLog[] {
  const safeLogs = (Array.isArray(logs) ? logs : []).filter(
    l => l && typeof l === 'object' && l.date && typeof l.date === 'string' && !l.deletedAt
  );
  return safeLogs
    .filter(l => l.date >= startDate && l.date < endDateExclusive)
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

function normalizeWorkoutSecVal(val: number): number {
  const n = Number(val) || 0;
  if (n <= 0) return 0;
  if (n <= 300 && Number.isInteger(n)) return n * 60;
  return n;
}

function resolveGoalsForChartDate(
  dateStr: string,
  fallbackGoals?: UserGoals,
  goalHistory?: GoalHistoryRecord[]
): UserGoals | undefined {
  if (!goalHistory || goalHistory.length === 0) return fallbackGoals;
  const asc = [...goalHistory].sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom));
  let matched: GoalHistoryRecord | null = null;
  for (const item of asc) {
    if (item.effectiveFrom <= dateStr) matched = item;
  }
  return matched ? matched.goals : asc[0].goals;
}

function computeRollingAverage(
  series: (number | null | undefined)[],
  windowSize = 7,
  roundDecimals = 0
): (number | null)[] {
  return series.map((_, idx) => {
    const start = Math.max(0, idx - windowSize + 1);
    const slice = series.slice(start, idx + 1).filter((v): v is number => v !== null && v !== undefined && Number.isFinite(v));
    if (slice.length === 0) return null;
    const avg = slice.reduce((a, b) => a + b, 0) / slice.length;
    if (roundDecimals <= 0) return Math.round(avg);
    const factor = Math.pow(10, roundDecimals);
    return Math.round(avg * factor) / factor;
  });
}

/**
 * Prepare data for display in charts (Always sorted chronologically ASCENDING: Oldest -> Newest left-to-right).
 * Supports daily, weekly, and monthly granularity, 7-point rolling averages, energy balance delta, and % of target macros.
 */
export function processChartData(
  logs: DailyLog[],
  granularity: ChartGranularity = 'day',
  goals?: UserGoals,
  goalHistory?: GoalHistoryRecord[]
): AggregatedData[] {
  const safeLogs = (Array.isArray(logs) ? logs : []).filter(l => l && typeof l === 'object' && l.date && typeof l.date === 'string');

  // ALWAYS sort chronologically ASCENDING (oldest -> newest) for Left-to-Right Chart timeline!
  const sorted = [...safeLogs].sort((a, b) => String(a.date).localeCompare(String(b.date)));

  const round1 = (v: number) => Math.round(v * 10) / 10;

  let baseRows: AggregatedData[];

  if (granularity === 'day') {
    baseRows = sorted.map(log => {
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
      const hasBalance = hasCaloIn && hasCaloOut;

      const activeGoals = resolveGoalsForChartDate(log.date, goals, goalHistory);
      const woMin = Math.round(normalizeWorkoutSecVal(workoutDuration) / 60);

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
        workoutMinutesPlot: hasWorkout ? woMin : null,
        energyBalancePlot: hasBalance ? Math.round(caloIn - caloOut) : null,
        proteinPctPlot: hasCaloIn && activeGoals?.targetProtein ? Math.round((protein / activeGoals.targetProtein) * 100) : null,
        carbsPctPlot: hasCaloIn && activeGoals?.targetCarbs ? Math.round((carbs / activeGoals.targetCarbs) * 100) : null,
        fatsPctPlot: hasCaloIn && activeGoals?.targetFats ? Math.round((fats / activeGoals.targetFats) * 100) : null,
        fiberPctPlot: hasCaloIn && activeGoals?.targetFiber ? Math.round((fiber / activeGoals.targetFiber) * 100) : null,
      };
    });
  } else {
    // Weekly or Monthly aggregation (averages strictly over valid days per metric)
    const buckets = new Map<string, { label: string; dateStr: string; items: DailyLog[] }>();

    for (const log of sorted) {
      let bucketKey = log.date;
      let bucketLabel = log.date;
      let bucketDateStr = log.date;
      try {
        const dObj = parseISO(log.date);
        if (!isNaN(dObj.getTime())) {
          if (granularity === 'week') {
            const ws = startOfWeek(dObj, { weekStartsOn: 1 });
            bucketKey = format(ws, 'yyyy-MM-dd');
            bucketLabel = `${format(ws, 'dd/MM')}`;
            bucketDateStr = bucketKey;
          } else if (granularity === 'year') {
            bucketKey = format(dObj, 'yyyy');
            bucketLabel = bucketKey;
            bucketDateStr = `${bucketKey}-01-01`;
          } else {
            bucketKey = format(dObj, 'yyyy-MM');
            bucketLabel = format(dObj, 'MM/yyyy');
            bucketDateStr = `${bucketKey}-01`;
          }
        }
      } catch {}

      const existing = buckets.get(bucketKey);
      if (existing) {
        existing.items.push(log);
      } else {
        buckets.set(bucketKey, { label: bucketLabel, dateStr: bucketDateStr, items: [log] });
      }
    }

    baseRows = Array.from(buckets.values()).map(bucket => {
      const s = calculateSummary(bucket.items);
      const hasCaloIn = s.validCaloInDays > 0;
      const hasCaloOut = s.validCaloOutDays > 0;
      const hasWorkout = s.validWorkoutDays > 0;
      const hasBalance = s.validBalanceDays > 0;

      const activeGoals = resolveGoalsForChartDate(bucket.dateStr, goals, goalHistory);
      const woMin = Math.round(normalizeWorkoutSecVal(s.avgWorkoutDuration) / 60);

      return {
        label: bucket.label,
        dateStr: bucket.dateStr,
        caloIn: s.avgCaloIn,
        caloOut: s.avgCaloOut,
        deficit: s.avgDeficit,
        protein: s.avgProtein,
        carbs: s.avgCarbs,
        fats: s.avgFats,
        fiber: s.avgFiber,
        workoutDuration: s.avgWorkoutDuration,
        workoutCalo: s.avgWorkoutCalo,
        count: bucket.items.length,
        hasCaloIn,
        hasCaloOut,
        hasWorkout,
        caloInPlot: hasCaloIn ? s.avgCaloIn : null,
        caloOutPlot: hasCaloOut ? s.avgCaloOut : null,
        proteinPlot: hasCaloIn ? s.avgProtein : null,
        carbsPlot: hasCaloIn ? s.avgCarbs : null,
        fatsPlot: hasCaloIn ? s.avgFats : null,
        fiberPlot: hasCaloIn ? s.avgFiber : null,
        workoutDurationPlot: hasWorkout ? s.avgWorkoutDuration : null,
        workoutCaloPlot: hasWorkout ? s.avgWorkoutCalo : null,
        workoutMinutesPlot: hasWorkout ? woMin : null,
        energyBalancePlot: hasBalance ? Math.round(s.avgDeficit) : null,
        proteinPctPlot: hasCaloIn && activeGoals?.targetProtein ? round1((s.avgProtein / activeGoals.targetProtein) * 100) : null,
        carbsPctPlot: hasCaloIn && activeGoals?.targetCarbs ? round1((s.avgCarbs / activeGoals.targetCarbs) * 100) : null,
        fatsPctPlot: hasCaloIn && activeGoals?.targetFats ? round1((s.avgFats / activeGoals.targetFats) * 100) : null,
        fiberPctPlot: hasCaloIn && activeGoals?.targetFiber ? round1((s.avgFiber / activeGoals.targetFiber) * 100) : null,
      };
    });
  }

  const maWindow = granularity === 'day' ? 7 : 3;
  const caloInMa = computeRollingAverage(baseRows.map(r => r.caloInPlot), maWindow, 0);
  const caloOutMa = computeRollingAverage(baseRows.map(r => r.caloOutPlot), maWindow, 0);
  const deficitMa = computeRollingAverage(baseRows.map(r => r.energyBalancePlot), maWindow, 0);
  const proteinMa = computeRollingAverage(baseRows.map(r => r.proteinPlot), maWindow, 1);
  const workoutMinMa = computeRollingAverage(baseRows.map(r => r.workoutMinutesPlot), maWindow, 0);
  const workoutCaloMa = computeRollingAverage(baseRows.map(r => r.workoutCaloPlot), maWindow, 0);

  return baseRows.map((row, idx) => ({
    ...row,
    caloInMa7: caloInMa[idx],
    caloOutMa7: caloOutMa[idx],
    deficitMa7: deficitMa[idx],
    proteinMa7: proteinMa[idx],
    workoutMinutesMa7: workoutMinMa[idx],
    workoutCaloMa7: workoutCaloMa[idx],
  }));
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

export function getLocalTodayDateStr(refDate: Date = new Date()): string {
  const y = refDate.getFullYear();
  const m = String(refDate.getMonth() + 1).padStart(2, '0');
  const d = String(refDate.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Checks whether all nutrition fields on a DailyLog are finite, valid, and complete
 * (does not treat missing/NaN values or incomplete meals as zero).
 */
export function hasCompleteNutritionMetrics(
  log?: Pick<DailyLog, 'caloIn' | 'protein' | 'carbs' | 'fats' | 'fiber' | 'meals'> | null
): boolean {
  if (!log || !hasRecordedNutrition(log)) return false;
  const nums = [log.caloIn, log.protein, log.carbs, log.fats, log.fiber];
  if (nums.some(v => typeof v !== 'number' || !Number.isFinite(v) || v < 0)) {
    return false;
  }
  if (Array.isArray(log.meals)) {
    for (const m of log.meals) {
      if (!m || m.hasMissingNutrition) return false;
      const mNums = [m.calories, m.protein, m.carbs, m.fats, m.fiber];
      if (mNums.some(v => typeof v !== 'number' || !Number.isFinite(v) || v < 0)) {
        return false;
      }
    }
  }
  return true;
}

/**
 * Checks whether the log has a real full-day TDEE (not daytime estimated TDEE or workout-only).
 */
export function hasFullDayTdee(
  log?: Pick<DailyLog, 'caloOut' | 'tdeeSource' | 'whoopSyncedAt'> | null
): boolean {
  if (!log) return false;
  const tdee = Number(log.caloOut);
  if (!Number.isFinite(tdee) || tdee <= 0) return false;
  if (log.tdeeSource === 'estimated') return false;
  return true;
}

export type DayDataStatusCode =
  | 'complete'
  | 'missing_nutrition'
  | 'missing_tdee'
  | 'missing_both'
  | 'in_progress'
  | 'demo_sample';

export interface DayDataStatusResult {
  code: DayDataStatusCode;
  isClosedDay: boolean;
  hasValidNutrition: boolean;
  hasValidFullDayTdee: boolean;
  missingItemsVi: string[];
  missingItemsEn: string[];
  labelVi: string;
  labelEn: string;
}

export function evaluateDayDataStatus(
  log: DailyLog | null | undefined,
  todayLocalStr: string = getLocalTodayDateStr()
): DayDataStatusResult {
  const isClosedDay = Boolean(log?.date && log.date < todayLocalStr);
  const hasValidNutrition = hasCompleteNutritionMetrics(log);
  const hasValidFullDayTdee = hasFullDayTdee(log);

  if (log && isGenuineDemoSampleLog(log)) {
    return {
      code: 'demo_sample',
      isClosedDay,
      hasValidNutrition,
      hasValidFullDayTdee,
      missingItemsVi: ['Dữ liệu mẫu không tính vào thành tích thật'],
      missingItemsEn: ['Sample demo record excluded from achievements'],
      labelVi: 'Dữ liệu mẫu',
      labelEn: 'Demo sample',
    };
  }

  const missingItemsVi: string[] = [];
  const missingItemsEn: string[] = [];
  if (!hasValidNutrition) {
    missingItemsVi.push('Dinh dưỡng (calo & 4 nhóm chất)');
    missingItemsEn.push('Nutrition (calories & 4 macros)');
  }
  if (!hasValidFullDayTdee) {
    missingItemsVi.push('TDEE cả ngày');
    missingItemsEn.push('Full-day TDEE');
  }

  if (!isClosedDay) {
    return {
      code: 'in_progress',
      isClosedDay: false,
      hasValidNutrition,
      hasValidFullDayTdee,
      missingItemsVi,
      missingItemsEn,
      labelVi: 'Đang ghi nhận',
      labelEn: 'In progress',
    };
  }

  if (hasValidNutrition && hasValidFullDayTdee) {
    return {
      code: 'complete',
      isClosedDay: true,
      hasValidNutrition: true,
      hasValidFullDayTdee: true,
      missingItemsVi: [],
      missingItemsEn: [],
      labelVi: 'Đủ dữ liệu',
      labelEn: 'Complete',
    };
  }

  if (!hasValidNutrition && !hasValidFullDayTdee) {
    return {
      code: 'missing_both',
      isClosedDay: true,
      hasValidNutrition: false,
      hasValidFullDayTdee: false,
      missingItemsVi,
      missingItemsEn,
      labelVi: 'Thiếu dữ liệu',
      labelEn: 'Incomplete',
    };
  }

  if (!hasValidNutrition) {
    return {
      code: 'missing_nutrition',
      isClosedDay: true,
      hasValidNutrition: false,
      hasValidFullDayTdee: true,
      missingItemsVi,
      missingItemsEn,
      labelVi: 'Thiếu dinh dưỡng',
      labelEn: 'Missing nutrition',
    };
  }

  return {
    code: 'missing_tdee',
    isClosedDay: true,
    hasValidNutrition: true,
    hasValidFullDayTdee: false,
    missingItemsVi,
    missingItemsEn,
    labelVi: 'Thiếu TDEE',
    labelEn: 'Missing TDEE',
  };
}

export interface CompletedMonthReportSummary {
  monthKey: string; // 'YYYY-MM'
  daysCount: number;
  validCaloriesDays: number;
  avgCaloIn: number;
  avgCaloOut: number;
  totalWorkoutHours: number;
}

/**
 * Finds the most recent completed calendar month (monthKey < todayLocalStr.slice(0, 7))
 * containing real user records (excludes deleted & synthetic sample logs).
 */
export function findLatestCompletedMonthWithData(
  logs: DailyLog[],
  todayLocalStr: string = getLocalTodayDateStr()
): CompletedMonthReportSummary | null {
  const currentMonthKey = todayLocalStr.slice(0, 7);
  const byMonth = new Map<string, DailyLog[]>();

  for (const log of logs || []) {
    if (!log || log.deletedAt || isGenuineDemoSampleLog(log)) continue;
    if (!log.date || !/^\d{4}-\d{2}-\d{2}$/.test(log.date)) continue;
    const monthKey = log.date.slice(0, 7);
    if (monthKey >= currentMonthKey) continue; // Current or future unfinished month excluded

    const hasRealRecord =
      hasRecordedNutrition(log) ||
      hasFullDayTdee(log) ||
      (Number(log.workoutDuration) || 0) > 0;
    if (!hasRealRecord) continue;

    const list = byMonth.get(monthKey) || [];
    list.push(log);
    byMonth.set(monthKey, list);
  }

  if (byMonth.size === 0) return null;
  const latestMonth = Array.from(byMonth.keys()).sort().pop()!;
  const monthLogs = byMonth.get(latestMonth)!;
  const s = calculateSummary(monthLogs);

  return {
    monthKey: latestMonth,
    daysCount: monthLogs.length,
    validCaloriesDays: s.validCaloInDays,
    avgCaloIn: s.avgCaloIn,
    avgCaloOut: s.avgCaloOut,
    totalWorkoutHours: Math.round((s.totalWorkoutDuration / 3600) * 10) / 10,
  };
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
