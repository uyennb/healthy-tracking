import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  X,
  Save,
  Calendar,
  Dumbbell,
  Utensils,
  Zap,
  Camera,
  Search,
  ChefHat,
  ChevronDown,
  Trash2,
  Watch,
  RefreshCw,
  BookmarkPlus,
  Plus,
  Clock,
} from 'lucide-react';
import { DailyLog, Language, MealEntry, MealInputMethod } from '../../types/health';
import { format } from 'date-fns';
import { getTranslation } from '../../utils/i18n';
import { getStoredLogs } from '../../utils/storageUtils';
import { formatWorkoutDurationHMS, toTotalSeconds, breakSeconds } from '../../utils/dateUtils';
import { MealEntryPanel } from './MealEntryPanel';
import { SaveToLibraryButton } from './SaveToLibraryButton';
import { saveMealAsCustomFood } from '../../data/foodDatabase';
import { fetchWhoopDays } from '../../services/whoopService';
import { useSwipeDownToDismiss } from '../../hooks/useSwipeDownToDismiss';

export interface SingleMealSubmission {
  date: string;
  caloIn: number;
  protein: number;
  carbs: number;
  fats: number;
  fiber: number;
  note?: string;
  meal?: MealEntry;
}

interface DailyLogModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (log: Omit<DailyLog, 'id'> & { id?: string }) => void;
  onAddSingleMeal?: (entry: SingleMealSubmission) => void;
  initialLog?: DailyLog | null;
  logs?: DailyLog[];
  language?: Language;
  whoopConnected?: boolean;
  onOpenWhoopSync?: () => void;
}

interface FormDraft {
  date: string;
  caloIn: string;
  protein: string;
  carbs: string;
  fats: string;
  fiber: string;
  workoutCalo: string;
  caloOut: string;
  note: string;
  hours: string;
  minutes: string;
  seconds: string;
}

function normalizeNumericInput(raw: string, isDecimal = false): string {
  if (raw === '') return '';
  let val = raw.trim();

  if (isDecimal) {
    val = val.replace(/[^0-9.,]/g, '');

    const sepIndex = val.search(/[.,]/);
    if (sepIndex !== -1) {
      const firstSep = val[sepIndex];
      const integerPart = val.slice(0, sepIndex).replace(/[.,]/g, '');
      const decimalPart = val.slice(sepIndex + 1).replace(/[.,]/g, '');
      val = integerPart + firstSep + decimalPart;
    }

    if (val === '') return '';

    if (val.length > 1 && val.startsWith('0') && val[1] !== '.' && val[1] !== ',') {
      val = val.replace(/^0+/, '');
      if (val === '' || val.startsWith('.') || val.startsWith(',')) {
        val = '0' + val;
      }
    }
  } else {
    val = val.replace(/[^0-9]/g, '');
    if (val === '') return '';
    if (val.length > 1 && val.startsWith('0')) {
      val = val.replace(/^0+/, '');
      if (val === '') val = '0';
    }
  }

  return val;
}

function parseNumericValue(val: string): number {
  if (!val || val.trim() === '') return 0;
  const normalized = val.trim().replace(',', '.');
  const num = Number(normalized);
  return isNaN(num) ? 0 : num;
}

export const DailyLogModal: React.FC<DailyLogModalProps> = ({
  isOpen,
  onClose,
  onSave,
  onAddSingleMeal,
  initialLog,
  logs,
  language = 'vi',
  whoopConnected = false,
  onOpenWhoopSync,
}) => {
  const t = getTranslation(language);
  const isEditMode = Boolean(initialLog);

  const hoursInputRef = useRef<HTMLInputElement>(null);
  const minutesInputRef = useRef<HTMLInputElement>(null);
  const secondsInputRef = useRef<HTMLInputElement>(null);

  const emptySingleEntryDraft: FormDraft = {
    date: format(new Date(), 'yyyy-MM-dd'),
    caloIn: '0',
    protein: '0',
    carbs: '0',
    fats: '0',
    fiber: '0',
    workoutCalo: '0',
    caloOut: '0',
    note: '',
    hours: '00',
    minutes: '00',
    seconds: '00',
  };

  const [draft, setDraft] = useState<FormDraft>(emptySingleEntryDraft);
  const [meals, setMeals] = useState<MealEntry[]>([]);
  const [activeMealBuilder, setActiveMealBuilder] = useState<MealInputMethod | null>(null);
  const [showMealDetails, setShowMealDetails] = useState<boolean>(false);
  const [showAdvancedEnergyWorkout, setShowAdvancedEnergyWorkout] = useState<boolean>(false);
  const [isFetchingWhoop, setIsFetchingWhoop] = useState<boolean>(false);
  const [whoopMsg, setWhoopMsg] = useState<string>('');
  const { scrollContainerRef, sheetStyle, touchHandlers } = useSwipeDownToDismiss({
    onClose,
  });
  const [saveToLibrary, setSaveToLibrary] = useState<boolean>(false);
  const [saveServingGrams, setSaveServingGrams] = useState<string>('100');

  useEffect(() => {
    setActiveMealBuilder(null);
    setShowMealDetails(false);
    setShowAdvancedEnergyWorkout(false);
    setWhoopMsg('');
    setSaveToLibrary(false);
    setSaveServingGrams('100');

    if (initialLog) {
      const dur = initialLog.workoutDuration || 0;
      const b = breakSeconds(dur);
      setDraft({
        date: initialLog.date,
        caloIn: String(initialLog.caloIn ?? 0),
        protein: String(initialLog.protein ?? 0),
        carbs: String(initialLog.carbs ?? 0),
        fats: String(initialLog.fats ?? 0),
        fiber: String(initialLog.fiber ?? 0),
        workoutCalo: String(initialLog.workoutCalo ?? 0),
        caloOut: String(initialLog.caloOut ?? 0),
        note: initialLog.note || '',
        hours: String(b.hours).padStart(2, '0'),
        minutes: String(b.minutes).padStart(2, '0'),
        seconds: String(b.seconds).padStart(2, '0'),
      });
      setMeals(Array.isArray(initialLog.meals) ? initialLog.meals : []);
    } else {
      setDraft({
        ...emptySingleEntryDraft,
        date: format(new Date(), 'yyyy-MM-dd'),
      });
      setMeals([]);
    }
  }, [initialLog, isOpen]);

  const handleFieldChange = (
    field: 'caloIn' | 'caloOut' | 'protein' | 'carbs' | 'fats' | 'fiber' | 'workoutCalo',
    rawVal: string,
    isDecimal = false
  ) => {
    const clean = normalizeNumericInput(rawVal, isDecimal);
    setDraft(prev => ({ ...prev, [field]: clean }));
  };

  const recentMeals = useMemo(() => {
    if (!isOpen) return [];
    const sourceLogs = logs && logs.length > 0 ? logs : getStoredLogs();
    const sortedLogs = [...sourceLogs]
      .filter(l => !l.deletedAt && Array.isArray(l.meals) && l.meals.length > 0)
      .sort((a, b) => b.date.localeCompare(a.date));

    const seen = new Set<string>();
    const picked: MealEntry[] = [];
    for (const day of sortedLogs) {
      const dayMeals = [...(day.meals || [])].reverse();
      for (const m of dayMeals) {
        const key = m.name.trim().toLowerCase();
        if (!key || seen.has(key)) continue;
        seen.add(key);
        picked.push(m);
        if (picked.length >= 10) return picked;
      }
    }
    return picked;
  }, [logs, isOpen]);

  const handleAddMeal = (meal: MealEntry, keepBuilderOpen = false) => {
    const round1 = (n: number) => Math.round(Math.max(0, n) * 10) / 10;

    setDraft(prev => ({
      ...prev,
      caloIn: String(Math.round(parseNumericValue(prev.caloIn) + meal.calories)),
      protein: String(round1(parseNumericValue(prev.protein) + meal.protein)),
      carbs: String(round1(parseNumericValue(prev.carbs) + meal.carbs)),
      fats: String(round1(parseNumericValue(prev.fats) + meal.fats)),
      fiber: String(round1(parseNumericValue(prev.fiber) + meal.fiber)),
      note: prev.note ? `${prev.note}, ${meal.name}` : meal.name,
    }));

    setMeals(prev => [...prev, meal]);
    if (!keepBuilderOpen) {
      setActiveMealBuilder(null);
    }
  };

  const handleQuickAddRecentMeal = (template: MealEntry) => {
    handleAddMeal(
      {
        ...template,
        id: `meal-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt: new Date().toISOString(),
      },
      true
    );
  };

  const handleRemoveMeal = (mealId: string) => {
    const target = meals.find(m => m.id === mealId);
    if (!target) return;
    const round1 = (n: number) => Math.round(Math.max(0, n) * 10) / 10;

    setDraft(prev => ({
      ...prev,
      caloIn: String(Math.max(0, Math.round(parseNumericValue(prev.caloIn) - target.calories))),
      protein: String(round1(parseNumericValue(prev.protein) - target.protein)),
      carbs: String(round1(parseNumericValue(prev.carbs) - target.carbs)),
      fats: String(round1(parseNumericValue(prev.fats) - target.fats)),
      fiber: String(round1(parseNumericValue(prev.fiber) - target.fiber)),
    }));
    setMeals(prev => prev.filter(m => m.id !== mealId));
  };

  const handleFetchWhoopForDate = async () => {
    if (!whoopConnected) {
      if (onOpenWhoopSync) {
        onOpenWhoopSync();
      } else {
        setWhoopMsg('Chưa liên kết WHOOP. Hãy vào Hồ sơ → WHOOP Integration để kết nối.');
      }
      return;
    }

    setIsFetchingWhoop(true);
    setWhoopMsg('');
    const res = await fetchWhoopDays(30);
    setIsFetchingWhoop(false);

    if (!res.success || !res.days) {
      setWhoopMsg(res.error || 'Không thể lấy dữ liệu WHOOP.');
      return;
    }

    const match = res.days.find(d => d.date === draft.date);
    if (!match) {
      setWhoopMsg(`WHOOP chưa có dữ liệu cho ngày ${draft.date.split('-').reverse().join('/')}.`);
      return;
    }

    const b = breakSeconds(match.workoutDuration);
    setDraft(prev => ({
      ...prev,
      caloOut: match.caloOut > 0 ? String(match.caloOut) : prev.caloOut,
      workoutCalo: String(match.workoutCalo),
      hours: String(b.hours).padStart(2, '0'),
      minutes: String(b.minutes).padStart(2, '0'),
      seconds: String(b.seconds).padStart(2, '0'),
      note: prev.note || (match.sports.length > 0 ? `WHOOP: ${match.sports.join(', ')}` : prev.note),
    }));
    setWhoopMsg(`Đã điền từ WHOOP (${match.caloOut} TDEE, ${match.workoutCalo} kcal tập).`);
  };

  const handleHoursChange = (rawVal: string) => {
    const digits = rawVal.replace(/[^0-9]/g, '').slice(0, 2);
    let clean = digits;
    if (digits.length === 2) {
      const num = parseInt(digits, 10);
      if (num > 24) clean = '24';
    }
    setDraft(prev => ({ ...prev, hours: clean }));
    if (clean.length === 2 && minutesInputRef.current) {
      minutesInputRef.current.focus();
      minutesInputRef.current.select();
    }
  };

  const handleMinutesChange = (rawVal: string) => {
    const digits = rawVal.replace(/[^0-9]/g, '').slice(0, 2);
    let clean = digits;
    if (digits.length === 2) {
      const num = parseInt(digits, 10);
      if (num > 59) clean = '59';
    }
    setDraft(prev => ({ ...prev, minutes: clean }));
    if (clean.length === 2 && secondsInputRef.current) {
      secondsInputRef.current.focus();
      secondsInputRef.current.select();
    }
  };

  const handleSecondsChange = (rawVal: string) => {
    const digits = rawVal.replace(/[^0-9]/g, '').slice(0, 2);
    let clean = digits;
    if (digits.length === 2) {
      const num = parseInt(digits, 10);
      if (num > 59) clean = '59';
    }
    setDraft(prev => ({ ...prev, seconds: clean }));
  };

  const handleTimeKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    field: 'hours' | 'minutes' | 'seconds'
  ) => {
    if (e.key === 'Backspace') {
      if (field === 'minutes' && (!draft.minutes || draft.minutes === '')) {
        e.preventDefault();
        if (hoursInputRef.current) hoursInputRef.current.focus();
      } else if (field === 'seconds' && (!draft.seconds || draft.seconds === '')) {
        e.preventDefault();
        if (minutesInputRef.current) minutesInputRef.current.focus();
      }
    }
  };

  const handleTimePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').trim();
    const parts = pasted.split(/[:\-\s]+/);
    if (parts.length >= 2 && parts.every(p => /^\d+$/.test(p))) {
      e.preventDefault();
      if (parts.length >= 3) {
        const h = Math.min(24, parseInt(parts[0], 10) || 0);
        const m = Math.min(59, parseInt(parts[1], 10) || 0);
        const s = Math.min(59, parseInt(parts[2], 10) || 0);
        setDraft(prev => ({
          ...prev,
          hours: String(h).padStart(2, '0'),
          minutes: String(m).padStart(2, '0'),
          seconds: String(s).padStart(2, '0'),
        }));
        if (secondsInputRef.current) secondsInputRef.current.focus();
      } else if (parts.length === 2) {
        const m = Math.min(59, parseInt(parts[0], 10) || 0);
        const s = Math.min(59, parseInt(parts[1], 10) || 0);
        setDraft(prev => ({
          ...prev,
          hours: '00',
          minutes: String(m).padStart(2, '0'),
          seconds: String(s).padStart(2, '0'),
        }));
        if (secondsInputRef.current) secondsInputRef.current.focus();
      }
    }
  };

  if (!isOpen) return null;

  const currentDurationSec = toTotalSeconds(
    parseInt(draft.hours, 10) || 0,
    parseInt(draft.minutes, 10) || 0,
    parseInt(draft.seconds, 10) || 0
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const caloIn = parseNumericValue(draft.caloIn);
    const protein = parseNumericValue(draft.protein);
    const carbs = parseNumericValue(draft.carbs);
    const fats = parseNumericValue(draft.fats);
    const fiber = parseNumericValue(draft.fiber);
    const note = draft.note.trim();

    if (!isEditMode && onAddSingleMeal) {
      let singleMeal: MealEntry | undefined;
      if (meals.length === 1) {
        singleMeal = {
          ...meals[0],
          calories: Math.round(caloIn),
          protein,
          carbs,
          fats,
          fiber,
          name: note || meals[0].name,
        };
      } else if (meals.length > 1) {
        singleMeal = {
          id: `meal-${Date.now().toString(36)}`,
          name: note || meals.map(m => m.name).join(' + '),
          method: meals[0].method,
          amountLabel: `${meals.length} món`,
          calories: Math.round(caloIn),
          protein,
          carbs,
          fats,
          fiber,
          ingredients: meals.flatMap(m => m.ingredients || []),
          createdAt: new Date().toISOString(),
        };
      }

      if (saveToLibrary && caloIn > 0) {
        const grams = Math.max(1, parseNumericValue(saveServingGrams) || 100);
        const mealForSave = singleMeal || {
          name: note || 'Món ăn của tôi',
          calories: Math.round(caloIn),
          protein,
          carbs,
          fats,
          fiber,
          amountLabel: `${grams}g`,
        };
        saveMealAsCustomFood(
          mealForSave,
          note || mealForSave.name,
          grams,
          `1 suất (~${grams}g)`
        );
      }

      onAddSingleMeal({
        date: draft.date,
        caloIn,
        protein,
        carbs,
        fats,
        fiber,
        note,
        meal: singleMeal,
      });
      onClose();
      return;
    }

    const finalData = {
      date: draft.date,
      caloIn,
      protein,
      carbs,
      fats,
      fiber,
      workoutDuration: currentDurationSec,
      workoutCalo: parseNumericValue(draft.workoutCalo),
      caloOut: parseNumericValue(draft.caloOut),
      note,
      meals: meals.length > 0 ? meals : undefined,
    };

    onSave(initialLog?.id ? { ...finalData, id: initialLog.id } : finalData);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/65 backdrop-blur-md animate-fadeIn overflow-y-auto overflow-x-hidden touch-pan-y"
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={scrollContainerRef}
        style={sheetStyle}
        {...touchHandlers}
        className="glass-card rounded-t-3xl sm:rounded-3xl max-w-lg w-full p-4 sm:p-5 relative max-h-[92vh] overflow-y-auto overflow-x-hidden touch-pan-y overscroll-contain animate-sheetUp"
      >
        {/* Mobile iOS Drag Handle */}
        <div
          className="w-10 h-1 rounded-full bg-slate-300 dark:bg-white/25 mx-auto mb-3 sm:hidden cursor-grab"
          title={language === 'vi' ? 'Vuốt xuống để đóng' : 'Swipe down to close'}
        />

        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-200/70 dark:border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-600 dark:text-[#FACC15] border border-amber-500/30 flex items-center justify-center">
              <Utensils className="w-4 h-4" strokeWidth={1.75} />
            </div>
            <div>
              <h3 className="font-semibold text-slate-900 dark:text-white text-base leading-tight">
                {isEditMode
                  ? t.editLogTitle
                  : language === 'vi'
                  ? 'Nhập Dinh Dưỡng'
                  : 'Log Meal'}
              </h3>
              {!isEditMode && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 font-normal">
                  {language === 'vi'
                    ? 'Cộng dồn vào ngày · Cân bằng tính ở Trang chủ'
                    : 'Adds to daily total · Balance shown on Overview'}
                </p>
              )}
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-500 dark:text-slate-300 rounded-full glass-btn transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="mt-4 space-y-4 w-full max-w-full overflow-x-hidden">
          {/* Log Date */}
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-amber-600 dark:text-[#FACC15]" /> {t.dateLabel}
            </label>
            <input
              type="date"
              required
              value={draft.date}
              onChange={e => setDraft(prev => ({ ...prev, date: e.target.value }))}
              className="w-full glass-subcard rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-400/40"
            />
          </div>

          {/* Quick Food / Meal Nutrition Input Options */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-amber-600 dark:text-[#FACC15] uppercase tracking-wider flex items-center gap-1">
                <Utensils className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>{language === 'vi' ? 'Tính nhanh dinh dưỡng' : 'Quick Meal Lookup'}</span>
              </span>
              {meals.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowMealDetails(!showMealDetails)}
                  className="text-[11px] font-medium text-amber-600 dark:text-[#FACC15] glass-btn px-2.5 py-1 rounded-lg flex items-center gap-1"
                >
                  <span>{language === 'vi' ? `Chi tiết (${meals.length})` : `Details (${meals.length})`}</span>
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showMealDetails ? 'rotate-180' : ''}`} />
                </button>
              )}
            </div>

            {/* Recent Logged Meals Strip — always visible on top regardless of Photo AI / Search / Recipe */}
            {recentMeals.length > 0 && (
              <div className="space-y-1.5">
                <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1">
                  <Clock className="w-3 h-3 text-amber-600 dark:text-[#FACC15]" />
                  <span>{language === 'vi' ? 'Món đã nhập gần đây:' : 'Recently logged:'}</span>
                </span>
                <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                  {recentMeals.map(rm => (
                    <button
                      key={`recent-${rm.id}-${rm.name}`}
                      type="button"
                      onClick={() => handleQuickAddRecentMeal(rm)}
                      title={`${rm.name} • ${rm.calories} kcal (P ${rm.protein}g · C ${rm.carbs}g · F ${rm.fats}g)`}
                      className="flex-shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl glass-subcard hover:border-amber-500/45 active:scale-95 transition text-[11px] max-w-[200px]"
                    >
                      <Plus className="w-3 h-3 text-amber-600 dark:text-[#FACC15] flex-shrink-0" strokeWidth={2.2} />
                      <span className="font-medium text-slate-800 dark:text-slate-100 truncate">
                        {rm.name}
                      </span>
                      <span className="text-[10px] font-semibold text-amber-600 dark:text-[#FACC15] tabular-nums flex-shrink-0">
                        {rm.calories}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setActiveMealBuilder(prev => (prev === 'photo' ? null : 'photo'))}
                className={`py-2 px-2 rounded-xl text-[11px] flex items-center justify-center gap-1 transition ${
                  activeMealBuilder === 'photo'
                    ? 'glass-btn-primary font-semibold'
                    : 'glass-btn text-slate-700 dark:text-slate-200 font-medium'
                }`}
              >
                <Camera className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>{language === 'vi' ? 'Chụp ảnh' : 'Photo AI'}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveMealBuilder(prev => (prev === 'database' ? null : 'database'))}
                className={`py-2 px-2 rounded-xl text-[11px] flex items-center justify-center gap-1 transition ${
                  activeMealBuilder === 'database'
                    ? 'glass-btn-primary font-semibold'
                    : 'glass-btn text-slate-700 dark:text-slate-200 font-medium'
                }`}
              >
                <Search className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>{language === 'vi' ? 'Tìm món' : 'Search'}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveMealBuilder(prev => (prev === 'recipe' ? null : 'recipe'))}
                className={`py-2 px-2 rounded-xl text-[11px] flex items-center justify-center gap-1 transition ${
                  activeMealBuilder === 'recipe'
                    ? 'glass-btn-primary font-semibold'
                    : 'glass-btn text-slate-700 dark:text-slate-200 font-medium'
                }`}
              >
                <ChefHat className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>{language === 'vi' ? 'Tự nấu' : 'Recipe'}</span>
              </button>
            </div>

            {activeMealBuilder && (
              <MealEntryPanel
                key={activeMealBuilder}
                initialMethod={activeMealBuilder}
                language={language}
                hideModeTabs={true}
                onAddMeal={handleAddMeal}
                onClose={() => setActiveMealBuilder(null)}
              />
            )}

            {/* Collapsible Hidden Meal Breakdown */}
            {showMealDetails && meals.length > 0 && (
              <div className="glass-subcard rounded-2xl p-3 space-y-2 animate-fadeIn">
                <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  {isEditMode
                    ? language === 'vi'
                      ? 'Bữa ăn trong ngày:'
                      : 'Meals today:'
                    : language === 'vi'
                    ? 'Món đã chọn:'
                    : 'Added items:'}
                </p>
                <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                  {meals.map(m => (
                    <div
                      key={m.id}
                      className="glass-card rounded-xl px-2.5 py-2 flex items-start justify-between gap-2 text-[11px]"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="font-semibold text-slate-900 dark:text-white truncate">
                          {m.name} {m.amountLabel ? <span className="font-normal text-slate-400">({m.amountLabel})</span> : null}
                        </p>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {m.calories} kcal · P {m.protein}g · C {m.carbs}g · F {m.fats}g · {language === 'vi' ? 'Xơ' : 'Fiber'} {m.fiber}g
                        </p>
                        <SaveToLibraryButton meal={m} language={language} />
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveMeal(m.id)}
                        className="p-1 text-slate-400 hover:text-rose-500 flex-shrink-0"
                        title={language === 'vi' ? 'Xóa món' : 'Remove item'}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Section: Nutrition Only (Calo In + 4 Macros) */}
          <div className="glass-subcard p-3.5 rounded-2xl space-y-3">
            <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-amber-600 dark:text-[#FACC15]" strokeWidth={1.75} />
              <span>
                {isEditMode
                  ? t.macroSection
                  : language === 'vi'
                  ? 'Dinh dưỡng bữa này'
                  : 'Meal Nutrition'}
              </span>
            </h3>

            <div>
              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                {t.caloInLabel}
              </label>
              <div className="relative">
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={draft.caloIn}
                  onFocus={e => e.target.select()}
                  onChange={e => handleFieldChange('caloIn', e.target.value, false)}
                  placeholder="0"
                  className="w-full glass-card rounded-xl px-3 py-2 text-sm font-semibold text-amber-600 dark:text-[#FACC15] tabular-nums focus:outline-none focus:ring-2 focus:ring-amber-400/40"
                />
                <span className="absolute right-3 top-2.5 text-xs font-normal text-slate-400">kcal</span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div>
                <label className="block text-[11px] font-medium text-sky-600 dark:text-[#38BDF8] mb-1">
                  {t.proteinLabel}
                </label>
                <div className="relative">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={draft.protein}
                    onFocus={e => e.target.select()}
                    onChange={e => handleFieldChange('protein', e.target.value, true)}
                    placeholder="0"
                    className="w-full glass-card rounded-xl px-3 py-2 text-sm font-semibold text-sky-600 dark:text-[#38BDF8] tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-400/40"
                  />
                  <span className="absolute right-3 top-2.5 text-xs font-normal text-slate-400">g</span>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-amber-600 dark:text-[#FACC15] mb-1">
                  {t.carbsLabel}
                </label>
                <div className="relative">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={draft.carbs}
                    onFocus={e => e.target.select()}
                    onChange={e => handleFieldChange('carbs', e.target.value, true)}
                    placeholder="0"
                    className="w-full glass-card rounded-xl px-3 py-2 text-sm font-semibold text-amber-600 dark:text-[#FACC15] tabular-nums focus:outline-none focus:ring-2 focus:ring-amber-500/35"
                  />
                  <span className="absolute right-3 top-2.5 text-xs font-normal text-slate-400">g</span>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-rose-600 dark:text-[#FB7185] mb-1">
                  {t.fatsLabel}
                </label>
                <div className="relative">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={draft.fats}
                    onFocus={e => e.target.select()}
                    onChange={e => handleFieldChange('fats', e.target.value, true)}
                    placeholder="0"
                    className="w-full glass-card rounded-xl px-3 py-2 text-sm font-semibold text-rose-600 dark:text-[#FB7185] tabular-nums focus:outline-none focus:ring-2 focus:ring-rose-500/35"
                  />
                  <span className="absolute right-3 top-2.5 text-xs font-normal text-slate-400">g</span>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-emerald-600 dark:text-[#4ADE80] mb-1">
                  {t.fiberLabel}
                </label>
                <div className="relative">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={draft.fiber}
                    onFocus={e => e.target.select()}
                    onChange={e => handleFieldChange('fiber', e.target.value, true)}
                    placeholder="0"
                    className="w-full glass-card rounded-xl px-3 py-2 text-sm font-semibold text-emerald-600 dark:text-[#4ADE80] tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500/35"
                  />
                  <span className="absolute right-3 top-2.5 text-xs font-normal text-slate-400">g</span>
                </div>
              </div>
            </div>
          </div>

          {/* Note */}
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              {isEditMode
                ? t.noteLabel
                : language === 'vi'
                ? 'Tên bữa / Ghi chú (tùy chọn)'
                : 'Meal name / Note (optional)'}
            </label>
            <input
              type="text"
              value={draft.note}
              onChange={e => setDraft(prev => ({ ...prev, note: e.target.value }))}
              placeholder={
                isEditMode
                  ? language === 'vi'
                    ? 'Ghi chú...'
                    : 'Daily note...'
                  : language === 'vi'
                  ? 'VD: Cà phê Latte, Phở bò...'
                  : 'e.g. Cafe Latte, Chicken Bowl...'
              }
              className="w-full glass-subcard rounded-xl px-3.5 py-2 text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-400/40"
            />
          </div>

          {!isEditMode && (
            <div className="bg-amber-500/10 border border-amber-500/25 rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-xs font-medium text-amber-700 dark:text-[#FACC15] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={saveToLibrary}
                  onChange={e => setSaveToLibrary(e.target.checked)}
                  className="rounded border-amber-400 text-amber-500 focus:ring-amber-400"
                />
                <BookmarkPlus className="w-3.5 h-3.5" />
                <span>{language === 'vi' ? 'Lưu vào kho món ăn' : 'Save to food library'}</span>
              </label>
              {saveToLibrary && (
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-normal text-amber-700 dark:text-amber-300">
                    {language === 'vi' ? '1 suất ≈' : '1 serving ≈'}
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={saveServingGrams}
                    onFocus={e => e.target.select()}
                    onChange={e => setSaveServingGrams(e.target.value.replace(/[^\d]/g, '').slice(0, 4))}
                    placeholder="100"
                    className="w-14 glass-card rounded-lg px-2 py-1 text-xs font-semibold text-slate-900 dark:text-white text-center"
                  />
                  <span className="text-[11px] font-normal text-amber-700 dark:text-amber-300">g</span>
                </div>
              )}
            </div>
          )}

          {/* Optional Edit-Only Collapsible Section for TDEE & Workout (hidden during "+" new entry) */}
          {isEditMode && (
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setShowAdvancedEnergyWorkout(!showAdvancedEnergyWorkout)}
                className="w-full py-2 px-3 rounded-xl glass-btn text-slate-700 dark:text-slate-200 text-[11px] font-medium flex items-center justify-between"
              >
                <span className="flex items-center gap-1.5">
                  <Dumbbell className="w-3.5 h-3.5 text-violet-500 dark:text-[#A78BFA]" />
                  <span>
                    {language === 'vi' ? 'TDEE & Tập luyện (WHOOP / Sửa tay)' : 'TDEE & Workout (WHOOP / Manual)'}
                  </span>
                </span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform ${showAdvancedEnergyWorkout ? 'rotate-180' : ''}`}
                />
              </button>

              {showAdvancedEnergyWorkout && (
                <div className="mt-3 space-y-3 animate-fadeIn">
                  <div className="bg-rose-50/50 p-3.5 rounded-2xl border border-rose-100 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-bold text-rose-900">
                        {t.caloOutLabel}
                      </label>
                      <button
                        type="button"
                        disabled={isFetchingWhoop}
                        onClick={handleFetchWhoopForDate}
                        className="text-[10px] font-extrabold px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-emerald-400 flex items-center gap-1 shadow-xs disabled:opacity-50"
                      >
                        {isFetchingWhoop ? (
                          <RefreshCw className="w-3 h-3 animate-spin" />
                        ) : (
                          <Watch className="w-3 h-3" />
                        )}
                        <span>{whoopConnected ? 'Lấy từ WHOOP' : 'Kết nối WHOOP'}</span>
                      </button>
                    </div>
                    {whoopMsg && (
                      <p className="text-[11px] font-semibold text-slate-600 bg-white px-2.5 py-1.5 rounded-lg border border-rose-100">
                        {whoopMsg}
                      </p>
                    )}
                    <div className="relative">
                      <input
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        value={draft.caloOut}
                        onFocus={e => e.target.select()}
                        onChange={e => handleFieldChange('caloOut', e.target.value, false)}
                        placeholder="0"
                        className="w-full bg-white border border-rose-200 rounded-xl px-3 py-2 text-sm font-bold text-rose-700"
                      />
                      <span className="absolute right-3 top-2.5 text-xs font-medium text-slate-400">kcal</span>
                    </div>
                  </div>

                  <div className="bg-purple-50/50 p-3.5 rounded-2xl border border-purple-100 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-bold text-purple-700 uppercase tracking-wider flex items-center gap-1.5">
                        <Dumbbell className="w-3.5 h-3.5 text-purple-600" /> {t.workoutSection}
                      </h3>
                      <span className="text-xs font-black text-purple-800 bg-purple-100/90 px-2.5 py-0.5 rounded-lg border border-purple-200 font-mono shadow-sm">
                        ⏱️ {formatWorkoutDurationHMS(currentDurationSec)}
                      </span>
                    </div>

                    {/* Recent Logged Meals Strip — always visible on top regardless of Photo AI / Search / Recipe */}
            {recentMeals.length > 0 && (
              <div className="space-y-1.5">
                <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1">
                  <Clock className="w-3 h-3 text-amber-600 dark:text-[#FACC15]" />
                  <span>{language === 'vi' ? 'Món đã nhập gần đây:' : 'Recently logged:'}</span>
                </span>
                <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                  {recentMeals.map(rm => (
                    <button
                      key={`recent-${rm.id}-${rm.name}`}
                      type="button"
                      onClick={() => handleQuickAddRecentMeal(rm)}
                      title={`${rm.name} • ${rm.calories} kcal (P ${rm.protein}g · C ${rm.carbs}g · F ${rm.fats}g)`}
                      className="flex-shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl glass-subcard hover:border-amber-500/45 active:scale-95 transition text-[11px] max-w-[200px]"
                    >
                      <Plus className="w-3 h-3 text-amber-600 dark:text-[#FACC15] flex-shrink-0" strokeWidth={2.2} />
                      <span className="font-medium text-slate-800 dark:text-slate-100 truncate">
                        {rm.name}
                      </span>
                      <span className="text-[10px] font-semibold text-amber-600 dark:text-[#FACC15] tabular-nums flex-shrink-0">
                        {rm.calories}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2">
                      <div>
                        <input
                          ref={hoursInputRef}
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          maxLength={2}
                          value={draft.hours}
                          onFocus={e => e.target.select()}
                          onChange={e => handleHoursChange(e.target.value)}
                          onKeyDown={e => handleTimeKeyDown(e, 'hours')}
                          onPaste={handleTimePaste}
                          placeholder="00"
                          className="w-full bg-white border border-purple-200 rounded-xl px-2 py-2 text-sm font-extrabold text-purple-700 text-center"
                        />
                        <span className="block text-[10px] font-bold text-slate-400 text-center mt-0.5">
                          {language === 'vi' ? 'Giờ (h)' : 'Hours (h)'}
                        </span>
                      </div>
                      <div>
                        <input
                          ref={minutesInputRef}
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          maxLength={2}
                          value={draft.minutes}
                          onFocus={e => e.target.select()}
                          onChange={e => handleMinutesChange(e.target.value)}
                          onKeyDown={e => handleTimeKeyDown(e, 'minutes')}
                          onPaste={handleTimePaste}
                          placeholder="00"
                          className="w-full bg-white border border-purple-200 rounded-xl px-2 py-2 text-sm font-extrabold text-purple-700 text-center"
                        />
                        <span className="block text-[10px] font-bold text-slate-400 text-center mt-0.5">
                          {language === 'vi' ? 'Phút (m)' : 'Mins (m)'}
                        </span>
                      </div>
                      <div>
                        <input
                          ref={secondsInputRef}
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          maxLength={2}
                          value={draft.seconds}
                          onFocus={e => e.target.select()}
                          onChange={e => handleSecondsChange(e.target.value)}
                          onKeyDown={e => handleTimeKeyDown(e, 'seconds')}
                          onPaste={handleTimePaste}
                          placeholder="00"
                          className="w-full bg-white border border-purple-200 rounded-xl px-2 py-2 text-sm font-extrabold text-purple-700 text-center"
                        />
                        <span className="block text-[10px] font-bold text-slate-400 text-center mt-0.5">
                          {language === 'vi' ? 'Giây (s)' : 'Secs (s)'}
                        </span>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        {t.workoutCaloLabel} (kcal)
                      </label>
                      <div className="relative">
                        <input
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          value={draft.workoutCalo}
                          onFocus={e => e.target.select()}
                          onChange={e => handleFieldChange('workoutCalo', e.target.value, false)}
                          placeholder="0"
                          className="w-full bg-white border border-purple-200 rounded-xl px-3 py-2 text-sm font-bold text-purple-600"
                        />
                        <span className="absolute right-3 top-2.5 text-xs font-medium text-slate-400">kcal</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Buttons */}
          <div className="pt-2 flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 text-xs font-medium text-slate-600 dark:text-slate-200 glass-btn rounded-xl"
            >
              {language === 'vi' ? 'Hủy' : 'Cancel'}
            </button>
            <button
              type="submit"
              className="flex-1 py-3 text-xs font-semibold glass-btn-primary rounded-xl flex items-center justify-center gap-1.5"
            >
              <Save className="w-4 h-4" strokeWidth={1.85} />
              <span>
                {isEditMode
                  ? t.updateLog
                  : language === 'vi'
                  ? 'Lưu bữa ăn'
                  : 'Save Meal'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
