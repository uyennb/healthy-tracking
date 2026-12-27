import { differenceInCalendarDays, parseISO } from 'date-fns';
import { DailyLog, Language, UserProfile } from '../types/health';
import { hasCompleteEnergyBalanceData } from './dateUtils';
import { WhoopBadgeTone } from '../components/common/WhoopBadgeIcon';

export type BadgeIconKey =
  | 'flame'
  | 'trophy'
  | 'zap'
  | 'award'
  | 'dumbbell'
  | 'activity'
  | 'shield'
  | 'sparkles';

export interface AchievementBadge {
  id: string;
  category: 'streak' | 'deficit' | 'workout' | 'nutrition';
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

export interface AchievementSummary {
  currentDeficitStreak: number;
  bestDeficitStreak: number;
  currentWorkoutStreak: number;
  bestWorkoutStreak: number;
  cumulativeDeficitKcal: number;
  totalCompleteDays: number;
  totalWorkoutDays: number;
  proteinTargetGrams: number;
  unlockedCount: number;
  totalCount: number;
  badges: AchievementBadge[];
}

function computeConsecutiveStreak(sortedAscDates: string[]): {
  current: number;
  best: number;
  latestMilestone3Date?: string;
  latestMilestone7Date?: string;
} {
  if (sortedAscDates.length === 0) {
    return { current: 0, best: 0 };
  }

  let best = 0;
  let run = 0;
  let prevDate: Date | null = null;
  let first3Date: string | undefined;
  let first7Date: string | undefined;

  for (const dStr of sortedAscDates) {
    try {
      const cur = parseISO(dStr);
      if (prevDate && differenceInCalendarDays(cur, prevDate) === 1) {
        run += 1;
      } else {
        run = 1;
      }
      if (run > best) best = run;
      if (run >= 3 && !first3Date) first3Date = dStr;
      if (run >= 7 && !first7Date) first7Date = dStr;
      prevDate = cur;
    } catch {
      run = 0;
      prevDate = null;
    }
  }

  return {
    current: run,
    best,
    latestMilestone3Date: first3Date,
    latestMilestone7Date: first7Date,
  };
}

/**
 * Evaluates user achievements, streaks, and milestones from real DailyLogs + Profile.
 */
export function evaluateBadges(
  logs: DailyLog[],
  profile?: Partial<UserProfile> | null,
  language: Language = 'vi'
): AchievementSummary {
  const isVI = language === 'vi';
  const activeLogs = logs
    .filter(l => !l.deletedAt)
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date));

  const completeLogs = activeLogs.filter(l => hasCompleteEnergyBalanceData(l));
  const deficitDays = completeLogs.filter(l => l.caloIn <= l.caloOut);
  const workoutDays = activeLogs.filter(l => l.workoutDuration > 0 || l.workoutCalo > 0);

  const deficitStreakInfo = computeConsecutiveStreak(deficitDays.map(l => l.date));
  const workoutStreakInfo = computeConsecutiveStreak(workoutDays.map(l => l.date));

  // Cumulative net deficit across complete days (caloOut - caloIn, floored at 0 overall for milestone progress)
  let runningDeficit = 0;
  let hit3500Date: string | undefined;
  let hit7700Date: string | undefined;
  for (const log of completeLogs) {
    runningDeficit += log.caloOut - log.caloIn;
    if (runningDeficit >= 3500 && !hit3500Date) hit3500Date = log.date;
    if (runningDeficit >= 7700 && !hit7700Date) hit7700Date = log.date;
  }
  const cumulativeDeficitKcal = Math.max(0, Math.round(runningDeficit));

  // Max workout burn in a single day
  let maxBurnLog: DailyLog | null = null;
  for (const log of workoutDays) {
    if (!maxBurnLog || log.workoutCalo > maxBurnLog.workoutCalo) {
      maxBurnLog = log;
    }
  }
  const maxSingleBurn = maxBurnLog?.workoutCalo || 0;

  // Protein consistency: >= max(80g, 1.5g/kg weight)
  const refWeight = profile?.weight && profile.weight > 0 ? profile.weight : 54;
  const proteinTargetGrams = Math.max(80, Math.round(refWeight * 1.5));
  const proteinGoalDays = activeLogs.filter(l => l.protein >= proteinTargetGrams);

  const fmtNum = (n: number) => Math.round(n).toLocaleString(isVI ? 'vi-VN' : 'en-US');

  const badges: AchievementBadge[] = [
    {
      id: 'deficit-streak-3',
      category: 'streak',
      tone: 'emerald',
      iconKey: 'flame',
      title: isVI ? 'Khởi Động Thâm Hụt' : '3-Day Deficit Streak',
      subtitle: isVI ? '3 ngày thâm hụt calo liên tiếp' : '3 consecutive deficit days',
      heroMetric: isVI ? '3 NGÀY' : '3 DAYS',
      unlocked: deficitStreakInfo.best >= 3,
      progressPct: Math.min(100, Math.round((deficitStreakInfo.best / 3) * 100)),
      progressLabel: `${Math.min(deficitStreakInfo.best, 3)}/3 ${isVI ? 'ngày' : 'days'}`,
      unlockedDate: deficitStreakInfo.latestMilestone3Date,
    },
    {
      id: 'deficit-streak-7',
      category: 'streak',
      tone: 'gold',
      iconKey: 'trophy',
      title: isVI ? 'Kỷ Luật Tuần Vàng' : '7-Day Gold Streak',
      subtitle: isVI ? '7 ngày thâm hụt calo liên tiếp' : '7 consecutive deficit days',
      heroMetric: isVI ? '7 NGÀY' : '7 DAYS',
      unlocked: deficitStreakInfo.best >= 7,
      progressPct: Math.min(100, Math.round((deficitStreakInfo.best / 7) * 100)),
      progressLabel: `${Math.min(deficitStreakInfo.best, 7)}/7 ${isVI ? 'ngày' : 'days'}`,
      unlockedDate: deficitStreakInfo.latestMilestone7Date,
    },
    {
      id: 'fat-loss-3500',
      category: 'deficit',
      tone: 'emerald',
      iconKey: 'zap',
      title: isVI ? 'Đốt 3.500 kcal' : '3,500 kcal Burned',
      subtitle: isVI ? 'Tích lũy thâm hụt ~0,5 kg mỡ' : 'Cumulative ~0.5 kg fat equivalent',
      heroMetric: '-3,500 KCAL',
      unlocked: cumulativeDeficitKcal >= 3500,
      progressPct: Math.min(100, Math.round((cumulativeDeficitKcal / 3500) * 100)),
      progressLabel: `${fmtNum(Math.min(cumulativeDeficitKcal, 3500))} / ${fmtNum(3500)}`,
      unlockedDate: hit3500Date,
    },
    {
      id: 'fat-loss-7700',
      category: 'deficit',
      tone: 'gold',
      iconKey: 'award',
      title: isVI ? 'Cột Mốc 7.700 kcal' : '7,700 kcal Milestone',
      subtitle: isVI ? 'Tích lũy thâm hụt ~1 kg mỡ' : 'Cumulative ~1.0 kg fat equivalent',
      heroMetric: '-7,700 KCAL',
      unlocked: cumulativeDeficitKcal >= 7700,
      progressPct: Math.min(100, Math.round((cumulativeDeficitKcal / 7700) * 100)),
      progressLabel: `${fmtNum(Math.min(cumulativeDeficitKcal, 7700))} / ${fmtNum(7700)}`,
      unlockedDate: hit7700Date,
    },
    {
      id: 'workout-streak-3',
      category: 'workout',
      tone: 'violet',
      iconKey: 'dumbbell',
      title: isVI ? 'Chuỗi Tập 3 Ngày' : '3-Day Training Streak',
      subtitle: isVI ? '3 ngày tập luyện liên tiếp' : '3 consecutive active workout days',
      heroMetric: isVI ? '3 BUỔI' : '3 SESSIONS',
      unlocked: workoutStreakInfo.best >= 3,
      progressPct: Math.min(100, Math.round((workoutStreakInfo.best / 3) * 100)),
      progressLabel: `${Math.min(workoutStreakInfo.best, 3)}/3 ${isVI ? 'ngày' : 'days'}`,
      unlockedDate: workoutStreakInfo.latestMilestone3Date,
    },
    {
      id: 'workout-500',
      category: 'workout',
      tone: 'coral',
      iconKey: 'activity',
      title: isVI ? 'Bùng Nổ 500 kcal' : '500 kcal Session',
      subtitle: isVI ? 'Đốt ≥ 500 kcal tập trong 1 ngày' : 'Burn ≥ 500 kcal in a single day',
      heroMetric: `${fmtNum(Math.max(maxSingleBurn, 500))} KCAL`,
      unlocked: maxSingleBurn >= 500,
      progressPct: Math.min(100, Math.round((maxSingleBurn / 500) * 100)),
      progressLabel: `${fmtNum(Math.min(maxSingleBurn, 500))} / 500 kcal`,
      unlockedDate: maxSingleBurn >= 500 ? maxBurnLog?.date : undefined,
    },
    {
      id: 'protein-pro-5',
      category: 'nutrition',
      tone: 'blue',
      iconKey: 'shield',
      title: isVI ? 'Đủ Đạm 5 Ngày' : '5× Protein Target',
      subtitle: isVI
        ? `Đạt ≥ ${proteinTargetGrams}g đạm trong 5 ngày`
        : `Hit ≥ ${proteinTargetGrams}g protein on 5 days`,
      heroMetric: `${proteinTargetGrams}G × 5`,
      unlocked: proteinGoalDays.length >= 5,
      progressPct: Math.min(100, Math.round((proteinGoalDays.length / 5) * 100)),
      progressLabel: `${Math.min(proteinGoalDays.length, 5)}/5 ${isVI ? 'ngày' : 'days'}`,
      unlockedDate: proteinGoalDays[4]?.date,
    },
    {
      id: 'tracker-consistent-14',
      category: 'nutrition',
      tone: 'gold',
      iconKey: 'sparkles',
      title: isVI ? 'Bền Bỉ 14 Ngày' : '14 Complete Days',
      subtitle: isVI ? '14 ngày đủ dữ liệu Calo & WHOOP TDEE' : '14 days with full Nutrition & TDEE',
      heroMetric: isVI ? '14 NGÀY' : '14 DAYS',
      unlocked: completeLogs.length >= 14,
      progressPct: Math.min(100, Math.round((completeLogs.length / 14) * 100)),
      progressLabel: `${Math.min(completeLogs.length, 14)}/14 ${isVI ? 'ngày' : 'days'}`,
      unlockedDate: completeLogs[13]?.date,
    },
  ];

  return {
    currentDeficitStreak: deficitStreakInfo.current,
    bestDeficitStreak: deficitStreakInfo.best,
    currentWorkoutStreak: workoutStreakInfo.current,
    bestWorkoutStreak: workoutStreakInfo.best,
    cumulativeDeficitKcal,
    totalCompleteDays: completeLogs.length,
    totalWorkoutDays: workoutDays.length,
    proteinTargetGrams,
    unlockedCount: badges.filter(b => b.unlocked).length,
    totalCount: badges.length,
    badges,
  };
}
