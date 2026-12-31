export type MealInputMethod = 'photo' | 'database' | 'recipe' | 'manual';

export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack' | 'other';

export type FoodDataSource = 'library' | 'label' | 'ai' | 'manual' | 'online';

export interface MealIngredient {
  name: string;
  grams: number;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
  fiber: number;
  prepState?: 'raw' | 'cooked';
  foodId?: string;
}

export interface MealEntry {
  id: string;
  mealGroupId?: string;
  name: string;
  method: MealInputMethod;
  mealType?: MealType;
  mealLabel?: string;
  source?: FoodDataSource;
  sourceFoodId?: string;
  isHomeCooked?: boolean;
  amountLabel?: string; // e.g., "1 tô (500g)" or "200g" or "4 nguyên liệu"
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
  fiber: number;
  ingredients?: MealIngredient[];
  hasMissingNutrition?: boolean;
  createdAt: string;
}

export interface RecipeIngredientTemplate {
  foodId?: string;
  name: string;
  grams: number;
  prepState?: 'raw' | 'cooked';
  caloriesPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatsPer100g: number;
  fiberPer100g: number;
}

export type FoodSubCategory =
  | 'meal'
  | 'drink'
  | 'snack'
  | 'restaurant'
  | 'packaged'
  | 'fruit'
  | 'vegetable'
  | 'protein'
  | 'grain'
  | 'dairy'
  | 'condiment';

export type FoodSourceRef = 'VN_FCT' | 'USDA' | 'BRAND';

export interface FoodItem {
  id: string;
  name: string;
  category: 'dish' | 'ingredient';
  subCategory?: FoodSubCategory;
  source?: FoodDataSource;
  sourceRef?: FoodSourceRef;
  prepState?: 'raw' | 'cooked';
  isEstimated?: boolean;
  keywords?: string;
  servingLabel: string; // e.g., "1 tô", "1 đĩa", "1 quả", "100g"
  servingGrams: number;
  // Nutrition values per 100g
  caloriesPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatsPer100g: number;
  fiberPer100g: number;
  isCustom?: boolean;
  isRecipe?: boolean;
  isHomeCooked?: boolean;
  linkedObjectId?: string;
  recipeServings?: number;
  recipeYieldGrams?: number;
  recipeIngredients?: RecipeIngredientTemplate[];
}

export type TdeeSource = 'whoop' | 'manual' | 'estimated';

export interface WorkoutSession {
  id: string;
  sportName: string;
  sportCode?: string;
  durationSeconds: number;
  calories: number;
  distanceMeters?: number;
  source?: 'whoop' | 'manual' | 'garmin' | 'import';
  startedAt?: string;
  completed?: boolean;
  note?: string;
}

export interface MealGroup {
  id: string;
  name: string;
  mealType?: 'breakfast' | 'lunch' | 'dinner' | 'snack' | 'other';
  items: MealEntry[];
  createdAt: string;
}

export interface DailyLog {
  id: string;
  date: string; // ISO format 'YYYY-MM-DD'
  caloIn: number; // kcal
  protein: number; // grams
  carbs: number; // grams
  fats: number; // grams
  fiber: number; // grams
  workoutDuration: number; // seconds
  workoutCalo: number; // kcal
  caloOut: number; // TDEE in kcal
  steps?: number;
  tdeeSource?: TdeeSource;
  note?: string;
  meals?: MealEntry[];
  mealGroups?: MealGroup[];
  workouts?: WorkoutSession[];
  whoopSyncedAt?: string;
  schemaVersion?: number;
  createdAt?: string; // ISO 8601 format
  updatedAt?: string; // ISO 8601 format
  deletedAt?: string | null; // ISO 8601 format tombstone
  deviceId?: string;
  timestampConfidence?: 'authoritative' | 'legacy_inferred' | 'sample';
}

export type PeriodType = 'all' | 'week' | 'month' | 'quarter' | 'year' | 'custom';

export type ChartsPeriodMode = 'week' | 'month' | 'year';

export type ChartGranularity = 'day' | 'week' | 'month' | 'year';

export type DisplayMode = 'bar' | 'line' | 'table';

export type ChartCategory = 'nutrition' | 'energy' | 'workout';

export type ActivitySourceType = 'whoop' | 'garmin' | 'apple_health' | 'strava' | 'manual';

export interface WeightRecord {
  id: string;
  date: string; // 'YYYY-MM-DD'
  weight: number; // kg
  note?: string;
  createdAt: string;
}

export interface GoalHistoryRecord {
  id: string;
  effectiveFrom: string; // 'YYYY-MM-DD'
  goals: UserGoals;
  note?: string;
  createdAt: string;
}

export type SyncStatus = 'synced' | 'syncing' | 'pending' | 'error';

export interface CustomDateRange {
  startDate: string;
  endDate: string;
}

export interface AggregatedData {
  label: string; // Date or range label
  dateStr: string;
  caloIn: number;
  caloOut: number;
  deficit: number; // caloIn - caloOut
  protein: number;
  carbs: number;
  fats: number;
  fiber: number;
  workoutDuration: number;
  workoutCalo: number;
  count: number; // number of days included
  hasCaloIn?: boolean;
  hasCaloOut?: boolean;
  hasWorkout?: boolean;
  caloInPlot?: number | null;
  caloOutPlot?: number | null;
  proteinPlot?: number | null;
  carbsPlot?: number | null;
  fatsPlot?: number | null;
  fiberPlot?: number | null;
  workoutDurationPlot?: number | null;
  workoutCaloPlot?: number | null;
  workoutMinutesPlot?: number | null;
  energyBalancePlot?: number | null;
  proteinPctPlot?: number | null;
  carbsPctPlot?: number | null;
  fatsPctPlot?: number | null;
  fiberPctPlot?: number | null;
  caloInMa7?: number | null;
  caloOutMa7?: number | null;
  deficitMa7?: number | null;
  proteinMa7?: number | null;
  workoutMinutesMa7?: number | null;
  workoutCaloMa7?: number | null;
}

export interface UserGoals {
  targetCaloIn: number;
  targetCaloOut: number;
  targetProtein: number;
  targetCarbs: number;
  targetFats: number;
  targetFiber: number;
  targetWorkoutMinutes: number;
  // Explicit user-configured personal bounds (inclusive; undefined/null = not yet configured)
  caloInMin?: number | null;
  caloInMax?: number | null;
  proteinMin?: number | null;
  proteinMax?: number | null;
  carbsMin?: number | null;
  carbsMax?: number | null;
  fatsMin?: number | null;
  fatsMax?: number | null;
  fiberMin?: number | null;
  fiberMax?: number | null; // Optional upper cap ONLY when user explicitly configures it
  isConfigured?: boolean;
}

export type Language = 'vi' | 'en';

export interface UserProfile {
  name: string;
  avatarUrl?: string;
  gender: 'male' | 'female' | 'other';
  birthDate: string; // YYYY-MM-DD
  height: number; // cm
  weight: number; // kg
  updatedAt?: string; // ISO 8601 format
  deviceId?: string;
}
