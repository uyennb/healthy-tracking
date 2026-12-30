import { differenceInCalendarDays, parseISO } from 'date-fns';
import { DailyLog, Language, UserGoals, UserProfile } from '../types/health';
import { formatWorkoutDurationHMS, hasCompleteEnergyBalanceData, hasRecordedNutrition } from './dateUtils';
import { getCustomFoods } from '../data/foodDatabase';
import { WhoopBadgeShape, WhoopBadgeTone } from '../components/common/WhoopBadgeIcon';

export type BadgeIconKey =
  | 'chef-hat'
  | 'utensils'
  | 'flame'
  | 'trophy'
  | 'sunrise'
  | 'sprout'
  | 'sun'
  | 'compass'
  | 'shield'
  | 'gem'
  | 'mountain'
  | 'orbit'
  | 'star'
  | 'crown'
  | 'zap'
  | 'award'
  | 'bolt'
  | 'cloud-lightning'
  | 'target'
  | 'diamond'
  | 'rocket'
  | 'pyramid'
  | 'castle'
  | 'dumbbell'
  | 'footprints'
  | 'bike'
  | 'biceps-flexed'
  | 'person-standing'
  | 'sword'
  | 'swords'
  | 'anchor'
  | 'ship'
  | 'plane'
  | 'medal'
  | 'activity'
  | 'heart-pulse'
  | 'gauge'
  | 'battery-charging'
  | 'wind'
  | 'waves'
  | 'tornado'
  | 'atom'
  | 'sparkles'
  | 'timer'
  | 'watch'
  | 'flashlight'
  | 'lightbulb'
  | 'crosshair'
  | 'aperture'
  | 'wand-sparkles'
  | 'egg'
  | 'fish'
  | 'beef'
  | 'salad'
  | 'apple'
  | 'wheat'
  | 'cherry'
  | 'nut'
  | 'calendar'
  | 'clock'
  | 'hourglass'
  | 'milestone'
  | 'route'
  | 'map-pin'
  | 'flag'
  | 'binoculars'
  | 'telescope'
  | 'earth'
  | 'globe'
  | 'infinity'
  // Endless perpetual reserve icons
  | 'cat'
  | 'dog'
  | 'turtle'
  | 'rabbit'
  | 'paw-print'
  | 'feather'
  | 'flower'
  | 'clover'
  | 'trees'
  | 'leaf'
  | 'palmtree'
  | 'landmark'
  | 'hexagon'
  | 'octagon'
  | 'pentagon'
  | 'tent'
  | 'backpack'
  | 'key'
  | 'dna'
  | 'brain'
  | 'radar'
  | 'satellite'
  | 'sunset'
  | 'snowflake'
  | 'hammer'
  | 'pickaxe'
  | 'ribbon'
  | 'badge'
  | 'thumbs-up'
  | 'party-popper';

export type BadgeCategory = 'streak' | 'deficit' | 'workout' | 'longterm';

export const CATEGORY_SHAPE_MAP: Record<BadgeCategory, WhoopBadgeShape> = {
  streak: 'scallop',
  deficit: 'hexagon',
  workout: 'octagon',
  longterm: 'shield',
};

export interface AchievementBadge {
  id: string;
  trackId: string;
  level: number;
  category: BadgeCategory;
  shape: WhoopBadgeShape;
  tone: WhoopBadgeTone;
  iconKey: BadgeIconKey;
  title: string;
  subtitle: string;
  heroMetric: string;
  unlocked: boolean;
  progressPct: number;
  progressLabel: string;
  unlockedDate?: string;
  repeatable?: boolean;
  repeatCount?: number;
  capped?: boolean;
}

export interface NotableStatRecord {
  id: string;
  label: string;
  valueLabel: string;
  date?: string;
  tone: WhoopBadgeTone;
  shape: WhoopBadgeShape;
  iconKey: BadgeIconKey;
}

export interface AchievementSummary {
  currentDeficitStreak: number;
  bestDeficitStreak: number;
  currentWorkoutStreak: number;
  bestWorkoutStreak: number;
  cumulativeDeficitKcal: number;
  cumulativeWorkoutCalo: number;
  totalCompleteDays: number;
  totalWorkoutDays: number;
  proteinTargetGrams: number;
  goalAlignedDays: number;
  homeCookedMealsCount: number;
  burn300Count: number;
  unlockedTracksCount: number;
  totalTracksCount: number;
  unlockedCount: number;
  totalCount: number;
  notableStats: NotableStatRecord[];
  badges: AchievementBadge[];
}

function buildEndlessTargets(
  baseTargets: number[],
  currentVal: number,
  perpetualStep: number
): number[] {
  const targets = [...baseTargets];
  // Guarantee at least 2 upcoming perpetual milestones beyond the user's current record
  let guard = 0;
  while (
    (targets[targets.length - 1] <= currentVal ||
      targets.filter(t => t > currentVal).length < 2) &&
    guard < 50
  ) {
    targets.push(targets[targets.length - 1] + perpetualStep);
    guard += 1;
  }
  return targets;
}

function computeStreakDates(
  sortedAscDates: string[],
  targets: number[]
): {
  current: number;
  best: number;
  milestoneDates: Record<number, string | undefined>;
} {
  const milestoneDates: Record<number, string | undefined> = {};
  if (sortedAscDates.length === 0) {
    return { current: 0, best: 0, milestoneDates };
  }

  let best = 0;
  let run = 0;
  let prevDate: Date | null = null;

  for (const dStr of sortedAscDates) {
    try {
      const cur = parseISO(dStr);
      if (prevDate && differenceInCalendarDays(cur, prevDate) === 1) {
        run += 1;
      } else {
        run = 1;
      }
      if (run > best) best = run;
      for (const target of targets) {
        if (run >= target && !milestoneDates[target]) {
          milestoneDates[target] = dStr;
        }
      }
      prevDate = cur;
    } catch {
      run = 0;
      prevDate = null;
    }
  }

  return { current: run, best, milestoneDates };
}

function computeCumulativeDates(
  items: { date: string; delta: number }[],
  targets: number[]
): { total: number; milestoneDates: Record<number, string | undefined> } {
  const milestoneDates: Record<number, string | undefined> = {};
  let running = 0;
  for (const item of items) {
    running += item.delta;
    for (const t of targets) {
      if (running >= t && !milestoneDates[t]) {
        milestoneDates[t] = item.date;
      }
    }
  }
  return { total: Math.max(0, Math.round(running)), milestoneDates };
}

interface TrackTierSpec {
  trackId: string;
  category: BadgeCategory;
  currentValue: number;
  targets: number[];
  tones: WhoopBadgeTone[];
  icons: BadgeIconKey[];
  milestoneDates: Record<number, string | undefined>;
  repeatable?: boolean;
  capped?: boolean;
  makeCopy: (target: number, level: number) => {
    title: string;
    subtitle: string;
    heroMetric: string;
    progressLabel: string;
  };
}

const PERPETUAL_RESERVE_ICONS: BadgeIconKey[] = [
  'cat',
  'dog',
  'turtle',
  'rabbit',
  'paw-print',
  'feather',
  'landmark',
  'hexagon',
  'octagon',
  'pentagon',
  'dna',
  'brain',
  'radar',
  'satellite',
  'sunset',
  'snowflake',
  'hammer',
  'pickaxe',
  'badge',
  'thumbs-up',
  'party-popper',
  'utensils',
  'flower',
  'leaf',
  'clover',
];

function expandTrackBadges(
  spec: TrackTierSpec,
  usedIcons: Set<BadgeIconKey>,
  reserveOffset = 0
): AchievementBadge[] {
  return spec.targets.map((target, idx) => {
    const level = idx + 1;
    const unlocked = spec.currentValue >= target;
    const copy = spec.makeCopy(target, level);
    const tone = spec.tones[idx % spec.tones.length];

    let chosenIcon = spec.icons[idx];
    if (!chosenIcon || usedIcons.has(chosenIcon)) {
      const rotatedReserve = [
        ...PERPETUAL_RESERVE_ICONS.slice(reserveOffset % PERPETUAL_RESERVE_ICONS.length),
        ...PERPETUAL_RESERVE_ICONS.slice(0, reserveOffset % PERPETUAL_RESERVE_ICONS.length),
      ];
      chosenIcon =
        rotatedReserve.find(ic => !usedIcons.has(ic)) ||
        spec.icons[idx % spec.icons.length];
    }
    usedIcons.add(chosenIcon);

    return {
      id: `${spec.trackId}-${target}`,
      trackId: spec.trackId,
      level,
      category: spec.category,
      shape: CATEGORY_SHAPE_MAP[spec.category],
      tone,
      iconKey: chosenIcon,
      title: copy.title,
      subtitle: copy.subtitle,
      heroMetric: copy.heroMetric,
      unlocked,
      progressPct: Math.min(100, Math.round((spec.currentValue / target) * 100)),
      progressLabel: copy.progressLabel,
      unlockedDate: spec.milestoneDates[target],
      repeatable: spec.repeatable,
      repeatCount: spec.repeatable ? spec.currentValue : undefined,
      capped: spec.capped,
    };
  });
}

/**
 * Evaluates healthy, upgradable & repeatable achievement tracks plus Notable Stats
 * from DailyLogs, UserProfile, and user-configured UserGoals.
 * Energy balance avoids competitive deficit escalation and caps deficit streaks at 30 days.
 */
export function evaluateBadges(
  logs: DailyLog[],
  profile?: Partial<UserProfile> | null,
  language: Language = 'vi',
  customFoodsCount?: number,
  goals?: Partial<UserGoals> | null
): AchievementSummary {
  const isVI = language === 'vi';
  const fmtNum = (n: number) => Math.round(n).toLocaleString(isVI ? 'vi-VN' : 'en-US');
  const dayUnit = isVI ? 'ngày' : 'days';
  const timesUnit = isVI ? 'lần' : 'times';
  const mealUnit = isVI ? 'bữa' : 'meals';

  const activeLogs = logs
    .filter(l => !l.deletedAt)
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date));

  const completeLogs = activeLogs.filter(l => hasCompleteEnergyBalanceData(l));
  const nutritionLogs = activeLogs.filter(l => hasRecordedNutrition(l));
  const deficitDays = completeLogs.filter(l => l.caloIn <= l.caloOut);
  const workoutDays = activeLogs.filter(l => l.workoutDuration > 0 || l.workoutCalo > 0);
  const resolvedCustomCount =
    typeof customFoodsCount === 'number'
      ? Math.max(0, customFoodsCount)
      : typeof localStorage !== 'undefined'
      ? getCustomFoods().length
      : 0;

  // User-configured goals with healthy defaults
  const refWeight = profile?.weight && profile.weight > 0 ? profile.weight : 54;
  const targetCaloIn =
    goals?.targetCaloIn && goals.targetCaloIn > 0 ? goals.targetCaloIn : 1300;
  const targetProtein =
    goals?.targetProtein && goals.targetProtein > 0
      ? goals.targetProtein
      : Math.max(80, Math.round(refWeight * 1.5));
  const targetCarbs =
    goals?.targetCarbs && goals.targetCarbs > 0 ? goals.targetCarbs : 140;
  const targetFats =
    goals?.targetFats && goals.targetFats > 0 ? goals.targetFats : 60;
  const targetFiber =
    goals?.targetFiber && goals.targetFiber > 0 ? goals.targetFiber : 20;
  const targetWorkoutMinutes =
    goals?.targetWorkoutMinutes && goals.targetWorkoutMinutes > 0
      ? goals.targetWorkoutMinutes
      : 45;

  // 1. Consistent Logging Habit (Upgradable starting at 10 -> 21 -> 30 -> 60 -> 90...)
  const preliminaryNutritionStreak = computeStreakDates(
    nutritionLogs.map(l => l.date),
    []
  ).best;
  const nutritionHabitTargets = buildEndlessTargets(
    [10, 21, 30, 60, 90, 180, 365],
    preliminaryNutritionStreak,
    90
  );
  const nutritionHabitStreak = computeStreakDates(
    nutritionLogs.map(l => l.date),
    nutritionHabitTargets
  );

  // 2. Balance / Deficit Streak — strictly capped at max 30 days (no unhealthy long-term deficit race)
  const deficitStreakTargets = [3, 7, 14, 21, 30];
  const deficitStreak = computeStreakDates(
    deficitDays.map(l => l.date),
    deficitStreakTargets
  );
  const cappedDeficitBest = Math.min(deficitStreak.best, 30);

  // 3. Personal Nutrition Goal Aligned Days (calories within balanced +/-15% around goal & protein >= 90% goal)
  const goalNutritionDays = nutritionLogs.filter(
    l =>
      l.caloIn >= targetCaloIn * 0.85 &&
      l.caloIn <= targetCaloIn * 1.15 &&
      l.protein >= targetProtein * 0.9
  );
  const goalNutritionTargets = buildEndlessTargets(
    [1, 3, 7, 14, 21, 30, 60, 90],
    goalNutritionDays.length,
    30
  );
  const goalNutritionDates: Record<number, string | undefined> = {};
  for (const t of goalNutritionTargets) {
    if (goalNutritionDays[t - 1]) goalNutritionDates[t] = goalNutritionDays[t - 1].date;
  }

  // 4. Macro Goal Harmony Days (hitting all 4 macro targets without overeating > target + 15g)
  const MACRO_GOAL_OVERAGE_CAP_G = 15;
  const goalMacroDays = nutritionLogs.filter(
    l =>
      l.protein >= targetProtein &&
      l.protein <= targetProtein + MACRO_GOAL_OVERAGE_CAP_G &&
      l.carbs >= targetCarbs &&
      l.carbs <= targetCarbs + MACRO_GOAL_OVERAGE_CAP_G &&
      l.fats >= targetFats &&
      l.fats <= targetFats + MACRO_GOAL_OVERAGE_CAP_G &&
      l.fiber >= targetFiber &&
      l.fiber <= targetFiber + MACRO_GOAL_OVERAGE_CAP_G
  );
  const goalMacroTargets = buildEndlessTargets(
    [1, 3, 7, 14, 30, 60],
    goalMacroDays.length,
    30
  );
  const goalMacroDates: Record<number, string | undefined> = {};
  for (const t of goalMacroTargets) {
    if (goalMacroDays[t - 1]) goalMacroDates[t] = goalMacroDays[t - 1].date;
  }

  // 5. Home-Cooked Raw-Ingredient Recipe Meals (encourages cooking with fresh ingredients at home)
  const recipeMealDatesList: string[] = [];
  for (const l of activeLogs) {
    const countOnDay = (l.meals || []).filter(m => m.method === 'recipe').length;
    for (let i = 0; i < countOnDay; i += 1) {
      recipeMealDatesList.push(l.date);
    }
  }
  const homeChefTargets = buildEndlessTargets(
    [1, 5, 15, 30, 60, 100, 180, 365],
    recipeMealDatesList.length,
    100
  );
  const homeChefDates: Record<number, string | undefined> = {};
  for (const t of homeChefTargets) {
    if (recipeMealDatesList[t - 1]) homeChefDates[t] = recipeMealDatesList[t - 1];
  }

  // 6. Personal Food & Recipe Library — strictly capped at 50 items
  const libraryTargets = [1, 3, 5, 10, 20, 35, 50];

  // 7. Repeatable Single-Day Workout Burn (>= 300 kcal per day: Lv.1 = 1x, Lv.2 = 3x, Lv.3 = 5x...)
  const burn300Days = activeLogs.filter(l => (l.workoutCalo || 0) >= 300);
  const burn300Targets = buildEndlessTargets(
    [1, 3, 5, 10, 20, 35, 50, 75, 100],
    burn300Days.length,
    25
  );
  const burn300Dates: Record<number, string | undefined> = {};
  for (const t of burn300Targets) {
    if (burn300Days[t - 1]) burn300Dates[t] = burn300Days[t - 1].date;
  }

  // 8. Repeatable Personal Workout Duration Goal (meeting user's targetWorkoutMinutes)
  const targetWorkoutSec = targetWorkoutMinutes * 60;
  const goalWorkoutDays = activeLogs.filter(l => (l.workoutDuration || 0) >= targetWorkoutSec);
  const goalWorkoutTargets = buildEndlessTargets(
    [1, 3, 5, 10, 20, 35, 50],
    goalWorkoutDays.length,
    25
  );
  const goalWorkoutDates: Record<number, string | undefined> = {};
  for (const t of goalWorkoutTargets) {
    if (goalWorkoutDays[t - 1]) goalWorkoutDates[t] = goalWorkoutDays[t - 1].date;
  }

  // 9. Active Training Streak
  const preliminaryWorkoutStreak = computeStreakDates(
    workoutDays.map(l => l.date),
    []
  ).best;
  const workoutStreakTargets = buildEndlessTargets(
    [3, 7, 14, 21, 30, 45, 60, 90, 120, 180, 365],
    preliminaryWorkoutStreak,
    90
  );
  const workoutStreak = computeStreakDates(
    workoutDays.map(l => l.date),
    workoutStreakTargets
  );

  // Neutral summary numbers (not an escalating deficit race)
  const rawCumulativeDeficit = completeLogs.reduce(
    (sum, l) => sum + (l.caloOut - l.caloIn),
    0
  );
  const rawCumulativeWorkout = workoutDays.reduce(
    (sum, l) => sum + (l.workoutCalo || 0),
    0
  );
  const workoutBurnTargets = buildEndlessTargets(
    [1000, 2500, 5000, 10000, 25000, 50000, 100000, 150000, 250000],
    rawCumulativeWorkout,
    100000
  );
  const workoutTotals = computeCumulativeDates(
    workoutDays.map(l => ({ date: l.date, delta: l.workoutCalo || 0 })),
    workoutBurnTargets
  );

  // Peak records
  let maxBurnLog: DailyLog | null = null;
  let longestWorkoutLog: DailyLog | null = null;

  for (const log of activeLogs) {
    if (!maxBurnLog || log.workoutCalo > maxBurnLog.workoutCalo) {
      maxBurnLog = log;
    }
    if (!longestWorkoutLog || log.workoutDuration > longestWorkoutLog.workoutDuration) {
      longestWorkoutLog = log;
    }
  }

  const maxSingleBurn = maxBurnLog?.workoutCalo || 0;

  // Protein consistency (using user goal)
  const proteinGoalDays = activeLogs.filter(l => l.protein >= targetProtein);
  const proteinTargets = buildEndlessTargets(
    [5, 14, 30, 60, 90, 120, 180, 365],
    proteinGoalDays.length,
    180
  );
  const proteinDates: Record<number, string | undefined> = {};
  for (const t of proteinTargets) {
    if (proteinGoalDays[t - 1]) proteinDates[t] = proteinGoalDays[t - 1].date;
  }

  // Long-term complete days
  const completeDayTargets = buildEndlessTargets(
    [7, 14, 30, 60, 90, 120, 180, 270, 365, 500, 730, 1000],
    completeLogs.length,
    365
  );
  const completeDayDates: Record<number, string | undefined> = {};
  for (const t of completeDayTargets) {
    if (completeLogs[t - 1]) completeDayDates[t] = completeLogs[t - 1].date;
  }

  const usedIcons = new Set<BadgeIconKey>();

  const badges: AchievementBadge[] = [
    ...expandTrackBadges(
      {
        trackId: 'goal-nutrition-days',
        category: 'deficit',
        currentValue: goalNutritionDays.length,
        targets: goalNutritionTargets,
        tones: ['emerald', 'gold'],
        icons: ['target', 'crosshair', 'award', 'star', 'gem', 'crown', 'sun', 'mountain'],
        milestoneDates: goalNutritionDates,
        repeatable: true,
        makeCopy: (target, level) => ({
          title: isVI
            ? `Đạt Mục Tiêu Calo & Đạm (${target} ngày)`
            : `Nutrition Goal (${target}×)`,
          subtitle: isVI
            ? `Cấp ${level} · Ăn cân bằng quanh ${fmtNum(targetCaloIn)} kcal & ≥${Math.round(targetProtein * 0.9)}g đạm (${target} lần)`
            : `Lv.${level} · Balanced ~${fmtNum(targetCaloIn)} kcal & protein goal (${target}×)`,
          heroMetric: `${target} ${isVI ? 'NGÀY' : 'DAYS'}`,
          progressLabel: `${Math.min(goalNutritionDays.length, target)}/${target} ${dayUnit}`,
        }),
      },
      usedIcons,
      0
    ),
    ...expandTrackBadges(
      {
        trackId: 'goal-macro-balance',
        category: 'deficit',
        currentValue: goalMacroDays.length,
        targets: goalMacroTargets,
        tones: ['emerald', 'gold'],
        icons: ['aperture', 'orbit', 'diamond', 'trophy', 'sparkles', 'rocket'],
        milestoneDates: goalMacroDates,
        repeatable: true,
        makeCopy: (target, level) => ({
          title: isVI
            ? `Cân Bằng 4 Nhóm Chất (${target} ngày)`
            : `4-Macro Balance (${target}×)`,
          subtitle: isVI
            ? `Cấp ${level} · P/C/F/Xơ đạt mục tiêu và ≤ mục tiêu +${MACRO_GOAL_OVERAGE_CAP_G}g (${target} ngày)`
            : `Lv.${level} · Hit P/C/F/Fiber goals within +${MACRO_GOAL_OVERAGE_CAP_G}g (${target}×)`,
          heroMetric: `P·C·F × ${target}`,
          progressLabel: `${Math.min(goalMacroDays.length, target)}/${target} ${dayUnit}`,
        }),
      },
      usedIcons,
      3
    ),
    ...expandTrackBadges(
      {
        trackId: 'deficit-streak',
        category: 'streak',
        currentValue: cappedDeficitBest,
        targets: deficitStreakTargets,
        tones: ['emerald', 'gold'],
        icons: ['flame', 'sunrise', 'sprout', 'compass', 'shield'],
        milestoneDates: deficitStreak.milestoneDates,
        capped: true,
        makeCopy: (target, level) => ({
          title: isVI
            ? `Duy Trì Cân Bằng ${target} Ngày`
            : `${target}-Day Healthy Balance`,
          subtitle: isVI
            ? `Cấp ${level} · Duy trì kiểm soát năng lượng lành mạnh (tối đa 30 ngày)`
            : `Lv.${level} · Steady energy balance (capped at 30 days)`,
          heroMetric: isVI ? `${target} NGÀY` : `${target} DAYS`,
          progressLabel: `${Math.min(cappedDeficitBest, target)}/${target} ${dayUnit}`,
        }),
      },
      usedIcons,
      6
    ),
    ...expandTrackBadges(
      {
        trackId: 'home-chef',
        category: 'longterm',
        currentValue: recipeMealDatesList.length,
        targets: homeChefTargets,
        tones: ['gold', 'emerald'],
        icons: ['chef-hat', 'utensils', 'salad', 'apple', 'wheat', 'cherry', 'nut', 'flower'],
        milestoneDates: homeChefDates,
        repeatable: true,
        makeCopy: (target, level) => ({
          title: isVI
            ? `Bếp Nhà Tự Nấu (${target} bữa)`
            : `Home-Cooked Chef (${target})`,
          subtitle: isVI
            ? `Cấp ${level} · Nấu ${target} bữa từ nguyên liệu thô (mục Tự nấu)`
            : `Lv.${level} · Cooked ${target} raw-ingredient meals at home`,
          heroMetric: `${target} ${isVI ? 'BỮA' : 'MEALS'}`,
          progressLabel: `${Math.min(recipeMealDatesList.length, target)}/${target} ${mealUnit}`,
        }),
      },
      usedIcons,
      9
    ),
    ...expandTrackBadges(
      {
        trackId: 'nutrition-habit',
        category: 'streak',
        currentValue: nutritionHabitStreak.best,
        targets: nutritionHabitTargets,
        tones: ['emerald', 'gold'],
        icons: ['lightbulb', 'timer', 'watch', 'calendar', 'clock', 'hourglass', 'milestone'],
        milestoneDates: nutritionHabitStreak.milestoneDates,
        makeCopy: (target, level) => ({
          title: isVI ? `Nhật Ký Đều Đặn ${target} Ngày` : `${target}-Day Logging Habit`,
          subtitle: isVI
            ? `Cấp ${level} · Ghi chép dinh dưỡng ${target} ngày liên tiếp`
            : `Lv.${level} · Logged nutrition ${target} consecutive days`,
          heroMetric: isVI ? `${target} NGÀY` : `${target} DAYS`,
          progressLabel: `${Math.min(nutritionHabitStreak.best, target)}/${target} ${dayUnit}`,
        }),
      },
      usedIcons,
      12
    ),
    ...expandTrackBadges(
      {
        trackId: 'workout-300-burn',
        category: 'workout',
        currentValue: burn300Days.length,
        targets: burn300Targets,
        tones: ['gold', 'emerald'],
        icons: [
          'zap',
          'bolt',
          'cloud-lightning',
          'flashlight',
          'activity',
          'heart-pulse',
          'gauge',
          'battery-charging',
          'tornado',
        ],
        milestoneDates: burn300Dates,
        repeatable: true,
        makeCopy: (target, level) => ({
          title: isVI
            ? `Đốt ≥300 kcal/Ngày (${target} lần)`
            : `300+ kcal Burn (${target}×)`,
          subtitle: isVI
            ? `Cấp ${level} · Tập luyện đốt ≥ 300 kcal trong 1 ngày (${target} lần)`
            : `Lv.${level} · Burned ≥ 300 workout kcal in a day (${target}×)`,
          heroMetric: `300+ × ${target}`,
          progressLabel: `${Math.min(burn300Days.length, target)}/${target} ${timesUnit}`,
        }),
      },
      usedIcons,
      15
    ),
    ...expandTrackBadges(
      {
        trackId: 'goal-workout-days',
        category: 'workout',
        currentValue: goalWorkoutDays.length,
        targets: goalWorkoutTargets,
        tones: ['gold', 'emerald'],
        icons: ['dumbbell', 'footprints', 'bike', 'biceps-flexed', 'person-standing', 'medal', 'sword'],
        milestoneDates: goalWorkoutDates,
        repeatable: true,
        makeCopy: (target, level) => ({
          title: isVI
            ? `Đạt Mục Tiêu Tập (${target} lần)`
            : `Workout Goal (${target}×)`,
          subtitle: isVI
            ? `Cấp ${level} · Tập ≥ ${targetWorkoutMinutes} phút theo mục tiêu (${target} lần)`
            : `Lv.${level} · Trained ≥ ${targetWorkoutMinutes} min target (${target}×)`,
          heroMetric: `${targetWorkoutMinutes}M × ${target}`,
          progressLabel: `${Math.min(goalWorkoutDays.length, target)}/${target} ${timesUnit}`,
        }),
      },
      usedIcons,
      18
    ),
    ...expandTrackBadges(
      {
        trackId: 'workout-streak',
        category: 'workout',
        currentValue: workoutStreak.best,
        targets: workoutStreakTargets,
        tones: ['gold', 'emerald'],
        icons: [
          'swords',
          'anchor',
          'ship',
          'plane',
          'wind',
          'waves',
          'atom',
          'pyramid',
          'castle',
          'binoculars',
          'telescope',
        ],
        milestoneDates: workoutStreak.milestoneDates,
        makeCopy: (target, level) => ({
          title: isVI ? `Chuỗi Vận Động ${target} Ngày` : `${target}-Day Active Streak`,
          subtitle: isVI
            ? `Cấp ${level} · ${target} ngày vận động liên tiếp`
            : `Lv.${level} · ${target} consecutive active days`,
          heroMetric: isVI ? `${target} BUỔI` : `${target} DAYS`,
          progressLabel: `${Math.min(workoutStreak.best, target)}/${target} ${dayUnit}`,
        }),
      },
      usedIcons,
      20
    ),
    ...expandTrackBadges(
      {
        trackId: 'workout-burn',
        category: 'workout',
        currentValue: workoutTotals.total,
        targets: workoutBurnTargets,
        tones: ['gold', 'emerald'],
        icons: ['route', 'map-pin', 'flag', 'earth', 'globe', 'infinity', 'dna', 'brain', 'radar'],
        milestoneDates: workoutTotals.milestoneDates,
        makeCopy: (target, level) => ({
          title: isVI ? `Tổng Đốt ${fmtNum(target)} kcal Tập` : `${fmtNum(target)} Workout Burn`,
          subtitle: isVI
            ? `Cấp ${level} · Calo tập luyện tích lũy`
            : `Lv.${level} · Cumulative workout kcal`,
          heroMetric: `${fmtNum(target)} KCAL`,
          progressLabel: `${fmtNum(Math.min(workoutTotals.total, target))} / ${fmtNum(target)}`,
        }),
      },
      usedIcons,
      22
    ),
    ...expandTrackBadges(
      {
        trackId: 'library-builder',
        category: 'longterm',
        currentValue: resolvedCustomCount,
        targets: libraryTargets,
        tones: ['gold', 'emerald'],
        icons: ['palmtree', 'trees', 'tent', 'backpack', 'key', 'ribbon', 'landmark'],
        milestoneDates: {},
        capped: true,
        makeCopy: (target, level) => ({
          title: isVI ? `Kho Món Riêng (${target} món)` : `Personal Kitchen (${target})`,
          subtitle: isVI
            ? `Cấp ${level} · Tự lưu ${target} món cá nhân (tối đa 50 món)`
            : `Lv.${level} · Saved ${target} custom foods (max 50)`,
          heroMetric: isVI ? `${target} MÓN` : `${target} ITEMS`,
          progressLabel: `${Math.min(resolvedCustomCount, target)}/${target}`,
        }),
      },
      usedIcons,
      24
    ),
    ...expandTrackBadges(
      {
        trackId: 'protein-pro',
        category: 'longterm',
        currentValue: proteinGoalDays.length,
        targets: proteinTargets,
        tones: ['emerald', 'gold'],
        icons: ['egg', 'fish', 'beef', 'wand-sparkles', 'satellite', 'clover', 'leaf', 'feather'],
        milestoneDates: proteinDates,
        repeatable: true,
        makeCopy: (target, level) => ({
          title: isVI ? `Đủ Đạm ${target} Ngày` : `${target}× Protein Target`,
          subtitle: isVI
            ? `Cấp ${level} · Đạt ≥ ${targetProtein}g đạm (${target} ngày)`
            : `Lv.${level} · Hit ≥ ${targetProtein}g protein (${target}×)`,
          heroMetric: `${targetProtein}G × ${target}`,
          progressLabel: `${Math.min(proteinGoalDays.length, target)}/${target} ${dayUnit}`,
        }),
      },
      usedIcons,
      2
    ),
    ...expandTrackBadges(
      {
        trackId: 'complete-days',
        category: 'longterm',
        currentValue: completeLogs.length,
        targets: completeDayTargets,
        tones: ['gold', 'emerald'],
        icons: [
          'cat',
          'dog',
          'turtle',
          'rabbit',
          'paw-print',
          'hexagon',
          'octagon',
          'pentagon',
          'sunset',
          'snowflake',
          'hammer',
          'pickaxe',
        ],
        milestoneDates: completeDayDates,
        makeCopy: (target, level) => ({
          title: isVI
            ? target >= 365
              ? `Đồng Hành ${target} Ngày (${Math.floor(target / 365)} Năm)`
              : `Ghi Chép Đủ ${target} Ngày`
            : target >= 365
            ? `${target} Complete Days (${Math.floor(target / 365)}Y)`
            : `${target} Complete Days`,
          subtitle: isVI
            ? `Cấp ${level} · Đủ dữ liệu Calo & WHOOP TDEE`
            : `Lv.${level} · Full Nutrition & TDEE tracked`,
          heroMetric: isVI ? `${target} NGÀY` : `${target} DAYS`,
          progressLabel: `${Math.min(completeLogs.length, target)}/${target} ${dayUnit}`,
        }),
      },
      usedIcons,
      5
    ),
  ];

  const trackIds = Array.from(new Set(badges.map(b => b.trackId)));
  const unlockedTracksCount = trackIds.filter(tid =>
    badges.some(b => b.trackId === tid && b.unlocked)
  ).length;

  const notableStats: NotableStatRecord[] = [
    {
      id: 'goal-aligned-days',
      label: isVI ? 'Ngày đạt mục tiêu' : 'Goal-Aligned Days',
      valueLabel: `${goalNutritionDays.length} ${dayUnit}`,
      date: goalNutritionDays[goalNutritionDays.length - 1]?.date,
      tone: 'emerald',
      shape: 'hexagon',
      iconKey: 'target',
    },
    {
      id: 'home-cooked-meals',
      label: isVI ? 'Bữa tự nấu bếp nhà' : 'Home-Cooked Meals',
      valueLabel: `${recipeMealDatesList.length} ${mealUnit}`,
      date: recipeMealDatesList[recipeMealDatesList.length - 1],
      tone: 'emerald',
      shape: 'shield',
      iconKey: 'chef-hat',
    },
    {
      id: 'peak-workout-burn',
      label: isVI ? 'Buổi đốt calo cao nhất' : 'Peak Single-Day Burn',
      valueLabel: `${fmtNum(maxSingleBurn)} kcal`,
      date: maxBurnLog?.date,
      tone: 'gold',
      shape: 'octagon',
      iconKey: 'activity',
    },
    {
      id: 'longest-workout',
      label: isVI ? 'Thời gian tập lâu nhất' : 'Longest Session',
      valueLabel: formatWorkoutDurationHMS(longestWorkoutLog?.workoutDuration || 0),
      date: longestWorkoutLog?.date,
      tone: 'gold',
      shape: 'octagon',
      iconKey: 'dumbbell',
    },
  ];

  return {
    currentDeficitStreak: Math.min(deficitStreak.current, 30),
    bestDeficitStreak: cappedDeficitBest,
    currentWorkoutStreak: workoutStreak.current,
    bestWorkoutStreak: workoutStreak.best,
    cumulativeDeficitKcal: Math.max(0, Math.round(rawCumulativeDeficit)),
    cumulativeWorkoutCalo: workoutTotals.total,
    totalCompleteDays: completeLogs.length,
    totalWorkoutDays: workoutDays.length,
    proteinTargetGrams: targetProtein,
    goalAlignedDays: goalNutritionDays.length,
    homeCookedMealsCount: recipeMealDatesList.length,
    burn300Count: burn300Days.length,
    unlockedTracksCount,
    totalTracksCount: trackIds.length,
    unlockedCount: badges.filter(b => b.unlocked).length,
    totalCount: badges.length,
    notableStats,
    badges,
  };
}
