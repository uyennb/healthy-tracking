import { format, subDays } from 'date-fns';
import { DailyLog, UserProfile } from '../types/health';

/**
 * Neutral synthetic guest profile used ONLY on fresh unauthenticated installs.
 * Never embeds any personal user identity or real biological metrics.
 */
export const DEMO_DEFAULT_PROFILE: UserProfile = {
  name: 'NutriFit Demo',
  gender: 'female',
  birthDate: '1995-01-01',
  height: 165,
  weight: 56,
  updatedAt: '1970-01-01T00:00:00.000Z',
};

const SYNTHETIC_DAY_TEMPLATES: Array<
  Omit<DailyLog, 'id' | 'date' | 'createdAt' | 'updatedAt' | 'deletedAt' | 'timestampConfidence'>
> = [
  {
    caloIn: 1420,
    protein: 98,
    carbs: 145,
    fats: 48,
    fiber: 22,
    workoutDuration: 2700,
    workoutCalo: 210,
    caloOut: 1780,
    tdeeSource: 'manual',
    note: 'Demo: Strength + Walk',
  },
  {
    caloIn: 1310,
    protein: 94,
    carbs: 132,
    fats: 44,
    fiber: 20,
    workoutDuration: 2100,
    workoutCalo: 165,
    caloOut: 1690,
    tdeeSource: 'manual',
    note: 'Demo: Morning Run',
  },
  {
    caloIn: 1560,
    protein: 105,
    carbs: 168,
    fats: 52,
    fiber: 24,
    workoutDuration: 3600,
    workoutCalo: 280,
    caloOut: 1920,
    tdeeSource: 'manual',
    note: 'Demo: Cycling',
  },
  {
    caloIn: 1280,
    protein: 88,
    carbs: 124,
    fats: 46,
    fiber: 19,
    workoutDuration: 0,
    workoutCalo: 0,
    caloOut: 1490,
    tdeeSource: 'manual',
    note: 'Demo: Rest Day',
  },
  {
    caloIn: 1490,
    protein: 102,
    carbs: 154,
    fats: 50,
    fiber: 21,
    workoutDuration: 3000,
    workoutCalo: 240,
    caloOut: 1840,
    tdeeSource: 'manual',
    note: 'Demo: Full Body',
  },
  {
    caloIn: 1350,
    protein: 92,
    carbs: 138,
    fats: 45,
    fiber: 20,
    workoutDuration: 2400,
    workoutCalo: 175,
    caloOut: 1710,
    tdeeSource: 'manual',
    note: 'Demo: Yoga + Walk',
  },
  {
    caloIn: 1620,
    protein: 110,
    carbs: 170,
    fats: 54,
    fiber: 25,
    workoutDuration: 3300,
    workoutCalo: 260,
    caloOut: 1880,
    tdeeSource: 'manual',
    note: 'Demo: HIIT Session',
  },
  {
    caloIn: 1320,
    protein: 90,
    carbs: 135,
    fats: 43,
    fiber: 18,
    workoutDuration: 1800,
    workoutCalo: 140,
    caloOut: 1660,
    tdeeSource: 'manual',
    note: 'Demo: Mobility',
  },
  {
    caloIn: 1450,
    protein: 96,
    carbs: 148,
    fats: 49,
    fiber: 21,
    workoutDuration: 2700,
    workoutCalo: 195,
    caloOut: 1760,
    tdeeSource: 'manual',
    note: 'Demo: Cardio',
  },
  {
    caloIn: 1380,
    protein: 95,
    carbs: 140,
    fats: 46,
    fiber: 20,
    workoutDuration: 2400,
    workoutCalo: 185,
    caloOut: 1730,
    tdeeSource: 'manual',
    note: 'Demo: Strength',
  },
];

/**
 * Generates purely synthetic demo records for first-time guest exploration.
 */
export function generateSampleData(days = 10, refDate: Date = new Date()): DailyLog[] {
  const count = Math.max(1, Math.min(days, SYNTHETIC_DAY_TEMPLATES.length));
  const out: DailyLog[] = [];
  for (let i = 1; i <= count; i++) {
    const date = format(subDays(refDate, i), 'yyyy-MM-dd');
    const tpl = SYNTHETIC_DAY_TEMPLATES[(i - 1) % SYNTHETIC_DAY_TEMPLATES.length];
    out.push({
      id: `demo-${date}`,
      date,
      ...tpl,
      timestampConfidence: 'sample',
      createdAt: '1970-01-01T00:00:00.000Z',
      updatedAt: '1970-01-01T00:00:00.000Z',
      deletedAt: null,
    });
  }
  return out;
}

// Fixed deterministic fixture alias strictly for unit tests (never contains real user PII)
export const DEMO_SAMPLE_LOGS: DailyLog[] = generateSampleData(10, new Date('2026-08-24T12:00:00.000Z'));
export const USER_REAL_LOGS: DailyLog[] = DEMO_SAMPLE_LOGS;
