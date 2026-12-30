import { DailyLog, MealEntry, MealIngredient } from '../types/health';

export function roundMacro(val: number): number {
  return Math.round((val || 0) * 10) / 10;
}

export function normalizeDecimalDraft(raw: string, allowDecimal = true): string {
  if (raw === '') return '';
  let val = raw.trim();

  if (allowDecimal) {
    val = val.replace(/[^0-9.,]/g, '');
    const sepIndex = val.search(/[.,]/);
    if (sepIndex !== -1) {
      const firstSep = val[sepIndex];
      const intPart = val.slice(0, sepIndex).replace(/[.,]/g, '');
      const decPart = val.slice(sepIndex + 1).replace(/[.,]/g, '');
      val = intPart + firstSep + decPart;
    }
    if (val === '') return '';
    if (val.length > 1 && val.startsWith('0') && val[1] !== '.' && val[1] !== ',') {
      val = val.replace(/^0+/, '');
      if (val === '' || val.startsWith('.') || val.startsWith(',')) {
        val = '0' + val;
      }
    }
    return val;
  }

  val = val.replace(/[^0-9]/g, '');
  if (val === '') return '';
  if (val.length > 1 && val.startsWith('0')) {
    val = val.replace(/^0+/, '');
    if (val === '') val = '0';
  }
  return val;
}

export function parseDecimalNumber(raw: string): number {
  if (!raw || raw.trim() === '') return 0;
  const num = Number(raw.trim().replace(',', '.'));
  return Number.isFinite(num) && num >= 0 ? num : 0;
}

/**
 * Lossless unit conversion between 'serving' multiplier and 'grams' for a food item.
 * Keeps actual food amount unchanged when user switches between portion tabs.
 */
export function convertPortionBetweenModes(
  fromMode: 'serving' | 'grams',
  toMode: 'serving' | 'grams',
  rawValue: string,
  servingGrams: number
): string {
  const safeBase = servingGrams > 0 ? servingGrams : 100;
  const val = parseDecimalNumber(rawValue);
  if (fromMode === toMode) return rawValue;

  if (fromMode === 'serving' && toMode === 'grams') {
    const grams = Math.round(val * safeBase);
    return String(grams);
  }

  // 'grams' -> 'serving': round to 2 decimal places max (e.g. 275 / 550 -> "0.5")
  const servings = Math.round((val / safeBase) * 100) / 100;
  return String(servings);
}

export function scaleIngredientsAndTotals(
  ingredients: MealIngredient[],
  index: number,
  nextGrams: number
): {
  ingredients: MealIngredient[];
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
  fiber: number;
  totalGrams: number;
} {
  const safeGrams = Math.max(0, Math.round(nextGrams));
  const nextIngredients = ingredients.map((ing, i) => {
    if (i !== index) return ing;
    const baseGrams = ing.grams > 0 ? ing.grams : 100;
    const ratio = safeGrams / baseGrams;
    return {
      ...ing,
      grams: safeGrams,
      calories: Math.round(ing.calories * ratio),
      protein: roundMacro(ing.protein * ratio),
      carbs: roundMacro(ing.carbs * ratio),
      fats: roundMacro(ing.fats * ratio),
      fiber: roundMacro(ing.fiber * ratio),
    };
  });

  const totals = nextIngredients.reduce(
    (acc, cur) => {
      acc.calories += cur.calories || 0;
      acc.protein += cur.protein || 0;
      acc.carbs += cur.carbs || 0;
      acc.fats += cur.fats || 0;
      acc.fiber += cur.fiber || 0;
      acc.totalGrams += cur.grams || 0;
      return acc;
    },
    { calories: 0, protein: 0, carbs: 0, fats: 0, fiber: 0, totalGrams: 0 }
  );

  return {
    ingredients: nextIngredients,
    calories: Math.round(totals.calories),
    protein: roundMacro(totals.protein),
    carbs: roundMacro(totals.carbs),
    fats: roundMacro(totals.fats),
    fiber: roundMacro(totals.fiber),
    totalGrams: Math.round(totals.totalGrams),
  };
}

export function applyMealEditToLog(log: DailyLog, updatedMeal: MealEntry): DailyLog {
  const existingMeals = log.meals || [];
  const oldMeal = existingMeals.find(m => m.id === updatedMeal.id);
  if (!oldMeal) {
    return log;
  }

  const nextMeals = existingMeals.map(m => (m.id === updatedMeal.id ? updatedMeal : m));

  return {
    ...log,
    meals: nextMeals,
    caloIn: Math.max(0, Math.round((log.caloIn || 0) + (updatedMeal.calories - oldMeal.calories))),
    protein: Math.max(0, roundMacro((log.protein || 0) + (updatedMeal.protein - oldMeal.protein))),
    carbs: Math.max(0, roundMacro((log.carbs || 0) + (updatedMeal.carbs - oldMeal.carbs))),
    fats: Math.max(0, roundMacro((log.fats || 0) + (updatedMeal.fats - oldMeal.fats))),
    fiber: Math.max(0, roundMacro((log.fiber || 0) + (updatedMeal.fiber - oldMeal.fiber))),
  };
}

export function applyMealDeleteFromLog(log: DailyLog, mealId: string): DailyLog {
  const existingMeals = log.meals || [];
  const oldMeal = existingMeals.find(m => m.id === mealId);
  if (!oldMeal) {
    return log;
  }

  const nextMeals = existingMeals.filter(m => m.id !== mealId);

  return {
    ...log,
    meals: nextMeals,
    caloIn: Math.max(0, Math.round((log.caloIn || 0) - oldMeal.calories)),
    protein: Math.max(0, roundMacro((log.protein || 0) - oldMeal.protein)),
    carbs: Math.max(0, roundMacro((log.carbs || 0) - oldMeal.carbs)),
    fats: Math.max(0, roundMacro((log.fats || 0) - oldMeal.fats)),
    fiber: Math.max(0, roundMacro((log.fiber || 0) - oldMeal.fiber)),
  };
}

/**
 * Infers total weight in grams/ml for a MealEntry from its ingredients or amountLabel.
 */
export function inferMealGrams(meal: Pick<MealEntry, 'ingredients' | 'amountLabel'>, fallbackGrams = 100): number {
  if (Array.isArray(meal.ingredients) && meal.ingredients.length > 0) {
    const sum = meal.ingredients.reduce((acc, it) => acc + (Number(it.grams) || 0), 0);
    if (sum > 0) return Math.round(sum);
  }
  if (meal.amountLabel) {
    const gramMatch = meal.amountLabel.match(/~?\s*(\d+(?:[.,]\d+)?)\s*(?:g|gr|gram|ml)\b/i);
    if (gramMatch) {
      const parsed = Number(gramMatch[1].replace(',', '.'));
      if (parsed > 0) return Math.round(parsed);
    }
  }
  return fallbackGrams > 0 ? Math.round(fallbackGrams) : 100;
}

/**
 * Scales a baseline MealEntry proportionally from baselineGrams -> targetGrams
 * without cumulative rounding drift.
 */
export function scaleMealByGrams(
  baselineMeal: MealEntry,
  baselineGrams: number,
  targetGrams: number
): MealEntry {
  const safeBase = baselineGrams > 0 ? baselineGrams : 100;
  const safeTarget = Math.max(0, targetGrams);
  const ratio = safeTarget / safeBase;

  const scaledIngredients = Array.isArray(baselineMeal.ingredients)
    ? baselineMeal.ingredients.map(ing => ({
        ...ing,
        grams: Math.round((ing.grams || 0) * ratio),
        calories: Math.round((ing.calories || 0) * ratio),
        protein: roundMacro((ing.protein || 0) * ratio),
        carbs: roundMacro((ing.carbs || 0) * ratio),
        fats: roundMacro((ing.fats || 0) * ratio),
        fiber: roundMacro((ing.fiber || 0) * ratio),
      }))
    : undefined;

  return {
    ...baselineMeal,
    calories: Math.round((baselineMeal.calories || 0) * ratio),
    protein: roundMacro((baselineMeal.protein || 0) * ratio),
    carbs: roundMacro((baselineMeal.carbs || 0) * ratio),
    fats: roundMacro((baselineMeal.fats || 0) * ratio),
    fiber: roundMacro((baselineMeal.fiber || 0) * ratio),
    amountLabel: `${Math.round(safeTarget)}g`,
    ingredients: scaledIngredients,
  };
}

export interface NutritionTotals {
  caloIn: number;
  protein: number;
  carbs: number;
  fats: number;
  fiber: number;
}

/**
 * Extracts legacy/manual base nutrition already present on a DailyLog outside its itemized meals[] array
 * so editing an old day record and adding a new dish preserves historical totals without overwriting.
 */
export function extractUnitemizedBaseNutrition(log?: Pick<DailyLog, 'caloIn' | 'protein' | 'carbs' | 'fats' | 'fiber' | 'meals'> | null): NutritionTotals {
  if (!log) return { caloIn: 0, protein: 0, carbs: 0, fats: 0, fiber: 0 };
  const existingMeals = Array.isArray(log.meals) ? log.meals : [];
  const mealsSum = existingMeals.reduce(
    (acc, it) => ({
      caloIn: acc.caloIn + (Number(it.calories) || 0),
      protein: acc.protein + (Number(it.protein) || 0),
      carbs: acc.carbs + (Number(it.carbs) || 0),
      fats: acc.fats + (Number(it.fats) || 0),
      fiber: acc.fiber + (Number(it.fiber) || 0),
    }),
    { caloIn: 0, protein: 0, carbs: 0, fats: 0, fiber: 0 }
  );

  return {
    caloIn: Math.max(0, Math.round((Number(log.caloIn) || 0) - mealsSum.caloIn)),
    protein: roundMacro(Math.max(0, (Number(log.protein) || 0) - mealsSum.protein)),
    carbs: roundMacro(Math.max(0, (Number(log.carbs) || 0) - mealsSum.carbs)),
    fats: roundMacro(Math.max(0, (Number(log.fats) || 0) - mealsSum.fats)),
    fiber: roundMacro(Math.max(0, (Number(log.fiber) || 0) - mealsSum.fiber)),
  };
}

/**
 * Combines base unitemized day nutrition with edited meals[] according to user intent ('add' vs 'replace').
 */
export function reconcileEditDayNutrition(
  base: NutritionTotals,
  meals: MealEntry[],
  mode: 'add' | 'replace' = 'add'
): NutritionTotals {
  const mealsSum = meals.reduce(
    (acc, it) => ({
      caloIn: Math.round(acc.caloIn + (Number(it.calories) || 0)),
      protein: roundMacro(acc.protein + (Number(it.protein) || 0)),
      carbs: roundMacro(acc.carbs + (Number(it.carbs) || 0)),
      fats: roundMacro(acc.fats + (Number(it.fats) || 0)),
      fiber: roundMacro(acc.fiber + (Number(it.fiber) || 0)),
    }),
    { caloIn: 0, protein: 0, carbs: 0, fats: 0, fiber: 0 }
  );

  if (mode === 'replace') return mealsSum;

  return {
    caloIn: Math.round((Number(base.caloIn) || 0) + mealsSum.caloIn),
    protein: roundMacro((Number(base.protein) || 0) + mealsSum.protein),
    carbs: roundMacro((Number(base.carbs) || 0) + mealsSum.carbs),
    fats: roundMacro((Number(base.fats) || 0) + mealsSum.fats),
    fiber: roundMacro((Number(base.fiber) || 0) + mealsSum.fiber),
  };
}
