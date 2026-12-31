import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Camera,
  Images,
  Search,
  ChefHat,
  Plus,
  Trash2,
  Sparkles,
  Loader2,
  AlertCircle,
  Check,
  Globe,
  BookmarkPlus,
  X,
  ScanBarcode,
  Star,
} from 'lucide-react';
import { FoodItem, Language, MealEntry, MealIngredient, MealInputMethod } from '../../types/health';
import {
  FoodCategoryFilter,
  computeMacrosForGrams,
  searchFoods,
  searchOpenFoodFacts,
  saveCustomFood,
  saveMealAsCustomFood,
  deleteCustomFood,
  getFavoriteFoodIds,
  toggleFavoriteFood,
  recordFoodUsage,
  getFoodDataSourceLabel,
} from '../../data/foodDatabase';
import { BarcodeScannerModal } from './BarcodeScannerModal';
import { convertPortionBetweenModes, normalizeDecimalDraft } from '../../utils/mealLogUtils';
import {
  MAX_AI_FOOD_PHOTOS,
  analyzeFoodPhotos,
  compressFoodImageFile,
  getSavedGeminiKey,
  saveGeminiKey,
} from '../../services/foodPhotoService';

interface MealEntryPanelProps {
  initialMethod?: MealInputMethod;
  language?: Language;
  hideModeTabs?: boolean;
  incomingPhotoBatch?: { id: number; files: File[] } | null;
  onOpenGallery?: () => void;
  onAddMeal: (meal: MealEntry) => void;
  onClose?: () => void;
}

function round1(n: number): number {
  return Math.round(Math.max(0, n) * 10) / 10;
}

export const MealEntryPanel: React.FC<MealEntryPanelProps> = ({
  initialMethod = 'photo',
  language = 'vi',
  hideModeTabs = false,
  incomingPhotoBatch = null,
  onOpenGallery,
  onAddMeal,
  onClose,
}) => {
  const isVI = language === 'vi';
  const [activeMode, setActiveMode] = useState<MealInputMethod>(initialMethod);

  // ================= MODE 1: PHOTO AI ANALYSIS =================
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const [stagedPhotos, setStagedPhotos] = useState<
    { id: string; previewUrl: string; base64: string; mimeType: string }[]
  >([]);
  const [photoLimitNotice, setPhotoLimitNotice] = useState<string>('');
  const [photoNote, setPhotoNote] = useState<string>('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [needsGeminiKey, setNeedsGeminiKey] = useState(false);
  const [geminiKeyInput, setGeminiKeyInput] = useState(() => getSavedGeminiKey());
  const [aiDishName, setAiDishName] = useState('');
  const [aiItems, setAiItems] = useState<MealIngredient[]>([]);
  const [aiNotes, setAiNotes] = useState('');
  const [saveAiDishToLibrary, setSaveAiDishToLibrary] = useState(false);

  const handlePhotoFilesSelected = async (fileList?: FileList | File[] | null) => {
    const incomingAll = fileList ? Array.from(fileList) : [];
    if (incomingAll.length === 0) return;
    setPhotoError('');
    setPhotoLimitNotice('');
    setNeedsGeminiKey(false);

    const remaining = MAX_AI_FOOD_PHOTOS - stagedPhotos.length;
    if (remaining <= 0) {
      setPhotoLimitNotice(
        isVI
          ? `Tối đa ${MAX_AI_FOOD_PHOTOS} ảnh mỗi lần phân tích. Hãy xóa bớt ảnh cũ nếu muốn chọn thêm.`
          : `Maximum ${MAX_AI_FOOD_PHOTOS} photos per analysis. Remove a photo first to add more.`
      );
      return;
    }

    const incoming = incomingAll;
    if (incoming.length > remaining) {
      setPhotoLimitNotice(
        isVI
          ? `Chỉ nhận tối đa ${MAX_AI_FOOD_PHOTOS} ảnh (đã tự giữ ${remaining} ảnh đầu tiên).`
          : `Maximum ${MAX_AI_FOOD_PHOTOS} photos allowed (kept first ${remaining}).`
      );
    }

    const chosen = incoming.slice(0, remaining);
    const useCompactScale = stagedPhotos.length + chosen.length > 1;
    try {
      const compressedList = await Promise.all(
        chosen.map(file =>
          compressFoodImageFile(
            file,
            useCompactScale ? 840 : 1024,
            useCompactScale ? 0.72 : 0.8
          )
        )
      );
      const nextEntries = compressedList.map((compressed, idx) => ({
        id: `photo-${Date.now().toString(36)}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        previewUrl: compressed.previewUrl,
        base64: compressed.base64,
        mimeType: compressed.mimeType,
      }));
      setStagedPhotos(prev => [...prev, ...nextEntries].slice(0, MAX_AI_FOOD_PHOTOS));
      // Do NOT auto-analyze: let user review photos and enter context notes first
      setAiDishName('');
      setAiItems([]);
      setAiNotes('');
    } catch (err: any) {
      setPhotoError(
        err?.message || (isVI ? 'Không thể đọc ảnh đã chọn.' : 'Could not read selected image.')
      );
    }
  };

  const lastProcessedBatchIdRef = useRef<number | null>(null);
  useEffect(() => {
    if (incomingPhotoBatch && incomingPhotoBatch.id !== lastProcessedBatchIdRef.current) {
      lastProcessedBatchIdRef.current = incomingPhotoBatch.id;
      setActiveMode('photo');
      void handlePhotoFilesSelected(incomingPhotoBatch.files);
    }
  }, [incomingPhotoBatch]);

  const handleRemoveStagedPhoto = (photoId: string) => {
    const nextCount = stagedPhotos.filter(p => p.id !== photoId).length;
    setStagedPhotos(prev => prev.filter(p => p.id !== photoId));
    setPhotoLimitNotice('');
    setPhotoError('');
    if (hideModeTabs && nextCount === 0 && aiItems.length === 0) {
      onClose?.();
    }
  };

  const runPhotoAnalysis = async (photos = stagedPhotos) => {
    if (!photos || photos.length === 0) return;
    setIsAnalyzing(true);
    setPhotoError('');
    setNeedsGeminiKey(false);
    const res = await analyzeFoodPhotos(photos, photoNote);
    setIsAnalyzing(false);

    if (!res.success || !res.items) {
      setPhotoError(
        res.error || (isVI ? 'AI chưa phân tích được ảnh này.' : 'AI could not analyze this photo.')
      );
      if (res.configured === false) setNeedsGeminiKey(true);
      return;
    }

    setAiDishName(res.dishName || (isVI ? 'Món từ ảnh' : 'Photo meal'));
    setAiItems(res.items);
    setAiNotes(res.notes || '');
  };

  const handleAiItemGramsChange = (index: number, nextGramsRaw: string) => {
    const nextGrams = Math.max(0, Number(nextGramsRaw) || 0);
    setAiItems(prev =>
      prev.map((item, idx) => {
        if (idx !== index) return item;
        const baseGrams = item.grams > 0 ? item.grams : 100;
        const ratio = nextGrams / baseGrams;
        return {
          ...item,
          grams: Math.round(nextGrams),
          calories: Math.round(item.calories * ratio),
          protein: round1(item.protein * ratio),
          carbs: round1(item.carbs * ratio),
          fats: round1(item.fats * ratio),
          fiber: round1(item.fiber * ratio),
        };
      })
    );
  };

  const aiTotals = useMemo(() => {
    return aiItems.reduce(
      (acc, it) => ({
        calories: Math.round(acc.calories + it.calories),
        protein: round1(acc.protein + it.protein),
        carbs: round1(acc.carbs + it.carbs),
        fats: round1(acc.fats + it.fats),
        fiber: round1(acc.fiber + it.fiber),
      }),
      { calories: 0, protein: 0, carbs: 0, fats: 0, fiber: 0 }
    );
  }, [aiItems]);

  const handleConfirmAiMeal = () => {
    if (aiItems.length === 0) return;
    const totalGrams = aiItems.reduce((s, i) => s + i.grams, 0);
    const mealObj: MealEntry = {
      id: `meal-${Date.now().toString(36)}`,
      name: aiDishName.trim() || (isVI ? 'Món từ ảnh' : 'Photo meal'),
      method: 'photo',
      source: 'ai',
      amountLabel:
        totalGrams > 0
          ? `~${totalGrams}g (${aiItems.length} ${isVI ? 'thành phần' : 'items'})`
          : undefined,
      calories: aiTotals.calories,
      protein: aiTotals.protein,
      carbs: aiTotals.carbs,
      fats: aiTotals.fats,
      fiber: aiTotals.fiber,
      ingredients: aiItems,
      createdAt: new Date().toISOString(),
    };

    if (saveAiDishToLibrary) {
      saveMealAsCustomFood(mealObj, mealObj.name, totalGrams > 0 ? totalGrams : 100);
      setCustomFoodVersion(v => v + 1);
    }

    onAddMeal(mealObj);
    setStagedPhotos([]);
    setPhotoLimitNotice('');
    setPhotoNote('');
    setAiDishName('');
    setAiItems([]);
    setAiNotes('');
    setSaveAiDishToLibrary(false);
  };

  // ================= MODE 2: SEARCH BUILT-IN / ONLINE FOODS =================
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFilter, setSearchFilter] = useState<FoodCategoryFilter>('all');
  const [onlineFoods, setOnlineFoods] = useState<FoodItem[]>([]);
  const [isSearchingOnline, setIsSearchingOnline] = useState(false);
  const [selectedFood, setSelectedFood] = useState<FoodItem | null>(null);
  const [portionMode, setPortionMode] = useState<'serving' | 'grams'>('serving');
  const [servingMultiplier, setServingMultiplier] = useState<string>('1');
  const [customGrams, setCustomGrams] = useState<string>('100');
  const [showBarcodeModal, setShowBarcodeModal] = useState(false);
  const [saveOnlineToLibrary, setSaveOnlineToLibrary] = useState(true);
  const [selectedIsHomeCooked, setSelectedIsHomeCooked] = useState(false);

  const [showCustomFoodForm, setShowCustomFoodForm] = useState(false);
  const [customFoodName, setCustomFoodName] = useState('');
  const [customFoodServingLabel, setCustomFoodServingLabel] = useState(isVI ? '1 phần (100g)' : '1 serving (100g)');
  const [customFoodServingGrams, setCustomFoodServingGrams] = useState('100');
  const [customFoodKcal, setCustomFoodKcal] = useState('');
  const [customFoodP, setCustomFoodP] = useState('');
  const [customFoodC, setCustomFoodC] = useState('');
  const [customFoodF, setCustomFoodF] = useState('');
  const [customFoodFib, setCustomFoodFib] = useState('');
  const [customFoodIsHomeCooked, setCustomFoodIsHomeCooked] = useState(false);
  const [customFoodVersion, setCustomFoodVersion] = useState(0);
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => getFavoriteFoodIds());

  const localMatches = useMemo(() => {
    void customFoodVersion;
    void favoriteIds;
    return searchFoods(searchQuery, searchFilter);
  }, [searchQuery, searchFilter, customFoodVersion, favoriteIds]);

  const combinedMatches = useMemo(() => {
    if (onlineFoods.length === 0) return localMatches;
    return [...localMatches, ...onlineFoods];
  }, [localMatches, onlineFoods]);

  const handleSelectFood = (food: FoodItem) => {
    setSelectedFood(food);
    setPortionMode('serving');
    setServingMultiplier('1');
    setCustomGrams(String(food.servingGrams || 100));
    setSaveOnlineToLibrary(food.id.startsWith('off-'));
    setSelectedIsHomeCooked(Boolean(food.isHomeCooked));
  };

  const handleSwitchPortionMode = (nextMode: 'serving' | 'grams') => {
    if (!selectedFood || nextMode === portionMode) return;
    if (nextMode === 'grams') {
      const convertedGrams = convertPortionBetweenModes(
        'serving',
        'grams',
        servingMultiplier,
        selectedFood.servingGrams
      );
      setCustomGrams(convertedGrams);
    } else {
      const convertedServings = convertPortionBetweenModes(
        'grams',
        'serving',
        customGrams,
        selectedFood.servingGrams
      );
      setServingMultiplier(convertedServings);
    }
    setPortionMode(nextMode);
  };

  const selectedGrams = useMemo(() => {
    if (!selectedFood) return 0;
    if (portionMode === 'serving') {
      const mult = Math.max(0, Number(servingMultiplier.replace(',', '.')) || 0);
      return Math.round(selectedFood.servingGrams * mult);
    }
    return Math.max(0, Number(customGrams.replace(',', '.')) || 0);
  }, [selectedFood, portionMode, servingMultiplier, customGrams]);

  const selectedMacros = useMemo(() => {
    if (!selectedFood) return { calories: 0, protein: 0, carbs: 0, fats: 0, fiber: 0 };
    return computeMacrosForGrams(selectedFood, selectedGrams);
  }, [selectedFood, selectedGrams]);

  const handleConfirmDatabaseMeal = () => {
    if (!selectedFood || selectedGrams <= 0) return;
    if (selectedFood.id.startsWith('off-') && saveOnlineToLibrary) {
      saveCustomFood({
        name: selectedFood.name,
        category: selectedFood.category,
        subCategory: selectedFood.subCategory || 'packaged',
        servingLabel: selectedFood.servingLabel,
        servingGrams: selectedFood.servingGrams || 100,
        caloriesPer100g: selectedFood.caloriesPer100g,
        proteinPer100g: selectedFood.proteinPer100g,
        carbsPer100g: selectedFood.carbsPer100g,
        fatsPer100g: selectedFood.fatsPer100g,
        fiberPer100g: selectedFood.fiberPer100g,
      });
      setCustomFoodVersion(v => v + 1);
    }
    const label =
      portionMode === 'serving'
        ? `${servingMultiplier} × ${selectedFood.servingLabel}`
        : `${selectedGrams}g`;
    recordFoodUsage(selectedFood.id);
    onAddMeal({
      id: `meal-${Date.now().toString(36)}`,
      name: selectedFood.name,
      method: 'database',
      source: selectedFood.source || (selectedFood.id.startsWith('off-') ? 'online' : selectedFood.isCustom ? 'manual' : 'library'),
      sourceFoodId: selectedFood.id,
      isHomeCooked: selectedIsHomeCooked,
      amountLabel: label,
      calories: selectedMacros.calories,
      protein: selectedMacros.protein,
      carbs: selectedMacros.carbs,
      fats: selectedMacros.fats,
      fiber: selectedMacros.fiber,
      createdAt: new Date().toISOString(),
    });
    setSelectedFood(null);
  };

  const handleOnlineSearch = async () => {
    if (searchQuery.trim().length < 2) return;
    setIsSearchingOnline(true);
    const res = await searchOpenFoodFacts(searchQuery);
    setIsSearchingOnline(false);
    setOnlineFoods(res);
  };

  const handleCreateCustomFood = () => {
    const name = customFoodName.trim();
    const grams = Math.max(1, Number(customFoodServingGrams) || 100);
    if (!name) return;
    const factor = 100 / grams;
    const saved = saveCustomFood({
      name,
      category: 'dish',
      servingLabel: customFoodServingLabel.trim() || `${isVI ? '1 phần' : '1 serving'} (${grams}g)`,
      servingGrams: grams,
      caloriesPer100g: Math.round((Number(customFoodKcal) || 0) * factor),
      proteinPer100g: round1((Number(customFoodP) || 0) * factor),
      carbsPer100g: round1((Number(customFoodC) || 0) * factor),
      fatsPer100g: round1((Number(customFoodF) || 0) * factor),
      fiberPer100g: round1((Number(customFoodFib) || 0) * factor),
      isHomeCooked: customFoodIsHomeCooked,
    });
    setCustomFoodVersion(v => v + 1);
    setShowCustomFoodForm(false);
    setCustomFoodName('');
    setCustomFoodKcal('');
    setCustomFoodP('');
    setCustomFoodC('');
    setCustomFoodF('');
    setCustomFoodFib('');
    setCustomFoodIsHomeCooked(false);
    handleSelectFood(saved);
  };

  // ================= MODE 3: SELF-COOKED RECIPE BUILDER =================
  const [recipeName, setRecipeName] = useState('');
  const [ingQuery, setIngQuery] = useState('');
  const [recipeItems, setRecipeItems] = useState<
    { food: FoodItem; grams: string; prepState: 'raw' | 'cooked' }[]
  >([]);
  const [recipeServings, setRecipeServings] = useState('1');
  const [recipeYieldGrams, setRecipeYieldGrams] = useState('');
  const [recipeServingsEaten, setRecipeServingsEaten] = useState('1');
  const [saveAsCustomDish, setSaveAsCustomDish] = useState(false);

  const ingredientSuggestions = useMemo(() => {
    void customFoodVersion;
    const ingredients = searchFoods(ingQuery, 'ingredient');
    const dishes = ingQuery.trim() ? searchFoods(ingQuery, 'dish') : [];
    return [...ingredients, ...dishes].slice(0, 18);
  }, [ingQuery, customFoodVersion]);

  const handleAddIngredientToRecipe = (food: FoodItem) => {
    setRecipeItems(prev => {
      const existingIdx = prev.findIndex(item => item.food.id === food.id);
      if (existingIdx >= 0) {
        return prev.map((item, idx) =>
          idx === existingIdx
            ? {
                ...item,
                grams: String((Number(item.grams) || 0) + (food.servingGrams || 100)),
              }
            : item
        );
      }
      return [...prev, { food, grams: String(food.servingGrams || 100), prepState: 'raw' }];
    });
  };

  const recipeTotals = useMemo(() => {
    let totalGrams = 0;
    let calories = 0;
    let protein = 0;
    let carbs = 0;
    let fats = 0;
    let fiber = 0;

    const computedIngredients: MealIngredient[] = [];

    for (const row of recipeItems) {
      const g = Math.max(0, Number(String(row.grams).replace(',', '.')) || 0);
      const m = computeMacrosForGrams(row.food, g);
      totalGrams += g;
      calories += m.calories;
      protein += m.protein;
      carbs += m.carbs;
      fats += m.fats;
      fiber += m.fiber;
      computedIngredients.push({
        name: row.food.name,
        grams: Math.round(g),
        prepState: row.prepState,
        foodId: row.food.id,
        ...m,
      });
    }

    const totalServings = Math.max(0.25, Number(String(recipeServings).replace(',', '.')) || 1);
    const yieldGramsVal = Math.max(0, Number(String(recipeYieldGrams).replace(',', '.')) || 0);
    const effectiveBatchGrams = yieldGramsVal > 0 ? yieldGramsVal : totalGrams;
    const eatenServings = Math.max(0.1, Number(String(recipeServingsEaten).replace(',', '.')) || 1);
    const eatenRatio = Math.min(20, eatenServings / totalServings);

    return {
      totalGrams: Math.round(totalGrams),
      effectiveBatchGrams: Math.round(effectiveBatchGrams),
      totalServings,
      eatenServings,
      calories: Math.round(calories),
      protein: round1(protein),
      carbs: round1(carbs),
      fats: round1(fats),
      fiber: round1(fiber),
      perServing: {
        grams: Math.max(1, Math.round(effectiveBatchGrams / totalServings)),
        calories: Math.round(calories / totalServings),
        protein: round1(protein / totalServings),
        carbs: round1(carbs / totalServings),
        fats: round1(fats / totalServings),
        fiber: round1(fiber / totalServings),
      },
      eaten: {
        grams: Math.round(effectiveBatchGrams * eatenRatio),
        calories: Math.round(calories * eatenRatio),
        protein: round1(protein * eatenRatio),
        carbs: round1(carbs * eatenRatio),
        fats: round1(fats * eatenRatio),
        fiber: round1(fiber * eatenRatio),
      },
      ingredients: computedIngredients,
    };
  }, [recipeItems, recipeServings, recipeYieldGrams, recipeServingsEaten]);

  const handleConfirmRecipeMeal = () => {
    if (recipeItems.length === 0) return;
    const finalName = recipeName.trim() || (isVI ? 'Món tự nấu' : 'Home-cooked meal');

    let savedRecipeId: string | undefined;
    if (saveAsCustomDish && recipeTotals.perServing.grams > 0) {
      const refGrams = recipeTotals.perServing.grams;
      const factor = 100 / refGrams;
      const savedRecipe = saveCustomFood({
        name: finalName,
        category: 'dish',
        source: 'manual',
        isRecipe: true,
        isHomeCooked: true,
        recipeServings: recipeTotals.totalServings,
        recipeYieldGrams: recipeTotals.effectiveBatchGrams,
        recipeIngredients: recipeItems.map(row => ({
          foodId: row.food.id,
          name: row.food.name,
          grams: Math.max(0, Number(String(row.grams).replace(',', '.')) || 0),
          prepState: row.prepState,
          caloriesPer100g: row.food.caloriesPer100g,
          proteinPer100g: row.food.proteinPer100g,
          carbsPer100g: row.food.carbsPer100g,
          fatsPer100g: row.food.fatsPer100g,
          fiberPer100g: row.food.fiberPer100g,
        })),
        servingLabel:
          recipeTotals.totalServings > 1
            ? `1 ${isVI ? 'phần' : 'serving'} (${refGrams}g)`
            : `${isVI ? '1 phần' : '1 serving'} (${refGrams}g)`,
        servingGrams: refGrams,
        caloriesPer100g: Math.round(recipeTotals.perServing.calories * factor),
        proteinPer100g: round1(recipeTotals.perServing.protein * factor),
        carbsPer100g: round1(recipeTotals.perServing.carbs * factor),
        fatsPer100g: round1(recipeTotals.perServing.fats * factor),
        fiberPer100g: round1(recipeTotals.perServing.fiber * factor),
      });
      savedRecipeId = savedRecipe.id;
      setCustomFoodVersion(v => v + 1);
    }

    const ratio = recipeTotals.eatenServings / recipeTotals.totalServings;
    const scaledIngredients = recipeTotals.ingredients.map(ing => ({
      ...ing,
      grams: Math.round(ing.grams * ratio),
      calories: Math.round(ing.calories * ratio),
      protein: round1(ing.protein * ratio),
      carbs: round1(ing.carbs * ratio),
      fats: round1(ing.fats * ratio),
      fiber: round1(ing.fiber * ratio),
    }));

    const amountLabel =
      recipeTotals.totalServings > 1
        ? `${recipeTotals.eatenServings}/${recipeTotals.totalServings} ${isVI ? 'phần' : 'srv'} (${recipeTotals.eaten.grams}g)`
        : `${recipeTotals.ingredients.length} ${isVI ? 'nguyên liệu' : 'ingredients'} (${recipeTotals.eaten.grams}g)`;

    onAddMeal({
      id: `meal-${Date.now().toString(36)}`,
      name: finalName,
      method: 'recipe',
      source: 'manual',
      ...(savedRecipeId ? { sourceFoodId: savedRecipeId } : {}),
      isHomeCooked: true,
      amountLabel,
      calories: recipeTotals.eaten.calories,
      protein: recipeTotals.eaten.protein,
      carbs: recipeTotals.eaten.carbs,
      fats: recipeTotals.eaten.fats,
      fiber: recipeTotals.eaten.fiber,
      ingredients: scaledIngredients,
      createdAt: new Date().toISOString(),
    });

    setRecipeName('');
    setRecipeItems([]);
    setRecipeServings('1');
    setRecipeYieldGrams('');
    setRecipeServingsEaten('1');
    setSaveAsCustomDish(false);
  };

  const filterChips: { id: FoodCategoryFilter; label: string }[] = [
    { id: 'all', label: isVI ? 'Tất cả' : 'All' },
    { id: 'fruit', label: isVI ? 'Trái cây' : 'Fruits' },
    { id: 'vegetable', label: isVI ? 'Rau củ' : 'Veggies' },
    { id: 'protein', label: isVI ? 'Thịt, cá' : 'Meat & fish' },
    { id: 'ingredient', label: isVI ? 'Nguyên liệu' : 'Ingredients' },
    { id: 'drink', label: isVI ? 'Đồ uống' : 'Drinks' },
    { id: 'dish', label: isVI ? 'Món ăn' : 'Dishes' },
    { id: 'snack', label: isVI ? 'Ăn vặt' : 'Snacks' },
    { id: 'restaurant', label: isVI ? 'Nhà hàng' : 'Dining' },
    { id: 'packaged', label: isVI ? 'Siêu thị' : 'Packaged' },
    { id: 'favorite', label: isVI ? 'Yêu thích' : 'Favorites' },
    { id: 'frequent', label: isVI ? 'Thường dùng' : 'Frequent' },
    { id: 'custom', label: isVI ? 'Của tôi' : 'Saved' },
  ];

  return (
    <div className="glass-subcard rounded-2xl p-3 space-y-3 animate-fadeIn">
      {/* Header Row: compact bar for Search / Recipe when parent owns top tabs */}
      {hideModeTabs ? (
        activeMode !== 'photo' && (
          <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-200/60 dark:border-white/[0.06]">
            <span className="text-[11px] font-semibold text-amber-600 dark:text-[#FACC15] flex items-center gap-1.5 min-w-0 truncate">
              {activeMode === 'database' && <Search className="w-3.5 h-3.5 flex-shrink-0" />}
              {activeMode === 'recipe' && <ChefHat className="w-3.5 h-3.5 flex-shrink-0" />}
              <span className="truncate">
                {activeMode === 'database'
                  ? isVI ? 'Tìm món' : 'Food Search'
                  : isVI ? 'Tự nấu' : 'Recipe'}
              </span>
            </span>
            <div className="flex items-center gap-1.5 flex-shrink-0">
              {activeMode === 'database' && (
                <>
                  <button
                    type="button"
                    onClick={() => setShowBarcodeModal(true)}
                    className="px-2 py-1 rounded-lg glass-btn text-amber-600 dark:text-[#FACC15] text-[10px] font-semibold flex items-center gap-1"
                    title={isVI ? 'Quét mã vạch' : 'Scan barcode'}
                  >
                    <ScanBarcode className="w-3 h-3" />
                    <span>{isVI ? 'Quét mã' : 'Scan'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowCustomFoodForm(!showCustomFoodForm)}
                    className="px-2 py-1 rounded-lg glass-btn text-emerald-600 dark:text-[#4ADE80] text-[10px] font-semibold flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" />
                    <span>{isVI ? 'Tạo' : 'New'}</span>
                  </button>
                </>
              )}
              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className="p-1 rounded-lg glass-btn text-slate-400 hover:text-slate-700 dark:hover:text-white"
                  title={isVI ? 'Đóng' : 'Close'}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        )
      ) : (
        <div className="flex items-center justify-between gap-2">
          <div className="grid grid-cols-3 gap-1 flex-1 glass-card p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setActiveMode('photo')}
              className={`py-1.5 px-2 rounded-lg text-[11px] flex items-center justify-center gap-1 transition ${
                activeMode === 'photo'
                  ? 'glass-btn-primary font-semibold'
                  : 'text-slate-600 dark:text-slate-300 font-medium'
              }`}
            >
              <Camera className="w-3.5 h-3.5" />
              <span>{isVI ? 'Chụp ảnh' : 'Photo AI'}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveMode('database')}
              className={`py-1.5 px-2 rounded-lg text-[11px] flex items-center justify-center gap-1 transition ${
                activeMode === 'database'
                  ? 'glass-btn-primary font-semibold'
                  : 'text-slate-600 dark:text-slate-300 font-medium'
              }`}
            >
              <Search className="w-3.5 h-3.5" />
              <span>{isVI ? 'Tìm món' : 'Search'}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveMode('recipe')}
              className={`py-1.5 px-2 rounded-lg text-[11px] flex items-center justify-center gap-1 transition ${
                activeMode === 'recipe'
                  ? 'glass-btn-primary font-semibold'
                  : 'text-slate-600 dark:text-slate-300 font-medium'
              }`}
            >
              <ChefHat className="w-3.5 h-3.5" />
              <span>{isVI ? 'Tự nấu' : 'Recipe'}</span>
            </button>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg glass-btn text-slate-400 hover:text-slate-700 dark:hover:text-white"
              title={isVI ? 'Đóng' : 'Close'}
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {/* ================= TAB 1: AI FOOD PHOTO ================= */}
      {activeMode === 'photo' && (
        <div className="space-y-2.5">
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={e => {
              handlePhotoFilesSelected(e.target.files);
              e.target.value = '';
            }}
          />
          <input
            ref={galleryInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={e => {
              handlePhotoFilesSelected(e.target.files);
              e.target.value = '';
            }}
          />

          {!hideModeTabs && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={isAnalyzing || stagedPhotos.length >= MAX_AI_FOOD_PHOTOS}
                onClick={() => cameraInputRef.current?.click()}
                className="py-2.5 px-3 rounded-xl glass-btn-primary text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                <Camera className="w-4 h-4" />
                <span>{isVI ? 'Chụp ảnh' : 'Take Photo'}</span>
              </button>
              <button
                type="button"
                disabled={isAnalyzing || stagedPhotos.length >= MAX_AI_FOOD_PHOTOS}
                onClick={() => galleryInputRef.current?.click()}
                className="py-2.5 px-3 rounded-xl glass-btn text-slate-700 dark:text-slate-200 text-xs font-medium flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                <Images className="w-4 h-4 text-amber-600 dark:text-[#FACC15]" />
                <span>
                  {isVI
                    ? `Chọn ảnh (${stagedPhotos.length}/${MAX_AI_FOOD_PHOTOS})`
                    : `Gallery (${stagedPhotos.length}/${MAX_AI_FOOD_PHOTOS})`}
                </span>
              </button>
            </div>
          )}

          {photoLimitNotice && (
            <p className="text-[11px] font-medium text-amber-700 dark:text-amber-300 glass-card px-2.5 py-1.5 rounded-lg">
              {photoLimitNotice}
            </p>
          )}

          {stagedPhotos.length > 0 && (
            <div className="glass-card rounded-xl p-2.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                <span>
                  {isVI
                    ? `Đã chọn ${stagedPhotos.length}/${MAX_AI_FOOD_PHOTOS} ảnh`
                    : `${stagedPhotos.length}/${MAX_AI_FOOD_PHOTOS} photo(s) ready`}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setStagedPhotos([]);
                      setPhotoLimitNotice('');
                      setAiDishName('');
                      setAiItems([]);
                      setAiNotes('');
                      if (hideModeTabs) onClose?.();
                    }}
                    className="text-[10px] font-medium text-slate-400 hover:text-rose-500"
                  >
                    {isVI ? 'Xóa hết' : 'Clear all'}
                  </button>
                  {hideModeTabs && onClose && (
                    <button
                      type="button"
                      onClick={onClose}
                      className="p-1 rounded-lg glass-btn text-slate-400 hover:text-slate-700 dark:hover:text-white"
                      title={isVI ? 'Đóng' : 'Close'}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="flex gap-2 overflow-x-auto pb-1">
                {stagedPhotos.map((photo, idx) => (
                  <div
                    key={photo.id}
                    className="relative flex-shrink-0 w-16 h-16 rounded-xl overflow-hidden border border-slate-200/70 dark:border-white/15"
                  >
                    <img
                      src={photo.previewUrl}
                      alt={`Food ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute bottom-0.5 left-0.5 px-1 rounded bg-slate-950/70 text-[9px] font-semibold text-white tabular-nums">
                      {idx + 1}
                    </span>
                    <button
                      type="button"
                      disabled={isAnalyzing}
                      onClick={() => handleRemoveStagedPhoto(photo.id)}
                      className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-slate-950/75 text-white flex items-center justify-center hover:bg-rose-600 disabled:opacity-40"
                      aria-label={isVI ? 'Xóa ảnh' : 'Remove photo'}
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  </div>
                ))}
                {stagedPhotos.length < MAX_AI_FOOD_PHOTOS && (
                  <button
                    type="button"
                    disabled={isAnalyzing}
                    onClick={() => (onOpenGallery ? onOpenGallery() : galleryInputRef.current?.click())}
                    className="flex-shrink-0 w-16 h-16 rounded-xl border border-dashed border-slate-300 dark:border-white/20 hover:border-amber-400/70 flex flex-col items-center justify-center gap-0.5 text-slate-500 dark:text-slate-300 hover:text-amber-500 dark:hover:text-[#FACC15] transition disabled:opacity-40"
                    title={isVI ? 'Thêm ảnh' : 'Add photo'}
                  >
                    <Plus className="w-4 h-4" />
                    <span className="text-[9px] font-medium">
                      {isVI ? 'Thêm' : 'Add'}
                    </span>
                  </button>
                )}
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-medium text-slate-500 dark:text-slate-400">
                  {isVI
                    ? 'Ghi chú trước khi phân tích (tùy chọn):'
                    : 'Note before analyzing (optional):'}
                </label>
                <textarea
                  rows={2}
                  value={photoNote}
                  onChange={e => setPhotoNote(e.target.value)}
                  placeholder={
                    isVI
                      ? 'VD: 2 góc của cùng 1 tô phở ít bánh, hoặc 3 món ăn chung bữa trưa...'
                      : 'e.g. 2 angles of 1 bowl light noodles, or 3 separate dishes...'
                  }
                  className="w-full glass-subcard rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white resize-none focus:outline-none focus:ring-2 focus:ring-amber-400/40"
                />
              </div>

              <button
                type="button"
                disabled={isAnalyzing || stagedPhotos.length === 0}
                onClick={() => runPhotoAnalysis()}
                className="w-full py-2.5 px-3 rounded-xl glass-btn-primary text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>
                      {isVI
                        ? `Đang phân tích ${stagedPhotos.length} ảnh...`
                        : `Analyzing ${stagedPhotos.length} photo(s)...`}
                    </span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>
                      {aiItems.length > 0
                        ? isVI
                          ? `Phân tích lại (${stagedPhotos.length} ảnh)`
                          : `Re-analyze (${stagedPhotos.length} photo${stagedPhotos.length > 1 ? 's' : ''})`
                        : isVI
                        ? `Phân tích ${stagedPhotos.length} ảnh bằng AI`
                        : `Analyze ${stagedPhotos.length} photo${stagedPhotos.length > 1 ? 's' : ''} with AI`}
                    </span>
                  </>
                )}
              </button>
            </div>
          )}

          {!hideModeTabs && stagedPhotos.length === 0 && (
            <input
              type="text"
              value={photoNote}
              onChange={e => setPhotoNote(e.target.value)}
              placeholder={
                isVI
                  ? 'Ghi chú trước cho AI (VD: 1 ly latte, ít đường...)'
                  : 'Optional note for AI (e.g. 1 medium bowl, light oil...)'
              }
              className="w-full glass-card rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white"
            />
          )}

          {photoError && (
            <div className="bg-amber-500/12 border border-amber-500/25 rounded-xl p-2.5 text-xs text-amber-700 dark:text-amber-300 space-y-2">
              <div className="flex items-start justify-between gap-2 font-medium">
                <div className="flex items-start gap-1.5 min-w-0">
                  <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                  <span>{photoError}</span>
                </div>
                {hideModeTabs && stagedPhotos.length === 0 && onClose && (
                  <button
                    type="button"
                    onClick={onClose}
                    className="p-0.5 rounded-md text-amber-700/70 dark:text-amber-300/70 hover:text-amber-900 dark:hover:text-white flex-shrink-0"
                    title={isVI ? 'Đóng' : 'Close'}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              {needsGeminiKey && (
                <div className="space-y-1.5 pt-1 border-t border-amber-500/20">
                  <p className="text-[11px]">
                    {isVI
                      ? 'Dán Gemini API Key cá nhân để dùng ngay:'
                      : 'Paste your Gemini API Key to analyze:'}
                  </p>
                  <div className="flex gap-1.5">
                    <input
                      type="password"
                      value={geminiKeyInput}
                      onChange={e => setGeminiKeyInput(e.target.value)}
                      placeholder="AIzaSy..."
                      className="flex-1 glass-card rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-900 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        saveGeminiKey(geminiKeyInput);
                        if (stagedPhotos.length > 0) runPhotoAnalysis();
                      }}
                      className="px-3 py-1.5 rounded-lg glass-btn-primary text-xs font-semibold"
                    >
                      {isVI ? 'Thử lại' : 'Retry'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {aiItems.length > 0 && (
            <div className="glass-card rounded-xl p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <input
                  type="text"
                  value={aiDishName}
                  onChange={e => setAiDishName(e.target.value)}
                  className="font-semibold text-xs text-slate-900 dark:text-white glass-subcard rounded-lg px-2.5 py-1.5 flex-1"
                />
                <span className="text-[10px] font-semibold text-amber-700 dark:text-[#FACC15] bg-amber-500/12 px-2 py-1 rounded-md flex items-center gap-1">
                  <Sparkles className="w-3 h-3" /> {isVI ? 'AI ước lượng' : 'AI Estimate'}
                </span>
              </div>

              <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                {aiItems.map((item, idx) => (
                  <div
                    key={`${item.name}-${idx}`}
                    className="flex items-center justify-between gap-2 text-[11px] glass-subcard px-2.5 py-1.5 rounded-lg"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-slate-800 dark:text-slate-100 truncate">{item.name}</p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {item.calories} kcal • P {item.protein}g • C {item.carbs}g • F {item.fats}g
                      </p>
                    </div>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <input
                        type="number"
                        min="0"
                        value={item.grams}
                        onChange={e => handleAiItemGramsChange(idx, e.target.value)}
                        className="w-14 glass-card rounded-md px-1.5 py-1 text-right font-semibold text-slate-900 dark:text-white"
                      />
                      <span className="text-[10px] text-slate-400">g</span>
                    </div>
                  </div>
                ))}
              </div>

              {aiNotes && <p className="text-[10px] text-slate-500 dark:text-slate-400 italic">{aiNotes}</p>}

              <div className="flex items-center justify-between bg-amber-500/12 rounded-lg px-2.5 py-2 text-[11px] font-semibold text-amber-700 dark:text-[#FACC15] tabular-nums">
                <span>{isVI ? 'Tổng:' : 'Total:'} {aiTotals.calories} kcal</span>
                <span>
                  P {aiTotals.protein} g · C {aiTotals.carbs} g · F {aiTotals.fats} g · Fiber {aiTotals.fiber} g
                </span>
              </div>

              <label className="flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={saveAiDishToLibrary}
                  onChange={e => setSaveAiDishToLibrary(e.target.checked)}
                  className="rounded border-slate-300 text-amber-500"
                />
                <BookmarkPlus className="w-3.5 h-3.5 text-amber-600 dark:text-[#FACC15]" />
                <span>{isVI ? 'Lưu vào kho' : 'Save to library'}</span>
              </label>

              <button
                type="button"
                onClick={handleConfirmAiMeal}
                className="w-full py-2.5 rounded-xl glass-btn-primary text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                <span>{isVI ? 'Thêm vào bữa ăn' : 'Add to meal'}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* ================= TAB 2: FOOD DATABASE SEARCH ================= */}
      {activeMode === 'database' && (
        <div className="space-y-2.5">
          <div className="relative w-full">
            <input
              type="text"
              value={searchQuery}
              onChange={e => {
                setSearchQuery(e.target.value);
                setOnlineFoods([]);
              }}
              placeholder={isVI ? 'Tìm món ăn...' : 'Search foods...'}
              className={`w-full glass-card rounded-xl px-3.5 py-2.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-400/40 ${
                searchQuery ? 'pr-8' : ''
              }`}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setOnlineFoods([]);
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 z-10 p-0.5 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-white"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          {!hideModeTabs && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowBarcodeModal(true)}
                className="px-2.5 py-1.5 rounded-xl glass-btn text-amber-600 dark:text-[#FACC15] text-[11px] font-semibold flex items-center gap-1"
                title={isVI ? 'Quét mã vạch' : 'Scan barcode'}
              >
                <ScanBarcode className="w-3.5 h-3.5" />
                <span>{isVI ? 'Quét mã' : 'Scan'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowCustomFoodForm(!showCustomFoodForm)}
                className="px-2.5 py-1.5 rounded-xl glass-btn text-emerald-600 dark:text-[#4ADE80] text-[11px] font-semibold flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isVI ? 'Tạo' : 'New'}</span>
              </button>
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <div className="flex gap-1 overflow-x-auto pb-1 no-scrollbar">
              {filterChips.map(tab => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSearchFilter(tab.id)}
                  className={`px-2.5 py-1 rounded-lg text-[10px] whitespace-nowrap flex-shrink-0 transition ${
                    searchFilter === tab.id
                      ? 'glass-btn-primary font-semibold'
                      : 'glass-btn text-slate-600 dark:text-slate-300 font-medium'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {searchQuery.trim().length >= 2 && (
              <button
                type="button"
                disabled={isSearchingOnline}
                onClick={handleOnlineSearch}
                className="text-[10px] font-semibold text-amber-600 dark:text-[#FACC15] hover:underline flex items-center gap-1 flex-shrink-0"
              >
                {isSearchingOnline ? <Loader2 className="w-3 h-3 animate-spin" /> : <Globe className="w-3 h-3" />}
                <span>{isVI ? 'Tìm online' : 'Online'}</span>
              </button>
            )}
          </div>

          {showCustomFoodForm && (
            <div className="glass-card rounded-xl p-2.5 space-y-2">
              <p className="text-[11px] font-semibold text-slate-900 dark:text-white">
                {isVI ? 'Tạo món mới' : 'Create custom food'}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={customFoodName}
                  onChange={e => setCustomFoodName(e.target.value)}
                  placeholder={isVI ? 'Tên món' : 'Dish name'}
                  className="col-span-2 glass-subcard rounded-lg px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                />
                <input
                  type="text"
                  value={customFoodServingLabel}
                  onChange={e => setCustomFoodServingLabel(e.target.value)}
                  placeholder={isVI ? 'Đơn vị (VD: 1 ly)' : 'Unit (e.g. 1 cup)'}
                  className="glass-subcard rounded-lg px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                />
                <input
                  type="number"
                  value={customFoodServingGrams}
                  onChange={e => setCustomFoodServingGrams(e.target.value)}
                  placeholder={isVI ? 'Gram / suất' : 'Serving (g)'}
                  className="glass-subcard rounded-lg px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                />
              </div>
              <div className="grid grid-cols-5 gap-1.5 text-[10px]">
                <input
                  type="number"
                  value={customFoodKcal}
                  onChange={e => setCustomFoodKcal(e.target.value)}
                  placeholder="Kcal"
                  className="glass-subcard rounded-lg px-2 py-1.5 text-slate-900 dark:text-white"
                />
                <input
                  type="number"
                  step="0.1"
                  value={customFoodP}
                  onChange={e => setCustomFoodP(e.target.value)}
                  placeholder="P (g)"
                  className="glass-subcard rounded-lg px-2 py-1.5 text-slate-900 dark:text-white"
                />
                <input
                  type="number"
                  step="0.1"
                  value={customFoodC}
                  onChange={e => setCustomFoodC(e.target.value)}
                  placeholder="C (g)"
                  className="glass-subcard rounded-lg px-2 py-1.5 text-slate-900 dark:text-white"
                />
                <input
                  type="number"
                  step="0.1"
                  value={customFoodF}
                  onChange={e => setCustomFoodF(e.target.value)}
                  placeholder="F (g)"
                  className="glass-subcard rounded-lg px-2 py-1.5 text-slate-900 dark:text-white"
                />
                <input
                  type="number"
                  step="0.1"
                  value={customFoodFib}
                  onChange={e => setCustomFoodFib(e.target.value)}
                  placeholder={isVI ? 'Fiber (g)' : 'Fiber (g)'}
                  className="glass-subcard rounded-lg px-2 py-1.5 text-slate-900 dark:text-white"
                />
              </div>
              <label className="flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={customFoodIsHomeCooked}
                  onChange={e => setCustomFoodIsHomeCooked(e.target.checked)}
                  className="rounded border-slate-300 text-amber-500"
                />
                <ChefHat className="w-3.5 h-3.5 text-amber-600 dark:text-[#FACC15]" />
                <span>{isVI ? 'Món tự nấu' : 'Homemade'}</span>
              </label>

              <button
                type="button"
                onClick={handleCreateCustomFood}
                className="w-full py-1.5 rounded-lg glass-btn-primary text-xs font-semibold"
              >
                {isVI ? 'Lưu & Chọn' : 'Save & Select'}
              </button>
            </div>
          )}

          {selectedFood ? (
            <div className="glass-card rounded-xl p-3 space-y-2.5 border-amber-500/35">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">{selectedFood.name}</p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                    100 g: {selectedFood.caloriesPer100g} kcal · P {selectedFood.proteinPer100g} g · C{' '}
                    {selectedFood.carbsPer100g} g · F {selectedFood.fatsPer100g} g · Fiber {selectedFood.fiberPer100g} g ·{' '}
                    {getFoodDataSourceLabel(selectedFood, language)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedFood(null)}
                  className="text-[11px] font-medium text-amber-600 dark:text-[#FACC15]"
                >
                  {isVI ? 'Đổi món' : 'Change'}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1.5 glass-subcard p-1 rounded-lg">
                <button
                  type="button"
                  onClick={() => handleSwitchPortionMode('serving')}
                  className={`py-1 rounded-md text-[11px] font-medium ${
                    portionMode === 'serving' ? 'glass-btn text-amber-600 dark:text-[#FACC15] font-semibold' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {isVI ? 'Theo suất' : 'Serving'} ({selectedFood.servingLabel})
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchPortionMode('grams')}
                  className={`py-1 rounded-md text-[11px] font-medium ${
                    portionMode === 'grams' ? 'glass-btn text-amber-600 dark:text-[#FACC15] font-semibold' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {isVI ? 'Theo gram' : 'Grams'}
                </button>
              </div>

              {portionMode === 'serving' ? (
                <div className="flex items-center gap-1.5">
                  {['0.5', '1', '1.5', '2'].map(m => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setServingMultiplier(m)}
                      className={`flex-1 py-1.5 rounded-lg text-xs transition ${
                        servingMultiplier === m
                          ? 'glass-btn-primary font-semibold'
                          : 'glass-btn text-slate-700 dark:text-slate-200 font-medium'
                      }`}
                    >
                      {m}x
                    </button>
                  ))}
                  <input
                    type="text"
                    inputMode="decimal"
                    value={servingMultiplier}
                    onChange={e => setServingMultiplier(normalizeDecimalDraft(e.target.value, true))}
                    className="w-16 glass-subcard rounded-lg px-2 py-1.5 text-xs font-semibold text-center text-slate-900 dark:text-white"
                  />
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  {[100, 150, 200, 300].map(g => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setCustomGrams(String(g))}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] transition ${
                        Number(customGrams) === g
                          ? 'glass-btn-primary font-semibold'
                          : 'glass-btn text-slate-700 dark:text-slate-200 font-medium'
                      }`}
                    >
                      {g}g
                    </button>
                  ))}
                  <div className="relative flex-1">
                    <input
                      type="text"
                      inputMode="decimal"
                      value={customGrams}
                      onChange={e => setCustomGrams(normalizeDecimalDraft(e.target.value, true))}
                      className="w-full glass-subcard rounded-lg px-2.5 py-1.5 text-xs font-semibold text-right pr-6 text-slate-900 dark:text-white"
                    />
                    <span className="absolute right-2 top-1.5 text-[11px] text-slate-400">g</span>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between bg-amber-500/12 rounded-lg px-2.5 py-2 text-[11px] font-semibold text-amber-700 dark:text-[#FACC15] tabular-nums">
                <span>
                  {selectedGrams} g: {selectedMacros.calories} kcal
                </span>
                <span>
                  P {selectedMacros.protein} g · C {selectedMacros.carbs} g · F {selectedMacros.fats} g · Fiber {selectedMacros.fiber} g
                </span>
              </div>

              {selectedFood.id.startsWith('off-') && (
                <label className="flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={saveOnlineToLibrary}
                    onChange={e => setSaveOnlineToLibrary(e.target.checked)}
                    className="rounded border-slate-300 text-amber-500"
                  />
                  <BookmarkPlus className="w-3.5 h-3.5 text-amber-600 dark:text-[#FACC15]" />
                  <span>{isVI ? 'Lưu sản phẩm vào kho' : 'Save product to library'}</span>
                </label>
              )}

              <label className="flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={selectedIsHomeCooked}
                  onChange={e => setSelectedIsHomeCooked(e.target.checked)}
                  className="rounded border-slate-300 text-amber-500"
                />
                <ChefHat className="w-3.5 h-3.5 text-amber-600 dark:text-[#FACC15]" />
                <span>{isVI ? 'Tự nấu' : 'Homemade'}</span>
              </label>

              <button
                type="button"
                onClick={handleConfirmDatabaseMeal}
                className="w-full py-2.5 rounded-xl glass-btn-primary text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                <span>{isVI ? 'Thêm vào bữa' : 'Add to meal'}</span>
              </button>
            </div>
          ) : (
            <div className="max-h-48 overflow-y-auto space-y-1 pr-1">
              {combinedMatches.length === 0 ? (
                <div className="text-center py-4 space-y-2">
                  <p className="text-xs text-slate-400">
                    {isVI ? 'Không thấy món' : 'No match'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setShowCustomFoodForm(true);
                      if (searchQuery.trim() && !customFoodName.trim()) {
                        setCustomFoodName(searchQuery.trim());
                      }
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl glass-btn text-[11px] font-semibold text-emerald-600 dark:text-[#4ADE80]"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{isVI ? 'Tạo món' : 'Create food'}</span>
                  </button>
                </div>
              ) : (
                combinedMatches.slice(0, 35).map(food => {
                  const perServing = computeMacrosForGrams(food, food.servingGrams);
                  const isFav = favoriteIds.includes(food.id);
                  const showDistinctSource =
                    food.isCustom ||
                    food.id.startsWith('off-') ||
                    food.source === 'label' ||
                    food.source === 'ai' ||
                    food.source === 'online' ||
                    food.source === 'manual';
                  const srcLabel = showDistinctSource ? getFoodDataSourceLabel(food, language) : null;
                  return (
                    <div
                      key={food.id}
                      className="w-full glass-card rounded-xl px-3 py-2 flex items-center justify-between gap-2 transition hover:border-amber-500/40"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setFavoriteIds(toggleFavoriteFood(food.id));
                        }}
                        className={`p-1 flex-shrink-0 transition ${
                          isFav
                            ? 'text-amber-500 dark:text-[#FACC15]'
                            : 'text-slate-300 dark:text-slate-600 hover:text-amber-400'
                        }`}
                        title={isVI ? 'Yêu thích' : 'Favorite'}
                      >
                        <Star className="w-3.5 h-3.5" fill={isFav ? 'currentColor' : 'none'} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSelectFood(food)}
                        className="min-w-0 flex-1 text-left flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">{food.name}</p>
                            {srcLabel && (
                              <span
                                className={`text-[9px] font-semibold px-1.5 py-0.5 rounded border flex-shrink-0 ${
                                  food.isCustom
                                    ? 'text-emerald-700 dark:text-[#34D399] bg-emerald-500/12 border-emerald-500/25'
                                    : food.id.startsWith('off-') || food.source === 'label'
                                    ? 'text-amber-700 dark:text-[#FACC15] bg-amber-500/12 border-amber-500/30'
                                    : 'text-slate-500 dark:text-slate-400 bg-slate-500/10 border-slate-400/20'
                                }`}
                              >
                                {srcLabel}
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                            {food.servingLabel} • P {perServing.protein} g · C {perServing.carbs} g · F {perServing.fats} g · Fiber {perServing.fiber} g
                          </p>
                        </div>
                        <span className="text-xs font-semibold text-amber-600 dark:text-[#FACC15] flex-shrink-0 tabular-nums">
                          {perServing.calories} kcal
                        </span>
                      </button>
                      {food.isCustom && (
                        <button
                          type="button"
                          onClick={() => {
                            deleteCustomFood(food.id);
                            setCustomFoodVersion(v => v + 1);
                          }}
                          className="p-1 text-slate-400 hover:text-rose-500 flex-shrink-0"
                          title={isVI ? 'Xóa khỏi kho' : 'Delete from library'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      )}

      {/* ================= TAB 3: SELF-COOKED RECIPE BUILDER ================= */}
      {activeMode === 'recipe' && (
        <div className="space-y-2.5">
          <input
            type="text"
            value={recipeName}
            onChange={e => setRecipeName(e.target.value)}
            placeholder={
              isVI
                ? 'Tên món (VD: Cơm ức gà áp chảo)'
                : 'Recipe name (e.g. Grilled chicken bowl)'
            }
            className="w-full glass-card rounded-xl px-3 py-2 text-xs font-medium text-slate-900 dark:text-white"
          />

          <div className="relative w-full">
            <input
              type="text"
              value={ingQuery}
              onChange={e => setIngQuery(e.target.value)}
              placeholder={
                isVI
                  ? 'Thêm nguyên liệu (VD: uc ga, gao, trung...)'
                  : 'Add ingredient (chicken, rice, egg...)'
              }
              className={`w-full glass-card rounded-xl px-3.5 py-2.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-400/40 ${
                ingQuery ? 'pr-8' : ''
              }`}
            />
            {ingQuery && (
              <button
                type="button"
                onClick={() => setIngQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 z-10 p-0.5 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-white"
                aria-label="Clear ingredient search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {ingredientSuggestions.map(food => (
              <button
                key={food.id}
                type="button"
                onClick={() => handleAddIngredientToRecipe(food)}
                className="px-2.5 py-1.5 rounded-xl glass-btn text-[11px] font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap flex items-center gap-1 flex-shrink-0"
              >
                <Plus className="w-3 h-3 text-amber-600 dark:text-[#FACC15]" />
                <span>{food.name}</span>
              </button>
            ))}
          </div>

          {recipeItems.length > 0 && (
            <div className="glass-card rounded-xl p-2.5 space-y-2">
              <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                {recipeItems.map((row, idx) => {
                  const g = Math.max(0, Number(String(row.grams).replace(',', '.')) || 0);
                  const m = computeMacrosForGrams(row.food, g);
                  return (
                    <div
                      key={row.food.id}
                      className="flex items-center justify-between gap-2 glass-subcard px-2.5 py-1.5 rounded-lg text-[11px]"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-slate-900 dark:text-white truncate">{row.food.name}</p>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {m.calories} kcal · P {m.protein}g · C {m.carbs}g · F {m.fats}g
                        </p>
                      </div>
                      <div className="flex items-center gap-1 flex-shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setRecipeItems(prev =>
                              prev.map((it, i) =>
                                i === idx
                                  ? { ...it, prepState: it.prepState === 'raw' ? 'cooked' : 'raw' }
                                  : it
                              )
                            )
                          }
                          className={`px-1.5 py-0.5 rounded text-[9px] font-semibold border transition ${
                            row.prepState === 'cooked'
                              ? 'bg-orange-500/15 text-orange-600 dark:text-[#FB923C] border-orange-500/30'
                              : 'bg-emerald-500/12 text-emerald-700 dark:text-[#34D399] border-emerald-500/25'
                          }`}
                          title={isVI ? 'Chuyển trạng thái Sống / Chín' : 'Toggle Raw / Cooked'}
                        >
                          {row.prepState === 'cooked' ? (isVI ? 'Chín' : 'Cooked') : (isVI ? 'Sống' : 'Raw')}
                        </button>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={row.grams}
                          onChange={e =>
                            setRecipeItems(prev =>
                              prev.map((it, i) => (i === idx ? { ...it, grams: e.target.value } : it))
                            )
                          }
                          className="w-12 glass-card rounded-md px-1.5 py-1 text-right font-semibold text-slate-900 dark:text-white"
                        />
                        <span className="text-[10px] text-slate-400">g</span>
                        <button
                          type="button"
                          onClick={() => setRecipeItems(prev => prev.filter((_, i) => i !== idx))}
                          className="p-1 text-slate-400 hover:text-rose-500"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Multi-Portion Yield & Servings Split */}
              <div className="grid grid-cols-3 gap-1.5 pt-1 border-t border-slate-200/60 dark:border-white/[0.06]">
                <div>
                  <label className="block text-[9px] font-medium text-slate-500 dark:text-slate-400 mb-0.5">
                    {isVI ? 'Số phần nấu' : 'Servings made'}
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={recipeServings}
                    onFocus={e => e.target.select()}
                    onChange={e => setRecipeServings(normalizeDecimalDraft(e.target.value, true))}
                    className="w-full glass-subcard rounded-lg px-2 py-1 text-xs font-semibold text-center text-slate-900 dark:text-white tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[9px] font-medium text-slate-500 dark:text-slate-400 mb-0.5">
                    {isVI ? 'Thành phẩm (g)' : 'Yield (g)'}
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={recipeYieldGrams}
                    placeholder={String(recipeTotals.totalGrams)}
                    onFocus={e => e.target.select()}
                    onChange={e => setRecipeYieldGrams(normalizeDecimalDraft(e.target.value, false))}
                    className="w-full glass-subcard rounded-lg px-2 py-1 text-xs font-semibold text-center text-slate-900 dark:text-white tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[9px] font-medium text-amber-600 dark:text-[#FACC15] mb-0.5">
                    {isVI ? 'Ăn bữa này' : 'Eat (srv)'}
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={recipeServingsEaten}
                    onFocus={e => e.target.select()}
                    onChange={e => setRecipeServingsEaten(normalizeDecimalDraft(e.target.value, true))}
                    className="w-full glass-subcard rounded-lg px-2 py-1 text-xs font-semibold text-center text-amber-600 dark:text-[#FACC15] tabular-nums"
                  />
                </div>
              </div>

              <label className="flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={saveAsCustomDish}
                  onChange={e => setSaveAsCustomDish(e.target.checked)}
                  className="rounded border-slate-300 text-amber-500"
                />
                <BookmarkPlus className="w-3.5 h-3.5 text-amber-600 dark:text-[#FACC15]" />
                <span>{isVI ? 'Lưu vào kho' : 'Save to library'}</span>
              </label>

              <div className="space-y-1 bg-amber-500/12 rounded-lg px-2.5 py-2 text-[11px] tabular-nums">
                {recipeTotals.totalServings > 1 && (
                  <div className="flex items-center justify-between text-[10px] text-slate-600 dark:text-slate-300">
                    <span>
                      {isVI ? 'Cả nồi' : 'Whole batch'} ({recipeTotals.effectiveBatchGrams}g): {recipeTotals.calories} kcal
                    </span>
                    <span>
                      1 {isVI ? 'phần' : 'srv'} ({recipeTotals.perServing.grams}g): {recipeTotals.perServing.calories} kcal
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between font-semibold text-amber-700 dark:text-[#FACC15]">
                  <span>
                    {isVI ? 'Bữa này' : 'Adding'} ({recipeTotals.eaten.grams}g): {recipeTotals.eaten.calories} kcal
                  </span>
                  <span>
                    P {recipeTotals.eaten.protein} g · C {recipeTotals.eaten.carbs} g · F {recipeTotals.eaten.fats} g · Fiber {recipeTotals.eaten.fiber} g
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleConfirmRecipeMeal}
                className="w-full py-2.5 rounded-xl glass-btn-primary text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                <span>{isVI ? 'Thêm vào bữa ăn' : 'Add to meal'}</span>
              </button>
            </div>
          )}
        </div>
      )}

      <BarcodeScannerModal
        isOpen={showBarcodeModal}
        language={language}
        onClose={() => setShowBarcodeModal(false)}
        onFoundFood={food => {
          setOnlineFoods(prev => [food, ...prev.filter(x => x.id !== food.id)]);
          handleSelectFood(food);
        }}
      />
    </div>
  );
};
