import React, { useState, useEffect, useRef } from 'react';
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
} from 'lucide-react';
import { DailyLog, Language, MealEntry, MealInputMethod } from '../../types/health';
import { format } from 'date-fns';
import { getTranslation } from '../../utils/i18n';
import { formatWorkoutDurationHMS, toTotalSeconds, breakSeconds } from '../../utils/dateUtils';
import { MealEntryPanel } from './MealEntryPanel';
import { SaveToLibraryButton } from './SaveToLibraryButton';
import { saveMealAsCustomFood } from '../../data/foodDatabase';
import { fetchWhoopDays } from '../../services/whoopService';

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

  const handleAddMeal = (meal: MealEntry) => {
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
    setActiveMealBuilder(null);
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
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/75 backdrop-blur-sm animate-fadeIn overflow-y-auto overflow-x-hidden touch-pan-y">
      <div className="bg-white dark:bg-[#131822] rounded-t-3xl sm:rounded-3xl max-w-lg w-full p-4 sm:p-5 shadow-2xl border-t sm:border border-slate-200 dark:border-white/10 relative max-h-[92vh] overflow-y-auto overflow-x-hidden touch-pan-y overscroll-contain animate-sheetUp">
        {/* Mobile iOS Drag Handle */}
        <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-white/20 mx-auto mb-3 sm:hidden" />

        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#00E599]/15 text-emerald-600 dark:text-[#00E599] border border-[#00E599]/25 flex items-center justify-center font-bold">
              <Utensils className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-extrabold text-slate-900 dark:text-white text-base leading-tight">
                {isEditMode
                  ? t.editLogTitle
                  : language === 'vi'
                  ? 'Nhập Dinh Dưỡng Bữa Ăn'
                  : 'Add Meal Nutrition'}
              </h3>
              {!isEditMode && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                  {language === 'vi'
                    ? 'Tự động cộng dồn vào ngày · Cân bằng Calo tính ở Trang chủ'
                    : 'Auto-adds to daily total · Balance calculated on Overview'}
                </p>
              )}
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-white rounded-full hover:bg-slate-100 dark:hover:bg-white/10 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="mt-4 space-y-4 w-full max-w-full overflow-x-hidden">
          {/* Log Date */}
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-emerald-600 dark:text-[#00E599]" /> {t.dateLabel}
            </label>
            <input
              type="date"
              required
              value={draft.date}
              onChange={e => setDraft(prev => ({ ...prev, date: e.target.value }))}
              className="w-full bg-slate-50 dark:bg-[#0A0D12] border border-slate-200 dark:border-white/[0.08] rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00E599]/30 focus:border-[#00E599]"
            />
          </div>

          {/* Quick Food / Meal Nutrition Input Options */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold text-emerald-700 dark:text-[#00E599] uppercase tracking-wider flex items-center gap-1">
                <Utensils className="w-3.5 h-3.5" />
                <span>Tính nhanh dinh dưỡng bữa ăn</span>
              </span>
              {meals.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowMealDetails(!showMealDetails)}
                  className="text-[11px] font-bold text-emerald-700 dark:text-[#00E599] bg-emerald-500/10 hover:bg-emerald-500/20 px-2.5 py-1 rounded-lg border border-emerald-500/25 flex items-center gap-1 transition"
                >
                  <span>Chi tiết ({meals.length})</span>
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showMealDetails ? 'rotate-180' : ''}`} />
                </button>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setActiveMealBuilder(prev => (prev === 'photo' ? null : 'photo'))}
                className={`py-2 px-2 rounded-xl text-[11px] font-extrabold border flex items-center justify-center gap-1 transition ${
                  activeMealBuilder === 'photo'
                    ? 'bg-[#00E599] text-slate-950 border-[#00E599] shadow-xs'
                    : 'bg-slate-50 dark:bg-[#0A0D12] hover:bg-slate-100 dark:hover:bg-[#1A2130] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-white/[0.08]'
                }`}
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Chụp ảnh</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveMealBuilder(prev => (prev === 'database' ? null : 'database'))}
                className={`py-2 px-2 rounded-xl text-[11px] font-extrabold border flex items-center justify-center gap-1 transition ${
                  activeMealBuilder === 'database'
                    ? 'bg-[#00E599] text-slate-950 border-[#00E599] shadow-xs'
                    : 'bg-slate-50 dark:bg-[#0A0D12] hover:bg-slate-100 dark:hover:bg-[#1A2130] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-white/[0.08]'
                }`}
              >
                <Search className="w-3.5 h-3.5" />
                <span>Tìm món</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveMealBuilder(prev => (prev === 'recipe' ? null : 'recipe'))}
                className={`py-2 px-2 rounded-xl text-[11px] font-extrabold border flex items-center justify-center gap-1 transition ${
                  activeMealBuilder === 'recipe'
                    ? 'bg-[#00E599] text-slate-950 border-[#00E599] shadow-xs'
                    : 'bg-slate-50 dark:bg-[#0A0D12] hover:bg-slate-100 dark:hover:bg-[#1A2130] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-white/[0.08]'
                }`}
              >
                <ChefHat className="w-3.5 h-3.5" />
                <span>Tự nấu</span>
              </button>
            </div>

            {activeMealBuilder && (
              <MealEntryPanel
                key={activeMealBuilder}
                initialMethod={activeMealBuilder}
                onAddMeal={handleAddMeal}
                onClose={() => setActiveMealBuilder(null)}
              />
            )}

            {/* Collapsible Hidden Meal Breakdown */}
            {showMealDetails && meals.length > 0 && (
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 space-y-2 animate-fadeIn">
                <p className="text-[11px] font-extrabold text-slate-600">
                  {isEditMode ? 'Danh sách bữa ăn trong ngày:' : 'Các món đã tính trong lần nhập này:'}
                </p>
                <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                  {meals.map(m => (
                    <div
                      key={m.id}
                      className="bg-white border border-slate-200/80 rounded-xl px-2.5 py-2 flex items-start justify-between gap-2 text-[11px]"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="font-bold text-slate-800 truncate">
                          {m.name} {m.amountLabel ? <span className="font-normal text-slate-400">({m.amountLabel})</span> : null}
                        </p>
                        <p className="text-[10px] text-slate-500">
                          {m.calories} kcal · P {m.protein}g · C {m.carbs}g · F {m.fats}g · Xơ {m.fiber}g
                        </p>
                        <SaveToLibraryButton meal={m} />
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveMeal(m.id)}
                        className="p-1 text-slate-400 hover:text-rose-600 flex-shrink-0"
                        title="Xóa món & trừ lại thông số"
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
          <div className="bg-slate-50 dark:bg-[#0A0D12] p-3.5 rounded-2xl border border-slate-200/80 dark:border-white/[0.08] space-y-3">
            <h3 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-sky-500 dark:text-[#38BDF8]" />
              <span>
                {isEditMode
                  ? t.macroSection
                  : language === 'vi'
                  ? 'Thông Số Dinh Dưỡng Lần Này'
                  : 'Meal Nutrition'}
              </span>
            </h3>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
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
                  className="w-full bg-white dark:bg-[#131822] border border-slate-200 dark:border-white/[0.1] rounded-xl px-3 py-2 text-sm font-extrabold text-sky-600 dark:text-[#38BDF8] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/30 focus:border-[#38BDF8]"
                />
                <span className="absolute right-3 top-2.5 text-xs font-medium text-slate-400">kcal</span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold text-sky-700 dark:text-[#38BDF8] mb-1">
                  Protein (Đạm)
                </label>
                <div className="relative">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={draft.protein}
                    onFocus={e => e.target.select()}
                    onChange={e => handleFieldChange('protein', e.target.value, true)}
                    placeholder="0"
                    className="w-full bg-white dark:bg-[#131822] border border-slate-200 dark:border-white/[0.1] rounded-xl px-3 py-2 text-sm font-bold text-sky-600 dark:text-[#38BDF8] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/30"
                  />
                  <span className="absolute right-3 top-2.5 text-xs font-medium text-slate-400">g</span>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-amber-700 dark:text-[#F59E0B] mb-1">
                  Carbs (Tinh bột)
                </label>
                <div className="relative">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={draft.carbs}
                    onFocus={e => e.target.select()}
                    onChange={e => handleFieldChange('carbs', e.target.value, true)}
                    placeholder="0"
                    className="w-full bg-white dark:bg-[#131822] border border-slate-200 dark:border-white/[0.1] rounded-xl px-3 py-2 text-sm font-bold text-amber-600 dark:text-[#F59E0B] tabular-nums focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                  />
                  <span className="absolute right-3 top-2.5 text-xs font-medium text-slate-400">g</span>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-rose-600 dark:text-[#FB7185] mb-1">
                  Fats (Chất béo)
                </label>
                <div className="relative">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={draft.fats}
                    onFocus={e => e.target.select()}
                    onChange={e => handleFieldChange('fats', e.target.value, true)}
                    placeholder="0"
                    className="w-full bg-white dark:bg-[#131822] border border-slate-200 dark:border-white/[0.1] rounded-xl px-3 py-2 text-sm font-bold text-rose-500 dark:text-[#FB7185] tabular-nums focus:outline-none focus:ring-2 focus:ring-rose-500/30"
                  />
                  <span className="absolute right-3 top-2.5 text-xs font-medium text-slate-400">g</span>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-emerald-700 dark:text-[#00E599] mb-1">
                  Fiber (Xơ)
                </label>
                <div className="relative">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={draft.fiber}
                    onFocus={e => e.target.select()}
                    onChange={e => handleFieldChange('fiber', e.target.value, true)}
                    placeholder="0"
                    className="w-full bg-white dark:bg-[#131822] border border-slate-200 dark:border-white/[0.1] rounded-xl px-3 py-2 text-sm font-bold text-emerald-600 dark:text-[#00E599] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#00E599]/30"
                  />
                  <span className="absolute right-3 top-2.5 text-xs font-medium text-slate-400">g</span>
                </div>
              </div>
            </div>
          </div>

          {/* Note */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              {isEditMode ? t.noteLabel : 'Tên bữa / Ghi chú (Tùy chọn)'}
            </label>
            <input
              type="text"
              value={draft.note}
              onChange={e => setDraft(prev => ({ ...prev, note: e.target.value }))}
              placeholder={isEditMode ? 'Ghi chú ngày...' : 'VD: Bữa sáng, Phở bò, Cơm trưa...'}
              className="w-full bg-slate-50 dark:bg-[#0A0D12] border border-slate-200 dark:border-white/[0.08] rounded-xl px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#00E599]/30 focus:border-[#00E599]"
            />
          </div>

          {!isEditMode && (
            <div className="bg-emerald-500/10 dark:bg-[#00E599]/10 border border-emerald-500/20 dark:border-[#00E599]/25 rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-xs font-semibold text-emerald-900 dark:text-[#00E599] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={saveToLibrary}
                  onChange={e => setSaveToLibrary(e.target.checked)}
                  className="rounded border-emerald-300 text-emerald-600 focus:ring-emerald-500"
                />
                <BookmarkPlus className="w-3.5 h-3.5 text-emerald-600 dark:text-[#00E599]" />
                <span>Lưu thành món mới vào kho</span>
              </label>
              {saveToLibrary && (
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">1 suất ≈</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={saveServingGrams}
                    onFocus={e => e.target.select()}
                    onChange={e => setSaveServingGrams(e.target.value.replace(/[^\d]/g, '').slice(0, 4))}
                    placeholder="100"
                    className="w-14 bg-white dark:bg-[#0A0D12] border border-emerald-300 dark:border-[#00E599]/30 rounded-lg px-2 py-1 text-xs font-bold text-slate-800 dark:text-white text-center"
                  />
                  <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">g</span>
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
                className="w-full py-2 px-3 rounded-xl bg-slate-100 dark:bg-[#0A0D12] hover:bg-slate-200/80 dark:hover:bg-[#1A2130] text-slate-600 dark:text-slate-300 border border-transparent dark:border-white/[0.08] text-[11px] font-bold flex items-center justify-between transition"
              >
                <span className="flex items-center gap-1.5">
                  <Dumbbell className="w-3.5 h-3.5 text-purple-600" />
                  <span>Thông số TDEE & Tập luyện của ngày (WHOOP / Sửa tay)</span>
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
                        <span className="block text-[10px] font-bold text-slate-400 text-center mt-0.5">Giờ (h)</span>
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
                        <span className="block text-[10px] font-bold text-slate-400 text-center mt-0.5">Phút (m)</span>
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
                        <span className="block text-[10px] font-bold text-slate-400 text-center mt-0.5">Giây (s)</span>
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
              className="flex-1 py-3 text-xs font-bold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-[#0A0D12] hover:bg-slate-200 dark:hover:bg-[#1A2130] border border-transparent dark:border-white/[0.08] rounded-xl transition"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="flex-1 py-3 text-xs font-black text-slate-950 bg-[#00E599] hover:bg-[#10F0A4] rounded-xl shadow-[0_6px_20px_rgba(0,229,153,0.25)] transition flex items-center justify-center gap-1.5"
            >
              <Save className="w-4 h-4" />
              <span>
                {isEditMode
                  ? t.updateLog
                  : language === 'vi'
                  ? 'Lưu & Cộng Vào Ngày'
                  : 'Save Meal'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
