import { addDays, differenceInCalendarDays, format, isLeapYear, parseISO, startOfWeek } from 'date-fns';
import {
  DailyLog,
  FoodItem,
  GoalHistoryRecord,
  Language,
  MealEntry,
  UserGoals,
  UserProfile,
  WorkoutSession,
} from '../types/health';
import {
  ACTIVITY_LABELS,
  BADGE_CHAINS,
  BadgeChainConfig,
  BadgeGroupId,
  BadgeIconKey,
  NormalizedActivityCode,
  SPECIAL_BADGES,
  extractNormalizedActivityCodes,
  normalizeActivityType,
} from '../config/achievementsConfig';
import { isGenuineDemoSampleLog } from './syncEngine';
import {
  evaluateDayDataStatus,
  getLocalTodayDateStr,
  hasCompleteNutritionMetrics,
  hasRecordedNutrition,
} from './dateUtils';
import { getCustomFoods } from '../data/foodDatabase';
import {
  AchievementPersistedState,
  DEFAULT_GOALS,
  getGoalHistory,
  getStoredAchievementState,
  hasExplicitSavedGoals,
  resolveGoalsForDateStrict,
  saveAchievementState,
} from './storageUtils';
import { WhoopBadgeShape, WhoopBadgeTone } from '../components/common/WhoopBadgeIcon';

export type { BadgeIconKey, BadgeGroupId, NormalizedActivityCode };
export type BadgeCategory = BadgeGroupId;

export interface AchievementBadge {
  id: string;
  trackId: string;
  level: number;
  maxLevel: number;
  target: number;
  currentValue: number;
  category: BadgeGroupId;
  shape: WhoopBadgeShape;
  tone: WhoopBadgeTone;
  iconKey: BadgeIconKey;
  title: string;
  subtitle: string;
  criteriaDetail: string;
  unitLabel: string;
  heroMetric: string;
  unlocked: boolean;
  achievedInLiveData: boolean;
  progressPct: number;
  progressLabel: string;
  unlockedDate?: string;
  unlockedAt?: string;
  needsConfig?: boolean;
  configHint?: string;
}

export interface ChainEvaluationSummary {
  config: BadgeChainConfig;
  group: BadgeGroupId;
  title: string;
  shortDesc: string;
  criteriaDetail: string;
  unitLabel: string;
  currentValue: number;
  currentDisplayValue: string;
  highestUnlockedLevel: number;
  maxLevel: number;
  isCompleted: boolean;
  needsConfig: boolean;
  configHint?: string;
  currentBadge: AchievementBadge;
  nextTier: AchievementBadge | null;
  tiers: AchievementBadge[];
  extraContext?: string;
}

export interface SpecialBadgeEvaluation {
  id: string;
  shape: WhoopBadgeShape;
  tone: WhoopBadgeTone;
  iconKey: BadgeIconKey;
  title: string;
  hint: string;
  conditionText: string;
  unlocked: boolean;
  unlockedDate?: string;
  unlockedAt?: string;
  achievedInLiveData: boolean;
}

export interface AchievementSummary {
  todayLocalStr: string;
  chains: ChainEvaluationSummary[];
  badges: AchievementBadge[]; // All 68 chain level badges
  specialBadges: SpecialBadgeEvaluation[]; // All 11 special badges
  unlockedChainTiersCount: number; // out of 68
  totalChainTiersCount: number; // 68
  unlockedSpecialCount: number; // out of 11
  totalSpecialCount: number; // 11
  unlockedCount: number; // total out of 79
  totalCount: number; // 79
  unlockedChainsCount: number; // chains with >= 1 tier unlocked (out of 12)
  totalChainsCount: number; // 12
  completedChainsCount: number; // chains at max level (out of 12)
  // Helpful non-redundant summary stats for detail views
  currentLoggingStreak: number;
  bestLoggingStreak: number;
  targetHitDays: number;
  perfectBalanceDays: number;
  proteinFoundationDays: number;
  dailyMarkDays: number;
  completeDaysCount: number;
  keepRhythmWeeksCount: number;
  currentWeekProgressDays: number;
  totalWorkoutSessions: number;
  activeDaysCount: number;
  activityTypes: NormalizedActivityCode[];
  activityTypeLabels: string[];
  totalWorkoutSeconds: number;
  totalWorkoutHours: number;
  homeCookedMealsCount: number;
  personalLibraryCount: number;
  firstValidLogDate?: string;
  validRealLogsCount: number;
  sampleDemoLogsCount: number;
}

export interface EvaluateBadgesOptions {
  logs: DailyLog[];
  profile?: Partial<UserProfile> | null;
  goals?: Partial<UserGoals> | null;
  goalHistory?: GoalHistoryRecord[];
  customFoods?: FoodItem[];
  persistedState?: AchievementPersistedState;
  language?: Language;
  todayStr?: string;
  persistState?: boolean;
  hasExplicitGoals?: boolean;
}

function getEffectiveProteinTarget(g: UserGoals | null): number | null {
  if (!g) return null;
  const val = g.proteinMin !== undefined && g.proteinMin !== null ? g.proteinMin : g.targetProtein;
  return typeof val === 'number' && Number.isFinite(val) && val > 0 ? val : null;
}

export function hasCalorieTargetConfigured(g?: Partial<UserGoals> | null): boolean {
  if (!g) return false;
  return (
    typeof g.caloInMin === 'number' &&
    typeof g.caloInMax === 'number' &&
    Number.isFinite(g.caloInMin) &&
    Number.isFinite(g.caloInMax) &&
    g.caloInMin > 0 &&
    g.caloInMax >= g.caloInMin &&
    getEffectiveProteinTarget(g as UserGoals) !== null
  );
}

export function hasMacroRangesConfigured(g?: Partial<UserGoals> | null): boolean {
  if (!g) return false;
  const hasRange = (minVal?: number | null, maxVal?: number | null) =>
    typeof minVal === 'number' &&
    typeof maxVal === 'number' &&
    Number.isFinite(minVal) &&
    Number.isFinite(maxVal) &&
    minVal >= 0 &&
    maxVal >= minVal;
  const hasFiberMin =
    typeof g.fiberMin === 'number' && Number.isFinite(g.fiberMin) && g.fiberMin >= 0;
  const validFiberMax =
    g.fiberMax === undefined ||
    g.fiberMax === null ||
    (typeof g.fiberMax === 'number' &&
      Number.isFinite(g.fiberMax) &&
      hasFiberMin &&
      g.fiberMax >= (g.fiberMin as number));

  return (
    hasRange(g.proteinMin, g.proteinMax) &&
    hasRange(g.carbsMin, g.carbsMax) &&
    hasRange(g.fatsMin, g.fatsMax) &&
    hasFiberMin &&
    validFiberMax
  );
}

function isMealHomeCooked(meal: MealEntry): boolean {
  if (typeof meal.isHomeCooked === 'boolean') return meal.isHomeCooked;
  return meal.method === 'recipe';
}

function normalizeWorkoutDurationSec(val: number): number {
  const n = Number(val);
  if (!Number.isFinite(n) || n <= 0) return 0;
  if (n <= 300 && Number.isInteger(n)) return n * 60;
  return Math.round(n);
}

export interface DeduplicatedWorkoutRecord {
  id: string;
  date: string;
  durationSeconds: number;
  calories: number;
  source: NonNullable<WorkoutSession['source']>;
  sportCode: NormalizedActivityCode | null;
  sportCodes: NormalizedActivityCode[];
  startedAt?: string;
}

function extractDeduplicatedWorkouts(uniqueLogsAsc: DailyLog[]): DeduplicatedWorkoutRecord[] {
  const byId = new Map<string, DeduplicatedWorkoutRecord>();
  const fuzzyKeys = new Set<string>();

  for (const log of uniqueLogsAsc) {
    const rawSessions: WorkoutSession[] =
      Array.isArray(log.workouts) && log.workouts.length > 0
        ? log.workouts
        : Number.isFinite(log.workoutDuration) && log.workoutDuration > 0
        ? [
            {
              id: `wo-legacy-${log.date}`,
              sportName: String(log.note || '')
                .replace(/^WHOOP:\s*/i, '')
                .replace(/^Demo:\s*/i, ''),
              durationSeconds: normalizeWorkoutDurationSec(log.workoutDuration),
              calories: Math.max(0, Number(log.workoutCalo) || 0),
              source: log.whoopSyncedAt ? 'whoop' : 'manual',
              startedAt: log.date,
              completed: true,
            },
          ]
        : [];

    for (const session of rawSessions) {
      if (!session || session.completed === false) continue;
      const dur = normalizeWorkoutDurationSec(session.durationSeconds);
      if (dur <= 0) continue;

      const id = String(session.id || '').trim();
      const sportCodes = extractNormalizedActivityCodes(session.sportName, session.sportCode);
      const sportCode = sportCodes[0] || normalizeActivityType(session.sportName, session.sportCode);
      const source = session.source || 'manual';
      const calories = Math.max(0, Math.round(Number(session.calories) || 0));

      if (id && byId.has(id)) continue;

      // Cross-source duplicate guard: same date + exact duration + same sport + same startedAt timestamp (or identical external copy without distinct start time)
      const startBucket =
        session.startedAt && session.startedAt.length > 10
          ? String(Math.floor(new Date(session.startedAt).getTime() / 60000))
          : 'no-ts';
      const fuzzyKey = `${log.date}|${dur}|${sportCode || 'none'}|${calories}|${startBucket}`;
      if (fuzzyKeys.has(fuzzyKey)) continue;

      fuzzyKeys.add(fuzzyKey);
      const finalId = id || `${log.date}-${fuzzyKeys.size}`;
      byId.set(finalId, {
        id: finalId,
        date: log.date,
        durationSeconds: dur,
        calories,
        source,
        sportCode,
        sportCodes,
        startedAt: session.startedAt,
      });
    }
  }

  return Array.from(byId.values());
}

function deduplicateCustomLibraryItems(items: FoodItem[]): FoodItem[] {
  const validMap = new Map<string, FoodItem>();
  for (const item of items) {
    if (!item || !item.isCustom) continue;
    const name = String(item.name || '').trim();
    if (!name) continue;
    const nums = [
      item.caloriesPer100g,
      item.proteinPer100g,
      item.carbsPer100g,
      item.fatsPer100g,
      item.fiberPer100g,
    ];
    if (nums.some(v => typeof v !== 'number' || !Number.isFinite(v) || v < 0)) continue;

    const stableKey = String(item.linkedObjectId || item.id || '').trim();
    if (!stableKey || validMap.has(stableKey)) continue;
    validMap.set(stableKey, item);
  }
  return Array.from(validMap.values());
}

function computeCalendarOneYearAnniversary(dateStr: string): string {
  const [yStr, mStr, dStr] = dateStr.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);
  const targetYear = y + 1;
  if (m === 2 && d === 29 && !isLeapYear(new Date(targetYear, 0, 1))) {
    return `${targetYear}-02-28`;
  }
  return `${targetYear}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function computeIndependentLoggingStreak(datesAsc: string[]): { current: number; best: number } {
  if (datesAsc.length === 0) return { current: 0, best: 0 };
  let best = 0;
  let run = 0;
  let prev: Date | null = null;
  for (const d of datesAsc) {
    try {
      const cur = parseISO(d);
      if (prev && differenceInCalendarDays(cur, prev) === 1) {
        run += 1;
      } else {
        run = 1;
      }
      if (run > best) best = run;
      prev = cur;
    } catch {
      run = 0;
      prev = null;
    }
  }
  return { current: run, best };
}

function filterUniqueValidDailyLogs(logs: DailyLog[]): {
  validLogsAsc: DailyLog[];
  sampleDemoLogsCount: number;
} {
  const byDate = new Map<string, DailyLog>();
  let sampleDemoLogsCount = 0;

  for (const log of logs) {
    if (!log || typeof log !== 'object') continue;
    if (log.deletedAt) continue;
    if (isGenuineDemoSampleLog(log)) {
      sampleDemoLogsCount += 1;
      continue;
    }
    const date = String(log.date || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;

    const existing = byDate.get(date);
    if (!existing) {
      byDate.set(date, log);
    } else {
      const existingTs = existing.updatedAt ? new Date(existing.updatedAt).getTime() : 0;
      const candidateTs = log.updatedAt ? new Date(log.updatedAt).getTime() : 0;
      if (candidateTs >= existingTs) {
        byDate.set(date, log);
      }
    }
  }
  return {
    validLogsAsc: Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date)),
    sampleDemoLogsCount,
  };
}

function getMondayWeekRange(dateStr: string): { weekStart: string; weekEnd: string } {
  const dt = parseISO(dateStr);
  const ws = startOfWeek(dt, { weekStartsOn: 1 });
  const we = addDays(ws, 6);
  return {
    weekStart: format(ws, 'yyyy-MM-dd'),
    weekEnd: format(we, 'yyyy-MM-dd'),
  };
}

/**
 * Evaluates the 79-milestone achievement catalog (12 chains / 68 levels + 11 special badges).
 * Accepts either EvaluateBadgesOptions or legacy positional arguments cleanly.
 */
export function evaluateBadges(
  inputOrLogs: EvaluateBadgesOptions | DailyLog[],
  legacyProfile?: Partial<UserProfile> | null,
  legacyLanguage: Language = 'vi',
  legacyCustomFoodsCount?: number,
  legacyGoals?: Partial<UserGoals> | null
): AchievementSummary {
  const opts: EvaluateBadgesOptions = Array.isArray(inputOrLogs)
    ? {
        logs: inputOrLogs,
        profile: legacyProfile,
        language: legacyLanguage,
        goals: legacyGoals,
        customFoods:
          typeof legacyCustomFoodsCount === 'number'
            ? Array.from({ length: Math.max(0, legacyCustomFoodsCount) }, (_, idx) => ({
                id: `synthetic-custom-${idx}`,
                name: `Item ${idx + 1}`,
                category: 'dish',
                servingLabel: '1 serving',
                servingGrams: 100,
                caloriesPer100g: 100,
                proteinPer100g: 10,
                carbsPer100g: 10,
                fatsPer100g: 2,
                fiberPer100g: 1,
                isCustom: true,
              }))
            : undefined,
        persistState: false,
      }
    : inputOrLogs;

  const language = opts.language ?? 'vi';
  const isVI = language === 'vi';
  const todayLocalStr = opts.todayStr || getLocalTodayDateStr();
  const goalHistory = opts.goalHistory ?? (typeof localStorage !== 'undefined' ? getGoalHistory() : []);
  const hasExplicit =
    opts.hasExplicitGoals ??
    (Boolean(opts.goals?.isConfigured) ||
      Boolean(opts.goals && (opts.goals.caloInMin !== undefined || opts.goals.proteinMin !== undefined || opts.goals.targetProtein)) ||
      (typeof localStorage !== 'undefined' ? hasExplicitSavedGoals() : false));
  const fallbackGoals = hasExplicit ? opts.goals : null;

  const rawCustomFoods =
    opts.customFoods ?? (typeof localStorage !== 'undefined' ? getCustomFoods() : []);
  const customLibraryItems = deduplicateCustomLibraryItems(rawCustomFoods);

  const persistEnabled =
    opts.persistState !== undefined ? opts.persistState : typeof localStorage !== 'undefined';
  const initialState: AchievementPersistedState =
    opts.persistedState ??
    (typeof localStorage !== 'undefined'
      ? getStoredAchievementState()
      : {
          schemaVersion: 2,
          legacyArchivedBadges: [],
          unlocks: {},
          events: {},
        });

  const nextState: AchievementPersistedState = {
    schemaVersion: 2,
    migratedFromLegacyAt: initialState.migratedFromLegacyAt || new Date().toISOString(),
    legacyArchivedBadges: [...initialState.legacyArchivedBadges],
    unlocks: { ...initialState.unlocks },
    events: { ...initialState.events },
  };
  let stateDirty = !initialState.migratedFromLegacyAt;

  // Deduplicate & validate logs (local date unique, excludes genuine demo & deleted)
  const { validLogsAsc: uniqueLogsAsc, sampleDemoLogsCount } = filterUniqueValidDailyLogs(opts.logs);
  const closedLogsAsc = uniqueLogsAsc.filter(l => l.date < todayLocalStr);

  // ================= A. NUTRITION CHAINS (CLOSED DAYS ONLY) =================
  const targetHitDates: string[] = [];
  const perfectBalanceDates: string[] = [];
  const proteinFoundationDates: string[] = [];

  for (const log of closedLogsAsc) {
    const g = resolveGoalsForDateStrict(log.date, fallbackGoals, goalHistory);
    if (!g) continue;

    // A3. Nền tảng đạm (only requires valid nutrition record + valid protein & day's protein target)
    const proteinTarget = getEffectiveProteinTarget(g);
    if (
      hasRecordedNutrition(log) &&
      typeof log.protein === 'number' &&
      Number.isFinite(log.protein) &&
      log.protein >= 0 &&
      proteinTarget !== null &&
      log.protein >= proteinTarget
    ) {
      proteinFoundationDates.push(log.date);
    }

    // Check completeness of required macros/calories without coercing missing values to 0
    if (!hasCompleteNutritionMetrics(log)) continue;

    // A1. Chạm đích (Calo within configured [caloInMin, caloInMax] & Protein >= target)
    if (hasCalorieTargetConfigured(g) && proteinTarget !== null) {
      if (
        log.caloIn >= (g.caloInMin as number) &&
        log.caloIn <= (g.caloInMax as number) &&
        log.protein >= proteinTarget
      ) {
        targetHitDates.push(log.date);
      }
    }

    // A2. Cân bằng hoàn hảo (all 4 macros within individually configured inclusive bounds)
    if (hasMacroRangesConfigured(g)) {
      const okProtein =
        log.protein >= (g.proteinMin as number) && log.protein <= (g.proteinMax as number);
      const okCarbs =
        log.carbs >= (g.carbsMin as number) && log.carbs <= (g.carbsMax as number);
      const okFats = log.fats >= (g.fatsMin as number) && log.fats <= (g.fatsMax as number);
      const okFiber =
        log.fiber >= (g.fiberMin as number) &&
        (g.fiberMax === undefined || g.fiberMax === null || log.fiber <= g.fiberMax);

      if (okProtein && okCarbs && okFats && okFiber) {
        perfectBalanceDates.push(log.date);
      }
    }
  }

  // Check current goal configuration state to guide users when ranges are missing
  const latestConfiguredGoals =
    (goalHistory.length > 0 ? goalHistory[0].goals : null) ??
    (hasExplicit ? (opts.goals as UserGoals) : null);

  const needsCaloTargetConfig = !hasCalorieTargetConfigured(latestConfiguredGoals);
  const needsMacroRangesConfig = !hasMacroRangesConfigured(latestConfiguredGoals);
  const needsProteinConfig = getEffectiveProteinTarget(latestConfiguredGoals) === null;

  // ================= B. TRACKING HABITS =================
  const dailyMarkDates = uniqueLogsAsc
    .filter(l => {
      if (!hasRecordedNutrition(l)) return false;
      const fields = [l.caloIn, l.protein, l.carbs, l.fats, l.fiber];
      return fields.every(v => typeof v === 'number' && Number.isFinite(v) && v >= 0);
    })
    .map(l => l.date);

  const loggingStreak = computeIndependentLoggingStreak(dailyMarkDates);

  const completeDayDates = closedLogsAsc
    .filter(l => evaluateDayDataStatus(l, todayLocalStr).code === 'complete')
    .map(l => l.date);

  // Giữ nhịp: Monday–Sunday completed weeks with >= 5 distinct dailyMarkDates
  const weekBuckets = new Map<string, { weekEnd: string; days: Set<string> }>();
  for (const dStr of dailyMarkDates) {
    const { weekStart, weekEnd } = getMondayWeekRange(dStr);
    const cur = weekBuckets.get(weekStart) || { weekEnd, days: new Set<string>() };
    cur.days.add(dStr);
    weekBuckets.set(weekStart, cur);
  }
  const completedRhythmWeekDates: string[] = [];
  const sortedWeeks = Array.from(weekBuckets.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  for (const [, info] of sortedWeeks) {
    if (info.weekEnd < todayLocalStr && info.days.size >= 5) {
      completedRhythmWeekDates.push(info.weekEnd);
    }
  }
  const currentWeekRange = getMondayWeekRange(todayLocalStr);
  const currentWeekProgressDays = weekBuckets.get(currentWeekRange.weekStart)?.days.size ?? 0;

  // ================= C. ACTIVITY & WORKOUT =================
  const dedupedWorkouts = extractDeduplicatedWorkouts(uniqueLogsAsc);
  const workoutSessionDates = dedupedWorkouts.map(w => w.date);

  const activeDayDateSet = new Set<string>();
  const activeDayDates: string[] = [];
  for (const w of dedupedWorkouts) {
    if (!activeDayDateSet.has(w.date)) {
      activeDayDateSet.add(w.date);
      activeDayDates.push(w.date);
    }
  }

  const activityTypeSet = new Set<NormalizedActivityCode>();
  const activityTypeDates: string[] = [];
  for (const w of dedupedWorkouts) {
    const codes = w.sportCodes.length > 0 ? w.sportCodes : w.sportCode ? [w.sportCode] : [];
    for (const code of codes) {
      if (!activityTypeSet.has(code)) {
        activityTypeSet.add(code);
        activityTypeDates.push(w.date);
      }
    }
  }
  const activityTypes = Array.from(activityTypeSet);
  const activityTypeLabels = activityTypes.map(code =>
    isVI ? ACTIVITY_LABELS[code].vi : ACTIVITY_LABELS[code].en
  );

  let totalWorkoutSeconds = 0;
  const hourMilestonesDate: Record<number, string> = {};
  for (const w of dedupedWorkouts) {
    totalWorkoutSeconds += w.durationSeconds;
    const hoursSoFar = totalWorkoutSeconds / 3600;
    for (const targetHours of [5, 10, 25, 50, 100]) {
      if (totalWorkoutSeconds >= targetHours * 3600 && !hourMilestonesDate[targetHours]) {
        hourMilestonesDate[targetHours] = w.date;
      }
    }
  }
  const exactWorkoutHours = totalWorkoutSeconds / 3600;
  const totalWorkoutHours = Math.floor(exactWorkoutHours * 10) / 10;

  // ================= D. KITCHEN & FOOD LIBRARY =================
  const seenHomeCookedMealKeys = new Set<string>();
  const homeCookedMealDates: string[] = [];
  const foodMealCounts = new Map<string, { mealIds: Set<string>; fifthDate?: string }>();

  for (const log of uniqueLogsAsc) {
    if (!Array.isArray(log.meals)) continue;
    for (const meal of log.meals) {
      if (!meal || !meal.id) continue;
      const mealGroupOrId = meal.mealGroupId || meal.id;
      if (isMealHomeCooked(meal) && !seenHomeCookedMealKeys.has(mealGroupOrId)) {
        seenHomeCookedMealKeys.add(mealGroupOrId);
        homeCookedMealDates.push(log.date);
      }
      if (meal.sourceFoodId) {
        const entry = foodMealCounts.get(meal.sourceFoodId) || {
          mealIds: new Set<string>(),
        };
        if (!entry.mealIds.has(mealGroupOrId)) {
          entry.mealIds.add(mealGroupOrId);
          if (entry.mealIds.size === 5 && !entry.fifthDate) {
            entry.fifthDate = log.date;
          }
          foodMealCounts.set(meal.sourceFoodId, entry);
        }
      }
    }
  }

  // Evaluate all 12 chains (68 tiers)
  const metricValuesMap: Record<
    string,
    {
      value: number;
      displayValue: string;
      milestoneDateForIndex: (idx: number, target: number) => string | undefined;
      needsConfig?: boolean;
      configHint?: string;
      extraContext?: string;
    }
  > = {
    'target-hit': {
      value: targetHitDates.length,
      displayValue: String(targetHitDates.length),
      milestoneDateForIndex: (_idx, target) => targetHitDates[target - 1],
      needsConfig: needsCaloTargetConfig,
      configHint: needsCaloTargetConfig
        ? isVI
          ? 'Thiết lập khoảng Calo & Protein trong Mục tiêu cá nhân'
          : 'Configure Calorie range & Protein in Personal Goals'
        : undefined,
    },
    'perfect-balance': {
      value: perfectBalanceDates.length,
      displayValue: String(perfectBalanceDates.length),
      milestoneDateForIndex: (_idx, target) => perfectBalanceDates[target - 1],
      needsConfig: needsMacroRangesConfig,
      configHint: needsMacroRangesConfig
        ? isVI
          ? 'Thiết lập khoảng 4 nhóm chất trong Mục tiêu cá nhân'
          : 'Configure all 4 macro ranges in Personal Goals'
        : undefined,
    },
    'protein-foundation': {
      value: proteinFoundationDates.length,
      displayValue: String(proteinFoundationDates.length),
      milestoneDateForIndex: (_idx, target) => proteinFoundationDates[target - 1],
      needsConfig: needsProteinConfig,
      configHint: needsProteinConfig
        ? isVI
          ? 'Thiết lập mục tiêu Protein cá nhân'
          : 'Set your personal protein target'
        : undefined,
    },
    'daily-mark': {
      value: dailyMarkDates.length,
      displayValue: String(dailyMarkDates.length),
      milestoneDateForIndex: (_idx, target) => dailyMarkDates[target - 1],
    },
    'complete-day': {
      value: completeDayDates.length,
      displayValue: String(completeDayDates.length),
      milestoneDateForIndex: (_idx, target) => completeDayDates[target - 1],
    },
    'keep-rhythm': {
      value: completedRhythmWeekDates.length,
      displayValue: String(completedRhythmWeekDates.length),
      milestoneDateForIndex: (_idx, target) => completedRhythmWeekDates[target - 1],
    },
    'in-the-groove': {
      value: dedupedWorkouts.length,
      displayValue: String(dedupedWorkouts.length),
      milestoneDateForIndex: (_idx, target) => workoutSessionDates[target - 1],
    },
    'always-moving': {
      value: activeDayDates.length,
      displayValue: String(activeDayDates.length),
      milestoneDateForIndex: (_idx, target) => activeDayDates[target - 1],
    },
    'versatile-mover': {
      value: activityTypes.length,
      displayValue: String(activityTypes.length),
      milestoneDateForIndex: (_idx, target) => activityTypeDates[target - 1],
      extraContext:
        activityTypeLabels.length > 0
          ? activityTypeLabels.join(' · ')
          : isVI
          ? 'Chưa ghi nhận loại hoạt động cụ thể'
          : 'No categorized activities yet',
    },
    'long-distance': {
      value: exactWorkoutHours,
      displayValue: `${totalWorkoutHours}`,
      milestoneDateForIndex: (_idx, target) => hourMilestonesDate[target],
    },
    'head-chef': {
      value: homeCookedMealDates.length,
      displayValue: String(homeCookedMealDates.length),
      milestoneDateForIndex: (_idx, target) => homeCookedMealDates[target - 1],
    },
    'flavor-library': {
      value: customLibraryItems.length,
      displayValue: String(customLibraryItems.length),
      milestoneDateForIndex: () => undefined, // No artificial past date if creation dates aren't tracked cleanly
    },
  };

  const nowIso = new Date().toISOString();
  const chains: ChainEvaluationSummary[] = [];
  const allBadges: AchievementBadge[] = [];

  for (const cfg of BADGE_CHAINS) {
    const metric = metricValuesMap[cfg.id];
    const title = isVI ? cfg.titleVi : cfg.titleEn;
    const shortDesc = isVI ? cfg.shortDescVi : cfg.shortDescEn;
    const criteriaDetail = isVI ? cfg.criteriaDetailVi : cfg.criteriaDetailEn;
    const unitLabel = isVI ? cfg.unitVi : cfg.unitEn;
    const maxLevel = cfg.targets.length;

    const tiers: AchievementBadge[] = cfg.targets.map((target, idx) => {
      const level = idx + 1;
      const tierId = `${cfg.id}-${target}`;
      const achievedInLiveData = metric.value >= target;
      const prevUnlock = nextState.unlocks[tierId];
      const computedDate = achievedInLiveData
        ? metric.milestoneDateForIndex(idx, target)
        : undefined;

      if (achievedInLiveData && !prevUnlock) {
        nextState.unlocks[tierId] = {
          id: tierId,
          chainId: cfg.id,
          level,
          unlockedAt: nowIso,
          ...(computedDate ? { achievedDate: computedDate } : {}),
        };
        stateDirty = true;
      }

      const persisted = nextState.unlocks[tierId];
      const unlocked = achievedInLiveData || Boolean(persisted);
      const shownValRaw = Math.min(metric.value, target);
      const shownValDisplay =
        cfg.id === 'long-distance'
          ? Math.floor(shownValRaw * 10) / 10
          : shownValRaw;
      const progressPct = Math.min(100, Math.round((shownValRaw / target) * 100));

      return {
        id: tierId,
        trackId: cfg.id,
        level,
        maxLevel,
        target,
        currentValue: metric.value,
        category: cfg.group,
        shape: cfg.shape,
        tone: cfg.tone,
        iconKey: cfg.iconKey,
        title,
        subtitle: shortDesc,
        criteriaDetail,
        unitLabel,
        heroMetric: `${target} ${unitLabel.toUpperCase()}`,
        unlocked,
        achievedInLiveData,
        progressPct,
        progressLabel: `${shownValDisplay}/${target} ${unitLabel}`,
        unlockedDate: persisted?.achievedDate ?? computedDate,
        unlockedAt: persisted?.unlockedAt,
        needsConfig: metric.needsConfig,
        configHint: metric.configHint,
      };
    });

    allBadges.push(...tiers);

    const unlockedTiers = tiers.filter(t => t.unlocked);
    const highestUnlocked = unlockedTiers.length > 0 ? unlockedTiers[unlockedTiers.length - 1] : null;
    const nextTier = tiers.find(t => !t.unlocked) || null;
    const currentBadge = highestUnlocked || tiers[0];

    chains.push({
      config: cfg,
      group: cfg.group,
      title,
      shortDesc,
      criteriaDetail,
      unitLabel,
      currentValue: metric.value,
      currentDisplayValue: metric.displayValue,
      highestUnlockedLevel: highestUnlocked ? highestUnlocked.level : 0,
      maxLevel,
      isCompleted: unlockedTiers.length === maxLevel,
      needsConfig: Boolean(metric.needsConfig),
      configHint: metric.configHint,
      currentBadge,
      nextTier,
      tiers,
      extraContext: metric.extraContext,
    });
  }

  // ================= 11 SPECIAL BADGES =================
  const validActivityLogs = uniqueLogsAsc.filter(
    l =>
      hasRecordedNutrition(l) ||
      (Number.isFinite(l.workoutDuration) && l.workoutDuration > 0) ||
      (Number.isFinite(l.caloOut) && l.caloOut > 0 && l.tdeeSource !== 'estimated')
  );
  const firstValidLogDate = validActivityLogs[0]?.date;

  // Comeback: >= 7 consecutive full days without valid nutrition before returning
  let comebackDate: string | undefined;
  for (let i = 1; i < dailyMarkDates.length; i += 1) {
    const gap = differenceInCalendarDays(
      parseISO(dailyMarkDates[i]),
      parseISO(dailyMarkDates[i - 1])
    );
    if (gap >= 8) {
      comebackDate = dailyMarkDates[i];
      break;
    }
  }

  // Home kitchen unlock: at least 1 complete valid homemade recipe in library
  const hasCompleteHomeRecipe = customLibraryItems.some(
    f =>
      f.isRecipe === true &&
      f.isHomeCooked !== false &&
      Boolean(f.name?.trim()) &&
      ((Array.isArray(f.recipeIngredients) && f.recipeIngredients.length > 0) ||
        f.caloriesPer100g >= 0)
  );

  // Signature dish: same sourceFoodId logged across >= 5 distinct meals
  let signatureDishDate: string | undefined;
  for (const entry of foodMealCounts.values()) {
    if (entry.mealIds.size >= 5) {
      signatureDishDate = entry.fifthDate;
      break;
    }
  }

  // Analyst: event recorded for a real completed month report
  const analystEvent = nextState.events.analystCompletedMonth;
  const hasAnalyst = Boolean(analystEvent?.monthKey);

  // Connected: real data sync from connected device/service (not OAuth connect alone or manual)
  const realSyncedLog = uniqueLogsAsc.find(
    l =>
      Boolean(l.whoopSyncedAt) ||
      l.tdeeSource === 'whoop' ||
      (Array.isArray(l.workouts) &&
        l.workouts.some(w => {
          const src = String(w.source || '');
          return src === 'whoop' || src === 'garmin' || src === 'apple_health' || src === 'strava';
        }))
  );
  const connectedEvent = nextState.events.connectedSyncSuccess;
  const hasConnectedSync = Boolean(connectedEvent || realSyncedLog);

  // One year calendar anniversary from first valid log date (29/02 -> 28/02 on non-leap year)
  let oneYearUnlockedDate: string | undefined;
  if (firstValidLogDate) {
    const anniv = computeCalendarOneYearAnniversary(firstValidLogDate);
    if (todayLocalStr >= anniv) {
      oneYearUnlockedDate = anniv;
    }
  }

  // Meta badges strictly from the 12 new chains / 68 levels
  const groupsWithUnlock = new Set(
    chains.filter(c => c.highestUnlockedLevel > 0).map(c => c.group)
  );
  const hasGoldenMoment = groupsWithUnlock.size >= 4;
  const hasCollector = chains.length === 12 && chains.every(c => c.highestUnlockedLevel >= 1);
  const hasElite = chains.some(c => c.isCompleted);
  const unlockedChainTiersCount = allBadges.filter(b => b.unlocked).length;
  const hasCompleteCollection = unlockedChainTiersCount === allBadges.length && allBadges.length === 68;

  const specialConditionMap: Record<string, { met: boolean; date?: string }> = {
    'special-first-step': {
      met: Boolean(firstValidLogDate),
      date: firstValidLogDate,
    },
    'special-comeback': {
      met: Boolean(comebackDate),
      date: comebackDate,
    },
    'special-home-kitchen': {
      met: hasCompleteHomeRecipe,
    },
    'special-signature-dish': {
      met: Boolean(signatureDishDate),
      date: signatureDishDate,
    },
    'special-analyst': {
      met: hasAnalyst,
      date: analystEvent?.triggeredAt?.slice(0, 10),
    },
    'special-connected': {
      met: hasConnectedSync,
      date: connectedEvent?.syncedAt?.slice(0, 10) || realSyncedLog?.date,
    },
    'special-one-year': {
      met: Boolean(oneYearUnlockedDate),
      date: oneYearUnlockedDate,
    },
    'special-golden-moment': {
      met: hasGoldenMoment,
    },
    'special-collector': {
      met: hasCollector,
    },
    'special-elite': {
      met: hasElite,
    },
    'special-complete-collection': {
      met: hasCompleteCollection,
    },
  };

  const specialBadges: SpecialBadgeEvaluation[] = SPECIAL_BADGES.map(spec => {
    const cond = specialConditionMap[spec.id] || { met: false };
    const prev = nextState.unlocks[spec.id];
    if (cond.met && !prev) {
      nextState.unlocks[spec.id] = {
        id: spec.id,
        unlockedAt: nowIso,
        ...(cond.date ? { achievedDate: cond.date } : {}),
      };
      stateDirty = true;
    }
    const persisted = nextState.unlocks[spec.id];
    const unlocked = cond.met || Boolean(persisted);
    return {
      id: spec.id,
      shape: spec.shape,
      tone: spec.tone,
      iconKey: spec.iconKey,
      title: isVI ? spec.titleVi : spec.titleEn,
      hint: isVI ? spec.hintVi : spec.hintEn,
      conditionText: isVI ? spec.conditionVi : spec.conditionEn,
      unlocked,
      unlockedDate: persisted?.achievedDate ?? cond.date,
      unlockedAt: persisted?.unlockedAt,
      achievedInLiveData: cond.met,
    };
  });

  if (persistEnabled && stateDirty) {
    saveAchievementState(nextState);
  }

  const unlockedSpecialCount = specialBadges.filter(s => s.unlocked).length;
  const unlockedChainsCount = chains.filter(c => c.highestUnlockedLevel > 0).length;
  const completedChainsCount = chains.filter(c => c.isCompleted).length;

  return {
    todayLocalStr,
    chains,
    badges: allBadges,
    specialBadges,
    unlockedChainTiersCount,
    totalChainTiersCount: allBadges.length,
    unlockedSpecialCount,
    totalSpecialCount: specialBadges.length,
    unlockedCount: unlockedChainTiersCount + unlockedSpecialCount,
    totalCount: allBadges.length + specialBadges.length,
    unlockedChainsCount,
    totalChainsCount: chains.length,
    completedChainsCount,
    currentLoggingStreak: loggingStreak.current,
    bestLoggingStreak: loggingStreak.best,
    targetHitDays: targetHitDates.length,
    perfectBalanceDays: perfectBalanceDates.length,
    proteinFoundationDays: proteinFoundationDates.length,
    dailyMarkDays: dailyMarkDates.length,
    completeDaysCount: completeDayDates.length,
    keepRhythmWeeksCount: completedRhythmWeekDates.length,
    currentWeekProgressDays,
    totalWorkoutSessions: dedupedWorkouts.length,
    activeDaysCount: activeDayDates.length,
    activityTypes,
    activityTypeLabels,
    totalWorkoutSeconds,
    totalWorkoutHours,
    homeCookedMealsCount: homeCookedMealDates.length,
    personalLibraryCount: customLibraryItems.length,
    firstValidLogDate,
    validRealLogsCount: uniqueLogsAsc.length,
    sampleDemoLogsCount,
  };
}
