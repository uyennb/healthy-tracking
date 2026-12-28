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
