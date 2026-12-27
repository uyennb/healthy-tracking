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
  | 'sparkles'
  | 'crown'
  | 'medal'
  | 'target'
  | 'calendar';

export type BadgeCategory = 'streak' | 'deficit' | 'workout' | 'longterm';

export interface AchievementBadge {
  id: string;
  category: BadgeCategory;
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
  cumulativeWorkoutCalo: number;
  totalCompleteDays: number;
  totalWorkoutDays: number;
  proteinTargetGrams: number;
  unlockedCount: number;
  totalCount: number;
  badges: AchievementBadge[];
}

function computeConsecutiveStreak(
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

function firstCumulativeDate(
  items: { date: string; delta: number }[],
  thresholds: number[]
): { total: number; milestoneDates: Record<number, string | undefined> } {
  const milestoneDates: Record<number, string | undefined> = {};
  let running = 0;
  for (const item of items) {
    running += item.delta;
    for (const threshold of thresholds) {
      if (running >= threshold && !milestoneDates[threshold]) {
        milestoneDates[threshold] = item.date;
      }
    }
  }
  return { total: Math.max(0, Math.round(running)), milestoneDates };
}

/**
 * Evaluates 20 short- and long-term user achievements from real DailyLogs + Profile.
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

  const deficitStreak = computeConsecutiveStreak(
    deficitDays.map(l => l.date),
    [3, 7, 21, 30]
  );
  const workoutStreak = computeConsecutiveStreak(
    workoutDays.map(l => l.date),
    [3, 14]
  );

  const deficitTotals = firstCumulativeDate(
    completeLogs.map(l => ({ date: l.date, delta: l.caloOut - l.caloIn })),
    [3500, 7700, 23100, 38500, 77000]
  );
  const cumulativeDeficitKcal = deficitTotals.total;

  const workoutTotals = firstCumulativeDate(
    workoutDays.map(l => ({ date: l.date, delta: l.workoutCalo || 0 })),
    [10000]
  );
  const cumulativeWorkoutCalo = workoutTotals.total;

  let maxBurnLog: DailyLog | null = null;
  for (const log of workoutDays) {
    if (!maxBurnLog || log.workoutCalo > maxBurnLog.workoutCalo) {
      maxBurnLog = log;
    }
  }
  const maxSingleBurn = maxBurnLog?.workoutCalo || 0;

  const refWeight = profile?.weight && profile.weight > 0 ? profile.weight : 54;
  const proteinTargetGrams = Math.max(80, Math.round(refWeight * 1.5));
  const proteinGoalDays = activeLogs.filter(l => l.protein >= proteinTargetGrams);

  const fmtNum = (n: number) => Math.round(n).toLocaleString(isVI ? 'vi-VN' : 'en-US');
  const dayUnit = isVI ? 'ngày' : 'days';

  const badges: AchievementBadge[] = [
    // ================= 1. DEFICIT STREAKS (4) =================
    {
      id: 'deficit-streak-3',
      category: 'streak',
      tone: 'emerald',
      iconKey: 'flame',
      title: isVI ? 'Khởi Động Thâm Hụt' : '3-Day Deficit Streak',
      subtitle: isVI ? '3 ngày thâm hụt calo liên tiếp' : '3 consecutive deficit days',
      heroMetric: isVI ? '3 NGÀY' : '3 DAYS',
      unlocked: deficitStreak.best >= 3,
      progressPct: Math.min(100, Math.round((deficitStreak.best / 3) * 100)),
      progressLabel: `${Math.min(deficitStreak.best, 3)}/3 ${dayUnit}`,
      unlockedDate: deficitStreak.milestoneDates[3],
    },
    {
      id: 'deficit-streak-7',
      category: 'streak',
      tone: 'gold',
      iconKey: 'trophy',
      title: isVI ? 'Kỷ Luật Tuần Vàng' : '7-Day Gold Streak',
      subtitle: isVI ? '7 ngày thâm hụt calo liên tiếp' : '7 consecutive deficit days',
      heroMetric: isVI ? '7 NGÀY' : '7 DAYS',
      unlocked: deficitStreak.best >= 7,
      progressPct: Math.min(100, Math.round((deficitStreak.best / 7) * 100)),
      progressLabel: `${Math.min(deficitStreak.best, 7)}/7 ${dayUnit}`,
      unlockedDate: deficitStreak.milestoneDates[7],
    },
    {
      id: 'deficit-streak-21',
      category: 'streak',
      tone: 'emerald',
      iconKey: 'flame',
      title: isVI ? 'Thói Quen 21 Ngày' : '21-Day Habit Streak',
      subtitle: isVI ? '21 ngày thâm hụt liên tiếp' : '21 consecutive deficit days',
      heroMetric: isVI ? '21 NGÀY' : '21 DAYS',
      unlocked: deficitStreak.best >= 21,
      progressPct: Math.min(100, Math.round((deficitStreak.best / 21) * 100)),
      progressLabel: `${Math.min(deficitStreak.best, 21)}/21 ${dayUnit}`,
      unlockedDate: deficitStreak.milestoneDates[21],
    },
    {
      id: 'deficit-streak-30',
      category: 'streak',
      tone: 'gold',
      iconKey: 'crown',
      title: isVI ? 'Chuỗi Thép 30 Ngày' : '30-Day Iron Streak',
      subtitle: isVI ? 'Trọn 1 tháng thâm hụt liên tiếp' : '30 consecutive deficit days',
      heroMetric: isVI ? '30 NGÀY' : '30 DAYS',
      unlocked: deficitStreak.best >= 30,
      progressPct: Math.min(100, Math.round((deficitStreak.best / 30) * 100)),
      progressLabel: `${Math.min(deficitStreak.best, 30)}/30 ${dayUnit}`,
      unlockedDate: deficitStreak.milestoneDates[30],
    },

    // ================= 2. CUMULATIVE DEFICIT MILESTONES (5) =================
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
      unlockedDate: deficitTotals.milestoneDates[3500],
    },
    {
      id: 'fat-loss-7700',
      category: 'deficit',
      tone: 'gold',
      iconKey: 'award',
      title: isVI ? 'Cột Mốc 1 kg (7.700)' : '7,700 kcal (1 kg)',
      subtitle: isVI ? 'Tích lũy thâm hụt ~1 kg mỡ' : 'Cumulative ~1.0 kg fat equivalent',
      heroMetric: '-7,700 KCAL',
      unlocked: cumulativeDeficitKcal >= 7700,
      progressPct: Math.min(100, Math.round((cumulativeDeficitKcal / 7700) * 100)),
      progressLabel: `${fmtNum(Math.min(cumulativeDeficitKcal, 7700))} / ${fmtNum(7700)}`,
      unlockedDate: deficitTotals.milestoneDates[7700],
    },
    {
      id: 'fat-loss-23100',
      category: 'deficit',
      tone: 'emerald',
      iconKey: 'zap',
      title: isVI ? 'Cột Mốc 3 kg (23.100)' : '23,100 kcal (3 kg)',
      subtitle: isVI ? 'Tích lũy thâm hụt ~3 kg mỡ' : 'Cumulative ~3.0 kg fat equivalent',
      heroMetric: '-23,100 KCAL',
      unlocked: cumulativeDeficitKcal >= 23100,
      progressPct: Math.min(100, Math.round((cumulativeDeficitKcal / 23100) * 100)),
      progressLabel: `${fmtNum(Math.min(cumulativeDeficitKcal, 23100))} / ${fmtNum(23100)}`,
      unlockedDate: deficitTotals.milestoneDates[23100],
    },
    {
      id: 'fat-loss-38500',
      category: 'deficit',
      tone: 'gold',
      iconKey: 'target',
      title: isVI ? 'Cột Mốc 5 kg (38.500)' : '38,500 kcal (5 kg)',
      subtitle: isVI ? 'Tích lũy thâm hụt ~5 kg mỡ' : 'Cumulative ~5.0 kg fat equivalent',
      heroMetric: '-38,500 KCAL',
      unlocked: cumulativeDeficitKcal >= 38500,
      progressPct: Math.min(100, Math.round((cumulativeDeficitKcal / 38500) * 100)),
      progressLabel: `${fmtNum(Math.min(cumulativeDeficitKcal, 38500))} / ${fmtNum(38500)}`,
      unlockedDate: deficitTotals.milestoneDates[38500],
    },
    {
      id: 'fat-loss-77000',
      category: 'deficit',
      tone: 'coral',
      iconKey: 'crown',
      title: isVI ? 'Huyền Thoại 10 kg' : '77,000 kcal (10 kg)',
      subtitle: isVI ? 'Tích lũy thâm hụt 77.000 kcal (~10 kg)' : 'Cumulative 77,000 kcal (~10 kg)',
      heroMetric: '-77,000 KCAL',
      unlocked: cumulativeDeficitKcal >= 77000,
      progressPct: Math.min(100, Math.round((cumulativeDeficitKcal / 77000) * 100)),
      progressLabel: `${fmtNum(Math.min(cumulativeDeficitKcal, 77000))} / ${fmtNum(77000)}`,
      unlockedDate: deficitTotals.milestoneDates[77000],
    },

    // ================= 3. WORKOUT MASTERY (4) =================
    {
      id: 'workout-streak-3',
      category: 'workout',
      tone: 'violet',
      iconKey: 'dumbbell',
      title: isVI ? 'Chuỗi Tập 3 Ngày' : '3-Day Training Streak',
      subtitle: isVI ? '3 ngày tập luyện liên tiếp' : '3 consecutive active workout days',
      heroMetric: isVI ? '3 BUỔI' : '3 SESSIONS',
      unlocked: workoutStreak.best >= 3,
      progressPct: Math.min(100, Math.round((workoutStreak.best / 3) * 100)),
      progressLabel: `${Math.min(workoutStreak.best, 3)}/3 ${dayUnit}`,
      unlockedDate: workoutStreak.milestoneDates[3],
    },
    {
      id: 'workout-streak-14',
      category: 'workout',
      tone: 'violet',
      iconKey: 'dumbbell',
      title: isVI ? 'Kiên Trì 14 Ngày Tập' : '14-Day Training Streak',
      subtitle: isVI ? '14 ngày tập luyện liên tiếp' : '14 consecutive active workout days',
      heroMetric: isVI ? '14 BUỔI' : '14 SESSIONS',
      unlocked: workoutStreak.best >= 14,
      progressPct: Math.min(100, Math.round((workoutStreak.best / 14) * 100)),
      progressLabel: `${Math.min(workoutStreak.best, 14)}/14 ${dayUnit}`,
      unlockedDate: workoutStreak.milestoneDates[14],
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
      id: 'workout-10000',
      category: 'workout',
      tone: 'gold',
      iconKey: 'medal',
      title: isVI ? 'Đốt 10.000 kcal Tập' : '10k Workout Burn',
      subtitle: isVI ? 'Tổng calo tập luyện đạt 10.000 kcal' : 'Cumulative 10,000 workout kcal',
      heroMetric: '10,000 KCAL',
      unlocked: cumulativeWorkoutCalo >= 10000,
      progressPct: Math.min(100, Math.round((cumulativeWorkoutCalo / 10000) * 100)),
      progressLabel: `${fmtNum(Math.min(cumulativeWorkoutCalo, 10000))} / ${fmtNum(10000)}`,
      unlockedDate: workoutTotals.milestoneDates[10000],
    },

    // ================= 4. LONG-TERM TRACKING & NUTRITION (7) =================
    {
      id: 'protein-pro-5',
      category: 'longterm',
      tone: 'blue',
      iconKey: 'shield',
      title: isVI ? 'Đủ Đạm 5 Ngày' : '5× Protein Target',
      subtitle: isVI
        ? `Đạt ≥ ${proteinTargetGrams}g đạm trong 5 ngày`
        : `Hit ≥ ${proteinTargetGrams}g protein on 5 days`,
      heroMetric: `${proteinTargetGrams}G × 5`,
      unlocked: proteinGoalDays.length >= 5,
      progressPct: Math.min(100, Math.round((proteinGoalDays.length / 5) * 100)),
      progressLabel: `${Math.min(proteinGoalDays.length, 5)}/5 ${dayUnit}`,
      unlockedDate: proteinGoalDays[4]?.date,
    },
    {
      id: 'protein-pro-30',
      category: 'longterm',
      tone: 'blue',
      iconKey: 'shield',
      title: isVI ? 'Chuẩn Đạm 30 Ngày' : '30× Protein Target',
      subtitle: isVI
        ? `Đạt ≥ ${proteinTargetGrams}g đạm trong 30 ngày`
        : `Hit ≥ ${proteinTargetGrams}g protein on 30 days`,
      heroMetric: `${proteinTargetGrams}G × 30`,
      unlocked: proteinGoalDays.length >= 30,
      progressPct: Math.min(100, Math.round((proteinGoalDays.length / 30) * 100)),
      progressLabel: `${Math.min(proteinGoalDays.length, 30)}/30 ${dayUnit}`,
      unlockedDate: proteinGoalDays[29]?.date,
    },
    {
      id: 'tracker-consistent-14',
      category: 'longterm',
      tone: 'emerald',
      iconKey: 'sparkles',
      title: isVI ? 'Bền Bỉ 14 Ngày' : '14 Complete Days',
      subtitle: isVI ? '14 ngày đủ dữ liệu Calo & TDEE' : '14 days with full Nutrition & TDEE',
      heroMetric: isVI ? '14 NGÀY' : '14 DAYS',
      unlocked: completeLogs.length >= 14,
      progressPct: Math.min(100, Math.round((completeLogs.length / 14) * 100)),
      progressLabel: `${Math.min(completeLogs.length, 14)}/14 ${dayUnit}`,
      unlockedDate: completeLogs[13]?.date,
    },
    {
      id: 'tracker-consistent-30',
      category: 'longterm',
      tone: 'gold',
      iconKey: 'calendar',
      title: isVI ? 'Cột Mốc 1 Tháng' : '1 Month Club (30d)',
      subtitle: isVI ? '30 ngày đủ dữ liệu Calo & TDEE' : '30 complete tracked days',
      heroMetric: isVI ? '30 NGÀY' : '30 DAYS',
      unlocked: completeLogs.length >= 30,
      progressPct: Math.min(100, Math.round((completeLogs.length / 30) * 100)),
      progressLabel: `${Math.min(completeLogs.length, 30)}/30 ${dayUnit}`,
      unlockedDate: completeLogs[29]?.date,
    },
    {
      id: 'tracker-consistent-90',
      category: 'longterm',
      tone: 'violet',
      iconKey: 'target',
      title: isVI ? 'Quý Kỷ Luật (90 Ngày)' : 'Quarter Club (90d)',
      subtitle: isVI ? '90 ngày theo dõi đủ dữ liệu' : '90 complete tracked days (3 months)',
      heroMetric: isVI ? '90 NGÀY' : '90 DAYS',
      unlocked: completeLogs.length >= 90,
      progressPct: Math.min(100, Math.round((completeLogs.length / 90) * 100)),
      progressLabel: `${Math.min(completeLogs.length, 90)}/90 ${dayUnit}`,
      unlockedDate: completeLogs[89]?.date,
    },
    {
      id: 'tracker-consistent-180',
      category: 'longterm',
      tone: 'emerald',
      iconKey: 'medal',
      title: isVI ? 'Nửa Năm Bền Bỉ' : 'Half-Year (180d)',
      subtitle: isVI ? '180 ngày theo dõi sức khỏe đầy đủ' : '180 complete tracked days (6 months)',
      heroMetric: isVI ? '180 NGÀY' : '180 DAYS',
      unlocked: completeLogs.length >= 180,
      progressPct: Math.min(100, Math.round((completeLogs.length / 180) * 100)),
      progressLabel: `${Math.min(completeLogs.length, 180)}/180 ${dayUnit}`,
      unlockedDate: completeLogs[179]?.date,
    },
    {
      id: 'tracker-consistent-365',
      category: 'longterm',
      tone: 'gold',
      iconKey: 'crown',
      title: isVI ? 'Chiến Binh 1 Năm' : '1-Year Legend (365d)',
      subtitle: isVI ? '365 ngày theo dõi liên tục trọn năm' : '365 complete tracked days (1 year)',
      heroMetric: isVI ? '365 NGÀY' : '365 DAYS',
      unlocked: completeLogs.length >= 365,
      progressPct: Math.min(100, Math.round((completeLogs.length / 365) * 100)),
      progressLabel: `${Math.min(completeLogs.length, 365)}/365 ${dayUnit}`,
      unlockedDate: completeLogs[364]?.date,
    },
  ];

  return {
    currentDeficitStreak: deficitStreak.current,
    bestDeficitStreak: deficitStreak.best,
    currentWorkoutStreak: workoutStreak.current,
    bestWorkoutStreak: workoutStreak.best,
    cumulativeDeficitKcal,
    cumulativeWorkoutCalo,
    totalCompleteDays: completeLogs.length,
    totalWorkoutDays: workoutDays.length,
    proteinTargetGrams,
    unlockedCount: badges.filter(b => b.unlocked).length,
    totalCount: badges.length,
    badges,
  };
}
