import React, { useState } from 'react';
import { BookmarkPlus, Check } from 'lucide-react';
import { MealEntry } from '../../types/health';
import {
  extractGramsFromMeal,
  isMealNameInLibrary,
  saveMealAsCustomFood,
} from '../../data/foodDatabase';

interface SaveToLibraryButtonProps {
  meal: MealEntry;
  onSaved?: () => void;
}

export const SaveToLibraryButton: React.FC<SaveToLibraryButtonProps> = ({ meal, onSaved }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [saved, setSaved] = useState(() => isMealNameInLibrary(meal.name));
  const [dishName, setDishName] = useState(meal.name);
  const [servingGrams, setServingGrams] = useState(() => String(extractGramsFromMeal(meal)));
  const [servingLabel, setServingLabel] = useState(
    () => `1 phần (${extractGramsFromMeal(meal)}g)`
  );

  const handleConfirmSave = () => {
    const cleanName = dishName.trim() || meal.name;
    const grams = Math.max(1, Number(servingGrams) || 100);
    saveMealAsCustomFood(meal, cleanName, grams, servingLabel.trim() || `1 phần (${grams}g)`);
    setSaved(true);
    setIsEditing(false);
    onSaved?.();
  };

  if (saved && !isEditing) {
    return (
      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
        <Check className="w-3 h-3" />
        <span>Đã lưu kho</span>
      </span>
    );
  }

  return (
    <div className="space-y-1.5">
      {!isEditing ? (
        <button
          type="button"
          onClick={() => setIsEditing(true)}
          className="inline-flex items-center gap-1 text-[10px] font-bold text-teal-700 bg-teal-50 hover:bg-teal-100 px-2 py-0.5 rounded-md border border-teal-200 transition"
          title="Lưu món này vào kho món ăn có sẵn để lần sau tìm nhanh"
        >
          <BookmarkPlus className="w-3 h-3" />
          <span>Lưu vào kho</span>
        </button>
      ) : (
        <div className="bg-white border border-emerald-200 rounded-xl p-2 space-y-1.5 mt-1">
          <p className="text-[10px] font-extrabold text-emerald-800">Lưu vào kho món ăn:</p>
          <input
            type="text"
            value={dishName}
            onChange={e => setDishName(e.target.value)}
            placeholder="Tên món ăn"
            className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-800"
          />
          <div className="grid grid-cols-2 gap-1.5">
            <input
              type="text"
              value={servingLabel}
              onChange={e => setServingLabel(e.target.value)}
              placeholder="Tên suất (VD: 1 tô)"
              className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-[10px] text-slate-700"
            />
            <div className="relative">
              <input
                type="number"
                min="1"
                value={servingGrams}
                onChange={e => {
                  setServingGrams(e.target.value);
                  setServingLabel(`1 phần (${e.target.value || 100}g)`);
                }}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 pr-5 text-[10px] font-bold text-slate-700 text-right"
              />
              <span className="absolute right-1.5 top-1 text-[10px] text-slate-400">g</span>
            </div>
          </div>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="flex-1 py-1 rounded-lg bg-slate-100 text-slate-600 text-[10px] font-bold"
            >
              Hủy
            </button>
            <button
              type="button"
              onClick={handleConfirmSave}
              className="flex-1 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-extrabold"
            >
              Lưu món mới
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
