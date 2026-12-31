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
  CHAIN_DEFINITION_VERSIONS,
  NormalizedActivityCode,
  SPECIAL_BADGES,
  buildChainTargetList,
  extractNormalizedActivityCodes,
  normalizeActivityType,
} from '../config/achievementsConfig';
import {
  resolveChainBadgeArtwork,
  resolveSpecialBadgeArtwork,
} from './badgeArtworkResolver';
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
  PersistedAchievementUnlock,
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
  maxBaseLevel?: number;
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
  isExtended?: boolean;
  visualGrade?: number | null;
  progressPct: number;
  progressLabel: string;
  unlockedDate?: string;
  unlockedAt?: string;
  unlockOrigin?: 'live' | 'backfill';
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
  highestUnlockedMilestone: number;
  maxLevel: number;
  maxBaseLevel: number;
  hasExtendedTiers: boolean;
  baseUnlockedCount: number;
  extendedUnlockedCount: number;
  isCompleted: boolean;
  needsConfig: boolean;
  configHint?: string;
  currentBadge: AchievementBadge;
  nextTier: AchievementBadge | null;
  tiers: AchievementBadge[];
  baseTiers: AchievementBadge[];
  extendedTiers: AchievementBadge[];
  extraContext?: string;
  missingHistoryNote?: string;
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
  visualGrade?: number | null;
  unlockedDate?: string;
  unlockedAt?: string;
  unlockOrigin?: 'live' | 'backfill';
  achievedInLiveData: boolean;
}

export interface AchievementSummary {
  todayLocalStr: string;
  chains: ChainEvaluationSummary[];
  badges: AchievementBadge[]; // Base 68 chain level badges + active extended tiers
  specialBadges: SpecialBadgeEvaluation[]; // All 11 special badges
  unlockedChainTiersCount: number; // Base chain tiers unlocked out of 68
  totalChainTiersCount: number; // 68 (base catalog)
  unlockedBaseChainTiersCount: number; // 68 base chain tiers unlocked
  unlockedExtendedCount: number; // Extended milestones unlocked across all chains
  unlockedSpecialCount: number; // out of 11
  totalSpecialCount: number; // 11
  unlockedCount: number; // Base unlocked out of 79
  unlockedBaseCount: number; // Base unlocked out of 79
  totalCount: number; // 79 (fixed base denominator)
  unlockedChainsCount: number; // chains with >= 1 tier unlocked (out of 12)
  totalChainsCount: number; // 12
  completedChainsCount: number; // chains truly capped/finished
  // Helpful non-redundant summary stats for detail views
  currentLoggingStreak: number;
  bestLoggingStreak: number;
  targetHitDays: number;
  perfectBalanceDays: number;
  proteinFoundationDays: number;
  dailyMarkDays: number;
  completeDaysCount: number;
  completeMonthsCount: number;
  currentMonthCompleteDays: number;
  currentMonthDaysInMonth: number;
  currentMonthMissingClosedDays: Array<{
    date: string;
    missingItemsVi: string[];
    missingItemsEn: string[];
  }>;
  keepRhythmWeeksCount: number;
  currentWeekProgressDays: number;
  totalWorkoutSessions: number;
  activeDaysCount: number;
  walkingRunningDistanceMeters: number;
  walkingRunningDistanceKm: number;
  qualifiedDistanceSessionsCount: number;
  missingDistanceSessionsCount: number;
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
  isBackfill?: boolean;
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
  distanceMeters?: number;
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
      const rawDist = Number(session.distanceMeters);
      const distanceMeters = Number.isFinite(rawDist) && rawDist > 0 ? rawDist : undefined;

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
        ...(distanceMeters !== undefined ? { distanceMeters } : {}),
        source,
        sportCode,
        sportCodes,
        startedAt: session.startedAt,
      });
    }
  }

  return Array.from(byId.values());
}

/**
 * Pure distance aggregation utility for "Dấu chân" (Footprint).
 * Only sums verified positive distanceMeters on canonical walking/running sessions,
 * ignoring cycling, swimming, unknown, multisport, or missing/null distances.
 */
export function computeWalkingRunningDistanceMeters(logs: DailyLog[]): {
  totalMeters: number;
  exactKm: number;
  totalKm: number;
  qualifiedSessionsCount: number;
  missingDistanceSessionsCount: number;
} {
  const { validLogsAsc } = filterUniqueValidDailyLogs(logs);
  const deduped = extractDeduplicatedWorkouts(validLogsAsc);
  let totalMeters = 0;
  let qualifiedSessionsCount = 0;
  let missingDistanceSessionsCount = 0;

  for (const w of deduped) {
    const codes = w.sportCodes.length > 0 ? w.sportCodes : w.sportCode ? [w.sportCode] : [];
    const isPureWalkOrRun =
      codes.length > 0 && codes.every(c => c === 'walking' || c === 'running');
    if (!isPureWalkOrRun) continue;

    if (typeof w.distanceMeters === 'number' && Number.isFinite(w.distanceMeters) && w.distanceMeters > 0) {
      totalMeters += w.distanceMeters;
      qualifiedSessionsCount += 1;
    } else {
      missingDistanceSessionsCount += 1;
    }
  }

  const exactKm = totalMeters / 1000;
  return {
    totalMeters,
    exactKm,
    totalKm: Math.floor(exactKm * 10) / 10,
    qualifiedSessionsCount,
    missingDistanceSessionsCount,
  };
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

function evaluateCalendarMonthsCompleteness(
  uniqueLogsAsc: DailyLog[],
  todayLocalStr: string
): {
  completeMonthDates: string[];
  currentMonthCompleteDays: number;
  currentMonthDaysInMonth: number;
  currentMonthMissingClosedDays: Array<{
    date: string;
    missingItemsVi: string[];
    missingItemsEn: string[];
  }>;
} {
  const logsByDate = new Map<string, DailyLog>();
  for (const log of uniqueLogsAsc) {
    logsByDate.set(log.date, log);
  }

  const currentMonthKey = todayLocalStr.slice(0, 7);
  const monthKeysSet = new Set<string>([currentMonthKey]);
  for (const log of uniqueLogsAsc) {
    monthKeysSet.add(log.date.slice(0, 7));
  }
  const sortedMonths = Array.from(monthKeysSet).sort();

  const completeMonthDates: string[] = [];
  let currentMonthCompleteDays = 0;
  let currentMonthDaysInMonth = 30;
  const currentMonthMissingClosedDays: Array<{
    date: string;
    missingItemsVi: string[];
    missingItemsEn: string[];
  }> = [];

  for (const monthKey of sortedMonths) {
    const [yStr, mStr] = monthKey.split('-');
    const year = Number(yStr);
    const month = Number(mStr);
    if (!Number.isFinite(year) || !Number.isFinite(month) || month < 1 || month > 12) continue;
    const daysInMonth = new Date(year, month, 0).getDate();
    const monthEndStr = `${monthKey}-${String(daysInMonth).padStart(2, '0')}`;

    if (monthKey === currentMonthKey) {
      currentMonthDaysInMonth = daysInMonth;
      for (let d = 1; d <= daysInMonth; d += 1) {
        const dateStr = `${monthKey}-${String(d).padStart(2, '0')}`;
        if (dateStr >= todayLocalStr) continue;
        const log = logsByDate.get(dateStr);
        if (!log) {
          currentMonthMissingClosedDays.push({
            date: dateStr,
            missingItemsVi: ['Chưa có nhật ký'],
            missingItemsEn: ['No log entry'],
          });
          continue;
        }
        const status = evaluateDayDataStatus(log, todayLocalStr);
        if (status.code === 'complete') {
          currentMonthCompleteDays += 1;
        } else {
          currentMonthMissingClosedDays.push({
            date: dateStr,
            missingItemsVi: status.missingItemsVi,
            missingItemsEn: status.missingItemsEn,
          });
        }
      }
      continue;
    }

    if (monthEndStr >= todayLocalStr) continue; // Future or ongoing month cannot complete early

    let allDaysComplete = true;
    for (let d = 1; d <= daysInMonth; d += 1) {
      const dateStr = `${monthKey}-${String(d).padStart(2, '0')}`;
      const log = logsByDate.get(dateStr);
      if (!log || evaluateDayDataStatus(log, todayLocalStr).code !== 'complete') {
        allDaysComplete = false;
        break;
      }
    }
    if (allDaysComplete) {
      completeMonthDates.push(monthEndStr);
    }
  }

  return {
    completeMonthDates,
    currentMonthCompleteDays,
    currentMonthDaysInMonth,
    currentMonthMissingClosedDays,
  };
}

/**
 * Idempotent migration of persisted achievement unlocks when chain definitions change:
 * - keep-rhythm v1 -> v2: archive old nutrition-based weeks, recompute from workout history
 * - complete-day v1 -> v2: archive old day-based unlocks, recompute from 100% complete months
 * - in-the-groove v1 -> v2: archive thresholds 1 & 3; remap matching thresholds (5,10,20,35,50,75,100+)
 */
export function migrateAchievementStateDefinitions(
  state: AchievementPersistedState,
  nowIso: string
): boolean {
  const defVersions: Record<string, number> = { ...(state.definitionVersions || {}) };
  let dirty = false;

  const existingArchiveKeys = new Set(
    state.legacyArchivedBadges.map(a => `${a.id}:${a.definitionVersion ?? 1}`)
  );
  const pushArchive = (record: AchievementPersistedState['legacyArchivedBadges'][number]) => {
    const k = `${record.id}:${record.definitionVersion ?? 1}`;
    if (existingArchiveKeys.has(k)) return;
    existingArchiveKeys.add(k);
    state.legacyArchivedBadges.push(record);
    dirty = true;
  };

  // 1. keep-rhythm v1 (nutrition) -> v2 (workout)
  if ((defVersions['keep-rhythm'] ?? 1) < CHAIN_DEFINITION_VERSIONS['keep-rhythm']) {
    for (const [key, unlock] of Object.entries(state.unlocks)) {
      if (unlock?.chainId === 'keep-rhythm' || key.startsWith('keep-rhythm-')) {
        const tgt = Number(unlock.target ?? key.slice('keep-rhythm-'.length));
        pushArchive({
          id: key,
          trackId: 'keep-rhythm',
          level: unlock.level ?? 1,
          ...(Number.isFinite(tgt) ? { target: tgt } : {}),
          unit: 'tuần',
          definitionVersion: 1,
          title: 'Giữ nhịp (Ghi dinh dưỡng — v1)',
          unlockedDate: unlock.achievedDate,
          archivedAt: nowIso,
        });
        delete state.unlocks[key];
        dirty = true;
      }
    }
    defVersions['keep-rhythm'] = CHAIN_DEFINITION_VERSIONS['keep-rhythm'];
    dirty = true;
  }

  // 2. complete-day v1 (days) -> v2 (100% complete calendar months)
  if ((defVersions['complete-day'] ?? 1) < CHAIN_DEFINITION_VERSIONS['complete-day']) {
    for (const [key, unlock] of Object.entries(state.unlocks)) {
      if (unlock?.chainId === 'complete-day' || key.startsWith('complete-day-')) {
        const tgt = Number(unlock.target ?? key.slice('complete-day-'.length));
        pushArchive({
          id: key,
          trackId: 'complete-day',
          level: unlock.level ?? 1,
          ...(Number.isFinite(tgt) ? { target: tgt } : {}),
          unit: 'ngày',
          definitionVersion: 1,
          title: 'Trọn vẹn (Ngày — v1)',
          unlockedDate: unlock.achievedDate,
          archivedAt: nowIso,
        });
        delete state.unlocks[key];
        dirty = true;
      }
    }
    defVersions['complete-day'] = CHAIN_DEFINITION_VERSIONS['complete-day'];
    dirty = true;
  }

  // 3. in-the-groove v1 ([1,3,5,10,20,35]) -> v2 ([5,10,20,35,50,75] + ext 100+)
  if ((defVersions['in-the-groove'] ?? 1) < CHAIN_DEFINITION_VERSIONS['in-the-groove']) {
    const grooveCfg = BADGE_CHAINS.find(c => c.id === 'in-the-groove');
    const grooveThresholds = grooveCfg
      ? buildChainTargetList(grooveCfg, 10000).map(item => item)
      : [];
    const byTarget = new Map(grooveThresholds.map(item => [item.target, item]));

    for (const [key, unlock] of Object.entries(state.unlocks)) {
      if (unlock?.chainId === 'in-the-groove' || key.startsWith('in-the-groove-')) {
        const tgt = Number(unlock.target ?? key.slice('in-the-groove-'.length));
        if (tgt === 1 || tgt === 3) {
          pushArchive({
            id: key,
            trackId: 'in-the-groove',
            level: unlock.level ?? (tgt === 1 ? 1 : 2),
            target: tgt,
            unit: 'buổi',
            definitionVersion: 1,
            title: `Vào guồng (${tgt} buổi — v1)`,
            unlockedDate: unlock.achievedDate,
            archivedAt: nowIso,
          });
          delete state.unlocks[key];
          dirty = true;
        } else if (Number.isFinite(tgt) && byTarget.has(tgt)) {
          const mapped = byTarget.get(tgt)!;
          const canonicalKey = `in-the-groove-${mapped.target}`;
          if (
            key !== canonicalKey ||
            unlock.id !== canonicalKey ||
            unlock.level !== mapped.level ||
            unlock.target !== mapped.target ||
            Boolean(unlock.isExtended) !== mapped.isExtended
          ) {
            const updatedUnlock: PersistedAchievementUnlock = {
              ...unlock,
              id: canonicalKey,
              chainId: 'in-the-groove',
              level: mapped.level,
              target: mapped.target,
              isExtended: mapped.isExtended,
            };
            if (key !== canonicalKey) {
              delete state.unlocks[key];
            }
            state.unlocks[canonicalKey] = updatedUnlock;
            dirty = true;
          }
        }
      }
    }
    defVersions['in-the-groove'] = CHAIN_DEFINITION_VERSIONS['in-the-groove'];
    dirty = true;
  }

  // 4. always-moving v1 (Không ngừng chuyển động, active days) -> v2 (Dấu chân, walking/running km)
  if ((defVersions['always-moving'] ?? 1) < CHAIN_DEFINITION_VERSIONS['always-moving']) {
    for (const [key, unlock] of Object.entries(state.unlocks)) {
      if (unlock?.chainId === 'always-moving' || key.startsWith('always-moving-')) {
        const tgt = Number(unlock.target ?? key.slice('always-moving-'.length));
        pushArchive({
          id: key,
          trackId: 'always-moving',
          level: unlock.level ?? 1,
          ...(Number.isFinite(tgt) ? { target: tgt } : {}),
          unit: 'ngày',
          definitionVersion: 1,
          title: 'Không ngừng chuyển động (Ngày tập — v1)',
          unlockedDate: unlock.achievedDate,
          archivedAt: nowIso,
        });
        delete state.unlocks[key];
        dirty = true;
      }
    }
    defVersions['always-moving'] = CHAIN_DEFINITION_VERSIONS['always-moving'];
    dirty = true;
  }

  if (dirty) {
    state.definitionVersions = defVersions;
    state.schemaVersion = 4;
  }
  return dirty;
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

  const nowIso = new Date().toISOString();
  const nextState: AchievementPersistedState = {
    schemaVersion: initialState.schemaVersion || 2,
    migratedFromLegacyAt: initialState.migratedFromLegacyAt || nowIso,
    ...(initialState.definitionVersions
      ? { definitionVersions: { ...initialState.definitionVersions } }
      : {}),
    legacyArchivedBadges: [...initialState.legacyArchivedBadges],
    unlocks: { ...initialState.unlocks },
    events: { ...initialState.events },
  };
  let stateDirty = !initialState.migratedFromLegacyAt;
  if (migrateAchievementStateDefinitions(nextState, nowIso)) {
    stateDirty = true;
  }

  // Deduplicate & validate logs (local date unique, excludes genuine demo & deleted)
  const { validLogsAsc: uniqueLogsAsc, sampleDemoLogsCount } = filterUniqueValidDailyLogs(opts.logs);
  const closedLogsAsc = uniqueLogsAsc.filter(l => l.date < todayLocalStr);

  // ================= A. NUTRITION CHAINS (CLOSED DAYS ONLY) =================
  const targetHitDates: string[] = [];
  const perfectBalanceDates: string[] = [];
  const proteinFoundationDates: string[] = [];

  const earliestGoalEffectiveFrom =
    goalHistory.length > 0
      ? [...goalHistory]
          .map(g => g.effectiveFrom)
          .filter(Boolean)
          .sort()[0]
      : undefined;
  let closedNutritionLogsBeforeEarliestGoal = 0;

  for (const log of closedLogsAsc) {
    const g = resolveGoalsForDateStrict(log.date, fallbackGoals, goalHistory);
    if (!g) {
      if (
        earliestGoalEffectiveFrom &&
        log.date < earliestGoalEffectiveFrom &&
        hasRecordedNutrition(log)
      ) {
        closedNutritionLogsBeforeEarliestGoal += 1;
      }
      continue;
    }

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

  const {
    completeMonthDates,
    currentMonthCompleteDays,
    currentMonthDaysInMonth,
    currentMonthMissingClosedDays,
  } = evaluateCalendarMonthsCompleteness(uniqueLogsAsc, todayLocalStr);

  // ================= C. ACTIVITY & WORKOUT =================
  const dedupedWorkouts = extractDeduplicatedWorkouts(uniqueLogsAsc);
  const workoutSessionDates = dedupedWorkouts.map(w => w.date);

  // Giữ nhịp (v2): Monday–Sunday completed weeks with >= 5 distinct workout days
  const workoutWeekBuckets = new Map<string, { weekEnd: string; days: Set<string> }>();
  for (const w of dedupedWorkouts) {
    const { weekStart, weekEnd } = getMondayWeekRange(w.date);
    const cur = workoutWeekBuckets.get(weekStart) || { weekEnd, days: new Set<string>() };
    cur.days.add(w.date);
    workoutWeekBuckets.set(weekStart, cur);
  }
  const completedRhythmWeekDates: string[] = [];
  const sortedWorkoutWeeks = Array.from(workoutWeekBuckets.entries()).sort((a, b) =>
    a[0].localeCompare(b[0])
  );
  for (const [, info] of sortedWorkoutWeeks) {
    if (info.weekEnd < todayLocalStr && info.days.size >= 5) {
      completedRhythmWeekDates.push(info.weekEnd);
    }
  }
  const currentWeekRange = getMondayWeekRange(todayLocalStr);
  const currentWeekProgressDays = workoutWeekBuckets.get(currentWeekRange.weekStart)?.days.size ?? 0;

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

  const isInitialBackfill = !initialState.migratedFromLegacyAt || opts.isBackfill === true;

  const rawTotalWorkoutSeconds = dedupedWorkouts.reduce((acc, w) => acc + w.durationSeconds, 0);
  const longDistCfg = BADGE_CHAINS.find(c => c.id === 'long-distance')!;
  const longDistPersistedExt = Object.values(nextState.unlocks)
    .filter(u => u && (u.chainId === 'long-distance' || u.id.startsWith('long-distance-')))
    .map(u => Number(u.target ?? u.id.slice('long-distance-'.length)))
    .filter(n => Number.isFinite(n) && n > (longDistCfg.targets[longDistCfg.targets.length - 1] ?? 0));
  const longDistThresholds = buildChainTargetList(
    longDistCfg,
    rawTotalWorkoutSeconds / 3600,
    longDistPersistedExt
  ).map(t => t.target);

  let totalWorkoutSeconds = 0;
  const hourMilestonesDate: Record<number, string> = {};
  for (const w of dedupedWorkouts) {
    totalWorkoutSeconds += w.durationSeconds;
    for (const targetHours of longDistThresholds) {
      if (totalWorkoutSeconds >= targetHours * 3600 && !hourMilestonesDate[targetHours]) {
        hourMilestonesDate[targetHours] = w.date;
      }
    }
  }
  const exactWorkoutHours = totalWorkoutSeconds / 3600;
  const totalWorkoutHours = Math.floor(exactWorkoutHours * 10) / 10;

  // Dấu chân ("always-moving" v2): cumulative verified walking/running distance (m -> km)
  const footprintCfg = BADGE_CHAINS.find(c => c.id === 'always-moving')!;
  let rawWalkRunMeters = 0;
  let qualifiedDistanceSessionsCount = 0;
  let missingDistanceSessionsCount = 0;
  for (const w of dedupedWorkouts) {
    const codes = w.sportCodes.length > 0 ? w.sportCodes : w.sportCode ? [w.sportCode] : [];
    const isPureWalkOrRun =
      codes.length > 0 && codes.every(c => c === 'walking' || c === 'running');
    if (!isPureWalkOrRun) continue;
    if (typeof w.distanceMeters === 'number' && Number.isFinite(w.distanceMeters) && w.distanceMeters > 0) {
      rawWalkRunMeters += w.distanceMeters;
      qualifiedDistanceSessionsCount += 1;
    } else {
      missingDistanceSessionsCount += 1;
    }
  }
  const footprintPersistedExt = Object.values(nextState.unlocks)
    .filter(u => u && (u.chainId === 'always-moving' || u.id.startsWith('always-moving-')))
    .map(u => Number(u.target ?? u.id.slice('always-moving-'.length)))
    .filter(n => Number.isFinite(n) && n > (footprintCfg.targets[footprintCfg.targets.length - 1] ?? 0));
  const footprintThresholds = buildChainTargetList(
    footprintCfg,
    rawWalkRunMeters / 1000,
    footprintPersistedExt
  ).map(t => t.target);

  let walkingRunningDistanceMeters = 0;
  const distanceMilestonesDate: Record<number, string> = {};
  for (const w of dedupedWorkouts) {
    const codes = w.sportCodes.length > 0 ? w.sportCodes : w.sportCode ? [w.sportCode] : [];
    const isPureWalkOrRun =
      codes.length > 0 && codes.every(c => c === 'walking' || c === 'running');
    if (!isPureWalkOrRun) continue;
    if (typeof w.distanceMeters === 'number' && Number.isFinite(w.distanceMeters) && w.distanceMeters > 0) {
      walkingRunningDistanceMeters += w.distanceMeters;
      for (const targetKm of footprintThresholds) {
        if (walkingRunningDistanceMeters >= targetKm * 1000 && !distanceMilestonesDate[targetKm]) {
          distanceMilestonesDate[targetKm] = w.date;
        }
      }
    }
  }
  const exactDistanceKm = walkingRunningDistanceMeters / 1000;
  const walkingRunningDistanceKm = Math.floor(exactDistanceKm * 10) / 10;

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
      value: completeMonthDates.length,
      displayValue: String(completeMonthDates.length),
      milestoneDateForIndex: (_idx, target) => completeMonthDates[target - 1],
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
      value: exactDistanceKm,
      displayValue: qualifiedDistanceSessionsCount > 0 ? String(walkingRunningDistanceKm) : '—',
      milestoneDateForIndex: (_idx, target) => distanceMilestonesDate[target],
      extraContext:
        qualifiedDistanceSessionsCount === 0
          ? isVI
            ? 'Chưa có dữ liệu quãng đường đi bộ hoặc chạy bộ từ nguồn tập luyện.'
            : 'No verified walking or running distance data recorded yet.'
          : missingDistanceSessionsCount > 0
          ? isVI
            ? `${qualifiedDistanceSessionsCount} buổi có quãng đường xác định (${missingDistanceSessionsCount} buổi đi/chạy bộ chưa có distance được bỏ qua, không tính 0).`
            : `${qualifiedDistanceSessionsCount} session(s) with distance (${missingDistanceSessionsCount} without distance skipped).`
          : undefined,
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

  const chains: ChainEvaluationSummary[] = [];
  const allBadges: AchievementBadge[] = [];

  for (const cfg of BADGE_CHAINS) {
    const metric = metricValuesMap[cfg.id];
    const title = isVI ? cfg.titleVi : cfg.titleEn;
    const shortDesc = isVI ? cfg.shortDescVi : cfg.shortDescEn;
    const criteriaDetail = isVI ? cfg.criteriaDetailVi : cfg.criteriaDetailEn;
    const unitLabel = isVI ? cfg.unitVi : cfg.unitEn;
    const maxBaseLevel = cfg.targets.length;

    const persistedExtTargets = Object.values(nextState.unlocks)
      .filter(u => u && (u.chainId === cfg.id || u.id.startsWith(`${cfg.id}-`)))
      .map(u => Number(u.target ?? u.id.slice(cfg.id.length + 1)))
      .filter(n => Number.isFinite(n) && n > (cfg.targets[maxBaseLevel - 1] ?? 0));

    const generatedTargets = buildChainTargetList(cfg, metric.value, persistedExtTargets);
    const maxLevel = generatedTargets.length;

    const highestArtworkMeta = resolveChainBadgeArtwork({
      chainId: cfg.id,
      group: cfg.group,
      level: maxBaseLevel,
      unlocked: true,
    });

    const tiers: AchievementBadge[] = generatedTargets.map((item, idx) => {
      const { target, level, isExtended } = item;
      const tierId = `${cfg.id}-${target}`;
      const achievedInLiveData = metric.value >= target;
      const prevUnlock = nextState.unlocks[tierId];
      const computedDate = achievedInLiveData
        ? metric.milestoneDateForIndex(idx, target)
        : undefined;

      const resolvedGrade = isExtended
        ? highestArtworkMeta.visualGrade ?? maxBaseLevel
        : resolveChainBadgeArtwork({
            chainId: cfg.id,
            group: cfg.group,
            level,
            unlocked: true,
          }).visualGrade ?? level;

      if (achievedInLiveData && !prevUnlock) {
        const verifiedDate =
          computedDate ?? (!isInitialBackfill ? todayLocalStr : undefined);
        nextState.unlocks[tierId] = {
          id: tierId,
          chainId: cfg.id,
          level,
          target,
          isExtended,
          unlockedAt: nowIso,
          recordedAt: nowIso,
          unlockOrigin: computedDate
            ? isInitialBackfill
              ? 'backfill'
              : 'live'
            : isInitialBackfill
            ? 'backfill'
            : 'live',
          ...(verifiedDate ? { achievedDate: verifiedDate } : {}),
        };
        stateDirty = true;
      }

      const persisted = nextState.unlocks[tierId];
      const unlocked = achievedInLiveData || Boolean(persisted);
      const shownValRaw = Math.min(metric.value, target);
      const shownValDisplay =
        cfg.id === 'long-distance' || cfg.id === 'always-moving'
          ? Math.floor(shownValRaw * 10) / 10
          : shownValRaw;
      const progressPct = Math.min(100, Math.round((shownValRaw / target) * 100));
      const unlockOrigin = persisted?.unlockOrigin;
      const unlockedDate =
        persisted?.achievedDate ??
        computedDate ??
        (unlockOrigin === 'live' && persisted?.unlockedAt
          ? persisted.unlockedAt.slice(0, 10)
          : undefined);

      return {
        id: tierId,
        trackId: cfg.id,
        level,
        maxLevel,
        maxBaseLevel,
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
        isExtended,
        visualGrade: resolvedGrade,
        progressPct,
        progressLabel: `${shownValDisplay}/${target} ${unitLabel}`,
        unlockedDate,
        unlockedAt: persisted?.unlockedAt,
        unlockOrigin,
        needsConfig: metric.needsConfig,
        configHint: metric.configHint,
      };
    });

    allBadges.push(...tiers);

    const unlockedTiers = tiers.filter(t => t.unlocked);
    const baseTiers = tiers.filter(t => !t.isExtended);
    const extendedTiers = tiers.filter(t => Boolean(t.isExtended));
    const baseUnlockedCount = baseTiers.filter(t => t.unlocked).length;
    const extendedUnlockedCount = extendedTiers.filter(t => t.unlocked).length;
    const highestUnlocked = unlockedTiers.length > 0 ? unlockedTiers[unlockedTiers.length - 1] : null;
    const nextTier = tiers.find(t => !t.unlocked) || null;
    const currentBadge = highestUnlocked || tiers[0];
    const isCappedCompleted =
      cfg.maxCap !== undefined &&
      nextTier === null &&
      unlockedTiers.length === tiers.length &&
      baseUnlockedCount === maxBaseLevel;

    const highestMilestoneVal = highestUnlocked ? highestUnlocked.target : 0;
    let missingHistoryNote: string | undefined;
    if (highestMilestoneVal > metric.value) {
      if (
        cfg.requiresGoalsConfig &&
        earliestGoalEffectiveFrom &&
        closedNutritionLogsBeforeEarliestGoal > 0
      ) {
        const dmy = earliestGoalEffectiveFrom.split('-').reverse().join('/');
        missingHistoryNote = isVI
          ? `Có ${closedNutritionLogsBeforeEarliestGoal} ngày trước ${dmy} chưa có bản ghi mục tiêu lịch sử nên không tính vào tiến độ xác minh (${metric.value} ${unitLabel}); các mốc đã mở trước đó vẫn được bảo toàn.`
          : `${closedNutritionLogsBeforeEarliestGoal} log day(s) before ${dmy} lack a historical goal snapshot and are excluded from verified progress (${metric.value} ${unitLabel}); previously unlocked tiers remain preserved.`;
      } else {
        missingHistoryNote = isVI
          ? `Tiến độ xác minh hiện tại là ${metric.value} ${unitLabel} theo dữ liệu thực tế hiện có; các mốc đã đạt trước đó vẫn được bảo toàn.`
          : `Verified progress reflects active logs (${metric.value} ${unitLabel}); previously unlocked tiers remain preserved.`;
      }
    }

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
      highestUnlockedMilestone: highestMilestoneVal,
      maxLevel,
      maxBaseLevel,
      hasExtendedTiers: Boolean(cfg.extendedTargets?.length || cfg.continuationStep),
      baseUnlockedCount,
      extendedUnlockedCount,
      isCompleted: isCappedCompleted,
      needsConfig: Boolean(metric.needsConfig),
      configHint: metric.configHint,
      currentBadge,
      nextTier,
      tiers,
      baseTiers,
      extendedTiers,
      extraContext: metric.extraContext,
      missingHistoryNote,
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

  // Meta badges strictly from the 12 chains / 68 base levels
  const groupsWithUnlock = new Set(
    chains.filter(c => c.highestUnlockedLevel > 0).map(c => c.group)
  );
  const hasGoldenMoment = groupsWithUnlock.size >= 4;
  const hasCollector = chains.length === 12 && chains.every(c => c.highestUnlockedLevel >= 1);
  const hasElite = chains.some(c => c.baseUnlockedCount === c.maxBaseLevel);
  const unlockedBaseChainTiersCount = chains.reduce((acc, c) => acc + c.baseUnlockedCount, 0);
  const unlockedExtendedCount = chains.reduce((acc, c) => acc + c.extendedUnlockedCount, 0);
  const hasCompleteCollection = unlockedBaseChainTiersCount === 68;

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
    const specVisualGrade =
      resolveSpecialBadgeArtwork({ specialId: spec.id, unlocked: true }).visualGrade ?? 5;
    if (cond.met && !prev) {
      const verifiedDate = cond.date ?? (!isInitialBackfill ? todayLocalStr : undefined);
      nextState.unlocks[spec.id] = {
        id: spec.id,
        unlockedAt: nowIso,
        recordedAt: nowIso,
        unlockOrigin: cond.date
          ? isInitialBackfill
            ? 'backfill'
            : 'live'
          : isInitialBackfill
          ? 'backfill'
          : 'live',
        ...(verifiedDate ? { achievedDate: verifiedDate } : {}),
      };
      stateDirty = true;
    }
    const persisted = nextState.unlocks[spec.id];
    const unlocked = cond.met || Boolean(persisted);
    const unlockOrigin = persisted?.unlockOrigin;
    const unlockedDate =
      persisted?.achievedDate ??
      cond.date ??
      (unlockOrigin === 'live' && persisted?.unlockedAt
        ? persisted.unlockedAt.slice(0, 10)
        : undefined);
    return {
      id: spec.id,
      shape: spec.shape,
      tone: spec.tone,
      iconKey: spec.iconKey,
      title: isVI ? spec.titleVi : spec.titleEn,
      hint: isVI ? spec.hintVi : spec.hintEn,
      conditionText: isVI ? spec.conditionVi : spec.conditionEn,
      unlocked,
      visualGrade: specVisualGrade,
      unlockedDate,
      unlockedAt: persisted?.unlockedAt,
      unlockOrigin,
      achievedInLiveData: cond.met,
    };
  });

  if (persistEnabled && stateDirty) {
    saveAchievementState(nextState);
  }

  const unlockedSpecialCount = specialBadges.filter(s => s.unlocked).length;
  const unlockedChainsCount = chains.filter(c => c.highestUnlockedLevel > 0).length;
  const completedChainsCount = chains.filter(c => c.isCompleted).length;
  const unlockedBaseCount = unlockedBaseChainTiersCount + unlockedSpecialCount;

  return {
    todayLocalStr,
    chains,
    badges: allBadges,
    specialBadges,
    unlockedChainTiersCount: unlockedBaseChainTiersCount,
    totalChainTiersCount: 68,
    unlockedBaseChainTiersCount,
    unlockedExtendedCount,
    unlockedSpecialCount,
    totalSpecialCount: specialBadges.length,
    unlockedCount: unlockedBaseCount,
    unlockedBaseCount,
    totalCount: 79,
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
    completeMonthsCount: completeMonthDates.length,
    currentMonthCompleteDays,
    currentMonthDaysInMonth,
    currentMonthMissingClosedDays,
    keepRhythmWeeksCount: completedRhythmWeekDates.length,
    currentWeekProgressDays,
    totalWorkoutSessions: dedupedWorkouts.length,
    activeDaysCount: activeDayDates.length,
    walkingRunningDistanceMeters,
    walkingRunningDistanceKm,
    qualifiedDistanceSessionsCount,
    missingDistanceSessionsCount,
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

export interface HighlightBadgeItem {
  kind: 'chain' | 'special';
  id: string;
  chainId?: string;
  specialId?: string;
  group: BadgeGroupId | 'special';
  title: string;
  milestoneLabel: string;
  target?: number;
  level: number;
  isExtended?: boolean;
  visualGrade: number;
  unlockedDate?: string;
  badge?: AchievementBadge;
  special?: SpecialBadgeEvaluation;
  chain?: ChainEvaluationSummary;
}

/**
 * Selects up to 3 unlocked featured achievements for Profile ("THÀNH TÍCH NỔI BẬT").
 * Strictly excludes locked items, keeps diverse groups, allows at most 1 special slot,
 * and prioritizes highest visual grade -> most recent verified date.
 */
export function selectFeaturedAchievements(
  summary: AchievementSummary,
  limit = 3
): HighlightBadgeItem[] {
  const chainCandidates: HighlightBadgeItem[] = summary.chains
    .filter(c => c.highestUnlockedLevel > 0 && c.currentBadge.unlocked)
    .map(c => ({
      kind: 'chain' as const,
      id: c.currentBadge.id,
      chainId: c.config.id,
      group: c.group,
      title: c.title,
      milestoneLabel: `${c.currentBadge.target} ${c.unitLabel}`,
      target: c.currentBadge.target,
      level: c.currentBadge.level,
      isExtended: c.currentBadge.isExtended,
      visualGrade: c.currentBadge.visualGrade ?? Math.min(6, c.currentBadge.level),
      unlockedDate: c.currentBadge.unlockedDate,
      badge: c.currentBadge,
      chain: c,
    }))
    .sort((a, b) => {
      if (b.visualGrade !== a.visualGrade) return b.visualGrade - a.visualGrade;
      const dateCmp = String(b.unlockedDate || '').localeCompare(String(a.unlockedDate || ''));
      if (dateCmp !== 0) return dateCmp;
      if ((b.target || 0) !== (a.target || 0)) return (b.target || 0) - (a.target || 0);
      return a.id.localeCompare(b.id);
    });

  const specialCandidates: HighlightBadgeItem[] = summary.specialBadges
    .filter(s => s.unlocked)
    .map(s => ({
      kind: 'special' as const,
      id: s.id,
      specialId: s.id,
      group: 'special' as const,
      title: s.title,
      milestoneLabel: '',
      level: 1,
      visualGrade: s.visualGrade ?? 5,
      unlockedDate: s.unlockedDate,
      special: s,
    }))
    .sort((a, b) => {
      if (b.visualGrade !== a.visualGrade) return b.visualGrade - a.visualGrade;
      return String(b.unlockedDate || '').localeCompare(String(a.unlockedDate || ''));
    });

  const picked: HighlightBadgeItem[] = [];
  const usedGroups = new Set<string>();
  const usedIds = new Set<string>();

  // Pass 1: diversify groups across chain achievements (leave room for 1 special if specials exist)
  const chainCap = specialCandidates.length > 0 ? Math.max(2, limit - 1) : limit;
  for (const item of chainCandidates) {
    if (picked.length >= chainCap) break;
    if (usedGroups.has(item.group)) continue;
    picked.push(item);
    usedGroups.add(item.group);
    usedIds.add(item.id);
  }

  // Optional 1 slot for top unlocked special badge
  if (specialCandidates.length > 0 && picked.length < limit) {
    const topSpec = specialCandidates[0];
    picked.push(topSpec);
    usedIds.add(topSpec.id);
  }

  // Fill remaining slots with top unlocked chains if fewer than limit
  for (const item of chainCandidates) {
    if (picked.length >= limit) break;
    if (usedIds.has(item.id)) continue;
    picked.push(item);
    usedIds.add(item.id);
  }

  for (const item of specialCandidates) {
    if (picked.length >= limit) break;
    if (usedIds.has(item.id)) continue;
    picked.push(item);
    usedIds.add(item.id);
  }

  return picked;
}

/**
 * Selects verified unlocked achievements earned within calendar `year` ("Dấu ấn trong năm").
 * Coalesces multiple tiers of the same chain unlocked in that year to the highest milestone,
 * strictly ignoring undated/backfilled records lacking a verified date in `year`.
 */
export function selectYearHighlightBadges(
  summary: AchievementSummary,
  year: number,
  limit = 3
): { allInYear: HighlightBadgeItem[]; topInYear: HighlightBadgeItem[] } {
  const yearPrefix = `${year}-`;
  const byChainInYear = new Map<string, HighlightBadgeItem>();

  for (const chain of summary.chains) {
    for (const tier of chain.tiers) {
      if (!tier.unlocked || !tier.unlockedDate || !tier.unlockedDate.startsWith(yearPrefix)) {
        continue;
      }
      const existing = byChainInYear.get(chain.config.id);
      if (!existing || tier.level > existing.level) {
        byChainInYear.set(chain.config.id, {
          kind: 'chain',
          id: tier.id,
          chainId: chain.config.id,
          group: chain.group,
          title: chain.title,
          milestoneLabel: `${tier.target} ${chain.unitLabel}`,
          target: tier.target,
          level: tier.level,
          isExtended: tier.isExtended,
          visualGrade: tier.visualGrade ?? Math.min(6, tier.level),
          unlockedDate: tier.unlockedDate,
          badge: tier,
          chain,
        });
      }
    }
  }

  const specialInYear: HighlightBadgeItem[] = summary.specialBadges
    .filter(s => s.unlocked && Boolean(s.unlockedDate) && s.unlockedDate!.startsWith(yearPrefix))
    .map(s => ({
      kind: 'special' as const,
      id: s.id,
      specialId: s.id,
      group: 'special' as const,
      title: s.title,
      milestoneLabel: '',
      level: 1,
      visualGrade: s.visualGrade ?? 5,
      unlockedDate: s.unlockedDate,
      special: s,
    }));

  const allInYear = [...Array.from(byChainInYear.values()), ...specialInYear].sort((a, b) => {
    if (b.visualGrade !== a.visualGrade) return b.visualGrade - a.visualGrade;
    const dateCmp = String(b.unlockedDate || '').localeCompare(String(a.unlockedDate || ''));
    if (dateCmp !== 0) return dateCmp;
    return a.id.localeCompare(b.id);
  });

  return {
    allInYear,
    topInYear: allInYear.slice(0, limit),
  };
}

export function formatDurationHoursMinutes(
  totalSeconds: number,
  language: Language = 'vi'
): string {
  const safe = Math.max(0, Math.round(Number(totalSeconds) || 0));
  const totalMinutes = Math.round(safe / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (language === 'vi') {
    if (hours === 0) return `${minutes}p`;
    return `${hours}g ${minutes}p`;
  }
  if (hours === 0) return `${minutes}m`;
  return `${hours}h ${minutes}m`;
}

export interface PeriodKpiStats {
  startDate: string;
  endDateExclusive: string;
  daysLogged: number;
  workoutDurationSeconds: number;
  workoutDurationFormatted: string;
  workoutSessionsCount: number;
  homeCookedMealsCount: number;
  workoutCaloTotal: number | null;
  workoutCaloStatus: 'complete' | 'partial' | 'missing' | 'none';
  workoutCaloMissingCount: number;
  balancedMacroDaysCount: number;
  balancedMacroDaysConfigured: boolean;
}

export function computePeriodKpiStats(options: {
  logs: DailyLog[];
  startDate: string;
  endDateExclusive: string;
  goals?: Partial<UserGoals> | null;
  goalHistory?: GoalHistoryRecord[];
  hasExplicitGoals?: boolean;
  language?: Language;
  todayStr?: string;
  excludeDemoSamples?: boolean;
}): PeriodKpiStats {
  const {
    logs,
    startDate,
    endDateExclusive,
    goals,
    goalHistory: providedHistory,
    hasExplicitGoals,
    language = 'vi',
    todayStr = getLocalTodayDateStr(),
    excludeDemoSamples = false,
  } = options;

  const goalHistory =
    providedHistory ?? (typeof localStorage !== 'undefined' ? getGoalHistory() : []);
  const hasExplicit =
    hasExplicitGoals ??
    (Boolean(goals?.isConfigured) ||
      Boolean(goals && (goals.caloInMin !== undefined || goals.proteinMin !== undefined || goals.targetProtein)) ||
      (typeof localStorage !== 'undefined' ? hasExplicitSavedGoals() : false));
  const fallbackGoals = hasExplicit ? goals : null;

  // Deduplicate active logs by local calendar date
  const byDate = new Map<string, DailyLog>();
  for (const log of logs || []) {
    if (!log || typeof log !== 'object' || log.deletedAt) continue;
    if (excludeDemoSamples && isGenuineDemoSampleLog(log)) continue;
    const date = String(log.date || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    if (date < startDate || date >= endDateExclusive) continue;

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

  const periodLogsAsc = Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));

  // 1 & 3. Workout Duration & Workout Calories (deduplicated across sources)
  const dedupedWorkouts = extractDeduplicatedWorkouts(periodLogsAsc);
  const workoutDurationSeconds = dedupedWorkouts.reduce((sum, w) => sum + w.durationSeconds, 0);

  let recordedCaloTotal = 0;
  let recordedCaloSessions = 0;
  let missingCaloSessions = 0;
  for (const w of dedupedWorkouts) {
    if (typeof w.calories === 'number' && Number.isFinite(w.calories) && w.calories > 0) {
      recordedCaloTotal += w.calories;
      recordedCaloSessions += 1;
    } else if (w.durationSeconds > 0) {
      missingCaloSessions += 1;
    }
  }

  let workoutCaloStatus: PeriodKpiStats['workoutCaloStatus'] = 'none';
  let workoutCaloTotal: number | null = 0;
  if (dedupedWorkouts.length === 0) {
    workoutCaloStatus = 'none';
    workoutCaloTotal = 0;
  } else if (recordedCaloSessions === 0 && missingCaloSessions > 0) {
    workoutCaloStatus = 'missing';
    workoutCaloTotal = null;
  } else if (recordedCaloSessions > 0 && missingCaloSessions > 0) {
    workoutCaloStatus = 'partial';
    workoutCaloTotal = recordedCaloTotal;
  } else {
    workoutCaloStatus = 'complete';
    workoutCaloTotal = recordedCaloTotal;
  }

  // 2. Home-cooked meals (distinct mealGroupId/id with >= 1 home-cooked item; standalone saved recipes excluded)
  const seenHomeMealKeys = new Set<string>();
  for (const log of periodLogsAsc) {
    if (!Array.isArray(log.meals)) continue;
    for (const meal of log.meals) {
      if (!meal || !meal.id) continue;
      if (!isMealHomeCooked(meal)) continue;
      const key = `${log.date}::${meal.mealGroupId || meal.id}`;
      seenHomeMealKeys.add(key);
    }
  }

  // 4. Days meeting all 4 macro targets on closed days using date-effective goals (non-retroactive)
  let balancedMacroDaysCount = 0;
  let anyMacroConfigFound = hasMacroRangesConfigured(fallbackGoals) ||
    goalHistory.some(r => hasMacroRangesConfigured(r.goals));

  for (const log of periodLogsAsc) {
    if (log.date >= todayStr) continue;
    if (!hasCompleteNutritionMetrics(log)) continue;
    const g = resolveGoalsForDateStrict(log.date, fallbackGoals, goalHistory);
    if (!g || !hasMacroRangesConfigured(g)) continue;
    anyMacroConfigFound = true;
    const okProtein =
      log.protein >= (g.proteinMin as number) && log.protein <= (g.proteinMax as number);
    const okCarbs =
      log.carbs >= (g.carbsMin as number) && log.carbs <= (g.carbsMax as number);
    const okFats = log.fats >= (g.fatsMin as number) && log.fats <= (g.fatsMax as number);
    const okFiber =
      log.fiber >= (g.fiberMin as number) &&
      (g.fiberMax === undefined || g.fiberMax === null || log.fiber <= g.fiberMax);

    if (okProtein && okCarbs && okFats && okFiber) {
      balancedMacroDaysCount += 1;
    }
  }

  return {
    startDate,
    endDateExclusive,
    daysLogged: periodLogsAsc.length,
    workoutDurationSeconds,
    workoutDurationFormatted: formatDurationHoursMinutes(workoutDurationSeconds, language),
    workoutSessionsCount: dedupedWorkouts.length,
    homeCookedMealsCount: seenHomeMealKeys.size,
    workoutCaloTotal,
    workoutCaloStatus,
    workoutCaloMissingCount: missingCaloSessions,
    balancedMacroDaysCount,
    balancedMacroDaysConfigured: anyMacroConfigFound,
  };
}

export type PersonalRecordKey =
  | 'home_cooked'
  | 'balanced_macros'
  | 'workout_variety'
  | 'complete_days';

export interface PersonalMonthlyRecord {
  key: PersonalRecordKey;
  labelVi: string;
  labelEn: string;
  criteriaVi: string;
  criteriaEn: string;
  value: number;
  unitVi: string;
  unitEn: string;
  monthKey: string | null; // 'YYYY-MM' or null when not yet achieved
  monthLabelVi: string; // e.g. 'Tháng 8/2026' or 'Chưa đạt'
  monthLabelEn: string; // e.g. 'Aug 2026' or 'Not yet'
  isConfigured?: boolean;
}

function formatMonthKeyDisplay(monthKey: string): { vi: string; en: string } {
  const [y, mStr] = monthKey.split('-');
  const m = Number(mStr);
  const enMonths = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return {
    vi: `Tháng ${m}/${y}`,
    en: `${enMonths[Math.max(0, Math.min(11, m - 1))]} ${y}`,
  };
}

/**
 * Computes the 4 lifetime monthly personal records across all real user history:
 * 1. Most home-cooked meals in a calendar month
 * 2. Most closed days hitting all 4 macro targets in a calendar month (non-retroactive)
 * 3. Most distinct normalized activity types in a calendar month
 * 4. Most closed Complete ("Trọn vẹn") days in a calendar month
 * Zero/unconfigured records are omitted (returned as null). Ties pick the latest month.
 */
export function computePersonalMonthlyRecords(options: {
  logs: DailyLog[];
  goals?: Partial<UserGoals> | null;
  goalHistory?: GoalHistoryRecord[];
  hasExplicitGoals?: boolean;
  todayStr?: string;
}): PersonalMonthlyRecord[] {
  const {
    logs,
    goals,
    goalHistory: providedHistory,
    hasExplicitGoals,
    todayStr = getLocalTodayDateStr(),
  } = options;

  const { validLogsAsc } = filterUniqueValidDailyLogs(logs);
  if (validLogsAsc.length === 0) return [];

  const goalHistory =
    providedHistory ?? (typeof localStorage !== 'undefined' ? getGoalHistory() : []);
  const hasExplicit =
    hasExplicitGoals ??
    (Boolean(goals?.isConfigured) ||
      Boolean(goals && (goals.caloInMin !== undefined || goals.proteinMin !== undefined || goals.targetProtein)) ||
      (typeof localStorage !== 'undefined' ? hasExplicitSavedGoals() : false));
  const fallbackGoals = hasExplicit ? goals : null;

  const logsByMonth = new Map<string, DailyLog[]>();
  for (const log of validLogsAsc) {
    const monthKey = log.date.slice(0, 7);
    const list = logsByMonth.get(monthKey) || [];
    list.push(log);
    logsByMonth.set(monthKey, list);
  }

  let bestHome: { monthKey: string; value: number } | null = null;
  let bestBalanced: { monthKey: string; value: number } | null = null;
  let bestVariety: { monthKey: string; value: number } | null = null;
  let bestComplete: { monthKey: string; value: number } | null = null;

  // Sort months ascending so `>=` cleanly resolves ties in favor of the latest calendar month
  const sortedMonths = Array.from(logsByMonth.keys()).sort();

  for (const monthKey of sortedMonths) {
    const monthLogs = logsByMonth.get(monthKey)!;

    // 1. Home-cooked meals
    const monthHomeKeys = new Set<string>();
    for (const log of monthLogs) {
      if (!Array.isArray(log.meals)) continue;
      for (const meal of log.meals) {
        if (!meal || !meal.id || !isMealHomeCooked(meal)) continue;
        monthHomeKeys.add(meal.mealGroupId || meal.id);
      }
    }
    if (monthHomeKeys.size > 0 && (!bestHome || monthHomeKeys.size >= bestHome.value)) {
      bestHome = { monthKey, value: monthHomeKeys.size };
    }

    // 2 & 4. Closed days: balanced macros + complete data day
    let balancedCount = 0;
    let completeCount = 0;
    for (const log of monthLogs) {
      if (log.date >= todayStr) continue;
      if (evaluateDayDataStatus(log, todayStr).code === 'complete') {
        completeCount += 1;
      }
      if (hasCompleteNutritionMetrics(log)) {
        const g = resolveGoalsForDateStrict(log.date, fallbackGoals, goalHistory);
        if (g && hasMacroRangesConfigured(g)) {
          const okProtein =
            log.protein >= (g.proteinMin as number) && log.protein <= (g.proteinMax as number);
          const okCarbs =
            log.carbs >= (g.carbsMin as number) && log.carbs <= (g.carbsMax as number);
          const okFats = log.fats >= (g.fatsMin as number) && log.fats <= (g.fatsMax as number);
          const okFiber =
            log.fiber >= (g.fiberMin as number) &&
            (g.fiberMax === undefined || g.fiberMax === null || log.fiber <= g.fiberMax);
          if (okProtein && okCarbs && okFats && okFiber) {
            balancedCount += 1;
          }
        }
      }
    }
    if (balancedCount > 0 && (!bestBalanced || balancedCount >= bestBalanced.value)) {
      bestBalanced = { monthKey, value: balancedCount };
    }
    if (completeCount > 0 && (!bestComplete || completeCount >= bestComplete.value)) {
      bestComplete = { monthKey, value: completeCount };
    }

    // 3. Distinct normalized workout activity types in month
    const monthWorkouts = extractDeduplicatedWorkouts(monthLogs);
    const monthTypes = new Set<NormalizedActivityCode>();
    for (const w of monthWorkouts) {
      const codes = w.sportCodes.length > 0 ? w.sportCodes : w.sportCode ? [w.sportCode] : [];
      for (const c of codes) monthTypes.add(c);
    }
    if (monthTypes.size > 0 && (!bestVariety || monthTypes.size >= bestVariety.value)) {
      bestVariety = { monthKey, value: monthTypes.size };
    }
  }

  const hasAnyMacroConfig =
    hasMacroRangesConfigured(fallbackGoals) ||
    goalHistory.some(r => hasMacroRangesConfigured(r.goals));

  const homeLbl = bestHome ? formatMonthKeyDisplay(bestHome.monthKey) : null;
  const balLbl = bestBalanced ? formatMonthKeyDisplay(bestBalanced.monthKey) : null;
  const varLbl = bestVariety ? formatMonthKeyDisplay(bestVariety.monthKey) : null;
  const comLbl = bestComplete ? formatMonthKeyDisplay(bestComplete.monthKey) : null;

  const pluralEn = (n: number, singular: string, plural: string) => (n === 1 ? singular : plural);

  const results: PersonalMonthlyRecord[] = [
    {
      key: 'home_cooked',
      labelVi: 'Bữa tự nấu',
      labelEn: 'Home-cooked',
      criteriaVi: 'Số bữa có món tự nấu.',
      criteriaEn: 'Meals with home-cooked items.',
      value: bestHome?.value ?? 0,
      unitVi: 'bữa',
      unitEn: pluralEn(bestHome?.value ?? 0, 'meal', 'meals'),
      monthKey: bestHome?.monthKey ?? null,
      monthLabelVi: homeLbl ? homeLbl.vi : 'Chưa đạt',
      monthLabelEn: homeLbl ? homeLbl.en : 'Not yet',
      isConfigured: true,
    },
    {
      key: 'balanced_macros',
      labelVi: 'Cân đối chất',
      labelEn: 'Macro balance',
      criteriaVi: 'Số ngày cả bốn nhóm chất đáp ứng mục tiêu cá nhân.',
      criteriaEn: 'Days meeting all 4 personal macro goals.',
      value: bestBalanced?.value ?? 0,
      unitVi: 'ngày',
      unitEn: pluralEn(bestBalanced?.value ?? 0, 'day', 'days'),
      monthKey: bestBalanced?.monthKey ?? null,
      monthLabelVi: balLbl
        ? balLbl.vi
        : hasAnyMacroConfig
        ? 'Chưa đạt'
        : 'Chưa đặt mục tiêu',
      monthLabelEn: balLbl
        ? balLbl.en
        : hasAnyMacroConfig
        ? 'Not yet'
        : 'Goals not set',
      isConfigured: hasAnyMacroConfig,
    },
    {
      key: 'workout_variety',
      labelVi: 'Đa dạng tập',
      labelEn: 'Workout mix',
      criteriaVi: 'Số loại hình vận động khác nhau.',
      criteriaEn: 'Distinct activity types.',
      value: bestVariety?.value ?? 0,
      unitVi: 'loại hình',
      unitEn: pluralEn(bestVariety?.value ?? 0, 'activity', 'activities'),
      monthKey: bestVariety?.monthKey ?? null,
      monthLabelVi: varLbl ? varLbl.vi : 'Chưa đạt',
      monthLabelEn: varLbl ? varLbl.en : 'Not yet',
      isConfigured: true,
    },
    {
      key: 'complete_days',
      labelVi: 'Ngày trọn vẹn',
      labelEn: 'Complete days',
      criteriaVi: 'Số ngày có đủ dữ liệu dinh dưỡng và TDEE.',
      criteriaEn: 'Days with complete nutrition & TDEE.',
      value: bestComplete?.value ?? 0,
      unitVi: 'ngày',
      unitEn: pluralEn(bestComplete?.value ?? 0, 'day', 'days'),
      monthKey: bestComplete?.monthKey ?? null,
      monthLabelVi: comLbl ? comLbl.vi : 'Chưa đạt',
      monthLabelEn: comLbl ? comLbl.en : 'Not yet',
      isConfigured: true,
    },
  ];

  return results;
}
