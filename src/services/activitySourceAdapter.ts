import { ActivitySourceType, Language, WorkoutSession } from '../types/health';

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

const SPORT_DISPLAY_MAP: Record<string, { vi: string; en: string }> = {
  running: { vi: 'Chạy bộ', en: 'Running' },
  run: { vi: 'Chạy bộ', en: 'Running' },
  'trail running': { vi: 'Chạy địa hình', en: 'Trail Running' },
  treadmill: { vi: 'Chạy máy', en: 'Treadmill' },
  walking: { vi: 'Đi bộ', en: 'Walking' },
  walk: { vi: 'Đi bộ', en: 'Walking' },
  hiking: { vi: 'Đi bộ đường dài', en: 'Hiking' },
  trekking: { vi: 'Trekking', en: 'Trekking' },
  cycling: { vi: 'Đạp xe', en: 'Cycling' },
  biking: { vi: 'Đạp xe', en: 'Cycling' },
  spin: { vi: 'Đạp xe trong nhà', en: 'Spin' },
  'strength trainer': { vi: 'Tập sức mạnh', en: 'Strength Trainer' },
  strength: { vi: 'Tập sức mạnh', en: 'Strength' },
  weightlifting: { vi: 'Nâng tạ', en: 'Weightlifting' },
  'functional fitness': { vi: 'Thể lực tổng hợp', en: 'Functional Fitness' },
  dance: { vi: 'Nhảy', en: 'Dance' },
  yoga: { vi: 'Yoga', en: 'Yoga' },
  pilates: { vi: 'Pilates', en: 'Pilates' },
  swimming: { vi: 'Bơi lội', en: 'Swimming' },
  swim: { vi: 'Bơi lội', en: 'Swimming' },
  hiit: { vi: 'HIIT', en: 'HIIT' },
  cardio: { vi: 'Cardio', en: 'Cardio' },
  badminton: { vi: 'Cầu lông', en: 'Badminton' },
  tennis: { vi: 'Quần vợt', en: 'Tennis' },
  pickleball: { vi: 'Pickleball', en: 'Pickleball' },
  soccer: { vi: 'Bóng đá', en: 'Soccer' },
  football: { vi: 'Bóng đá', en: 'Football' },
  basketball: { vi: 'Bóng rổ', en: 'Basketball' },
  golf: { vi: 'Golf', en: 'Golf' },
  rowing: { vi: 'Chèo thuyền', en: 'Rowing' },
  climbing: { vi: 'Leo núi nhân tạo', en: 'Climbing' },
  boxing: { vi: 'Boxing', en: 'Boxing' },
  workout: { vi: 'Tập luyện', en: 'Workout' },
  'tập luyện': { vi: 'Tập luyện', en: 'Workout' },
  'tập sức mạnh': { vi: 'Tập sức mạnh', en: 'Strength Trainer' },
  'chạy bộ': { vi: 'Chạy bộ', en: 'Running' },
  'đi bộ': { vi: 'Đi bộ', en: 'Walking' },
  'nhảy': { vi: 'Nhảy', en: 'Dance' },
  'đạp xe': { vi: 'Đạp xe', en: 'Cycling' },
};

/**
 * Maps stored workout sport names (e.g. WHOOP raw English labels) to localized display names
 * without mutating stored data.
 */
export function formatWorkoutSportName(
  sportName: string | undefined,
  language: Language = 'vi'
): string {
  const raw = (sportName || '').trim();
  if (!raw) return language === 'vi' ? 'Tập luyện' : 'Workout';
  const mapped = SPORT_DISPLAY_MAP[raw.toLowerCase()];
  if (mapped) {
    return language === 'vi' ? mapped.vi : mapped.en;
  }
  return raw;
}
