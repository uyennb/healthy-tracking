import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Bookmark,
  ChefHat,
  Edit2,
  Plus,
  Search,
  Star,
  Trash2,
  Utensils,
  X,
  Check,
} from 'lucide-react';
import { FoodItem, Language } from '../../types/health';
import {
  computeMacrosForGrams,
  deleteCustomFood,
  getCustomFoods,
  getFavoriteFoodIds,
  saveCustomFood,
  toggleFavoriteFood,
  updateCustomFood,
  normalizeVietnameseText,
} from '../../data/foodDatabase';
import { normalizeDecimalDraft, parseDecimalNumber } from '../../utils/mealLogUtils';
import { useSwipeDownToDismiss, MODAL_PORTAL_ISOLATION_PROPS } from '../../hooks/useSwipeDownToDismiss';

interface FoodLibraryManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  language?: Language;
  onLibraryChanged?: () => void;
}

type ManagerFilter = 'all' | 'favorite' | 'recipe' | 'custom';

interface EditFoodDraft {
  id?: string;
  name: string;
  servingLabel: string;
  servingGrams: string;
  calories: string;
  protein: string;
  carbs: string;
  fats: string;
  fiber: string;
  isRecipe?: boolean;
  isHomeCooked?: boolean;
  recipeServings?: string;
  recipeYieldGrams?: string;
}

function round1(n: number): number {
  return Math.round(Math.max(0, n) * 10) / 10;
}

export const FoodLibraryManagerModal: React.FC<FoodLibraryManagerModalProps> = ({
  isOpen,
  onClose,
  language = 'vi',
  onLibraryChanged,
}) => {
  const isVI = language === 'vi';
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<ManagerFilter>('all');
  const [version, setVersion] = useState(0);
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => getFavoriteFoodIds());
  const [editingFood, setEditingFood] = useState<FoodItem | null>(null);
  const [draft, setDraft] = useState<EditFoodDraft | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const { scrollContainerRef, sheetStyle, touchHandlers } = useSwipeDownToDismiss({
    onClose,
  });

  useEffect(() => {
    if (!isOpen) return;
    setFavoriteIds(getFavoriteFoodIds());
    setVersion(v => v + 1);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen, onClose]);

  const customFoods = useMemo(() => {
    void version;
    return getCustomFoods();
  }, [version]);

  const filteredFoods = useMemo(() => {
    const q = normalizeVietnameseText(query);
    return customFoods.filter(item => {
      if (filter === 'favorite' && !favoriteIds.includes(item.id)) return false;
      if (filter === 'recipe' && !item.isRecipe) return false;
      if (filter === 'custom' && item.isRecipe) return false;
      if (!q) return true;
      return normalizeVietnameseText(item.name).includes(q);
    });
  }, [customFoods, filter, favoriteIds, query]);

  if (!isOpen) return null;

  const openCreateForm = () => {
    setEditingFood(null);
    setDraft({
      name: '',
      servingLabel: isVI ? '1 phần (100g)' : '1 serving (100g)',
      servingGrams: '100',
      calories: '',
      protein: '',
      carbs: '',
      fats: '',
      fiber: '',
      isRecipe: false,
      isHomeCooked: false,
    });
  };

  const openEditForm = (food: FoodItem) => {
    const m = computeMacrosForGrams(food, food.servingGrams || 100);
    setEditingFood(food);
    setDraft({
      id: food.id,
      name: food.name,
      servingLabel: food.servingLabel || `1 phần (${food.servingGrams || 100}g)`,
      servingGrams: String(food.servingGrams || 100),
      calories: String(m.calories),
      protein: String(m.protein),
      carbs: String(m.carbs),
      fats: String(m.fats),
      fiber: String(m.fiber),
      isRecipe: food.isRecipe,
      isHomeCooked: typeof food.isHomeCooked === 'boolean' ? food.isHomeCooked : Boolean(food.isRecipe),
      recipeServings: food.recipeServings ? String(food.recipeServings) : '1',
      recipeYieldGrams: food.recipeYieldGrams ? String(food.recipeYieldGrams) : '',
    });
  };

  const handleSaveDraft = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft || !draft.name.trim()) return;
    const grams = Math.max(1, parseDecimalNumber(draft.servingGrams) || 100);
    const factor = 100 / grams;

    const kcalPer100 = Math.round(parseDecimalNumber(draft.calories) * factor);
    const pPer100 = round1(parseDecimalNumber(draft.protein) * factor);
    const cPer100 = round1(parseDecimalNumber(draft.carbs) * factor);
    const fPer100 = round1(parseDecimalNumber(draft.fats) * factor);
    const fibPer100 = round1(parseDecimalNumber(draft.fiber) * factor);

    if (editingFood) {
      updateCustomFood({
        ...editingFood,
        name: draft.name.trim(),
        servingLabel: draft.servingLabel.trim() || `1 phần (${Math.round(grams)}g)`,
        servingGrams: Math.round(grams),
        caloriesPer100g: kcalPer100,
        proteinPer100g: pPer100,
        carbsPer100g: cPer100,
        fatsPer100g: fPer100,
        fiberPer100g: fibPer100,
        source: editingFood.source || 'manual',
        isHomeCooked: Boolean(draft.isHomeCooked),
        recipeServings: draft.isRecipe ? Math.max(1, parseDecimalNumber(draft.recipeServings || '1')) : editingFood.recipeServings,
        recipeYieldGrams: draft.isRecipe && parseDecimalNumber(draft.recipeYieldGrams || '') > 0
          ? Math.round(parseDecimalNumber(draft.recipeYieldGrams || ''))
          : editingFood.recipeYieldGrams,
      });
    } else {
      saveCustomFood({
        name: draft.name.trim(),
        category: 'dish',
        source: 'manual',
        isHomeCooked: Boolean(draft.isHomeCooked),
        servingLabel: draft.servingLabel.trim() || `1 phần (${Math.round(grams)}g)`,
        servingGrams: Math.round(grams),
        caloriesPer100g: kcalPer100,
        proteinPer100g: pPer100,
        carbsPer100g: cPer100,
        fatsPer100g: fPer100,
        fiberPer100g: fibPer100,
      });
    }

    setDraft(null);
    setEditingFood(null);
    setVersion(v => v + 1);
    onLibraryChanged?.();
  };

  const handleDelete = (id: string) => {
    deleteCustomFood(id);
    setConfirmDeleteId(null);
    setVersion(v => v + 1);
    onLibraryChanged?.();
  };

  const handleToggleFavorite = (id: string) => {
    const next = toggleFavoriteFood(id);
    setFavoriteIds(next);
    onLibraryChanged?.();
  };

  const modalContent = (
    <div
      {...MODAL_PORTAL_ISOLATION_PROPS}
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center sm:p-4 nf-modal-backdrop backdrop-blur-md animate-fadeIn"
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={scrollContainerRef}
        style={sheetStyle}
        {...touchHandlers}
        className="glass-card rounded-t-3xl sm:rounded-3xl max-w-lg w-full max-h-[calc(100dvh-max(1rem,env(safe-area-inset-top,0px)))] sm:max-h-[90vh] flex flex-col overflow-hidden animate-sheetUp"
      >
        <div className="pt-2.5 sm:hidden flex justify-center">
          <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-white/25" />
        </div>

        {/* Header */}
        <div className="px-4 py-3 border-b border-slate-200/70 dark:border-white/[0.08] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-600 dark:text-[#FACC15] border border-amber-500/30 flex items-center justify-center">
              <Bookmark className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                {isVI ? 'Kho Món & Công Thức Cá Nhân' : 'Personal Food & Recipes'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {isVI
                  ? `${customFoods.length} món đã lưu · Sửa hoặc gắn sao yêu thích`
                  : `${customFoods.length} saved items · Edit or star favorites`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {!draft && (
              <button
                type="button"
                onClick={openCreateForm}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl glass-btn-primary text-[11px] font-semibold active:scale-95"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isVI ? 'Tạo mới' : 'New'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-full glass-btn text-slate-500 dark:text-slate-300"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-4 space-y-3 overflow-y-auto overflow-x-hidden touch-pan-y flex-1 nf-scroll-feather">
          {draft ? (
            <form onSubmit={handleSaveDraft} className="glass-subcard rounded-2xl p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-amber-600 dark:text-[#FACC15]">
                  {editingFood
                    ? isVI ? 'Chỉnh sửa món cá nhân' : 'Edit Saved Food'
                    : isVI ? 'Tạo món ăn mới' : 'Create Custom Food'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setDraft(null);
                    setEditingFood(null);
                  }}
                  className="text-[11px] text-slate-500 hover:text-slate-800 dark:hover:text-white"
                >
                  {isVI ? 'Quay lại' : 'Back'}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="col-span-2">
                  <label className="block text-[10px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                    {isVI ? 'Tên món / Công thức' : 'Dish / Recipe Name'}
                  </label>
                  <input
                    type="text"
                    required
                    value={draft.name}
                    onChange={e => setDraft({ ...draft, name: e.target.value })}
                    placeholder={isVI ? 'VD: Bún gà tự nấu' : 'e.g. Homemade chicken soup'}
                    className="w-full glass-card rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-400/40"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                    {isVI ? 'Đơn vị 1 suất' : 'Serving Label'}
                  </label>
                  <input
                    type="text"
                    value={draft.servingLabel}
                    onChange={e => setDraft({ ...draft, servingLabel: e.target.value })}
                    className="w-full glass-card rounded-xl px-2.5 py-2 text-xs text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                    {isVI ? 'Khối lượng / suất (g)' : 'Grams / serving'}
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={draft.servingGrams}
                    onChange={e =>
                      setDraft({ ...draft, servingGrams: normalizeDecimalDraft(e.target.value, true) })
                    }
                    className="w-full glass-card rounded-xl px-2.5 py-2 text-xs font-semibold text-slate-900 dark:text-white tabular-nums"
                  />
                </div>
              </div>

              <div>
                <span className="block text-[10px] font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                  {isVI ? 'Dinh dưỡng cho 1 suất ở trên:' : 'Nutrition per serving above:'}
                </span>
                <div className="grid grid-cols-5 gap-1.5">
                  {[
                    { key: 'calories', label: 'Kcal', color: 'text-amber-600 dark:text-[#FACC15]', dec: false },
                    { key: 'protein', label: 'P (g)', color: 'text-sky-600 dark:text-[#38BDF8]', dec: true },
                    { key: 'carbs', label: 'C (g)', color: 'text-amber-600 dark:text-[#FACC15]', dec: true },
                    { key: 'fats', label: 'F (g)', color: 'text-orange-600 dark:text-[#FB923C]', dec: true },
                    { key: 'fiber', label: isVI ? 'Xơ' : 'Fib', color: 'text-emerald-600 dark:text-[#34D399]', dec: true },
                  ].map(field => (
                    <div key={field.key}>
                      <label className={`block text-[9px] font-semibold mb-0.5 ${field.color}`}>
                        {field.label}
                      </label>
                      <input
                        type="text"
                        inputMode={field.dec ? 'decimal' : 'numeric'}
                        value={(draft as any)[field.key]}
                        onFocus={e => e.target.select()}
                        onChange={e =>
                          setDraft({
                            ...draft,
                            [field.key]: normalizeDecimalDraft(e.target.value, field.dec),
                          })
                        }
                        className="w-full glass-card rounded-lg px-1.5 py-1.5 text-xs font-semibold text-center text-slate-900 dark:text-white tabular-nums"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {editingFood?.isRecipe && editingFood.recipeIngredients && editingFood.recipeIngredients.length > 0 && (
                <div className="pt-2 border-t border-slate-200/60 dark:border-white/[0.08] space-y-1">
                  <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                    {isVI ? 'Nguyên liệu gốc (chỉ thay đổi cho lần dùng mới):' : 'Recipe ingredients:'}
                  </p>
                  <div className="max-h-24 overflow-y-auto space-y-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                    {editingFood.recipeIngredients.map((ing, i) => (
                      <div key={i} className="flex justify-between">
                        <span>• {ing.name}</span>
                        <span className="tabular-nums text-slate-400">{ing.grams}g</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(draft.isHomeCooked)}
                  onChange={e => setDraft({ ...draft, isHomeCooked: e.target.checked })}
                  className="rounded border-slate-300 text-amber-500"
                />
                <ChefHat className="w-3.5 h-3.5 text-amber-600 dark:text-[#FACC15]" />
                <span>{isVI ? 'Tự nấu' : 'Homemade'}</span>
              </label>

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl glass-btn-primary text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                <span>{isVI ? 'Lưu vào kho' : 'Save to Library'}</span>
              </button>
            </form>
          ) : (
            <>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  placeholder={isVI ? 'Tìm trong kho cá nhân...' : 'Search personal library...'}
                  className="w-full glass-subcard rounded-xl pl-8 pr-8 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-400/40"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
                {(
                  [
                    { id: 'all', label: isVI ? 'Tất cả' : 'All' },
                    { id: 'favorite', label: isVI ? '⭐ Yêu thích' : '⭐ Favorites' },
                    { id: 'recipe', label: isVI ? '👨‍🍳 Công thức' : '👨‍🍳 Recipes' },
                    { id: 'custom', label: isVI ? '🍽️ Món lẻ' : '🍽️ Custom' },
                  ] as const
                ).map(chip => (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setFilter(chip.id)}
                    className={`px-2.5 py-1 rounded-xl text-[11px] whitespace-nowrap flex-shrink-0 transition ${
                      filter === chip.id
                        ? 'glass-btn-primary font-semibold'
                        : 'glass-btn text-slate-600 dark:text-slate-300 font-medium'
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>

              {filteredFoods.length === 0 ? (
                <div className="glass-subcard rounded-2xl p-6 text-center space-y-1.5">
                  <Utensils className="w-7 h-7 text-slate-300 dark:text-slate-600 mx-auto" />
                  <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    {isVI ? 'Chưa có món cá nhân nào khớp bộ lọc.' : 'No personal foods matching filter.'}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {isVI
                      ? 'Nhấn "Tạo mới" hoặc lưu món khi nhập bữa ăn / công thức tự nấu.'
                      : 'Tap "New" or save a dish while composing a meal.'}
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {filteredFoods.map(food => {
                    const perServing = computeMacrosForGrams(food, food.servingGrams || 100);
                    const isFav = favoriteIds.includes(food.id);
                    const isDeleting = confirmDeleteId === food.id;

                    return (
                      <div key={food.id} className="glass-subcard rounded-2xl p-3 space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                                {food.name}
                              </span>
                              {food.isRecipe && (
                                <span className="inline-flex items-center gap-0.5 text-[9px] font-semibold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-[#34D399] border border-emerald-500/25">
                                  <ChefHat className="w-2.5 h-2.5" />
                                  {isVI ? 'Công thức' : 'Recipe'}
                                </span>
                              )}
                            </div>
                            <p className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                              {food.servingLabel} · {perServing.calories} kcal · P {perServing.protein}g · C{' '}
                              {perServing.carbs}g · F {perServing.fats}g · {isVI ? 'Xơ' : 'Fib'} {perServing.fiber}g
                            </p>
                          </div>

                          <div className="flex items-center gap-1 flex-shrink-0">
                            <button
                              type="button"
                              onClick={() => handleToggleFavorite(food.id)}
                              className={`p-1.5 rounded-lg glass-btn transition ${
                                isFav
                                  ? 'text-amber-500 dark:text-[#FACC15]'
                                  : 'text-slate-400 hover:text-amber-500'
                              }`}
                              title={isVI ? 'Gắn sao yêu thích' : 'Toggle favorite'}
                            >
                              <Star className="w-3.5 h-3.5" fill={isFav ? 'currentColor' : 'none'} />
                            </button>

                            <button
                              type="button"
                              onClick={() => openEditForm(food)}
                              className="p-1.5 rounded-lg glass-btn text-slate-500 dark:text-slate-300 hover:text-amber-500"
                              title={isVI ? 'Sửa món' : 'Edit food'}
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>

                            {isDeleting ? (
                              <button
                                type="button"
                                onClick={() => handleDelete(food.id)}
                                className="px-2 py-1 rounded-lg bg-rose-500/20 text-rose-600 dark:text-[#FB7185] text-[10px] font-semibold border border-rose-500/35"
                              >
                                {isVI ? 'Xóa' : 'Del'}
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(food.id)}
                                className="p-1.5 rounded-lg glass-btn text-slate-400 hover:text-rose-500"
                                title={isVI ? 'Xóa khỏi kho' : 'Delete'}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );

  if (typeof document === 'undefined') return modalContent;
  return createPortal(modalContent, document.body);
};
