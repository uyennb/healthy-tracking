import { DailyLog, GoalHistoryRecord, MealEntry, TdeeSource, UserGoals, UserProfile, Language, WeightRecord, WorkoutSession } from '../types/health';
import { DEMO_DEFAULT_PROFILE, generateSampleData } from './sampleData';
import { sanitizeLog, isExactSampleLog, generateSecureToken } from './syncEngine';

export { sanitizeLog, isExactSampleLog, generateSecureToken };

const LOGS_STORAGE_KEY = 'nutrifit_daily_logs_v2';
const LEGACY_LOGS_KEY = 'nutrifit_daily_logs_v1';
const PROFILE_STORAGE_KEY = 'nutrifit_user_profile_v2';
const LEGACY_PROFILE_KEY = 'nutrifit_user_profile_v1';
const LANGUAGE_STORAGE_KEY = 'nutrifit_language_v1';
const SYNC_CODE_STORAGE_KEY = 'nutrifit_sync_code_v1';
const SYNC_TOKEN_STORAGE_KEY = 'nutrifit_sync_token_v1';
const DEVICE_ID_STORAGE_KEY = 'nutrifit_device_id_v1';
const LAST_SYNC_TIME_KEY = 'nutrifit_last_sync_time_v1';
const GOALS_STORAGE_KEY = 'nutrifit_goals_v1';
const WEIGHT_HISTORY_KEY = 'nutrifit_weight_history_v1';
const GOAL_HISTORY_KEY = 'nutrifit_goal_history_v1';
const STORAGE_INITIALIZED_KEY = 'nutrifit_initialized_v1';
const ACHIEVEMENT_STATE_KEY = 'nutrifit_achievements_state_v2';

export interface PersistedAchievementUnlock {
  id: string;
  chainId?: string;
  level?: number;
  target?: number;
  isExtended?: boolean;
  unlockedAt: string;
  recordedAt?: string;
  achievedDate?: string;
  unlockOrigin?: 'live' | 'backfill';
}

export interface LegacyArchivedBadgeRecord {
  id: string;
  trackId: string;
  level: number;
  target?: number;
  unit?: string;
  definitionVersion?: number;
  title: string;
  unlockedDate?: string;
  archivedAt: string;
}

export interface AchievementPersistedState {
  schemaVersion: number;
  migratedFromLegacyAt?: string;
  definitionVersions?: Record<string, number>;
  legacyArchivedBadges: LegacyArchivedBadgeRecord[];
  unlocks: Record<string, PersistedAchievementUnlock>;
  events: {
    analystCompletedMonth?: { monthKey: string; triggeredAt: string };
    connectedSyncSuccess?: { provider: string; syncedAt: string };
  };
}

export const DEFAULT_GOALS: UserGoals = {
  targetCaloIn: 1300,
  targetCaloOut: 1400,
  targetProtein: 95,
  targetCarbs: 140,
  targetFats: 60,
  targetFiber: 20,
  targetWorkoutMinutes: 45,
};

function parseOptionalBound(val: unknown): number | null | undefined {
  if (val === null || val === undefined || val === '') return undefined;
  const n = Number(val);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 10) / 10 : undefined;
}

export function getStoredGoals(): UserGoals {
  try {
    const raw = localStorage.getItem(GOALS_STORAGE_KEY);
    if (!raw) return DEFAULT_GOALS;
    const parsed = JSON.parse(raw);
    return {
      targetCaloIn: Number(parsed?.targetCaloIn) > 0 ? Number(parsed.targetCaloIn) : DEFAULT_GOALS.targetCaloIn,
      targetCaloOut: Number(parsed?.targetCaloOut) > 0 ? Number(parsed.targetCaloOut) : DEFAULT_GOALS.targetCaloOut,
      targetProtein: Number(parsed?.targetProtein) > 0 ? Number(parsed.targetProtein) : DEFAULT_GOALS.targetProtein,
      targetCarbs: Number(parsed?.targetCarbs) > 0 ? Number(parsed.targetCarbs) : DEFAULT_GOALS.targetCarbs,
      targetFats: Number(parsed?.targetFats) > 0 ? Number(parsed.targetFats) : DEFAULT_GOALS.targetFats,
      targetFiber: Number(parsed?.targetFiber) > 0 ? Number(parsed.targetFiber) : DEFAULT_GOALS.targetFiber,
      targetWorkoutMinutes:
        Number(parsed?.targetWorkoutMinutes) > 0
          ? Number(parsed.targetWorkoutMinutes)
          : DEFAULT_GOALS.targetWorkoutMinutes,
      caloInMin: parseOptionalBound(parsed?.caloInMin),
      caloInMax: parseOptionalBound(parsed?.caloInMax),
      proteinMin: parseOptionalBound(parsed?.proteinMin),
      proteinMax: parseOptionalBound(parsed?.proteinMax),
      carbsMin: parseOptionalBound(parsed?.carbsMin),
      carbsMax: parseOptionalBound(parsed?.carbsMax),
      fatsMin: parseOptionalBound(parsed?.fatsMin),
      fatsMax: parseOptionalBound(parsed?.fatsMax),
      fiberMin: parseOptionalBound(parsed?.fiberMin),
      fiberMax: parseOptionalBound(parsed?.fiberMax),
      isConfigured: parsed?.isConfigured !== false,
    };
  } catch {
    return DEFAULT_GOALS;
  }
}

export function hasExplicitSavedGoals(): boolean {
  try {
    return Boolean(
      localStorage.getItem(GOALS_STORAGE_KEY) || localStorage.getItem(GOAL_HISTORY_KEY)
    );
  } catch {
    return false;
  }
}

export function saveGoals(goals: UserGoals, effectiveFrom?: string, note?: string): void {
  try {
    const normalized: UserGoals = { ...goals, isConfigured: true };
    // Preserve any pre-existing saved goal snapshot before overwriting GOALS_STORAGE_KEY
    // when goalHistory was previously empty, so earlier qualified days are not orphaned.
    const prevRaw = localStorage.getItem(GOALS_STORAGE_KEY);
    if (prevRaw && getGoalHistory().length === 0) {
      try {
        const prevParsed = JSON.parse(prevRaw);
        const hasPrevGoal =
          prevParsed &&
          typeof prevParsed === 'object' &&
          (prevParsed.isConfigured !== false ||
            Number(prevParsed.targetProtein) > 0 ||
            prevParsed.proteinMin !== undefined ||
            prevParsed.caloInMin !== undefined);
        if (hasPrevGoal) {
          const d = new Date();
          const localToday = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
          const nextEffectiveFrom =
            effectiveFrom && /^\d{4}-\d{2}-\d{2}$/.test(effectiveFrom) ? effectiveFrom : localToday;
          const earliestPriorLogDate = getAllStoredLogsWithTombstones()
            .filter(
              l =>
                !l.deletedAt &&
                l.timestampConfidence !== 'sample' &&
                /^\d{4}-\d{2}-\d{2}$/.test(l.date) &&
                l.date < nextEffectiveFrom
            )
            .map(l => l.date)
            .sort()[0];
          if (earliestPriorLogDate) {
            recordGoalChange(
              {
                ...DEFAULT_GOALS,
                ...prevParsed,
                isConfigured: true,
              },
              earliestPriorLogDate,
              'legacy-baseline'
            );
          }
        }
      } catch {}
    }
    localStorage.setItem(GOALS_STORAGE_KEY, JSON.stringify(normalized));
    recordGoalChange(normalized, effectiveFrom, note);
  } catch {}
}

export function getStoredAchievementState(): AchievementPersistedState {
  try {
    const raw = localStorage.getItem(ACHIEVEMENT_STATE_KEY);
    if (!raw) {
      return {
        schemaVersion: 2,
        legacyArchivedBadges: [],
        unlocks: {},
        events: {},
      };
    }
    const parsed = JSON.parse(raw);
    return {
      schemaVersion: typeof parsed?.schemaVersion === 'number' ? parsed.schemaVersion : 2,
      migratedFromLegacyAt:
        typeof parsed?.migratedFromLegacyAt === 'string'
          ? parsed.migratedFromLegacyAt
          : undefined,
      definitionVersions:
        parsed?.definitionVersions && typeof parsed.definitionVersions === 'object'
          ? parsed.definitionVersions
          : undefined,
      legacyArchivedBadges: Array.isArray(parsed?.legacyArchivedBadges)
        ? parsed.legacyArchivedBadges
        : [],
      unlocks:
        parsed?.unlocks && typeof parsed.unlocks === 'object' ? parsed.unlocks : {},
      events:
        parsed?.events && typeof parsed.events === 'object' ? parsed.events : {},
    };
  } catch {
    return {
      schemaVersion: 2,
      legacyArchivedBadges: [],
      unlocks: {},
      events: {},
    };
  }
}

export function saveAchievementState(state: AchievementPersistedState): void {
  try {
    localStorage.setItem(ACHIEVEMENT_STATE_KEY, JSON.stringify(state));
  } catch {}
}

export function recordAnalystCompletedMonthEvent(monthKey: string): void {
  if (!monthKey || !/^\d{4}-\d{2}$/.test(monthKey)) return;
  const state = getStoredAchievementState();
  if (state.events.analystCompletedMonth) return;
  saveAchievementState({
    ...state,
    events: {
      ...state.events,
      analystCompletedMonth: {
        monthKey,
        triggeredAt: new Date().toISOString(),
      },
    },
  });
}

export function recordConnectedSyncEvent(provider: string, syncedAt?: string): void {
  if (!provider) return;
  const state = getStoredAchievementState();
  if (state.events.connectedSyncSuccess) return;
  saveAchievementState({
    ...state,
    events: {
      ...state.events,
      connectedSyncSuccess: {
        provider,
        syncedAt: syncedAt || new Date().toISOString(),
      },
    },
  });
}

export function getWeightHistory(): WeightRecord[] {
  try {
    const raw = localStorage.getItem(WEIGHT_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(r => r && typeof r.date === 'string' && Number(r.weight) > 0)
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  } catch {
    return [];
  }
}

export function addWeightRecord(weight: number, date?: string, note?: string): WeightRecord[] {
  const safeWeight = Math.round(Math.max(0, Number(weight) || 0) * 10) / 10;
  if (safeWeight <= 0) return getWeightHistory();

  const d = new Date();
  const localToday = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const targetDate = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : localToday;

  const existing = getWeightHistory();
  const entry: WeightRecord = {
    id: `wt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    date: targetDate,
    weight: safeWeight,
    note: note?.trim() || undefined,
    createdAt: new Date().toISOString(),
  };

  // Replace entry if same date already logged cleanly, or keep newest record per day
  const deduped = existing.filter(r => r.date !== targetDate);
  const next = [entry, ...deduped].sort((a, b) => b.date.localeCompare(a.date));
  try {
    localStorage.setItem(WEIGHT_HISTORY_KEY, JSON.stringify(next));
  } catch {}
  return next;
}

export function deleteWeightRecord(id: string): WeightRecord[] {
  const next = getWeightHistory().filter(r => r.id !== id);
  try {
    localStorage.setItem(WEIGHT_HISTORY_KEY, JSON.stringify(next));
  } catch {}
  return next;
}

export function getGoalHistory(): GoalHistoryRecord[] {
  try {
    const raw = localStorage.getItem(GOAL_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(r => r && typeof r.effectiveFrom === 'string' && r.goals)
      .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom) || b.createdAt.localeCompare(a.createdAt));
  } catch {
    return [];
  }
}

export function recordGoalChange(goals: UserGoals, effectiveFrom?: string, note?: string): GoalHistoryRecord[] {
  const d = new Date();
  const localToday = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const targetDate = effectiveFrom && /^\d{4}-\d{2}-\d{2}$/.test(effectiveFrom) ? effectiveFrom : localToday;

  const existing = getGoalHistory();
  const latestSameDay = existing.find(r => r.effectiveFrom === targetDate);
  const entry: GoalHistoryRecord = {
    id: latestSameDay?.id || `gh-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    effectiveFrom: targetDate,
    goals: { ...goals },
    note: note?.trim() || undefined,
    createdAt: new Date().toISOString(),
  };

  // Avoid duplicate consecutive identical goal snapshots
  const prevNewest = existing[0];
  if (
    prevNewest &&
    prevNewest.effectiveFrom === targetDate &&
    JSON.stringify(prevNewest.goals) === JSON.stringify(goals) &&
    !note
  ) {
    return existing;
  }

  const filtered = existing.filter(r => r.effectiveFrom !== targetDate);
  const next = [entry, ...filtered].sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom));
  try {
    localStorage.setItem(GOAL_HISTORY_KEY, JSON.stringify(next));
  } catch {}
  return next;
}

/**
 * Resolves which UserGoals applied on a specific date so modifying goals today does not
 * retroactively re-grade earlier history.
 */
export function resolveGoalsForDate(
  dateStr: string,
  fallbackGoals: UserGoals,
  history?: GoalHistoryRecord[]
): UserGoals {
  const list = history || getGoalHistory();
  if (!list || list.length === 0) return fallbackGoals;

  // list is sorted newest effectiveFrom first; find latest snapshot <= dateStr
  const asc = [...list].sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom));
  let matched: GoalHistoryRecord | null = null;
  for (const rec of asc) {
    if (rec.effectiveFrom <= dateStr) {
      matched = rec;
    }
  }
  // For charts, fallback to earliest snapshot if predating history
  return matched ? matched.goals : asc[0].goals;
}

/**
 * Strict date-effective goal resolver for achievements:
 * Never applies a newly created goal retroactively to dates strictly before
 * the earliest recorded goal snapshot, and returns null when unconfigured.
 */
export function resolveGoalsForDateStrict(
  dateStr: string,
  explicitGoals?: Partial<UserGoals> | null,
  history?: GoalHistoryRecord[]
): UserGoals | null {
  const list = history ?? getGoalHistory();
  if (list && list.length > 0) {
    const asc = [...list].sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom));
    let matched: GoalHistoryRecord | null = null;
    for (const rec of asc) {
      if (rec.effectiveFrom <= dateStr) {
        matched = rec;
      }
    }
    return matched ? matched.goals : null;
  }
  if (explicitGoals && (explicitGoals.isConfigured || explicitGoals.targetProtein || explicitGoals.caloInMin !== undefined)) {
    return {
      ...DEFAULT_GOALS,
      ...explicitGoals,
    };
  }
  return null;
}

/**
 * Get or generate persistent unique device ID
 */
export function getDeviceId(): string {
  try {
    let id = localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (!id) {
      id = `dev-${Math.random().toString(36).substring(2, 9)}-${Date.now().toString(36)}`;
      localStorage.setItem(DEVICE_ID_STORAGE_KEY, id);
    }
    return id;
  } catch {
    return 'dev-fallback-unknown';
  }
}

/**
 * Get stored pairing secret token (256-bit high-entropy auth token)
 */
export function getStoredSyncToken(): string {
  try {
    let token = localStorage.getItem(SYNC_TOKEN_STORAGE_KEY);
    if (!token) {
      token = generateSecureToken();
      localStorage.setItem(SYNC_TOKEN_STORAGE_KEY, token);
    }
    return token;
  } catch {
    return generateSecureToken();
  }
}

export function saveSyncToken(token: string): void {
  try {
    localStorage.setItem(SYNC_TOKEN_STORAGE_KEY, token);
  } catch {}
}

/**
 * Get raw stored logs including tombstoned records with safe legacy migration
 */
export function getAllStoredLogsWithTombstones(): DailyLog[] {
  try {
    let raw = localStorage.getItem(LOGS_STORAGE_KEY);

    // Safe migration from v1 storage key if v2 not found
    if (raw === null) {
      const legacyRaw = localStorage.getItem(LEGACY_LOGS_KEY);
      if (legacyRaw !== null) {
        try {
          const parsedLegacy = JSON.parse(legacyRaw);
          if (Array.isArray(parsedLegacy)) {
            const migrated = parsedLegacy.map(legacyItem => {
              const isSample = isExactSampleLog(legacyItem);
              return sanitizeLog({
                ...legacyItem,
                timestampConfidence: isSample ? 'sample' : 'legacy_inferred',
                createdAt: legacyItem.createdAt || (isSample ? '1970-01-01T00:00:00.000Z' : '2026-08-20T00:00:00.000Z'),
                updatedAt: legacyItem.updatedAt || (isSample ? '1970-01-01T00:00:00.000Z' : '2026-08-20T00:00:00.000Z'),
                deletedAt: null,
              });
            }).filter((l): l is DailyLog => l !== null);

            localStorage.setItem(LOGS_STORAGE_KEY, JSON.stringify(migrated));
            localStorage.setItem(STORAGE_INITIALIZED_KEY, '1');
            return migrated;
          }
        } catch {}
      }

      // Never re-seed demo data if user previously cleared or initialized storage
      if (localStorage.getItem(STORAGE_INITIALIZED_KEY) === '1') {
        return [];
      }

      // If user has never had any storage key before (completely fresh install), seed synthetic demo data
      const initial = generateSampleData(10).map(l => sanitizeLog({
        ...l,
        timestampConfidence: 'sample',
        createdAt: '1970-01-01T00:00:00.000Z',
        updatedAt: '1970-01-01T00:00:00.000Z',
        deletedAt: null,
      })).filter((l): l is DailyLog => l !== null);

      localStorage.setItem(LOGS_STORAGE_KEY, JSON.stringify(initial));
      localStorage.setItem(STORAGE_INITIALIZED_KEY, '1');
      return initial;
    }

    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.map(sanitizeLog).filter((l): l is DailyLog => l !== null);
    }
    return [];
  } catch (err) {
    console.error('Error reading logs from LocalStorage', err);
    return [];
  }
}

/**
 * Get active non-deleted logs for UI display
 */
export function getStoredLogs(): DailyLog[] {
  const allLogs = getAllStoredLogsWithTombstones();
  return allLogs
    .filter(l => !l.deletedAt)
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

/**
 * Save full logs array (including tombstones) to LocalStorage
 */
export function saveLogsWithTombstones(logs: DailyLog[]): void {
  try {
    const safeLogs = Array.isArray(logs) ? logs : [];
    const valid = safeLogs.map(sanitizeLog).filter((l): l is DailyLog => l !== null);
    localStorage.setItem(LOGS_STORAGE_KEY, JSON.stringify(valid));
    localStorage.setItem(STORAGE_INITIALIZED_KEY, '1');
  } catch (err) {
    console.error('Error saving logs to LocalStorage', err);
  }
}

/**
 * Save active logs list while preserving existing tombstones in storage
 */
export function saveLogs(activeLogs: DailyLog[]): void {
  try {
    const existing = getAllStoredLogsWithTombstones();
    const tombstones = existing.filter(l => l.deletedAt);

    const map = new Map<string, DailyLog>();
    tombstones.forEach(t => map.set(t.date, t));
    activeLogs.forEach(a => map.set(a.date, a));

    saveLogsWithTombstones(Array.from(map.values()));
  } catch (err) {
    console.error('Error saving logs to LocalStorage', err);
  }
}

/**
 * Add or update a single daily log with authoritative updatedAt timestamp
 */
export function upsertLog(newLog: Omit<DailyLog, 'id'> & { id?: string }): DailyLog[] {
  const allLogs = getAllStoredLogsWithTombstones();
  const now = new Date().toISOString();
  const devId = getDeviceId();

  const existingIndex = allLogs.findIndex(l => l.date === newLog.date || (newLog.id && l.id === newLog.id));
  const finalId = newLog.id || `log-${newLog.date}-${Date.now().toString(36)}`;
  const createdAt = existingIndex >= 0 ? (allLogs[existingIndex].createdAt || now) : now;

  const fullLog: DailyLog = {
    ...newLog,
    id: finalId,
    createdAt,
    updatedAt: now,
    deletedAt: null,
    deviceId: devId,
    timestampConfidence: 'authoritative',
  };

  const sanitized = sanitizeLog(fullLog);
  if (!sanitized) return getStoredLogs();

  let updatedAll: DailyLog[];
  if (existingIndex >= 0) {
    updatedAll = [...allLogs];
    updatedAll[existingIndex] = sanitized;
  } else {
    updatedAll = [sanitized, ...allLogs];
  }

  saveLogsWithTombstones(updatedAll);
  return getStoredLogs();
}

/**
 * Append a single meal/nutrition entry onto a date's DailyLog,
 * accumulating nutrition totals while preserving WHOOP TDEE & workout metrics.
 */
export function appendNutritionEntryToDate(entry: {
  date: string;
  caloIn: number;
  protein: number;
  carbs: number;
  fats: number;
  fiber: number;
  note?: string;
  meal?: MealEntry;
  mealsList?: MealEntry[];
}): DailyLog[] {
  const allLogs = getAllStoredLogsWithTombstones();
  const now = new Date().toISOString();
  const devId = getDeviceId();
  const round1 = (n: number) => Math.round(Math.max(0, n) * 10) / 10;

  const existingIndex = allLogs.findIndex(l => l.date === entry.date);
  const existing = existingIndex >= 0 ? allLogs[existingIndex] : null;
  const shouldAccumulate =
    Boolean(existing) &&
    !existing!.deletedAt &&
    existing!.timestampConfidence !== 'sample';

  const newMeals: MealEntry[] =
    Array.isArray(entry.mealsList) && entry.mealsList.length > 0
      ? entry.mealsList
      : [
          entry.meal || {
            id: `meal-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
            name: entry.note?.trim() || 'Bữa ăn nhập tay',
            method: 'manual',
            source: 'manual',
            calories: Math.round(Math.max(0, entry.caloIn)),
            protein: round1(entry.protein),
            carbs: round1(entry.carbs),
            fats: round1(entry.fats),
            fiber: round1(entry.fiber),
            createdAt: now,
          },
        ];

  const nextLog: DailyLog = shouldAccumulate
    ? {
        ...existing!,
        caloIn: Math.round(existing!.caloIn + Math.max(0, entry.caloIn)),
        protein: round1(existing!.protein + Math.max(0, entry.protein)),
        carbs: round1(existing!.carbs + Math.max(0, entry.carbs)),
        fats: round1(existing!.fats + Math.max(0, entry.fats)),
        fiber: round1(existing!.fiber + Math.max(0, entry.fiber)),
        note:
          entry.note?.trim() && existing!.note && !existing!.note.includes(entry.note.trim())
            ? `${existing!.note} • ${entry.note.trim()}`
            : existing!.note || entry.note?.trim() || '',
        meals: [...(existing!.meals || []), ...newMeals],
        updatedAt: now,
        deletedAt: null,
        deviceId: devId,
        timestampConfidence: 'authoritative',
      }
    : {
        id: existing?.id || `log-${entry.date}-${Date.now().toString(36)}`,
        date: entry.date,
        caloIn: Math.round(Math.max(0, entry.caloIn)),
        protein: round1(entry.protein),
        carbs: round1(entry.carbs),
        fats: round1(entry.fats),
        fiber: round1(entry.fiber),
        workoutDuration: 0,
        workoutCalo: 0,
        caloOut: 0,
        note: entry.note?.trim() || '',
        meals: newMeals,
        createdAt: existing?.createdAt || now,
        updatedAt: now,
        deletedAt: null,
        deviceId: devId,
        timestampConfidence: 'authoritative',
      };

  const sanitized = sanitizeLog(nextLog);
  if (!sanitized) return getStoredLogs();

  const updatedAll = [...allLogs];
  if (existingIndex >= 0) {
    updatedAll[existingIndex] = sanitized;
  } else {
    updatedAll.unshift(sanitized);
  }

  saveLogsWithTombstones(updatedAll);
  return getStoredLogs();
}

/**
 * Save workout sessions array onto a specific date's DailyLog,
 * automatically recalculating daily workoutDuration & workoutCalo
 * while preserving nutrition, meals, and TDEE untouched.
 */
export function saveWorkoutsForDate(date: string, workouts: WorkoutSession[]): DailyLog[] {
  const allLogs = getAllStoredLogsWithTombstones();
  const now = new Date().toISOString();
  const devId = getDeviceId();

  const totalDuration = workouts.reduce((s, w) => s + Math.max(0, Math.round(w.durationSeconds || 0)), 0);
  const totalCalo = workouts.reduce((s, w) => s + Math.max(0, Math.round(w.calories || 0)), 0);
  const sportSummary = workouts.map(w => w.sportName).filter(Boolean).join(', ');

  const existingIndex = allLogs.findIndex(l => l.date === date);
  const existing = existingIndex >= 0 ? allLogs[existingIndex] : null;
  const keepNutrition =
    Boolean(existing) && !existing!.deletedAt && existing!.timestampConfidence !== 'sample';

  const nextLog: DailyLog = keepNutrition
    ? {
        ...existing!,
        workouts,
        workoutDuration: totalDuration,
        workoutCalo: totalCalo,
        note: existing!.note || sportSummary,
        updatedAt: now,
        deletedAt: null,
        deviceId: devId,
        timestampConfidence: 'authoritative',
      }
    : {
        id: existing?.id || `log-${date}-${Date.now().toString(36)}`,
        date,
        caloIn: 0,
        protein: 0,
        carbs: 0,
        fats: 0,
        fiber: 0,
        caloOut: 0,
        workoutDuration: totalDuration,
        workoutCalo: totalCalo,
        workouts,
        note: sportSummary,
        createdAt: existing?.createdAt || now,
        updatedAt: now,
        deletedAt: null,
        deviceId: devId,
        timestampConfidence: 'authoritative',
      };

  const sanitized = sanitizeLog(nextLog);
  if (!sanitized) return getStoredLogs();

  const updatedAll = [...allLogs];
  if (existingIndex >= 0) {
    updatedAll[existingIndex] = sanitized;
  } else {
    updatedAll.unshift(sanitized);
  }
  saveLogsWithTombstones(updatedAll);
  return getStoredLogs();
}

/**
 * Update daily TDEE expenditure & source without mutating meals or workouts.
 */
export function saveTdeeForDate(
  date: string,
  caloOut: number,
  tdeeSource: TdeeSource = 'manual'
): DailyLog[] {
  const allLogs = getAllStoredLogsWithTombstones();
  const now = new Date().toISOString();
  const devId = getDeviceId();
  const safeTdee = Math.max(0, Math.round(caloOut));

  const existingIndex = allLogs.findIndex(l => l.date === date);
  const existing = existingIndex >= 0 ? allLogs[existingIndex] : null;
  const keepExisting =
    Boolean(existing) && !existing!.deletedAt && existing!.timestampConfidence !== 'sample';

  const nextLog: DailyLog = keepExisting
    ? {
        ...existing!,
        caloOut: safeTdee,
        tdeeSource,
        ...(tdeeSource === 'whoop' ? { whoopSyncedAt: now } : {}),
        updatedAt: now,
        deletedAt: null,
        deviceId: devId,
        timestampConfidence: 'authoritative',
      }
    : {
        id: existing?.id || `log-${date}-${Date.now().toString(36)}`,
        date,
        caloIn: 0,
        protein: 0,
        carbs: 0,
        fats: 0,
        fiber: 0,
        workoutDuration: 0,
        workoutCalo: 0,
        caloOut: safeTdee,
        tdeeSource,
        ...(tdeeSource === 'whoop' ? { whoopSyncedAt: now } : {}),
        createdAt: existing?.createdAt || now,
        updatedAt: now,
        deletedAt: null,
        deviceId: devId,
        timestampConfidence: 'authoritative',
      };

  const sanitized = sanitizeLog(nextLog);
  if (!sanitized) return getStoredLogs();

  const updatedAll = [...allLogs];
  if (existingIndex >= 0) {
    updatedAll[existingIndex] = sanitized;
  } else {
    updatedAll.unshift(sanitized);
  }
  saveLogsWithTombstones(updatedAll);
  return getStoredLogs();
}

/**
 * Copy or move an individual MealEntry from one date to another, updating both logs accurately.
 */
export function moveOrCopyMealToDate(
  sourceDate: string,
  mealId: string,
  targetDate: string,
  mode: 'copy' | 'move'
): DailyLog[] {
  const allLogs = getAllStoredLogsWithTombstones();
  const source = allLogs.find(l => l.date === sourceDate && !l.deletedAt);
  const meal = source?.meals?.find(m => m.id === mealId);
  if (!source || !meal) return getStoredLogs();

  const clonedMeal: MealEntry = {
    ...meal,
    id: `meal-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toISOString(),
  };

  if (mode === 'move' && sourceDate !== targetDate) {
    const now = new Date().toISOString();
    const round1 = (n: number) => Math.round(Math.max(0, n) * 10) / 10;
    const nextSource: DailyLog = {
      ...source,
      meals: (source.meals || []).filter(m => m.id !== mealId),
      caloIn: Math.max(0, Math.round((source.caloIn || 0) - meal.calories)),
      protein: Math.max(0, round1((source.protein || 0) - meal.protein)),
      carbs: Math.max(0, round1((source.carbs || 0) - meal.carbs)),
      fats: Math.max(0, round1((source.fats || 0) - meal.fats)),
      fiber: Math.max(0, round1((source.fiber || 0) - meal.fiber)),
      updatedAt: now,
      deviceId: getDeviceId(),
      timestampConfidence: 'authoritative',
    };
    const idx = allLogs.findIndex(l => l.date === sourceDate);
    if (idx >= 0) {
      const sanitized = sanitizeLog(nextSource);
      if (sanitized) allLogs[idx] = sanitized;
      saveLogsWithTombstones(allLogs);
    }
  }

  return appendNutritionEntryToDate({
    date: targetDate,
    caloIn: clonedMeal.calories,
    protein: clonedMeal.protein,
    carbs: clonedMeal.carbs,
    fats: clonedMeal.fats,
    fiber: clonedMeal.fiber,
    note: clonedMeal.name,
    meal: clonedMeal,
  });
}

/**
 * Safe multi-device deletion by applying tombstone (deletedAt)
 */
export function deleteLog(idOrDate: string): DailyLog[] {
  const allLogs = getAllStoredLogsWithTombstones();
  const now = new Date().toISOString();
  const devId = getDeviceId();

  const updatedAll = allLogs.map(l => {
    if (l.id === idOrDate || l.date === idOrDate) {
      return {
        ...l,
        updatedAt: now,
        deletedAt: now,
        deviceId: devId,
        timestampConfidence: 'authoritative' as const,
      };
    }
    return l;
  });

  saveLogsWithTombstones(updatedAll);
  return getStoredLogs();
}

export function resetToSampleData(): DailyLog[] {
  const samples = generateSampleData(8).map(l => sanitizeLog({
    ...l,
    timestampConfidence: 'sample',
    createdAt: '1970-01-01T00:00:00.000Z',
    updatedAt: '1970-01-01T00:00:00.000Z',
    deletedAt: null,
  })).filter((l): l is DailyLog => l !== null);

  saveLogsWithTombstones(samples);
  return samples;
}

export function clearAllLogs(): DailyLog[] {
  const now = new Date().toISOString();
  const existing = getAllStoredLogsWithTombstones();
  const tombstones = existing.map(l => ({
    ...l,
    updatedAt: now,
    deletedAt: now,
    deviceId: getDeviceId(),
    timestampConfidence: 'authoritative' as const,
  }));
  saveLogsWithTombstones(tombstones);
  return [];
}

export function getStoredProfile(): UserProfile {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY) || localStorage.getItem(LEGACY_PROFILE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return {
          name: parsed.name || DEMO_DEFAULT_PROFILE.name,
          gender: parsed.gender || DEMO_DEFAULT_PROFILE.gender,
          birthDate: parsed.birthDate || DEMO_DEFAULT_PROFILE.birthDate,
          height: Number(parsed.height) || DEMO_DEFAULT_PROFILE.height,
          weight: Number(parsed.weight) || DEMO_DEFAULT_PROFILE.weight,
          avatarUrl: parsed.avatarUrl,
          updatedAt: parsed.updatedAt || '2026-08-20T00:00:00.000Z',
          deviceId: parsed.deviceId,
        };
      }
    }
  } catch {}
  return { ...DEMO_DEFAULT_PROFILE };
}

export function saveProfile(profile: UserProfile): void {
  try {
    const profileWithMeta: UserProfile = {
      ...profile,
      updatedAt: profile.updatedAt || new Date().toISOString(),
      deviceId: profile.deviceId || getDeviceId(),
    };
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profileWithMeta));
  } catch {}
}

export function getStoredLanguage(): Language {
  try {
    const lang = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (lang === 'en' || lang === 'vi') return lang;
  } catch {}
  return 'vi';
}

export function saveLanguage(lang: Language): void {
  try {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
  } catch {}
}

export function getStoredSyncCode(): string {
  try {
    return localStorage.getItem(SYNC_CODE_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function saveSyncCode(code: string): void {
  try {
    localStorage.setItem(SYNC_CODE_STORAGE_KEY, code);
  } catch {}
}

export function clearSyncCode(): void {
  try {
    localStorage.removeItem(SYNC_CODE_STORAGE_KEY);
    localStorage.removeItem(SYNC_TOKEN_STORAGE_KEY);
  } catch {}
}

export function getLastSyncTime(): string | null {
  try {
    return localStorage.getItem(LAST_SYNC_TIME_KEY);
  } catch {
    return null;
  }
}

export function saveLastSyncTime(isoTime: string): void {
  try {
    localStorage.setItem(LAST_SYNC_TIME_KEY, isoTime);
  } catch {}
}

export function exportLogsToJSON(logs: DailyLog[]): void {
  const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(logs, null, 2));
  const downloadAnchor = document.createElement('a');
  downloadAnchor.setAttribute('href', dataStr);
  downloadAnchor.setAttribute('download', `nutrifit_logs_${new Date().toISOString().slice(0,10)}.json`);
  document.body.appendChild(downloadAnchor);
  downloadAnchor.click();
  downloadAnchor.remove();
}

export function buildFullBackupPayload(logs: DailyLog[], profile: UserProfile) {
  return {
    app: 'NutriFit',
    version: '4.1',
    exportDate: new Date().toISOString(),
    logs,
    profile,
    goals: hasExplicitSavedGoals() ? getStoredGoals() : undefined,
    goalHistory: getGoalHistory(),
    weightHistory: getWeightHistory(),
    achievementState: getStoredAchievementState(),
  };
}

export function exportFullBackup(logs: DailyLog[], profile: UserProfile): void {
  const backupObj = buildFullBackupPayload(logs, profile);
  const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(backupObj, null, 2));
  const downloadAnchor = document.createElement('a');
  downloadAnchor.setAttribute('href', dataStr);
  downloadAnchor.setAttribute('download', `nutrifit_backup_${new Date().toISOString().slice(0, 10)}.json`);
  document.body.appendChild(downloadAnchor);
  downloadAnchor.click();
  downloadAnchor.remove();
}

export interface ImportedBackupPayload {
  logs?: DailyLog[];
  profile?: UserProfile;
  goals?: UserGoals;
  goalHistory?: GoalHistoryRecord[];
  weightHistory?: WeightRecord[];
  achievementState?: AchievementPersistedState;
}

export function applyRestoredBackupMetadata(imported: ImportedBackupPayload): void {
  if (typeof localStorage === 'undefined' || !imported) return;
  try {
    if (imported.goals && typeof imported.goals === 'object') {
      const normalizedGoals: UserGoals = {
        ...DEFAULT_GOALS,
        ...imported.goals,
        caloInMin: parseOptionalBound(imported.goals.caloInMin),
        caloInMax: parseOptionalBound(imported.goals.caloInMax),
        proteinMin: parseOptionalBound(imported.goals.proteinMin),
        proteinMax: parseOptionalBound(imported.goals.proteinMax),
        carbsMin: parseOptionalBound(imported.goals.carbsMin),
        carbsMax: parseOptionalBound(imported.goals.carbsMax),
        fatsMin: parseOptionalBound(imported.goals.fatsMin),
        fatsMax: parseOptionalBound(imported.goals.fatsMax),
        fiberMin: parseOptionalBound(imported.goals.fiberMin),
        fiberMax: parseOptionalBound(imported.goals.fiberMax),
        isConfigured: imported.goals.isConfigured !== false,
      };
      localStorage.setItem(GOALS_STORAGE_KEY, JSON.stringify(normalizedGoals));
    }

    if (Array.isArray(imported.goalHistory) && imported.goalHistory.length > 0) {
      const existing = getGoalHistory();
      const byDate = new Map<string, GoalHistoryRecord>();
      for (const r of [...existing, ...imported.goalHistory]) {
        if (!r || typeof r.effectiveFrom !== 'string' || !r.goals) continue;
        const prev = byDate.get(r.effectiveFrom);
        if (!prev || String(r.createdAt || '').localeCompare(String(prev.createdAt || '')) >= 0) {
          byDate.set(r.effectiveFrom, r);
        }
      }
      const merged = Array.from(byDate.values()).sort((a, b) =>
        b.effectiveFrom.localeCompare(a.effectiveFrom)
      );
      localStorage.setItem(GOAL_HISTORY_KEY, JSON.stringify(merged));
    }

    if (Array.isArray(imported.weightHistory) && imported.weightHistory.length > 0) {
      const existing = getWeightHistory();
      const byId = new Map<string, WeightRecord>();
      for (const w of [...existing, ...imported.weightHistory]) {
        if (!w || !w.id || !Number.isFinite(w.weight)) continue;
        byId.set(w.id, w);
      }
      const mergedWeights = Array.from(byId.values()).sort((a, b) => b.date.localeCompare(a.date));
      localStorage.setItem(WEIGHT_HISTORY_KEY, JSON.stringify(mergedWeights));
    }

    if (imported.achievementState && typeof imported.achievementState === 'object') {
      const current = getStoredAchievementState();
      const mergedUnlocks: Record<string, PersistedAchievementUnlock> = {
        ...current.unlocks,
      };
      const incomingUnlocks = imported.achievementState.unlocks || {};
      for (const [id, rec] of Object.entries(incomingUnlocks)) {
        if (!rec || !rec.id) continue;
        const existingRec = mergedUnlocks[id];
        if (!existingRec) {
          mergedUnlocks[id] = { ...rec };
        } else {
          // Prefer verified achievedDate if missing locally
          mergedUnlocks[id] = {
            ...existingRec,
            achievedDate: existingRec.achievedDate ?? rec.achievedDate,
            unlockOrigin: existingRec.unlockOrigin ?? rec.unlockOrigin,
          };
        }
      }
      const mergedArchiveMap = new Map<string, LegacyArchivedBadgeRecord>();
      for (const a of [
        ...(Array.isArray(imported.achievementState.legacyArchivedBadges)
          ? imported.achievementState.legacyArchivedBadges
          : []),
        ...current.legacyArchivedBadges,
      ]) {
        if (!a || !a.id) continue;
        const key = `${a.id}:${a.definitionVersion ?? 1}`;
        if (!mergedArchiveMap.has(key)) mergedArchiveMap.set(key, a);
      }

      const mergedDefVersions: Record<string, number> = {
        ...(imported.achievementState.definitionVersions || {}),
      };
      for (const [k, v] of Object.entries(current.definitionVersions || {})) {
        mergedDefVersions[k] = Math.max(mergedDefVersions[k] ?? 0, Number(v) || 0);
      }

      saveAchievementState({
        schemaVersion: Math.max(
          Number(current.schemaVersion) || 2,
          Number(imported.achievementState.schemaVersion) || 2
        ),
        migratedFromLegacyAt:
          current.migratedFromLegacyAt || imported.achievementState.migratedFromLegacyAt,
        ...(Object.keys(mergedDefVersions).length > 0
          ? { definitionVersions: mergedDefVersions }
          : {}),
        legacyArchivedBadges: Array.from(mergedArchiveMap.values()),
        unlocks: mergedUnlocks,
        events: {
          ...imported.achievementState.events,
          ...current.events,
        },
      });
    }
  } catch (err) {
    console.error('Error applying backup metadata:', err);
  }
}

export function importFullBackup(jsonStr: string): ImportedBackupPayload | null {
  try {
    const parsed = JSON.parse(jsonStr);
    let logs: DailyLog[] = [];
    let profile: UserProfile | undefined = undefined;
    let goals: UserGoals | undefined = undefined;
    let goalHistory: GoalHistoryRecord[] | undefined = undefined;
    let weightHistory: WeightRecord[] | undefined = undefined;
    let achievementState: AchievementPersistedState | undefined = undefined;

    if (Array.isArray(parsed)) {
      logs = parsed;
    } else if (parsed && Array.isArray(parsed.logs)) {
      logs = parsed.logs;
      if (parsed.profile) profile = parsed.profile;
      if (parsed.goals && typeof parsed.goals === 'object') goals = parsed.goals;
      if (Array.isArray(parsed.goalHistory)) goalHistory = parsed.goalHistory;
      if (Array.isArray(parsed.weightHistory)) weightHistory = parsed.weightHistory;
      if (parsed.achievementState && typeof parsed.achievementState === 'object') {
        achievementState = parsed.achievementState;
      }
    }

    if (logs && logs.length > 0) {
      const sanitized = logs.map(l => sanitizeLog({
        ...l,
        timestampConfidence: 'authoritative',
        updatedAt: new Date().toISOString(),
      })).filter((l): l is DailyLog => l !== null);
      return { logs: sanitized, profile, goals, goalHistory, weightHistory, achievementState };
    }
    return null;
  } catch (err) {
    console.error('Error importing backup JSON:', err);
    return null;
  }
}

export function exportLogsToCSV(logs: DailyLog[]): void {
  const headers = ['Ngay', 'CaloIn', 'Protein(g)', 'Carbs(g)', 'Fats(g)', 'Fiber(g)', 'Tap(phut)', 'CaloTap', 'CaloOut(TDEE)', 'GhiChu'];
  const rows = logs.map(l => [
    l.date,
    l.caloIn,
    l.protein,
    l.carbs,
    l.fats,
    l.fiber,
    l.workoutDuration,
    l.workoutCalo,
    l.caloOut,
    `"${(l.note || '').replace(/"/g, '""')}"`
  ]);

  const csvContent = 'data:text/csv;charset=utf-8,\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  const downloadAnchor = document.createElement('a');
  downloadAnchor.setAttribute('href', encodeURI(csvContent));
  downloadAnchor.setAttribute('download', `nutrifit_logs_${new Date().toISOString().slice(0,10)}.csv`);
  document.body.appendChild(downloadAnchor);
  downloadAnchor.click();
  downloadAnchor.remove();
}
