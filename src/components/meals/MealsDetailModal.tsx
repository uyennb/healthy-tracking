import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChefHat, Edit2, Trash2, Utensils, X, Copy, ArrowRightLeft } from 'lucide-react';
import { DailyLog, Language, MealEntry, MealIngredient } from '../../types/health';
import { SaveToLibraryButton } from '../forms/SaveToLibraryButton';
import { useSwipeDownToDismiss, MODAL_PORTAL_ISOLATION_PROPS } from '../../hooks/useSwipeDownToDismiss';
import { moveOrCopyMealToDate } from '../../utils/storageUtils';
import {
  applyMealDeleteFromLog,
  applyMealEditToLog,
  normalizeDecimalDraft,
  parseDecimalNumber,
  roundMacro,
  scaleIngredientsAndTotals,
} from '../../utils/mealLogUtils';

interface MealsDetailModalProps {
  log: DailyLog;
  dateTitle: string;
  language: Language;
  onUpdateLog?: (updatedLog: DailyLog) => void;
  onClose: () => void;
}

interface MealEditDraft {
  name: string;
  amountLabel: string;
  isHomeCooked: boolean;
  calories: string;
  protein: string;
  carbs: string;
  fats: string;
  fiber: string;
  ingredients: MealIngredient[];
}

export const MealsDetailModal: React.FC<MealsDetailModalProps> = ({
  log,
  dateTitle,
  language,
  onUpdateLog,
  onClose,
}) => {
  const isVI = language === 'vi';
  const meals = log.meals || [];

  const [editingMealId, setEditingMealId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [transferMealId, setTransferMealId] = useState<string | null>(null);
  const [transferDate, setTransferDate] = useState<string>(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
  const [transferMode, setTransferMode] = useState<'copy' | 'move'>('copy');
  const [transferFeedback, setTransferFeedback] = useState<string>('');
  const { scrollContainerRef, sheetStyle, touchHandlers } = useSwipeDownToDismiss({
    onClose,
  });
  const [draft, setDraft] = useState<MealEditDraft | null>(null);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  const startEditMeal = (meal: MealEntry) => {
    setConfirmDeleteId(null);
    setEditingMealId(meal.id);
    setDraft({
      name: meal.name,
      amountLabel: meal.amountLabel || '',
      isHomeCooked: meal.isHomeCooked === true,
      calories: String(meal.calories ?? 0),
      protein: String(meal.protein ?? 0),
      carbs: String(meal.carbs ?? 0),
      fats: String(meal.fats ?? 0),
      fiber: String(meal.fiber ?? 0),
      ingredients: meal.ingredients ? meal.ingredients.map(i => ({ ...i })) : [],
    });
  };

  const cancelEdit = () => {
    setEditingMealId(null);
    setDraft(null);
  };

  const handleIngredientGramsChange = (index: number, raw: string) => {
    if (!draft) return;
    const clean = normalizeDecimalDraft(raw, false);
    const grams = clean === '' ? 0 : parseDecimalNumber(clean);
    const scaled = scaleIngredientsAndTotals(draft.ingredients, index, grams);
    setDraft({
      ...draft,
      ingredients: scaled.ingredients,
      calories: String(scaled.calories),
      protein: String(scaled.protein),
      carbs: String(scaled.carbs),
      fats: String(scaled.fats),
      fiber: String(scaled.fiber),
      amountLabel:
        scaled.ingredients.length > 0
          ? `~${scaled.totalGrams}g (${scaled.ingredients.length} ${isVI ? 'thành phần' : 'ingredients'})`
          : draft.amountLabel,
    });
  };

  const handleSaveMeal = (originalMeal: MealEntry) => {
    if (!draft || !onUpdateLog) return;
    const updatedMeal: MealEntry = {
      ...originalMeal,
      name: draft.name.trim() || originalMeal.name,
      amountLabel: draft.amountLabel.trim() || undefined,
      isHomeCooked: draft.isHomeCooked,
      calories: Math.round(parseDecimalNumber(draft.calories)),
      protein: roundMacro(parseDecimalNumber(draft.protein)),
      carbs: roundMacro(parseDecimalNumber(draft.carbs)),
      fats: roundMacro(parseDecimalNumber(draft.fats)),
      fiber: roundMacro(parseDecimalNumber(draft.fiber)),
      ingredients: draft.ingredients.length > 0 ? draft.ingredients : originalMeal.ingredients,
    };
    const nextLog = applyMealEditToLog(log, updatedMeal);
    onUpdateLog(nextLog);
    cancelEdit();
  };

  const handleDeleteMeal = (mealId: string) => {
    if (!onUpdateLog) return;
    const nextLog = applyMealDeleteFromLog(log, mealId);
    onUpdateLog(nextLog);
    setConfirmDeleteId(null);
    if ((nextLog.meals || []).length === 0) {
      onClose();
    }
  };

  const handleConfirmTransfer = (mealId: string) => {
    if (!transferDate) return;
    if (transferMode === 'move' && transferDate === log.date) {
      setTransferMealId(null);
      return;
    }
    moveOrCopyMealToDate(log.date, mealId, transferDate, transferMode);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('nutrifit:logs-updated'));
    }
    setTransferMealId(null);
    setTransferFeedback(
      isVI
        ? `${transferMode === 'copy' ? 'Đã chép' : 'Đã chuyển'} sang ${transferDate}`
        : `${transferMode === 'copy' ? 'Copied' : 'Moved'} to ${transferDate}`
    );
    setTimeout(() => setTransferFeedback(''), 2500);
    if (transferMode === 'move' && meals.length <= 1) {
      onClose();
    }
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
        className="glass-card rounded-t-3xl sm:rounded-3xl max-w-md w-full p-4 max-h-[calc(100dvh-max(1rem,env(safe-area-inset-top,0px)))] sm:max-h-[88vh] overflow-y-auto overflow-x-hidden touch-pan-y space-y-3 animate-sheetUp"
      >
        <div
          className="w-10 h-1 rounded-full bg-slate-300 dark:bg-white/25 mx-auto sm:hidden cursor-grab"
          title={isVI ? 'Vuốt xuống để đóng' : 'Swipe down to close'}
        />
        <div className="flex items-center justify-between pb-2 border-b border-slate-200/70 dark:border-white/[0.08]">
          <div>
            <h4 className="font-semibold text-slate-900 dark:text-white text-sm flex items-center gap-1.5">
              <Utensils className="w-4 h-4 text-amber-600 dark:text-[#FACC15]" strokeWidth={1.75} />
              <span>{isVI ? `Bữa ăn ${dateTitle}` : `Meals (${dateTitle})`}</span>
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              {isVI ? 'Tổng:' : 'Total:'} {log.caloIn} kcal · P {log.protein}g · C {log.carbs}g · F {log.fats}g ·{' '}
              {isVI ? 'Xơ' : 'Fiber'} {log.fiber}g
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full glass-btn text-slate-500 dark:text-slate-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2.5">
          {transferFeedback && (
            <div className="px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-[#34D399] text-xs font-semibold">
              ✅ {transferFeedback}
            </div>
          )}
          {meals.map(meal => {
            const isEditing = editingMealId === meal.id && draft !== null;
            const isConfirmingDelete = confirmDeleteId === meal.id;

            if (isEditing && draft) {
              return (
                <div
                  key={meal.id}
                  className="glass-subcard rounded-2xl p-3 space-y-2.5 border border-amber-500/45"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-600 dark:text-[#FACC15]">
                      {isVI ? 'Chỉnh sửa bữa ăn' : 'Edit Meal'}
                    </span>
                    <button
                      type="button"
                      onClick={cancelEdit}
                      className="text-[11px] text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white"
                    >
                      {isVI ? 'Hủy' : 'Cancel'}
                    </button>
                  </div>

                  <div className="space-y-2">
                    <input
                      type="text"
                      value={draft.name}
                      onChange={e => setDraft({ ...draft, name: e.target.value })}
                      placeholder={isVI ? 'Tên món ăn' : 'Meal name'}
                      className="w-full glass-card rounded-xl px-2.5 py-1.5 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-400/40"
                    />
                    <input
                      type="text"
                      value={draft.amountLabel}
                      onChange={e => setDraft({ ...draft, amountLabel: e.target.value })}
                      placeholder={isVI ? 'Khẩu phần (VD: 1 tô, 200g)' : 'Portion (e.g. 1 bowl, 200g)'}
                      className="w-full glass-card rounded-xl px-2.5 py-1.5 text-[11px] text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-400/40"
                    />
                    <label className="flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 cursor-pointer select-none pt-0.5">
                      <input
                        type="checkbox"
                        checked={draft.isHomeCooked}
                        onChange={e => setDraft({ ...draft, isHomeCooked: e.target.checked })}
                        className="rounded border-emerald-400 text-emerald-500 focus:ring-emerald-400"
                      />
                      <ChefHat className="w-3.5 h-3.5 text-emerald-600 dark:text-[#34D399]" />
                      <span>{isVI ? 'Tự nấu' : 'Homemade'}</span>
                    </label>
                  </div>

                  {draft.ingredients.length > 0 && (
                    <div className="space-y-1 pt-1 border-t border-slate-200/60 dark:border-white/[0.08]">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        {isVI ? 'Thành phần (đổi gam sẽ tự tính lại)' : 'Ingredients (adjust grams to rescale)'}
                      </p>
                      {draft.ingredients.map((ing, idx) => (
                        <div
                          key={`${ing.name}-${idx}`}
                          className="flex items-center justify-between gap-2 text-[11px]"
                        >
                          <span className="truncate text-slate-700 dark:text-slate-200 flex-1">
                            • {ing.name}
                          </span>
                          <div className="flex items-center gap-1 flex-shrink-0">
                            <input
                              type="text"
                              inputMode="numeric"
                              value={ing.grams}
                              onFocus={e => e.target.select()}
                              onChange={e => handleIngredientGramsChange(idx, e.target.value)}
                              className="w-14 glass-card rounded-lg px-1.5 py-1 text-right text-[11px] font-semibold text-slate-900 dark:text-white tabular-nums"
                            />
                            <span className="text-[10px] text-slate-400">g</span>
                            <span className="text-[10px] text-slate-500 dark:text-slate-400 w-14 text-right tabular-nums">
                              {ing.calories} kcal
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="grid grid-cols-5 gap-1.5 pt-1">
                    <div>
                      <label className="block text-[9px] font-medium text-amber-600 dark:text-[#FACC15] mb-0.5">
                        Kcal
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={draft.calories}
                        onFocus={e => e.target.select()}
                        onChange={e =>
                          setDraft({ ...draft, calories: normalizeDecimalDraft(e.target.value, false) })
                        }
                        className="w-full glass-card rounded-lg px-1.5 py-1.5 text-xs font-semibold text-slate-900 dark:text-white text-center tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] font-medium text-sky-600 dark:text-[#38BDF8] mb-0.5">
                        P (g)
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={draft.protein}
                        onFocus={e => e.target.select()}
                        onChange={e =>
                          setDraft({ ...draft, protein: normalizeDecimalDraft(e.target.value, true) })
                        }
                        className="w-full glass-card rounded-lg px-1.5 py-1.5 text-xs font-semibold text-slate-900 dark:text-white text-center tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] font-medium text-amber-600 dark:text-[#FACC15] mb-0.5">
                        C (g)
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={draft.carbs}
                        onFocus={e => e.target.select()}
                        onChange={e =>
                          setDraft({ ...draft, carbs: normalizeDecimalDraft(e.target.value, true) })
                        }
                        className="w-full glass-card rounded-lg px-1.5 py-1.5 text-xs font-semibold text-slate-900 dark:text-white text-center tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] font-medium text-orange-600 dark:text-[#FB923C] mb-0.5">
                        F (g)
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={draft.fats}
                        onFocus={e => e.target.select()}
                        onChange={e =>
                          setDraft({ ...draft, fats: normalizeDecimalDraft(e.target.value, true) })
                        }
                        className="w-full glass-card rounded-lg px-1.5 py-1.5 text-xs font-semibold text-slate-900 dark:text-white text-center tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] font-medium text-emerald-600 dark:text-[#34D399] mb-0.5">
                        {isVI ? 'Xơ (g)' : 'Fib (g)'}
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={draft.fiber}
                        onFocus={e => e.target.select()}
                        onChange={e =>
                          setDraft({ ...draft, fiber: normalizeDecimalDraft(e.target.value, true) })
                        }
                        className="w-full glass-card rounded-lg px-1.5 py-1.5 text-xs font-semibold text-slate-900 dark:text-white text-center tabular-nums"
                      />
                    </div>
                  </div>

                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={cancelEdit}
                      className="flex-1 py-2 rounded-xl glass-btn text-xs font-medium text-slate-600 dark:text-slate-300"
                    >
                      {isVI ? 'Hủy' : 'Cancel'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveMeal(meal)}
                      className="flex-1 py-2 rounded-xl glass-btn-primary text-xs font-semibold flex items-center justify-center gap-1"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{isVI ? 'Lưu thay đổi' : 'Save'}</span>
                    </button>
                  </div>
                </div>
              );
            }

            return (
              <div key={meal.id} className="glass-subcard rounded-2xl p-3 space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                    <span className="font-semibold text-xs text-slate-900 dark:text-white leading-snug">
                      {meal.name}
                    </span>
                    {meal.isHomeCooked && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-emerald-500/12 border border-emerald-500/25 text-[9px] font-semibold text-emerald-700 dark:text-[#34D399]">
                        <ChefHat className="w-2.5 h-2.5" />
                        <span>{isVI ? 'Tự nấu' : 'Homemade'}</span>
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-semibold text-amber-600 dark:text-[#FACC15] tabular-nums whitespace-nowrap">
                    {meal.calories} kcal
                  </span>
                </div>

                {meal.amountLabel && (
                  <p className="text-[10px] text-slate-400 dark:text-slate-500">{meal.amountLabel}</p>
                )}

                <p className="text-[11px] text-slate-600 dark:text-slate-300 font-normal tabular-nums">
                  P {meal.protein}g · C {meal.carbs}g · F {meal.fats}g · {isVI ? 'Xơ' : 'Fiber'}{' '}
                  {meal.fiber}g
                </p>

                {meal.ingredients && meal.ingredients.length > 0 && (
                  <div className="pt-1 mt-1 border-t border-slate-200/60 dark:border-white/[0.06] space-y-0.5">
                    {meal.ingredients.map((ing, idx) => (
                      <p
                        key={`${ing.name}-${idx}`}
                        className="text-[10px] text-slate-500 dark:text-slate-400 flex justify-between"
                      >
                        <span>
                          • {ing.name} ({ing.grams}g)
                        </span>
                        <span className="tabular-nums">{ing.calories} kcal</span>
                      </p>
                    ))}
                  </div>
                )}

                <div className="pt-1.5 border-t border-slate-200/60 dark:border-white/[0.06] flex items-center justify-between gap-2 flex-wrap">
                  <SaveToLibraryButton meal={meal} language={language} />

                  <div className="flex items-center gap-1.5 ml-auto flex-wrap">
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmDeleteId(null);
                        setTransferMealId(prev => (prev === meal.id ? null : meal.id));
                      }}
                      className="inline-flex items-center gap-1 text-[10px] font-semibold text-sky-600 dark:text-[#38BDF8] glass-btn px-2 py-1 rounded-lg active:scale-95"
                      title={isVI ? 'Sao chép / Chuyển sang ngày khác' : 'Copy or move to another date'}
                    >
                      <ArrowRightLeft className="w-3 h-3" />
                      <span>{isVI ? 'Chép/Chuyển' : 'Copy/Move'}</span>
                    </button>

                  {onUpdateLog && (
                    <>
                      {isConfirmingDelete ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleDeleteMeal(meal.id)}
                            className="text-[10px] font-semibold px-2 py-1 rounded-lg bg-rose-500/20 text-rose-600 dark:text-[#FB7185] border border-rose-500/35"
                          >
                            {isVI ? 'Xác nhận xóa' : 'Confirm'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="text-[10px] px-2 py-1 rounded-lg glass-btn text-slate-500 dark:text-slate-300"
                          >
                            {isVI ? 'Hủy' : 'Cancel'}
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => startEditMeal(meal)}
                            className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-600 dark:text-[#FACC15] glass-btn px-2 py-1 rounded-lg active:scale-95"
                            title={isVI ? 'Sửa bữa ăn' : 'Edit meal'}
                          >
                            <Edit2 className="w-3 h-3" />
                            <span>{isVI ? 'Sửa' : 'Edit'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(meal.id)}
                            className="p-1 rounded-lg glass-btn text-slate-400 hover:text-rose-500 dark:hover:text-[#FB7185] active:scale-95"
                            title={isVI ? 'Xóa bữa ăn' : 'Delete meal'}
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </>
                      )}
                    </>
                  )}
                  </div>
                </div>

                {transferMealId === meal.id && (
                  <div className="pt-2 border-t border-slate-200/60 dark:border-white/[0.06] flex items-center gap-1.5 flex-wrap">
                    <div className="flex rounded-lg glass-card p-0.5 text-[10px]">
                      <button
                        type="button"
                        onClick={() => setTransferMode('copy')}
                        className={`px-2 py-1 rounded-md font-semibold flex items-center gap-1 ${
                          transferMode === 'copy'
                            ? 'glass-btn-primary'
                            : 'text-slate-500 dark:text-slate-300'
                        }`}
                      >
                        <Copy className="w-2.5 h-2.5" />
                        <span>{isVI ? 'Chép' : 'Copy'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setTransferMode('move')}
                        className={`px-2 py-1 rounded-md font-semibold flex items-center gap-1 ${
                          transferMode === 'move'
                            ? 'glass-btn-primary'
                            : 'text-slate-500 dark:text-slate-300'
                        }`}
                      >
                        <ArrowRightLeft className="w-2.5 h-2.5" />
                        <span>{isVI ? 'Chuyển' : 'Move'}</span>
                      </button>
                    </div>

                    <input
                      type="date"
                      value={transferDate}
                      onChange={e => setTransferDate(e.target.value)}
                      className="flex-1 min-w-[125px] glass-card rounded-lg px-2 py-1 text-[11px] font-medium text-slate-900 dark:text-white"
                    />

                    <button
                      type="button"
                      onClick={() => handleConfirmTransfer(meal.id)}
                      className="px-2.5 py-1 rounded-lg glass-btn-primary text-[11px] font-semibold"
                    >
                      {isVI ? 'Áp dụng' : 'Apply'}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );

  if (typeof document === 'undefined') return modalContent;
  return createPortal(modalContent, document.body);
};
