import React, { useState, useMemo, useRef } from 'react';
import {
  Camera,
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
} from 'lucide-react';
import { FoodItem, MealEntry, MealIngredient, MealInputMethod } from '../../types/health';
import {
  FoodCategoryFilter,
  computeMacrosForGrams,
  searchFoods,
  searchOpenFoodFacts,
  saveCustomFood,
  saveMealAsCustomFood,
  deleteCustomFood,
} from '../../data/foodDatabase';
import { BarcodeScannerModal } from './BarcodeScannerModal';
import {
  analyzeFoodPhoto,
  compressFoodImageFile,
  getSavedGeminiKey,
  saveGeminiKey,
} from '../../services/foodPhotoService';

interface MealEntryPanelProps {
  initialMethod?: MealInputMethod;
  onAddMeal: (meal: MealEntry) => void;
  onClose?: () => void;
}

function round1(n: number): number {
  return Math.round(Math.max(0, n) * 10) / 10;
}

export const MealEntryPanel: React.FC<MealEntryPanelProps> = ({
  initialMethod = 'photo',
  onAddMeal,
  onClose,
}) => {
  const [activeMode, setActiveMode] = useState<MealInputMethod>(initialMethod);

  // ================= MODE 1: PHOTO AI =================
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const [photoPreview, setPhotoPreview] = useState<string>('');
  const [photoBase64, setPhotoBase64] = useState<string>('');
  const [photoMime, setPhotoMime] = useState<string>('image/jpeg');
  const [photoNote, setPhotoNote] = useState<string>('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [photoError, setPhotoError] = useState<string>('');
  const [needsGeminiKey, setNeedsGeminiKey] = useState<boolean>(false);
  const [geminiKeyInput, setGeminiKeyInput] = useState<string>(getSavedGeminiKey());
  const [aiDishName, setAiDishName] = useState<string>('');
  const [aiItems, setAiItems] = useState<MealIngredient[]>([]);
  const [aiNotes, setAiNotes] = useState<string>('');
  const [saveAiDishToLibrary, setSaveAiDishToLibrary] = useState<boolean>(false);

  const handlePhotoFileSelected = async (file?: File | null) => {
    if (!file) return;
    setPhotoError('');
    setAiItems([]);
    setAiDishName('');
    setAiNotes('');

    try {
      const compressed = await compressFoodImageFile(file);
      setPhotoPreview(compressed.previewUrl);
      setPhotoBase64(compressed.base64);
      setPhotoMime(compressed.mimeType);
      await runPhotoAnalysis(compressed.base64, compressed.mimeType, photoNote);
    } catch (err: any) {
      setPhotoError(err?.message || 'Không thể xử lý ảnh.');
    }
  };

  const runPhotoAnalysis = async (b64 = photoBase64, mime = photoMime, note = photoNote) => {
    if (!b64) return;
    setIsAnalyzing(true);
    setPhotoError('');
    const res = await analyzeFoodPhoto(b64, mime, note);
    setIsAnalyzing(false);

    if (!res.success) {
      setPhotoError(res.error || 'Không thể phân tích ảnh.');
      if (res.configured === false) {
        setNeedsGeminiKey(true);
      }
      return;
    }

    setNeedsGeminiKey(false);
    setAiDishName(res.dishName || 'Món ăn từ ảnh');
    setAiItems(res.items || []);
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
      name: aiDishName.trim() || 'Món ăn từ ảnh',
      method: 'photo',
      amountLabel: totalGrams > 0 ? `~${totalGrams}g (${aiItems.length} thành phần)` : undefined,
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
    // Reset photo panel
    setPhotoPreview('');
    setPhotoBase64('');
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

  // Custom food creation mini form
  const [showCustomFoodForm, setShowCustomFoodForm] = useState(false);
  const [customFoodName, setCustomFoodName] = useState('');
  const [customFoodServingLabel, setCustomFoodServingLabel] = useState('1 phần (100g)');
  const [customFoodServingGrams, setCustomFoodServingGrams] = useState('100');
  const [customFoodKcal, setCustomFoodKcal] = useState('');
  const [customFoodP, setCustomFoodP] = useState('');
  const [customFoodC, setCustomFoodC] = useState('');
  const [customFoodF, setCustomFoodF] = useState('');
  const [customFoodFib, setCustomFoodFib] = useState('');
  const [customFoodVersion, setCustomFoodVersion] = useState(0);

  const localMatches = useMemo(() => {
    void customFoodVersion;
    return searchFoods(searchQuery, searchFilter);
  }, [searchQuery, searchFilter, customFoodVersion]);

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
    onAddMeal({
      id: `meal-${Date.now().toString(36)}`,
      name: selectedFood.name,
      method: 'database',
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
      servingLabel: customFoodServingLabel.trim() || `1 phần (${grams}g)`,
      servingGrams: grams,
      caloriesPer100g: Math.round((Number(customFoodKcal) || 0) * factor),
      proteinPer100g: round1((Number(customFoodP) || 0) * factor),
      carbsPer100g: round1((Number(customFoodC) || 0) * factor),
      fatsPer100g: round1((Number(customFoodF) || 0) * factor),
      fiberPer100g: round1((Number(customFoodFib) || 0) * factor),
    });
    setCustomFoodVersion(v => v + 1);
    setShowCustomFoodForm(false);
    setCustomFoodName('');
    setCustomFoodKcal('');
    setCustomFoodP('');
    setCustomFoodC('');
    setCustomFoodF('');
    setCustomFoodFib('');
    handleSelectFood(saved);
  };

  // ================= MODE 3: SELF-COOKED RECIPE BUILDER =================
  const [recipeName, setRecipeName] = useState('');
  const [ingQuery, setIngQuery] = useState('');
  const [recipeItems, setRecipeItems] = useState<{ food: FoodItem; grams: string }[]>([]);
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
      return [...prev, { food, grams: String(food.servingGrams || 100) }];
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
        ...m,
      });
    }

    return {
      totalGrams: Math.round(totalGrams),
      calories: Math.round(calories),
      protein: round1(protein),
      carbs: round1(carbs),
      fats: round1(fats),
      fiber: round1(fiber),
      ingredients: computedIngredients,
    };
  }, [recipeItems]);

  const handleConfirmRecipeMeal = () => {
    if (recipeItems.length === 0) return;
    const finalName = recipeName.trim() || 'Bữa ăn tự nấu';

    if (saveAsCustomDish && recipeTotals.totalGrams > 0) {
      const factor = 100 / recipeTotals.totalGrams;
      saveCustomFood({
        name: finalName,
        category: 'dish',
        servingLabel: `1 phần (${recipeTotals.totalGrams}g)`,
        servingGrams: recipeTotals.totalGrams,
        caloriesPer100g: Math.round(recipeTotals.calories * factor),
        proteinPer100g: round1(recipeTotals.protein * factor),
        carbsPer100g: round1(recipeTotals.carbs * factor),
        fatsPer100g: round1(recipeTotals.fats * factor),
        fiberPer100g: round1(recipeTotals.fiber * factor),
      });
      setCustomFoodVersion(v => v + 1);
    }

    onAddMeal({
      id: `meal-${Date.now().toString(36)}`,
      name: finalName,
      method: 'recipe',
      amountLabel: `${recipeTotals.ingredients.length} nguyên liệu (${recipeTotals.totalGrams}g)`,
      calories: recipeTotals.calories,
      protein: recipeTotals.protein,
      carbs: recipeTotals.carbs,
      fats: recipeTotals.fats,
      fiber: recipeTotals.fiber,
      ingredients: recipeTotals.ingredients,
      createdAt: new Date().toISOString(),
    });

    setRecipeName('');
    setRecipeItems([]);
    setSaveAsCustomDish(false);
  };

  return (
    <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-3 space-y-3 animate-fadeIn">
      {/* Mode Switcher Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="grid grid-cols-3 gap-1 flex-1 bg-white p-1 rounded-xl border border-emerald-200/80">
          <button
            type="button"
            onClick={() => setActiveMode('photo')}
            className={`py-1.5 px-2 rounded-lg text-[11px] font-extrabold flex items-center justify-center gap-1 transition ${
              activeMode === 'photo'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Chụp ảnh</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveMode('database')}
            className={`py-1.5 px-2 rounded-lg text-[11px] font-extrabold flex items-center justify-center gap-1 transition ${
              activeMode === 'database'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Search className="w-3.5 h-3.5" />
            <span>Tìm món</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveMode('recipe')}
            className={`py-1.5 px-2 rounded-lg text-[11px] font-extrabold flex items-center justify-center gap-1 transition ${
              activeMode === 'recipe'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <ChefHat className="w-3.5 h-3.5" />
            <span>Tự nấu</span>
          </button>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-white transition"
            title="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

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
              handlePhotoFileSelected(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <input
            ref={galleryInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={e => {
              handlePhotoFileSelected(e.target.files?.[0]);
              e.target.value = '';
            }}
          />

          <input
            type="text"
            value={photoNote}
            onChange={e => setPhotoNote(e.target.value)}
            placeholder="Gợi ý thêm cho AI (VD: 1 tô vừa, ít dầu, 150g cơm...)"
            className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-700"
          />

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={isAnalyzing}
              onClick={() => cameraInputRef.current?.click()}
              className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-xs disabled:opacity-50"
            >
              <Camera className="w-4 h-4" />
              <span>Chụp ảnh đồ ăn</span>
            </button>
            <button
              type="button"
              disabled={isAnalyzing}
              onClick={() => galleryInputRef.current?.click()}
              className="py-2.5 px-3 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <Plus className="w-4 h-4 text-emerald-600" />
              <span>Chọn ảnh sẵn</span>
            </button>
          </div>

          {photoPreview && (
            <div className="flex items-center gap-2.5 bg-white p-2 rounded-xl border border-slate-200">
              <img
                src={photoPreview}
                alt="Food preview"
                className="w-14 h-14 rounded-lg object-cover flex-shrink-0"
              />
              <div className="flex-1 min-w-0">
                {isAnalyzing ? (
                  <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>AI đang nhận diện món ăn & thành phần...</span>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-700 truncate">
                      {aiDishName || 'Ảnh đã sẵn sàng'}
                    </span>
                    <button
                      type="button"
                      onClick={() => runPhotoAnalysis()}
                      className="text-[11px] font-extrabold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200 flex-shrink-0"
                    >
                      Phân tích lại
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {photoError && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-2.5 text-xs text-amber-800 space-y-2">
              <div className="flex items-start gap-1.5 font-semibold">
                <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                <span>{photoError}</span>
              </div>
              {needsGeminiKey && (
                <div className="space-y-1.5 pt-1 border-t border-amber-200/70">
                  <p className="text-[11px]">
                    Bạn có thể thêm biến <code className="bg-amber-100 px-1 rounded">GEMINI_API_KEY</code> trên Vercel, hoặc dán Gemini API Key cá nhân tại đây để dùng ngay:
                  </p>
                  <div className="flex gap-1.5">
                    <input
                      type="password"
                      value={geminiKeyInput}
                      onChange={e => setGeminiKeyInput(e.target.value)}
                      placeholder="AIzaSy..."
                      className="flex-1 bg-white border border-amber-300 rounded-lg px-2.5 py-1.5 text-xs font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        saveGeminiKey(geminiKeyInput);
                        if (photoBase64) runPhotoAnalysis();
                      }}
                      className="px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-bold"
                    >
                      Lưu & Thử lại
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {aiItems.length > 0 && (
            <div className="bg-white border border-emerald-200 rounded-xl p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <input
                  type="text"
                  value={aiDishName}
                  onChange={e => setAiDishName(e.target.value)}
                  className="font-extrabold text-xs text-slate-800 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 flex-1"
                />
                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-1 rounded-md flex items-center gap-1">
                  <Sparkles className="w-3 h-3" /> AI Ước lượng
                </span>
              </div>

              <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                {aiItems.map((item, idx) => (
                  <div
                    key={`${item.name}-${idx}`}
                    className="flex items-center justify-between gap-2 text-[11px] bg-slate-50 px-2.5 py-1.5 rounded-lg"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-slate-700 truncate">{item.name}</p>
                      <p className="text-[10px] text-slate-500">
                        {item.calories} kcal • P {item.protein}g • C {item.carbs}g • F {item.fats}g
                      </p>
                    </div>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <input
                        type="number"
                        min="0"
                        value={item.grams}
                        onChange={e => handleAiItemGramsChange(idx, e.target.value)}
                        className="w-14 bg-white border border-slate-200 rounded-md px-1.5 py-1 text-right font-bold text-slate-700"
                      />
                      <span className="text-[10px] text-slate-400">g</span>
                    </div>
                  </div>
                ))}
              </div>

              {aiNotes && <p className="text-[10px] text-slate-500 italic">{aiNotes}</p>}

              <div className="flex items-center justify-between bg-emerald-50 rounded-lg px-2.5 py-2 text-[11px] font-extrabold text-emerald-900">
                <span>Tổng: {aiTotals.calories} kcal</span>
                <span>
                  P {aiTotals.protein}g · C {aiTotals.carbs}g · F {aiTotals.fats}g · Xơ {aiTotals.fiber}g
                </span>
              </div>

              <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={saveAiDishToLibrary}
                  onChange={e => setSaveAiDishToLibrary(e.target.checked)}
                  className="rounded border-slate-300 text-emerald-600"
                />
                <BookmarkPlus className="w-3.5 h-3.5 text-emerald-600" />
                <span>Lưu thành món ăn vào kho để lần sau tìm nhanh</span>
              </label>

              <button
                type="button"
                onClick={handleConfirmAiMeal}
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm"
              >
                <Check className="w-4 h-4" />
                <span>Cộng vào dinh dưỡng hôm nay</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* ================= TAB 2: FOOD DATABASE SEARCH ================= */}
      {activeMode === 'database' && (
        <div className="space-y-2.5">
          <div className="flex gap-1.5">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => {
                  setSearchQuery(e.target.value);
                  setOnlineFoods([]);
                }}
                placeholder="Tìm món, đồ uống (VD: latte, chocopie, pizza...)"
                className="w-full bg-white border border-slate-200 rounded-xl pl-8 pr-3 py-2 text-xs text-slate-800"
              />
            </div>
            <button
              type="button"
              onClick={() => setShowBarcodeModal(true)}
              className="px-2.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 text-[11px] font-extrabold flex items-center gap-1 flex-shrink-0"
              title="Quét mã vạch sản phẩm đóng gói siêu thị"
            >
              <ScanBarcode className="w-3.5 h-3.5" />
              <span>Quét mã</span>
            </button>
            <button
              type="button"
              onClick={() => setShowCustomFoodForm(!showCustomFoodForm)}
              className="px-2.5 py-2 rounded-xl bg-white border border-emerald-200 text-emerald-700 text-[11px] font-extrabold flex items-center gap-1 flex-shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tạo mới</span>
            </button>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex gap-1 overflow-x-auto pb-1 no-scrollbar">
              {[
                { id: 'all', label: 'Tất cả' },
                { id: 'custom', label: 'Của tôi' },
                { id: 'drink', label: 'Đồ uống' },
                { id: 'snack', label: 'Ăn vặt' },
                { id: 'restaurant', label: 'Nhà hàng' },
                { id: 'packaged', label: 'Siêu thị' },
                { id: 'dish', label: 'Món Việt' },
                { id: 'ingredient', label: 'Nguyên liệu' },
              ].map(tab => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSearchFilter(tab.id as FoodCategoryFilter)}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold whitespace-nowrap flex-shrink-0 transition ${
                    searchFilter === tab.id
                      ? 'bg-emerald-600 text-white'
                      : 'bg-white text-slate-600 border border-slate-200'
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
                className="text-[10px] font-bold text-teal-700 hover:underline flex items-center gap-1 flex-shrink-0"
              >
                {isSearchingOnline ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Globe className="w-3 h-3" />
                )}
                <span>Tìm online</span>
              </button>
            )}
          </div>

          {showCustomFoodForm && (
            <div className="bg-white border border-emerald-200 rounded-xl p-2.5 space-y-2">
              <p className="text-[11px] font-extrabold text-slate-700">Lưu món ăn mới vào kho</p>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={customFoodName}
                  onChange={e => setCustomFoodName(e.target.value)}
                  placeholder="Tên món ăn"
                  className="col-span-2 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  value={customFoodServingLabel}
                  onChange={e => setCustomFoodServingLabel(e.target.value)}
                  placeholder="Đơn vị (VD: 1 hộp)"
                  className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs"
                />
                <input
                  type="number"
                  value={customFoodServingGrams}
                  onChange={e => setCustomFoodServingGrams(e.target.value)}
                  placeholder="Khối lượng 1 suất (g)"
                  className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs"
                />
              </div>
              <div className="grid grid-cols-5 gap-1.5 text-[10px]">
                <input
                  type="number"
                  value={customFoodKcal}
                  onChange={e => setCustomFoodKcal(e.target.value)}
                  placeholder="Calo"
                  className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5"
                />
                <input
                  type="number"
                  step="0.1"
                  value={customFoodP}
                  onChange={e => setCustomFoodP(e.target.value)}
                  placeholder="P (g)"
                  className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5"
                />
                <input
                  type="number"
                  step="0.1"
                  value={customFoodC}
                  onChange={e => setCustomFoodC(e.target.value)}
                  placeholder="C (g)"
                  className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5"
                />
                <input
                  type="number"
                  step="0.1"
                  value={customFoodF}
                  onChange={e => setCustomFoodF(e.target.value)}
                  placeholder="F (g)"
                  className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5"
                />
                <input
                  type="number"
                  step="0.1"
                  value={customFoodFib}
                  onChange={e => setCustomFoodFib(e.target.value)}
                  placeholder="Xơ (g)"
                  className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5"
                />
              </div>
              <button
                type="button"
                onClick={handleCreateCustomFood}
                className="w-full py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold"
              >
                Lưu vào kho & Chọn món này
              </button>
            </div>
          )}

          {selectedFood ? (
            <div className="bg-white border border-emerald-300 rounded-xl p-3 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-extrabold text-slate-800">{selectedFood.name}</p>
                  <p className="text-[10px] text-slate-500">
                    Chuẩn 100g: {selectedFood.caloriesPer100g} kcal · P {selectedFood.proteinPer100g}g · C{' '}
                    {selectedFood.carbsPer100g}g · F {selectedFood.fatsPer100g}g
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedFood(null)}
                  className="text-[11px] font-bold text-slate-500 hover:text-slate-700"
                >
                  Đổi món
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-lg">
                <button
                  type="button"
                  onClick={() => setPortionMode('serving')}
                  className={`py-1 rounded-md text-[11px] font-bold ${
                    portionMode === 'serving' ? 'bg-white text-emerald-700 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Theo suất ({selectedFood.servingLabel})
                </button>
                <button
                  type="button"
                  onClick={() => setPortionMode('grams')}
                  className={`py-1 rounded-md text-[11px] font-bold ${
                    portionMode === 'grams' ? 'bg-white text-emerald-700 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Theo khối lượng (gram)
                </button>
              </div>

              {portionMode === 'serving' ? (
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5">
                    {['0.5', '1', '1.5', '2'].map(m => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setServingMultiplier(m)}
                        className={`flex-1 py-1.5 rounded-lg text-xs font-extrabold border ${
                          servingMultiplier === m
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-slate-50 text-slate-700 border-slate-200'
                        }`}
                      >
                        {m}x
                      </button>
                    ))}
                    <input
                      type="text"
                      inputMode="decimal"
                      value={servingMultiplier}
                      onChange={e => setServingMultiplier(e.target.value)}
                      className="w-16 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-xs font-bold text-center"
                    />
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  {[100, 150, 200, 300].map(g => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setCustomGrams(String(g))}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border ${
                        Number(customGrams) === g
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-slate-50 text-slate-700 border-slate-200'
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
                      onChange={e => setCustomGrams(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-bold text-right pr-6"
                    />
                    <span className="absolute right-2 top-1.5 text-[11px] text-slate-400">g</span>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between bg-emerald-50 rounded-lg px-2.5 py-2 text-[11px] font-extrabold text-emerald-900">
                <span>
                  {selectedGrams}g: {selectedMacros.calories} kcal
                </span>
                <span>
                  P {selectedMacros.protein}g · C {selectedMacros.carbs}g · F {selectedMacros.fats}g · Xơ{' '}
                  {selectedMacros.fiber}g
                </span>
              </div>

              {selectedFood.id.startsWith('off-') && (
                <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={saveOnlineToLibrary}
                    onChange={e => setSaveOnlineToLibrary(e.target.checked)}
                    className="rounded border-slate-300 text-emerald-600"
                  />
                  <BookmarkPlus className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Lưu sản phẩm này vào kho Của tôi để lần sau chọn nhanh</span>
                </label>
              )}

              <button
                type="button"
                onClick={handleConfirmDatabaseMeal}
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                <span>Cộng vào dinh dưỡng hôm nay</span>
              </button>
            </div>
          ) : (
            <div className="max-h-48 overflow-y-auto space-y-1 pr-1">
              {combinedMatches.length === 0 ? (
                <p className="text-center text-xs text-slate-400 py-4">
                  Không tìm thấy món phù hợp. Thử tìm online, quét mã vạch hoặc bấm "Tạo mới".
                </p>
              ) : (
                combinedMatches.slice(0, 35).map(food => {
                  const perServing = computeMacrosForGrams(food, food.servingGrams);
                  return (
                    <div
                      key={food.id}
                      className="w-full bg-white hover:bg-emerald-50/80 border border-slate-200/80 rounded-xl px-3 py-2 flex items-center justify-between gap-2 transition"
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectFood(food)}
                        className="min-w-0 flex-1 text-left flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="text-xs font-bold text-slate-800 truncate">{food.name}</p>
                            {food.isCustom && (
                              <span className="text-[9px] font-extrabold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200 flex-shrink-0">
                                Đã lưu
                              </span>
                            )}
                            {food.id.startsWith('off-') && (
                              <span className="text-[9px] font-extrabold text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-200 flex-shrink-0">
                                Online
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] text-slate-500">
                            {food.servingLabel} • P {perServing.protein}g · C {perServing.carbs}g · F{' '}
                            {perServing.fats}g
                          </p>
                        </div>
                        <span className="text-xs font-extrabold text-indigo-600 flex-shrink-0">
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
                          className="p-1 text-slate-300 hover:text-rose-500 flex-shrink-0"
                          title="Xóa khỏi kho của tôi"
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
            placeholder="Tên bữa ăn tự nấu (VD: Cơm ức gà áp chảo & bông cải)"
            className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800"
          />

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={ingQuery}
              onChange={e => setIngQuery(e.target.value)}
              placeholder="Thêm nguyên liệu (VD: uc ga, gao, dau oliu, trung, rau...)"
              className="w-full bg-white border border-slate-200 rounded-xl pl-8 pr-3 py-2 text-xs text-slate-800"
            />
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {ingredientSuggestions.map(food => (
              <button
                key={food.id}
                type="button"
                onClick={() => handleAddIngredientToRecipe(food)}
                className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-emerald-100 border border-emerald-200 text-[11px] font-bold text-slate-700 whitespace-nowrap flex items-center gap-1 flex-shrink-0"
              >
                <Plus className="w-3 h-3 text-emerald-600" />
                <span>{food.name}</span>
              </button>
            ))}
          </div>

          {recipeItems.length > 0 && (
            <div className="bg-white border border-emerald-200 rounded-xl p-2.5 space-y-2">
              <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                {recipeItems.map((row, idx) => {
                  const g = Math.max(0, Number(String(row.grams).replace(',', '.')) || 0);
                  const m = computeMacrosForGrams(row.food, g);
                  return (
                    <div
                      key={row.food.id}
                      className="flex items-center justify-between gap-2 bg-slate-50 px-2.5 py-1.5 rounded-lg text-[11px]"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-slate-800 truncate">{row.food.name}</p>
                        <p className="text-[10px] text-slate-500">
                          {m.calories} kcal · P {m.protein}g · C {m.carbs}g · F {m.fats}g
                        </p>
                      </div>
                      <div className="flex items-center gap-1 flex-shrink-0">
                        <input
                          type="text"
                          inputMode="decimal"
                          value={row.grams}
                          onChange={e =>
                            setRecipeItems(prev =>
                              prev.map((it, i) => (i === idx ? { ...it, grams: e.target.value } : it))
                            )
                          }
                          className="w-14 bg-white border border-slate-200 rounded-md px-1.5 py-1 text-right font-bold"
                        />
                        <span className="text-[10px] text-slate-400">g</span>
                        <button
                          type="button"
                          onClick={() => setRecipeItems(prev => prev.filter((_, i) => i !== idx))}
                          className="p-1 text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={saveAsCustomDish}
                  onChange={e => setSaveAsCustomDish(e.target.checked)}
                  className="rounded border-slate-300 text-emerald-600"
                />
                <BookmarkPlus className="w-3.5 h-3.5 text-emerald-600" />
                <span>Lưu thành món riêng để lần sau tìm nhanh</span>
              </label>

              <div className="flex items-center justify-between bg-emerald-50 rounded-lg px-2.5 py-2 text-[11px] font-extrabold text-emerald-900">
                <span>
                  Tổng ({recipeTotals.totalGrams}g): {recipeTotals.calories} kcal
                </span>
                <span>
                  P {recipeTotals.protein}g · C {recipeTotals.carbs}g · F {recipeTotals.fats}g · Xơ{' '}
                  {recipeTotals.fiber}g
                </span>
              </div>

              <button
                type="button"
                onClick={handleConfirmRecipeMeal}
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                <span>Cộng vào dinh dưỡng hôm nay</span>
              </button>
            </div>
          )}
        </div>
      )}

      <BarcodeScannerModal
        isOpen={showBarcodeModal}
        onClose={() => setShowBarcodeModal(false)}
        onFoundFood={food => {
          setOnlineFoods(prev => [food, ...prev.filter(x => x.id !== food.id)]);
          handleSelectFood(food);
        }}
      />
    </div>
  );
};
