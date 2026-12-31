import { ActivitySourceType, WorkoutSession } from '../types/health';

export interface ExternalActivityInput {
  provider: ActivitySourceType;
  externalId?: string;
  date: string; // 'YYYY-MM-DD'
  sportName?: string;
  durationSeconds?: number;
  kilojoules?: number;
  calories?: number;
  distanceMeters?: number;
  distanceKm?: number;
  startedAt?: string;
  note?: string;
}

export interface ExternalDayExpenditureInput {
  provider: ActivitySourceType;
  date: string; // 'YYYY-MM-DD'
  totalKilojoules?: number;
  totalCalories?: number;
  sessions?: ExternalActivityInput[];
}

export interface ActivityProviderMetadata {
  id: ActivitySourceType;
  label: string;
  status: 'connected_ready' | 'architecture_ready';
  supportsOAuth: boolean;
  supportsWorkouts: boolean;
  supportsTdee: boolean;
}

export const ACTIVITY_PROVIDERS: ActivityProviderMetadata[] = [
  {
    id: 'whoop',
    label: 'WHOOP',
    status: 'connected_ready',
    supportsOAuth: true,
    supportsWorkouts: true,
    supportsTdee: true,
  },
  {
    id: 'garmin',
    label: 'Garmin Connect',
    status: 'architecture_ready',
    supportsOAuth: true,
    supportsWorkouts: true,
    supportsTdee: true,
  },
  {
    id: 'apple_health',
    label: 'Apple Health',
    status: 'architecture_ready',
    supportsOAuth: false,
    supportsWorkouts: true,
    supportsTdee: true,
  },
  {
    id: 'strava',
    label: 'Strava',
    status: 'architecture_ready',
    supportsOAuth: true,
    supportsWorkouts: true,
    supportsTdee: false,
  },
  {
    id: 'manual',
    label: 'Manual Entry',
    status: 'connected_ready',
    supportsOAuth: false,
    supportsWorkouts: true,
    supportsTdee: true,
  },
];

/**
 * Converts external kilojoules or calories into integer kcal safely.
 */
export function resolveEnergyKcal(calories?: number, kilojoules?: number): number {
  if (typeof calories === 'number' && Number.isFinite(calories) && calories >= 0) {
    return Math.round(calories);
  }
  if (typeof kilojoules === 'number' && Number.isFinite(kilojoules) && kilojoules >= 0) {
    return Math.round(kilojoules * 0.239006);
  }
  return 0;
}

/**
 * Normalizes an activity record from WHOOP, Garmin, Apple Health, Strava, or manual entry
 * into a standard NutriFit WorkoutSession.
 */
export function normalizeActivitySourceRecord(input: ExternalActivityInput): WorkoutSession {
  const safeDuration = Math.max(0, Math.round(Number(input.durationSeconds) || 0));
  const safeCalories = resolveEnergyKcal(input.calories, input.kilojoules);
  const mappedSource: WorkoutSession['source'] =
    input.provider === 'whoop'
      ? 'whoop'
      : input.provider === 'garmin'
      ? 'garmin'
      : input.provider === 'manual'
      ? 'manual'
      : 'import';

  const resolvedDistanceMeters =
    typeof input.distanceMeters === 'number' && Number.isFinite(input.distanceMeters) && input.distanceMeters > 0
      ? input.distanceMeters
      : typeof input.distanceKm === 'number' && Number.isFinite(input.distanceKm) && input.distanceKm > 0
      ? Math.round(input.distanceKm * 1000)
      : undefined;

  return {
    id:
      input.externalId ||
      `wo-${input.provider}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    sportName: (input.sportName || 'Workout').trim(),
    durationSeconds: safeDuration,
    calories: safeCalories,
    ...(resolvedDistanceMeters !== undefined ? { distanceMeters: resolvedDistanceMeters } : {}),
    source: mappedSource,
    startedAt: input.startedAt,
    note: input.note?.trim() || undefined,
  };
}

/**
 * Merges incoming provider sessions into existing daily sessions without duplicating same-ID external records.
 */
export function mergeExternalSessions(
  existing: WorkoutSession[] = [],
  incoming: WorkoutSession[] = []
): WorkoutSession[] {
  const map = new Map<string, WorkoutSession>();
  for (const s of existing) {
    if (s && s.id) map.set(s.id, s);
  }
  for (const s of incoming) {
    if (s && s.id) map.set(s.id, s);
  }
  return Array.from(map.values());
}
