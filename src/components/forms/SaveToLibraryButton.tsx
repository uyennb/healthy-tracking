import React, { useState } from 'react';
import { BookmarkPlus, Check } from 'lucide-react';
import { Language, MealEntry } from '../../types/health';
import {
  extractGramsFromMeal,
  isMealNameInLibrary,
  saveMealAsCustomFood,
} from '../../data/foodDatabase';

interface SaveToLibraryButtonProps {
  meal: MealEntry;
  language?: Language;
  onSaved?: () => void;
}

export const SaveToLibraryButton: React.FC<SaveToLibraryButtonProps> = ({
  meal,
  language = 'vi',
  onSaved,
}) => {
  const isVI = language === 'vi';
  const [isEditing, setIsEditing] = useState(false);
  const [saved, setSaved] = useState(() => isMealNameInLibrary(meal.name));
  const [dishName, setDishName] = useState(meal.name);
  const [servingGrams, setServingGrams] = useState(() => String(extractGramsFromMeal(meal)));
  const [servingLabel, setServingLabel] = useState(
    () => `${isVI ? '1 phần' : '1 serving'} (${extractGramsFromMeal(meal)}g)`
  );

  const handleConfirmSave = () => {
    const cleanName = dishName.trim() || meal.name;
    const grams = Math.max(1, Number(servingGrams) || 100);
    saveMealAsCustomFood(
      meal,
      cleanName,
      grams,
      servingLabel.trim() || `${isVI ? '1 phần' : '1 serving'} (${grams}g)`
    );
    setSaved(true);
    setIsEditing(false);
    onSaved?.();
  };

  if (saved && !isEditing) {
    return (
      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 dark:text-[#4ADE80] bg-emerald-500/12 px-2 py-0.5 rounded-md border border-emerald-500/25">
        <Check className="w-3 h-3" />
        <span>{isVI ? 'Đã lưu kho' : 'Saved'}</span>
      </span>
    );
  }

  return (
    <div className="space-y-1.5">
      {!isEditing ? (
        <button
          type="button"
          onClick={() => setIsEditing(true)}
          className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-600 dark:text-[#FACC15] glass-btn px-2 py-0.5 rounded-md"
          title={isVI ? 'Lưu món vào kho để lần sau chọn nhanh' : 'Save dish to library'}
        >
          <BookmarkPlus className="w-3 h-3" />
          <span>{isVI ? 'Lưu vào kho' : 'Save to library'}</span>
        </button>
      ) : (
        <div className="glass-subcard rounded-xl p-2 space-y-1.5 mt-1">
          <p className="text-[10px] font-semibold text-amber-600 dark:text-[#FACC15]">
            {isVI ? 'Lưu vào kho món ăn:' : 'Save to food library:'}
          </p>
          <input
            type="text"
            value={dishName}
            onChange={e => setDishName(e.target.value)}
            placeholder={isVI ? 'Tên món ăn' : 'Dish name'}
            className="w-full glass-subcard rounded-lg px-2 py-1 text-[11px] font-medium text-slate-900 dark:text-white"
          />
          <div className="grid grid-cols-2 gap-1.5">
            <input
              type="text"
              value={servingLabel}
              onChange={e => setServingLabel(e.target.value)}
              placeholder={isVI ? 'Tên suất (VD: 1 tô)' : 'Serving (e.g. 1 bowl)'}
              className="glass-subcard rounded-lg px-2 py-1 text-[10px] text-slate-700 dark:text-slate-200"
            />
            <div className="relative">
              <input
                type="number"
                min="1"
                value={servingGrams}
                onChange={e => {
                  setServingGrams(e.target.value);
                  setServingLabel(`${isVI ? '1 phần' : '1 serving'} (${e.target.value || 100}g)`);
                }}
                className="w-full glass-subcard rounded-lg px-2 py-1 pr-5 text-[10px] font-semibold text-slate-800 dark:text-white text-right"
              />
              <span className="absolute right-1.5 top-1 text-[10px] text-slate-400">g</span>
            </div>
          </div>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="flex-1 py-1 rounded-lg glass-btn text-slate-600 dark:text-slate-300 text-[10px] font-medium"
            >
              {isVI ? 'Hủy' : 'Cancel'}
            </button>
            <button
              type="button"
              onClick={handleConfirmSave}
              className="flex-1 py-1 rounded-lg glass-btn-primary text-[10px] font-semibold"
            >
              {isVI ? 'Lưu món' : 'Save'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
