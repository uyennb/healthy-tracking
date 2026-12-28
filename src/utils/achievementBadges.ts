import { differenceInCalendarDays, parseISO } from 'date-fns';
import { DailyLog, Language, UserProfile } from '../types/health';
import { formatWorkoutDurationHMS, hasCompleteEnergyBalanceData, hasRecordedNutrition } from './dateUtils';
import { getCustomFoods } from '../data/foodDatabase';
import { WhoopBadgeShape, WhoopBadgeTone } from '../components/common/WhoopBadgeIcon';

export type BadgeIconKey =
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
];

function expandTrackBadges(spec: TrackTierSpec, reserveOffset = 0): AchievementBadge[] {
  return spec.targets.map((target, idx) => {
    const level = idx + 1;
    const unlocked = spec.currentValue >= target;
    const copy = spec.makeCopy(target, level);
    const tone = spec.tones[idx % spec.tones.length];
    const iconKey =
      idx < spec.icons.length
        ? spec.icons[idx]
        : PERPETUAL_RESERVE_ICONS[(reserveOffset + (idx - spec.icons.length)) % PERPETUAL_RESERVE_ICONS.length];

    return {
      id: `${spec.trackId}-${target}`,
      trackId: spec.trackId,
      level,
      category: spec.category,
      shape: CATEGORY_SHAPE_MAP[spec.category],
      tone,
      iconKey,
      title: copy.title,
      subtitle: copy.subtitle,
      heroMetric: copy.heroMetric,
      unlocked,
      progressPct: Math.min(100, Math.round((spec.currentValue / target) * 100)),
      progressLabel: copy.progressLabel,
      unlockedDate: spec.milestoneDates[target],
    };
  });
}

/**
 * Evaluates an endless multi-tier badge library (68+ progressive tiers + perpetual
 * dynamic tiers) plus WHOOP-style Notable Stats from DailyLogs + Profile.
 */
export function evaluateBadges(
  logs: DailyLog[],
  profile?: Partial<UserProfile> | null,
  language: Language = 'vi',
  customFoodsCount?: number
): AchievementSummary {
  const isVI = language === 'vi';
  const fmtNum = (n: number) => Math.round(n).toLocaleString(isVI ? 'vi-VN' : 'en-US');
  const dayUnit = isVI ? 'ngày' : 'days';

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

  // Nutrition logging habit streak (prioritizes daily consistency over extreme targets)
  const preliminaryNutritionStreak = computeStreakDates(
    nutritionLogs.map(l => l.date),
    []
  ).best;
  const nutritionHabitTargets = buildEndlessTargets(
    [3, 7, 14, 21, 30, 60, 90, 180, 365],
    preliminaryNutritionStreak,
    90
  );
  const nutritionHabitStreak = computeStreakDates(
    nutritionLogs.map(l => l.date),
    nutritionHabitTargets
  );

  // Personal Food & Recipe Library Milestones
  const libraryTargets = buildEndlessTargets(
    [1, 3, 5, 10, 20, 35, 50],
    resolvedCustomCount,
    25
  );

  // Best streak upper-bound pass first, then dynamic endless targets
  const preliminaryDeficitStreak = computeStreakDates(
    deficitDays.map(l => l.date),
    []
  ).best;
  const deficitStreakTargets = buildEndlessTargets(
    [3, 7, 14, 21, 30, 45, 60, 90, 120, 180, 270, 365],
    preliminaryDeficitStreak,
    90
  );
  const deficitStreak = computeStreakDates(
    deficitDays.map(l => l.date),
    deficitStreakTargets
  );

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

  const rawCumulativeDeficit = completeLogs.reduce(
    (sum, l) => sum + (l.caloOut - l.caloIn),
    0
  );
  const deficitTargets = buildEndlessTargets(
    [3500, 7700, 15400, 23100, 38500, 53900, 77000, 115500, 154000],
    Math.max(0, rawCumulativeDeficit),
    38500
  );
  const deficitTotals = computeCumulativeDates(
    completeLogs.map(l => ({ date: l.date, delta: l.caloOut - l.caloIn })),
    deficitTargets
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
  let bestDeficitLog: DailyLog | null = null;
  let maxProteinLog: DailyLog | null = null;

  for (const log of activeLogs) {
    if (!maxBurnLog || log.workoutCalo > maxBurnLog.workoutCalo) {
      maxBurnLog = log;
    }
    if (!longestWorkoutLog || log.workoutDuration > longestWorkoutLog.workoutDuration) {
      longestWorkoutLog = log;
    }
    if (!maxProteinLog || log.protein > maxProteinLog.protein) {
      maxProteinLog = log;
    }
    if (hasCompleteEnergyBalanceData(log)) {
      const def = log.caloOut - log.caloIn;
      const curBestDef = bestDeficitLog ? bestDeficitLog.caloOut - bestDeficitLog.caloIn : -Infinity;
      if (def > curBestDef) {
        bestDeficitLog = log;
      }
    }
  }

  const maxSingleBurn = maxBurnLog?.workoutCalo || 0;

  // Protein consistency
  const refWeight = profile?.weight && profile.weight > 0 ? profile.weight : 54;
  const proteinTargetGrams = Math.max(80, Math.round(refWeight * 1.5));
  const proteinGoalDays = activeLogs.filter(l => l.protein >= proteinTargetGrams);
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

  const badges: AchievementBadge[] = [
    ...expandTrackBadges(
      {
        trackId: 'deficit-streak',
        category: 'streak',
        currentValue: deficitStreak.best,
        targets: deficitStreakTargets,
        tones: ['emerald', 'gold'],
        icons: [
          'flame',
          'trophy',
          'sunrise',
          'sprout',
          'sun',
          'compass',
          'shield',
          'gem',
          'mountain',
          'orbit',
          'star',
          'crown',
        ],
        milestoneDates: deficitStreak.milestoneDates,
        makeCopy: (target, level) => ({
          title: isVI ? `Chuỗi Thâm Hụt ${target} Ngày` : `${target}-Day Deficit Streak`,
          subtitle: isVI
            ? `Cấp ${level} · ${target} ngày thâm hụt liên tiếp`
            : `Lv.${level} · ${target} consecutive deficit days`,
          heroMetric: isVI ? `${target} NGÀY` : `${target} DAYS`,
          progressLabel: `${Math.min(deficitStreak.best, target)}/${target} ${dayUnit}`,
        }),
      },
      0
    ),
    ...expandTrackBadges(
      {
        trackId: 'fat-loss',
        category: 'deficit',
        currentValue: deficitTotals.total,
        targets: deficitTargets,
        tones: ['emerald', 'gold'],
        icons: [
          'zap',
          'award',
          'bolt',
          'cloud-lightning',
          'target',
          'diamond',
          'rocket',
          'pyramid',
          'castle',
        ],
        milestoneDates: deficitTotals.milestoneDates,
        makeCopy: (target, level) => {
          const kgEq = Number((target / 7700).toFixed(1));
          return {
            title: isVI
              ? `Thâm Hụt ${fmtNum(target)} kcal (~${kgEq} kg)`
              : `${fmtNum(target)} kcal Deficit (~${kgEq} kg)`,
            subtitle: isVI
              ? `Cấp ${level} · Tích lũy đốt ~${kgEq} kg mỡ`
              : `Lv.${level} · Cumulative ~${kgEq} kg equivalent`,
            heroMetric: `-${fmtNum(target)} KCAL`,
            progressLabel: `${fmtNum(Math.min(deficitTotals.total, target))} / ${fmtNum(target)}`,
          };
        },
      },
      4
    ),
    ...expandTrackBadges(
      {
        trackId: 'workout-streak',
        category: 'workout',
        currentValue: workoutStreak.best,
        targets: workoutStreakTargets,
        tones: ['gold', 'emerald'],
        icons: [
          'dumbbell',
          'footprints',
          'bike',
          'biceps-flexed',
          'person-standing',
          'sword',
          'swords',
          'anchor',
          'ship',
          'plane',
          'medal',
        ],
        milestoneDates: workoutStreak.milestoneDates,
        makeCopy: (target, level) => ({
          title: isVI ? `Chuỗi Tập ${target} Ngày` : `${target}-Day Training Streak`,
          subtitle: isVI
            ? `Cấp ${level} · ${target} ngày tập liên tiếp`
            : `Lv.${level} · ${target} consecutive active days`,
          heroMetric: isVI ? `${target} BUỔI` : `${target} DAYS`,
          progressLabel: `${Math.min(workoutStreak.best, target)}/${target} ${dayUnit}`,
        }),
      },
      8
    ),
    ...expandTrackBadges(
      {
        trackId: 'workout-burn',
        category: 'workout',
        currentValue: workoutTotals.total,
        targets: workoutBurnTargets,
        tones: ['gold', 'emerald'],
        icons: [
          'activity',
          'heart-pulse',
          'gauge',
          'battery-charging',
          'wind',
          'waves',
          'tornado',
          'atom',
          'sparkles',
        ],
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
      12
    ),
    ...expandTrackBadges(
      {
        trackId: 'nutrition-habit',
        category: 'streak',
        currentValue: nutritionHabitStreak.best,
        targets: nutritionHabitTargets,
        tones: ['emerald', 'gold'],
        icons: [
          'lightbulb',
          'timer',
          'watch',
          'flashlight',
          'crosshair',
          'aperture',
          'wand-sparkles',
          'clover',
          'trees',
        ],
        milestoneDates: nutritionHabitStreak.milestoneDates,
        makeCopy: (target, level) => ({
          title: isVI ? `Nhật Ký Đều Đặn ${target} Ngày` : `${target}-Day Logging Habit`,
          subtitle: isVI
            ? `Cấp ${level} · Duy trì ghi chép dinh dưỡng ${target} ngày liên tiếp`
            : `Lv.${level} · Logged nutrition ${target} consecutive days`,
          heroMetric: isVI ? `${target} NGÀY` : `${target} DAYS`,
          progressLabel: `${Math.min(nutritionHabitStreak.best, target)}/${target} ${dayUnit}`,
        }),
      },
      12
    ),
    ...expandTrackBadges(
      {
        trackId: 'library-builder',
        category: 'longterm',
        currentValue: resolvedCustomCount,
        targets: libraryTargets,
        tones: ['gold', 'emerald'],
        icons: ['flower', 'leaf', 'palmtree', 'tent', 'backpack', 'key', 'ribbon'],
        milestoneDates: {},
        makeCopy: (target, level) => ({
          title: isVI ? `Kho Món Riêng (${target} món)` : `Personal Kitchen (${target})`,
          subtitle: isVI
            ? `Cấp ${level} · Tự lưu ${target} món & công thức cá nhân`
            : `Lv.${level} · Saved ${target} custom foods & recipes`,
          heroMetric: isVI ? `${target} MÓN` : `${target} ITEMS`,
          progressLabel: `${Math.min(resolvedCustomCount, target)}/${target}`,
        }),
      },
      16
    ),
    ...expandTrackBadges(
      {
        trackId: 'protein-pro',
        category: 'longterm',
        currentValue: proteinGoalDays.length,
        targets: proteinTargets,
        tones: ['emerald', 'gold'],
        icons: ['egg', 'fish', 'beef', 'salad', 'apple', 'wheat', 'cherry', 'nut'],
        milestoneDates: proteinDates,
        makeCopy: (target, level) => ({
          title: isVI ? `Đủ Đạm ${target} Ngày` : `${target}× Protein Target`,
          subtitle: isVI
            ? `Cấp ${level} · Đạt ≥ ${proteinTargetGrams}g đạm`
            : `Lv.${level} · Hit ≥ ${proteinTargetGrams}g protein`,
          heroMetric: `${proteinTargetGrams}G × ${target}`,
          progressLabel: `${Math.min(proteinGoalDays.length, target)}/${target} ${dayUnit}`,
        }),
      },
      20
    ),
    ...expandTrackBadges(
      {
        trackId: 'complete-days',
        category: 'longterm',
        currentValue: completeLogs.length,
        targets: completeDayTargets,
        tones: ['gold', 'emerald'],
        icons: [
          'calendar',
          'clock',
          'hourglass',
          'milestone',
          'route',
          'map-pin',
          'flag',
          'binoculars',
          'telescope',
          'earth',
          'globe',
          'infinity',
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
      24
    ),
  ];

  const bestDeficitVal =
    bestDeficitLog ? Math.round(bestDeficitLog.caloOut - bestDeficitLog.caloIn) : 0;

  const notableStats: NotableStatRecord[] = [
    {
      id: 'best-deficit-day',
      label: isVI ? 'Thâm hụt cao nhất 1 ngày' : 'Best Single-Day Deficit',
      valueLabel:
        bestDeficitVal >= 0
          ? `-${fmtNum(bestDeficitVal)} kcal`
          : `+${fmtNum(Math.abs(bestDeficitVal))} kcal`,
      date: bestDeficitLog?.date,
      tone: 'emerald',
      shape: 'hexagon',
      iconKey: 'flame',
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
    {
      id: 'max-protein-day',
      label: isVI ? 'Đạm cao nhất 1 ngày' : 'Highest Daily Protein',
      valueLabel: `${maxProteinLog?.protein || 0} g`,
      date: maxProteinLog?.date,
      tone: 'emerald',
      shape: 'shield',
      iconKey: 'shield',
    },
  ];

  return {
    currentDeficitStreak: deficitStreak.current,
    bestDeficitStreak: deficitStreak.best,
    currentWorkoutStreak: workoutStreak.current,
    bestWorkoutStreak: workoutStreak.best,
    cumulativeDeficitKcal: deficitTotals.total,
    cumulativeWorkoutCalo: workoutTotals.total,
    totalCompleteDays: completeLogs.length,
    totalWorkoutDays: workoutDays.length,
    proteinTargetGrams,
    unlockedCount: badges.filter(b => b.unlocked).length,
    totalCount: badges.length,
    notableStats,
    badges,
  };
}
