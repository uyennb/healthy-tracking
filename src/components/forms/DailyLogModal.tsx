import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Save,
  Calendar,
  Dumbbell,
  Utensils,
  Zap,
  Camera,
  Images,
  Search,
  ChefHat,
  ChevronDown,
  Trash2,
  Watch,
  RefreshCw,
  BookmarkPlus,
  Plus,
  Clock,
  Copy,
  RotateCcw,
} from 'lucide-react';
import { DailyLog, Language, MealEntry, MealInputMethod, MealType } from '../../types/health';
import {
  extractUnitemizedBaseNutrition,
  inferMealGrams,
  normalizeDecimalDraft,
  NutritionTotals,
  parseDecimalNumber,
  reconcileEditDayNutrition,
  roundMacro,
  scaleMealByGrams,
} from '../../utils/mealLogUtils';
import { format } from 'date-fns';
import { getTranslation } from '../../utils/i18n';
import { getStoredLogs } from '../../utils/storageUtils';
import { formatWorkoutDurationHMS, toTotalSeconds, breakSeconds } from '../../utils/dateUtils';
import { MealEntryPanel } from './MealEntryPanel';
import { SaveToLibraryButton } from './SaveToLibraryButton';
import { saveMealAsCustomFood, searchFoods, normalizeVietnameseText } from '../../data/foodDatabase';
import { fetchWhoopDays } from '../../services/whoopService';
import { useSwipeDownToDismiss, MODAL_PORTAL_ISOLATION_PROPS } from '../../hooks/useSwipeDownToDismiss';

export interface SingleMealSubmission {
  date: string;
  caloIn: number;
  protein: number;
  carbs: number;
  fats: number;
  fiber: number;
  note?: string;
  meal?: MealEntry;
  mealsList?: MealEntry[];
}

interface DailyLogModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (log: Omit<DailyLog, 'id'> & { id?: string }) => void;
  onAddSingleMeal?: (entry: SingleMealSubmission) => void;
  initialLog?: DailyLog | null;
  defaultDate?: string;
  logs?: DailyLog[];
  language?: Language;
  whoopConnected?: boolean;
  onOpenWhoopSync?: () => void;
}

const MEAL_DRAFT_STORAGE_KEY = 'nutrifit_meal_draft_v1';

interface SavedMealDraft {
  date: string;
  mealType: MealType;
  draft: FormDraft;
  meals: MealEntry[];
  updatedAt: string;
}

function getDefaultMealTypeByTime(): MealType {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 10) return 'breakfast';
  if (hour >= 10 && hour < 14) return 'lunch';
  if (hour >= 14 && hour < 17) return 'snack';
  if (hour >= 17 && hour < 22) return 'dinner';
  return 'other';
}

function computeComposedTotals(items: MealEntry[]) {
  return items.reduce(
    (acc, it) => ({
      caloIn: Math.round(acc.caloIn + (it.calories || 0)),
      protein: roundMacro(acc.protein + (it.protein || 0)),
      carbs: roundMacro(acc.carbs + (it.carbs || 0)),
      fats: roundMacro(acc.fats + (it.fats || 0)),
      fiber: roundMacro(acc.fiber + (it.fiber || 0)),
    }),
    { caloIn: 0, protein: 0, carbs: 0, fats: 0, fiber: 0 }
  );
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
  defaultDate,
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
  const [mealType, setMealType] = useState<MealType>(() => getDefaultMealTypeByTime());
  const [activeMealBuilder, setActiveMealBuilder] = useState<MealInputMethod | null>(null);
  const [isPhotoMenuOpen, setIsPhotoMenuOpen] = useState<boolean>(false);
  const [pendingPhotoBatch, setPendingPhotoBatch] = useState<{ id: number; files: File[] } | null>(null);
  const photoMenuRef = useRef<HTMLDivElement>(null);
  const photoCameraInputRef = useRef<HTMLInputElement>(null);
  const photoGalleryInputRef = useRef<HTMLInputElement>(null);
  const [expandedMealIds, setExpandedMealIds] = useState<Record<string, boolean>>({});
  const [mealGramsDrafts, setMealGramsDrafts] = useState<Record<string, string>>({});
  const mealBaselinesRef = useRef<Record<string, { meal: MealEntry; grams: number }>>({});
  const [isManualMacroOverride, setIsManualMacroOverride] = useState<boolean>(false);
  const [pendingDraftRestore, setPendingDraftRestore] = useState<SavedMealDraft | null>(null);
  const [showCopyFromPast, setShowCopyFromPast] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const submittingLockRef = useRef<boolean>(false);
  const [showAdvancedEnergyWorkout, setShowAdvancedEnergyWorkout] = useState<boolean>(false);
  const [isFetchingWhoop, setIsFetchingWhoop] = useState<boolean>(false);
  const [whoopMsg, setWhoopMsg] = useState<string>('');
  const { scrollContainerRef, sheetStyle, touchHandlers } = useSwipeDownToDismiss({
    onClose,
  });
  const [saveToLibrary, setSaveToLibrary] = useState<boolean>(false);
  const [saveServingGrams, setSaveServingGrams] = useState<string>('100');
  const [manualIsHomeCooked, setManualIsHomeCooked] = useState<boolean>(false);
  const [baseUnitemized, setBaseUnitemized] = useState<NutritionTotals>({
    caloIn: 0,
    protein: 0,
    carbs: 0,
    fats: 0,
    fiber: 0,
  });
  const [editMealCombineMode, setEditMealCombineMode] = useState<'add' | 'replace'>('add');

  useEffect(() => {
    setActiveMealBuilder(null);
    setIsPhotoMenuOpen(false);
    setPendingPhotoBatch(null);
    setExpandedMealIds({});
    setMealGramsDrafts({});
    mealBaselinesRef.current = {};
    setIsManualMacroOverride(false);
    setShowCopyFromPast(false);
    setIsSubmitting(false);
    submittingLockRef.current = false;
    setShowAdvancedEnergyWorkout(false);
    setWhoopMsg('');
    setSaveToLibrary(false);
    setSaveServingGrams('100');
    setManualIsHomeCooked(false);
    setEditMealCombineMode('add');

    if (initialLog) {
      setPendingDraftRestore(null);
      const dur = initialLog.workoutDuration || 0;
      const b = breakSeconds(dur);
      setBaseUnitemized(extractUnitemizedBaseNutrition(initialLog));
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
      setBaseUnitemized({ caloIn: 0, protein: 0, carbs: 0, fats: 0, fiber: 0 });
      const targetDate = defaultDate || format(new Date(), 'yyyy-MM-dd');
      setDraft({
        ...emptySingleEntryDraft,
        date: targetDate,
      });
      setMealType(getDefaultMealTypeByTime());
      setMeals([]);

      if (isOpen && typeof localStorage !== 'undefined') {
        try {
          const raw = localStorage.getItem(MEAL_DRAFT_STORAGE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw) as SavedMealDraft;
            const hasContent =
              parsed &&
              ((Array.isArray(parsed.meals) && parsed.meals.length > 0) ||
                parseNumericValue(parsed.draft?.caloIn || '0') > 0 ||
                Boolean(parsed.draft?.note?.trim()));
            setPendingDraftRestore(hasContent ? parsed : null);
          } else {
            setPendingDraftRestore(null);
          }
        } catch {
          setPendingDraftRestore(null);
        }
      }
    }
  }, [initialLog, defaultDate, isOpen]);

  useEffect(() => {
    if (!isPhotoMenuOpen) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (photoMenuRef.current && !photoMenuRef.current.contains(e.target as Node)) {
        setIsPhotoMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsPhotoMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside, { passive: true });
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [isPhotoMenuOpen]);

  const handlePhotoFilesPicked = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setPendingPhotoBatch({ id: Date.now() + Math.random(), files: Array.from(fileList) });
    setActiveMealBuilder('photo');
    setIsPhotoMenuOpen(false);
  };

  // Auto-save unfinished meal draft cleanly
  useEffect(() => {
    if (!isOpen || isEditMode || pendingDraftRestore) return;
    const hasContent =
      meals.length > 0 ||
      parseNumericValue(draft.caloIn) > 0 ||
      parseNumericValue(draft.protein) > 0 ||
      parseNumericValue(draft.carbs) > 0 ||
      parseNumericValue(draft.fats) > 0 ||
      draft.note.trim().length > 0;
    try {
      if (hasContent) {
        const payload: SavedMealDraft = {
          date: draft.date,
          mealType,
          draft,
          meals,
          updatedAt: new Date().toISOString(),
        };
        localStorage.setItem(MEAL_DRAFT_STORAGE_KEY, JSON.stringify(payload));
      } else {
        localStorage.removeItem(MEAL_DRAFT_STORAGE_KEY);
      }
    } catch {}
  }, [isOpen, isEditMode, pendingDraftRestore, draft, meals, mealType]);

  const handleFieldChange = (
    field: 'caloIn' | 'caloOut' | 'protein' | 'carbs' | 'fats' | 'fiber' | 'workoutCalo',
    rawVal: string,
    isDecimal = false
  ) => {
    const clean = normalizeNumericInput(rawVal, isDecimal);
    if (meals.length > 0 && ['caloIn', 'protein', 'carbs', 'fats', 'fiber'].includes(field)) {
      setIsManualMacroOverride(true);
    }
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

  const copyablePastDays = useMemo(() => {
    if (!isOpen || isEditMode) return [];
    const sourceLogs = logs && logs.length > 0 ? logs : getStoredLogs();
    return [...sourceLogs]
      .filter(l => !l.deletedAt && l.date !== draft.date && Array.isArray(l.meals) && l.meals.length > 0)
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 7);
  }, [logs, isOpen, isEditMode, draft.date]);

  const syncTotalsFromMeals = (
    nextMeals: MealEntry[],
    forceSync = false,
    modeOverride?: 'add' | 'replace'
  ) => {
    if (isManualMacroOverride && !forceSync) return;
    const effectiveMode = modeOverride ?? editMealCombineMode;
    const totals = isEditMode
      ? reconcileEditDayNutrition(baseUnitemized, nextMeals, effectiveMode)
      : computeComposedTotals(nextMeals);
    setDraft(prev => ({
      ...prev,
      caloIn: String(totals.caloIn),
      protein: String(totals.protein),
      carbs: String(totals.carbs),
      fats: String(totals.fats),
      fiber: String(totals.fiber),
    }));
  };

  const resolveBaseGramsForMeal = (meal: MealEntry): number => {
    const inferred = inferMealGrams(meal, 0);
    if (inferred > 0) return inferred;
    const normTarget = normalizeVietnameseText(meal.name);
    if (normTarget) {
      const matches = searchFoods(meal.name, 'all');
      const exact = matches.find(f => normalizeVietnameseText(f.name) === normTarget) || matches[0];
      if (exact && exact.servingGrams > 0) {
        const multMatch = meal.amountLabel?.match(/^\s*(\d+(?:[.,]\d+)?)\s*[×x]/i);
        const mult = multMatch ? Math.max(0.1, Number(multMatch[1].replace(',', '.')) || 1) : 1;
        return Math.max(1, Math.round(exact.servingGrams * mult));
      }
    }
    return 100;
  };

  const handleAddMeal = (meal: MealEntry, keepBuilderOpen = false, autoExpand = false) => {
    const round1 = (n: number) => Math.round(Math.max(0, n) * 10) / 10;
    const stampedMeal: MealEntry = {
      ...meal,
      mealType: meal.mealType || mealType,
    };
    const baseGrams = resolveBaseGramsForMeal(stampedMeal);
    mealBaselinesRef.current[stampedMeal.id] = { meal: stampedMeal, grams: baseGrams };
    setMealGramsDrafts(prev => ({ ...prev, [stampedMeal.id]: String(baseGrams) }));
    if (autoExpand) {
      setExpandedMealIds(prev => ({ ...prev, [stampedMeal.id]: true }));
    }

    setMeals(prevMeals => {
      const nextMeals = [...prevMeals, stampedMeal];
      if (!isManualMacroOverride) {
        if (isEditMode) {
          const totals = reconcileEditDayNutrition(baseUnitemized, nextMeals, editMealCombineMode);
          setDraft(prev => ({
            ...prev,
            caloIn: String(totals.caloIn),
            protein: String(totals.protein),
            carbs: String(totals.carbs),
            fats: String(totals.fats),
            fiber: String(totals.fiber),
            note: prev.note ? `${prev.note}, ${stampedMeal.name}` : stampedMeal.name,
          }));
        } else if (prevMeals.length === 0 && parseNumericValue(draft.caloIn) > 0) {
          setDraft(prev => ({
            ...prev,
            caloIn: String(Math.round(parseNumericValue(prev.caloIn) + stampedMeal.calories)),
            protein: String(round1(parseNumericValue(prev.protein) + stampedMeal.protein)),
            carbs: String(round1(parseNumericValue(prev.carbs) + stampedMeal.carbs)),
            fats: String(round1(parseNumericValue(prev.fats) + stampedMeal.fats)),
            fiber: String(round1(parseNumericValue(prev.fiber) + stampedMeal.fiber)),
            note: prev.note ? `${prev.note}, ${stampedMeal.name}` : stampedMeal.name,
          }));
        } else {
          const totals = computeComposedTotals(nextMeals);
          setDraft(prev => ({
            ...prev,
            caloIn: String(totals.caloIn),
            protein: String(totals.protein),
            carbs: String(totals.carbs),
            fats: String(totals.fats),
            fiber: String(totals.fiber),
            note: prev.note ? `${prev.note}, ${stampedMeal.name}` : stampedMeal.name,
          }));
        }
      }
      return nextMeals;
    });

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
      true,
      true
    );
  };

  const handleCopyDayMeals = (templates: MealEntry[]) => {
    templates.forEach(item => {
      handleQuickAddRecentMeal(item);
    });
    setShowCopyFromPast(false);
  };

  const handleComposerItemGramsChange = (mealId: string, rawVal: string) => {
    const clean = normalizeDecimalDraft(rawVal, true);
    setMealGramsDrafts(prev => ({ ...prev, [mealId]: clean }));

    if (clean === '') return;
    const nextGrams = parseDecimalNumber(clean);
    if (nextGrams <= 0) return;

    const currentItem = meals.find(m => m.id === mealId);
    if (!currentItem) return;

    if (!mealBaselinesRef.current[mealId]) {
      mealBaselinesRef.current[mealId] = {
        meal: currentItem,
        grams: resolveBaseGramsForMeal(currentItem),
      };
    }
    const baseline = mealBaselinesRef.current[mealId];
    const scaled = scaleMealByGrams(baseline.meal, baseline.grams, nextGrams);

    const nextMeals = meals.map(m => (m.id === mealId ? scaled : m));
    setMeals(nextMeals);
    syncTotalsFromMeals(nextMeals);
  };

  const handleRemoveMeal = (mealId: string) => {
    const target = meals.find(m => m.id === mealId);
    if (!target) return;
    const round1 = (n: number) => Math.round(Math.max(0, n) * 10) / 10;
    const nextMeals = meals.filter(m => m.id !== mealId);
    delete mealBaselinesRef.current[mealId];
    setMealGramsDrafts(prev => {
      const next = { ...prev };
      delete next[mealId];
      return next;
    });
    setMeals(nextMeals);

    if (!isManualMacroOverride) {
      if (isEditMode) {
        syncTotalsFromMeals(nextMeals, true);
      } else if (nextMeals.length > 0) {
        syncTotalsFromMeals(nextMeals, true);
      } else {
        setDraft(prev => ({
          ...prev,
          caloIn: String(Math.max(0, Math.round(parseNumericValue(prev.caloIn) - target.calories))),
          protein: String(round1(parseNumericValue(prev.protein) - target.protein)),
          carbs: String(round1(parseNumericValue(prev.carbs) - target.carbs)),
          fats: String(round1(parseNumericValue(prev.fats) - target.fats)),
          fiber: String(round1(parseNumericValue(prev.fiber) - target.fiber)),
        }));
      }
    }
  };

  const handleToggleMealHomeCooked = (mealId: string) => {
    setMeals(prev =>
      prev.map(m => (m.id === mealId ? { ...m, isHomeCooked: !m.isHomeCooked } : m))
    );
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
    if (submittingLockRef.current || isSubmitting) return;
    submittingLockRef.current = true;
    setIsSubmitting(true);

    const caloIn = Math.max(0, parseNumericValue(draft.caloIn));
    const protein = Math.max(0, parseNumericValue(draft.protein));
    const carbs = Math.max(0, parseNumericValue(draft.carbs));
    const fats = Math.max(0, parseNumericValue(draft.fats));
    const fiber = Math.max(0, parseNumericValue(draft.fiber));
    const note = draft.note.trim();

    if (!isEditMode && onAddSingleMeal) {
      const mealTypeLabelMap: Record<MealType, string> = {
        breakfast: language === 'vi' ? 'Bữa sáng' : 'Breakfast',
        lunch: language === 'vi' ? 'Bữa trưa' : 'Lunch',
        dinner: language === 'vi' ? 'Bữa tối' : 'Dinner',
        snack: language === 'vi' ? 'Ăn vặt' : 'Snack',
        other: language === 'vi' ? 'Bữa khác' : 'Other',
      };

      const mealSessionId = `grp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
      const stampedMeals: MealEntry[] = meals.map(m => ({
        ...m,
        mealGroupId: mealSessionId,
        mealType,
        mealLabel: note || mealTypeLabelMap[mealType],
      }));

      let singleMeal: MealEntry | undefined;
      let mealsList: MealEntry[] | undefined;

      if (stampedMeals.length === 1) {
        singleMeal = {
          ...stampedMeals[0],
          calories: Math.round(caloIn),
          protein,
          carbs,
          fats,
          fiber,
          name: note || stampedMeals[0].name,
        };
      } else if (stampedMeals.length > 1) {
        if (isManualMacroOverride) {
          singleMeal = {
            id: `meal-${Date.now().toString(36)}`,
            mealGroupId: mealSessionId,
            name: note || stampedMeals.map(m => m.name).join(' + '),
            method: stampedMeals[0].method,
            mealType,
            mealLabel: note || mealTypeLabelMap[mealType],
            isHomeCooked: stampedMeals.some(m => m.isHomeCooked),
            amountLabel: `${stampedMeals.length} món`,
            calories: Math.round(caloIn),
            protein,
            carbs,
            fats,
            fiber,
            ingredients: stampedMeals.flatMap(m => m.ingredients || []),
            createdAt: new Date().toISOString(),
          };
        } else {
          mealsList = stampedMeals;
        }
      } else if (caloIn > 0) {
        singleMeal = {
          id: `meal-${Date.now().toString(36)}`,
          name: note || mealTypeLabelMap[mealType],
          method: 'manual',
          mealType,
          mealLabel: mealTypeLabelMap[mealType],
          isHomeCooked: manualIsHomeCooked,
          calories: Math.round(caloIn),
          protein,
          carbs,
          fats,
          fiber,
          createdAt: new Date().toISOString(),
        };
      }

      if (saveToLibrary && caloIn > 0) {
        const grams = Math.max(1, parseNumericValue(saveServingGrams) || 100);
        const mealForSave = singleMeal || {
          name: note || stampedMeals.map(m => m.name).join(' + ') || 'Món ăn của tôi',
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

      try {
        localStorage.removeItem(MEAL_DRAFT_STORAGE_KEY);
      } catch {}

      onAddSingleMeal({
        date: draft.date,
        caloIn,
        protein,
        carbs,
        fats,
        fiber,
        note,
        meal: singleMeal,
        mealsList,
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

  const modalNode = (
    <div
      {...MODAL_PORTAL_ISOLATION_PROPS}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 nf-modal-backdrop backdrop-blur-md animate-fadeIn overflow-y-auto overflow-x-hidden touch-pan-y"
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={scrollContainerRef}
        style={sheetStyle}
        {...touchHandlers}
        className="glass-card rounded-t-3xl sm:rounded-3xl max-w-lg w-full p-4 sm:p-5 relative max-h-[calc(100dvh-max(0.75rem,env(safe-area-inset-top,0px)))] sm:max-h-[92vh] overflow-y-auto overflow-x-hidden touch-pan-y overscroll-contain animate-sheetUp"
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
                {isEditMode ? t.editLogTitle : t.addLogTitle}
              </h3>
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
          {/* Unsaved Draft Recovery Banner */}
          {!isEditMode && pendingDraftRestore && (
            <div className="glass-subcard rounded-2xl p-3 border border-amber-500/40 bg-amber-500/10 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-amber-700 dark:text-[#FACC15]">
                  {language === 'vi' ? 'Có bản nháp bữa ăn chưa lưu' : 'Unsaved meal draft found'}
                </p>
                <p className="text-[10px] text-slate-600 dark:text-slate-300 truncate">
                  {pendingDraftRestore.meals.length > 0
                    ? `${pendingDraftRestore.meals.length} ${language === 'vi' ? 'món' : 'items'} · ${pendingDraftRestore.draft.caloIn} kcal`
                    : `${pendingDraftRestore.draft.caloIn} kcal`}
                </p>
              </div>
              <div className="flex items-center gap-1.5 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setDraft(pendingDraftRestore.draft);
                    setMealType(pendingDraftRestore.mealType || getDefaultMealTypeByTime());
                    setMeals(pendingDraftRestore.meals || []);
                    setPendingDraftRestore(null);
                  }}
                  className="px-2.5 py-1 rounded-lg glass-btn-primary text-[11px] font-semibold"
                >
                  {language === 'vi' ? 'Khôi phục' : 'Restore'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    try {
                      localStorage.removeItem(MEAL_DRAFT_STORAGE_KEY);
                    } catch {}
                    setPendingDraftRestore(null);
                  }}
                  className="px-2 py-1 rounded-lg glass-btn text-[11px] text-slate-500 dark:text-slate-300"
                >
                  {language === 'vi' ? 'Bỏ' : 'Discard'}
                </button>
              </div>
            </div>
          )}

          {/* Log Date & Meal Type Selector */}
          <div className="space-y-2">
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

            {!isEditMode && (
              <div className="flex gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
                {(
                  [
                    { id: 'breakfast', label: language === 'vi' ? 'Sáng' : 'Breakfast' },
                    { id: 'lunch', label: language === 'vi' ? 'Trưa' : 'Lunch' },
                    { id: 'dinner', label: language === 'vi' ? 'Tối' : 'Dinner' },
                    { id: 'snack', label: language === 'vi' ? 'Ăn vặt' : 'Snack' },
                    { id: 'other', label: language === 'vi' ? 'Khác' : 'Other' },
                  ] as const
                ).map(mt => (
                  <button
                    key={mt.id}
                    type="button"
                    onClick={() => setMealType(mt.id)}
                    className={`px-3 py-1 rounded-xl text-[11px] whitespace-nowrap flex-shrink-0 transition ${
                      mealType === mt.id
                        ? 'glass-btn-primary font-semibold'
                        : 'glass-btn text-slate-600 dark:text-slate-300 font-medium'
                    }`}
                  >
                    {mt.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Quick Food / Meal Input Options */}
          <div className="space-y-2">
            {!isEditMode && copyablePastDays.length > 0 && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowCopyFromPast(prev => !prev)}
                  className="text-[11px] font-medium text-sky-600 dark:text-[#38BDF8] glass-btn px-2.5 py-1 rounded-lg flex items-center gap-1"
                >
                  <Copy className="w-3 h-3" />
                  <span>{language === 'vi' ? 'Chép từ ngày trước' : 'Copy past meal'}</span>
                </button>
              </div>
            )}

            {!isEditMode && showCopyFromPast && copyablePastDays.length > 0 && (
              <div className="glass-subcard rounded-2xl p-2.5 space-y-2 max-h-48 overflow-y-auto animate-fadeIn">
                {copyablePastDays.map(dayLog => (
                  <div key={dayLog.id} className="space-y-1 pb-1.5 border-b last:border-b-0 border-slate-200/60 dark:border-white/[0.06]">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="font-semibold text-slate-700 dark:text-slate-200">
                        {dayLog.date} ({dayLog.caloIn} kcal)
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopyDayMeals(dayLog.meals || [])}
                        className="text-amber-600 dark:text-[#FACC15] font-semibold hover:underline"
                      >
                        {language === 'vi' ? 'Chép tất cả' : 'Copy all'}
                      </button>
                    </div>
                    <div className="flex gap-1.5 flex-wrap">
                      {(dayLog.meals || []).map(pm => (
                        <button
                          key={pm.id}
                          type="button"
                          onClick={() => handleQuickAddRecentMeal(pm)}
                          className="text-[10px] px-2 py-1 rounded-lg glass-card text-slate-700 dark:text-slate-200 hover:border-amber-500/40"
                        >
                          + {pm.name} ({pm.calories})
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Recent Logged Meals Strip — compact icon + horizontal chips */}
            {recentMeals.length > 0 && (
              <div className="flex items-center gap-1.5">
                <span
                  className="flex-shrink-0 text-amber-600 dark:text-[#FACC15] p-1"
                  aria-label={language === 'vi' ? 'Món gần đây' : 'Recent meals'}
                  title={language === 'vi' ? 'Món gần đây' : 'Recent meals'}
                >
                  <Clock className="w-3.5 h-3.5" />
                </span>
                <div className="flex gap-1.5 overflow-x-auto pb-0.5 no-scrollbar flex-1 min-w-0">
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
              <div ref={photoMenuRef} className="relative">
                <input
                  ref={photoCameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={e => {
                    handlePhotoFilesPicked(e.target.files);
                    e.target.value = '';
                  }}
                />
                <input
                  ref={photoGalleryInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={e => {
                    handlePhotoFilesPicked(e.target.files);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  aria-expanded={isPhotoMenuOpen}
                  aria-haspopup="menu"
                  onClick={() => setIsPhotoMenuOpen(prev => !prev)}
                  className={`w-full py-2 px-2 rounded-xl text-[11px] flex items-center justify-center gap-1 transition ${
                    isPhotoMenuOpen || activeMealBuilder === 'photo'
                      ? 'glass-btn-primary font-semibold'
                      : 'glass-btn text-slate-700 dark:text-slate-200 font-medium'
                  }`}
                >
                  <Camera className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>{language === 'vi' ? 'Chụp ảnh' : 'Photo AI'}</span>
                </button>

                {isPhotoMenuOpen && (
                  <div
                    role="menu"
                    className="absolute top-full left-0 mt-1.5 z-30 min-w-[164px] glass-card rounded-2xl p-1.5 shadow-2xl border border-amber-400/35 animate-fadeIn space-y-1"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsPhotoMenuOpen(false);
                        photoCameraInputRef.current?.click();
                      }}
                      className="w-full py-2 px-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 text-slate-800 dark:text-white hover:bg-amber-500/15 active:scale-[0.98] transition text-left"
                    >
                      <Camera className="w-3.5 h-3.5 text-amber-500 dark:text-[#FACC15] flex-shrink-0" strokeWidth={1.85} />
                      <span>{language === 'vi' ? 'Chụp ảnh' : 'Take Photo'}</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsPhotoMenuOpen(false);
                        photoGalleryInputRef.current?.click();
                      }}
                      className="w-full py-2 px-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 text-slate-800 dark:text-white hover:bg-amber-500/15 active:scale-[0.98] transition text-left"
                    >
                      <Images className="w-3.5 h-3.5 text-amber-500 dark:text-[#FACC15] flex-shrink-0" strokeWidth={1.85} />
                      <span>{language === 'vi' ? 'Chọn ảnh' : 'Choose Photo'}</span>
                    </button>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  setIsPhotoMenuOpen(false);
                  setPendingPhotoBatch(null);
                  setActiveMealBuilder(prev => (prev === 'database' ? null : 'database'));
                }}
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
                onClick={() => {
                  setIsPhotoMenuOpen(false);
                  setPendingPhotoBatch(null);
                  setActiveMealBuilder(prev => (prev === 'recipe' ? null : 'recipe'));
                }}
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
                incomingPhotoBatch={activeMealBuilder === 'photo' ? pendingPhotoBatch : null}
                onOpenGallery={() => photoGalleryInputRef.current?.click()}
                onAddMeal={handleAddMeal}
                onClose={() => {
                  setPendingPhotoBatch(null);
                  setActiveMealBuilder(null);
                }}
              />
            )}

            {/* Visible Composed Items List (Always shown cleanly whenever items exist) */}
            {meals.length > 0 && (
              <div className="glass-subcard rounded-2xl p-3 space-y-2 animate-fadeIn">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                    {language === 'vi'
                      ? `Món ăn (${meals.length})`
                      : `Meals (${meals.length})`}
                  </p>
                  {isManualMacroOverride && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsManualMacroOverride(false);
                        syncTotalsFromMeals(meals, true);
                      }}
                      className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-600 dark:text-[#FACC15] hover:underline"
                    >
                      <RotateCcw className="w-2.5 h-2.5" />
                      <span>{language === 'vi' ? 'Tính lại theo món' : 'Resync from items'}</span>
                    </button>
                  )}
                </div>

                {isEditMode && baseUnitemized.caloIn > 0 && (
                  <div className="rounded-xl bg-amber-500/10 border border-amber-500/25 px-2.5 py-2 space-y-1.5 text-[10px] tabular-nums">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="font-semibold text-amber-700 dark:text-[#FACC15]">
                        {language === 'vi'
                          ? `Dữ liệu nền cũ: ${baseUnitemized.caloIn.toLocaleString('vi-VN')} kcal`
                          : `Existing day baseline: ${baseUnitemized.caloIn.toLocaleString('en-US')} kcal`}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditMealCombineMode('add');
                            setIsManualMacroOverride(false);
                            syncTotalsFromMeals(meals, true, 'add');
                          }}
                          className={`px-2 py-0.5 rounded-lg font-semibold transition ${
                            editMealCombineMode === 'add'
                              ? 'glass-btn-primary'
                              : 'glass-btn text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {language === 'vi' ? 'Cộng thêm' : 'Add to existing'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditMealCombineMode('replace');
                            setIsManualMacroOverride(false);
                            syncTotalsFromMeals(meals, true, 'replace');
                          }}
                          className={`px-2 py-0.5 rounded-lg font-semibold transition ${
                            editMealCombineMode === 'replace'
                              ? 'bg-rose-500/20 text-rose-700 dark:text-[#FB7185] border border-rose-500/40'
                              : 'glass-btn text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {language === 'vi' ? 'Thay thế' : 'Replace'}
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                  {meals.map(m => {
                    const isExpanded = Boolean(expandedMealIds[m.id]);
                    return (
                      <div
                        key={m.id}
                        className="glass-card rounded-xl px-2.5 py-2 space-y-1.5 text-[11px]"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <p className="font-semibold text-slate-900 dark:text-white truncate">
                                {m.name}{' '}
                                {m.amountLabel ? (
                                  <span className="font-normal text-slate-400">({m.amountLabel})</span>
                                ) : null}
                              </p>
                              {m.isHomeCooked && (
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-emerald-500/12 border border-emerald-500/25 text-[9px] font-semibold text-emerald-700 dark:text-[#34D399] flex-shrink-0">
                                  <ChefHat className="w-2.5 h-2.5" />
                                  <span>{language === 'vi' ? 'Tự nấu' : 'Homemade'}</span>
                                </span>
                              )}
                            </div>
                            <p className="text-[10px] text-amber-600 dark:text-[#FACC15] font-semibold tabular-nums">
                              {m.calories} kcal
                            </p>
                          </div>
                          <div className="flex items-center gap-1 flex-shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedMealIds(prev => ({ ...prev, [m.id]: !prev[m.id] }))
                              }
                              className="px-1.5 py-0.5 rounded glass-btn text-[10px] text-slate-500 dark:text-slate-300"
                              title={language === 'vi' ? 'Xem & chỉnh định lượng' : 'Expand macros'}
                            >
                              <ChevronDown
                                className={`w-3 h-3 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                              />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveMeal(m.id)}
                              className="p-1 text-slate-400 hover:text-rose-500"
                              title={language === 'vi' ? 'Xóa món' : 'Remove item'}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {isExpanded && (
                          <div className="pt-1.5 border-t border-slate-200/60 dark:border-white/[0.06] space-y-2">
                            {/* Weight / Volume Editor in grams */}
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <div className="flex items-center gap-1.5">
                                <span className="text-[10px] font-medium text-slate-600 dark:text-slate-300">
                                  {language === 'vi' ? 'Khối lượng:' : 'Weight:'}
                                </span>
                                <div className="relative">
                                  <input
                                    type="text"
                                    inputMode="decimal"
                                    value={
                                      mealGramsDrafts[m.id] !== undefined
                                        ? mealGramsDrafts[m.id]
                                        : String(resolveBaseGramsForMeal(m))
                                    }
                                    onFocus={e => e.target.select()}
                                    onChange={e => handleComposerItemGramsChange(m.id, e.target.value)}
                                    onBlur={() => {
                                      if ((mealGramsDrafts[m.id] ?? '') === '') {
                                        const fallback = mealBaselinesRef.current[m.id]?.grams || resolveBaseGramsForMeal(m);
                                        setMealGramsDrafts(prev => ({ ...prev, [m.id]: String(fallback) }));
                                      }
                                    }}
                                    aria-label={language === 'vi' ? 'Khối lượng (g)' : 'Weight (g)'}
                                    className="w-16 glass-subcard rounded-lg pl-2 pr-5 py-1 text-right text-[11px] font-semibold text-amber-600 dark:text-[#FACC15] tabular-nums focus:outline-none focus:ring-2 focus:ring-amber-400/40"
                                  />
                                  <span className="absolute right-1.5 top-1 text-[10px] text-slate-400">g</span>
                                </div>
                              </div>

                              <div className="flex items-center gap-1">
                                {[50, 100, 150, 200].map(g => {
                                  const currentVal = Number((mealGramsDrafts[m.id] || '').replace(',', '.'));
                                  return (
                                    <button
                                      key={g}
                                      type="button"
                                      onClick={() => handleComposerItemGramsChange(m.id, String(g))}
                                      className={`px-1.5 py-0.5 rounded text-[10px] transition tabular-nums ${
                                        currentVal === g
                                          ? 'glass-btn-primary font-semibold'
                                          : 'glass-btn font-medium text-slate-600 dark:text-slate-300'
                                      }`}
                                    >
                                      {g}g
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <p className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                                <span className="text-sky-600 dark:text-[#38BDF8]">P {m.protein}g</span> ·{' '}
                                <span className="text-amber-600 dark:text-[#FACC15]">C {m.carbs}g</span> ·{' '}
                                <span className="text-orange-600 dark:text-[#FB923C]">F {m.fats}g</span> ·{' '}
                                <span className="text-emerald-600 dark:text-[#34D399]">
                                  {language === 'vi' ? 'Xơ' : 'Fiber'} {m.fiber}g
                                </span>
                              </p>
                              <SaveToLibraryButton meal={m} language={language} />
                            </div>

                            <label className="flex items-center gap-1.5 text-[10px] font-medium text-slate-600 dark:text-slate-300 cursor-pointer select-none pt-1 border-t border-slate-200/50 dark:border-white/[0.06]">
                              <input
                                type="checkbox"
                                checked={m.isHomeCooked === true}
                                onChange={() => handleToggleMealHomeCooked(m.id)}
                                className="rounded border-emerald-400 text-emerald-500 focus:ring-emerald-400"
                              />
                              <ChefHat className="w-3 h-3 text-emerald-600 dark:text-[#34D399]" />
                              <span>{language === 'vi' ? 'Tự nấu' : 'Homemade'}</span>
                            </label>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Section: Nutrition Only (Calo In + 4 Macros) */}
          <div className="glass-subcard p-3.5 rounded-2xl space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-amber-600 dark:text-[#FACC15]" strokeWidth={1.75} />
                <span>{t.macroSection}</span>
              </h3>
              {isManualMacroOverride && meals.length > 0 && (
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-[#FACC15] border border-amber-500/30">
                  {language === 'vi' ? 'Đã chỉnh tay' : 'Manual lock'}
                </span>
              )}
            </div>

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
                <label className="block text-[11px] font-medium text-orange-600 dark:text-[#FB923C] mb-1">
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
                    className="w-full glass-card rounded-xl px-3 py-2 text-sm font-semibold text-orange-600 dark:text-[#FB923C] tabular-nums focus:outline-none focus:ring-2 focus:ring-orange-500/35"
                  />
                  <span className="absolute right-3 top-2.5 text-xs font-normal text-slate-400">g</span>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-emerald-600 dark:text-[#34D399] mb-1">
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
                    className="w-full glass-card rounded-xl px-3 py-2 text-sm font-semibold text-emerald-600 dark:text-[#34D399] tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500/35"
                  />
                  <span className="absolute right-3 top-2.5 text-xs font-normal text-slate-400">g</span>
                </div>
              </div>
            </div>
          </div>

          {/* Note */}
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              {t.noteLabel}
            </label>
            <input
              type="text"
              value={draft.note}
              onChange={e => setDraft(prev => ({ ...prev, note: e.target.value }))}
              placeholder={
                isEditMode
                  ? language === 'vi'
                    ? 'Ghi chú...'
                    : 'Note...'
                  : language === 'vi'
                  ? 'VD: Cà phê Latte, Phở bò...'
                  : 'e.g. Cafe Latte, Chicken Bowl...'
              }
              className="w-full glass-subcard rounded-xl px-3.5 py-2 text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-400/40"
            />
          </div>

          {!isEditMode && (
            <div className="space-y-2">
              {meals.length === 0 && (
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-emerald-500/10 border border-emerald-500/25 rounded-xl px-3 py-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={manualIsHomeCooked}
                    onChange={e => setManualIsHomeCooked(e.target.checked)}
                    className="rounded border-emerald-400 text-emerald-500 focus:ring-emerald-400"
                  />
                  <ChefHat className="w-3.5 h-3.5 text-emerald-600 dark:text-[#34D399]" />
                  <span>{language === 'vi' ? 'Bữa tự nấu' : 'Homemade meal'}</span>
                </label>
              )}

              <div className="bg-amber-500/10 border border-amber-500/25 rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-xs font-medium text-amber-700 dark:text-[#FACC15] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={saveToLibrary}
                  onChange={e => setSaveToLibrary(e.target.checked)}
                  className="rounded border-amber-400 text-amber-500 focus:ring-amber-400"
                />
                <BookmarkPlus className="w-3.5 h-3.5" />
                <span>{language === 'vi' ? 'Lưu vào kho' : 'Save to library'}</span>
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
                  <div className="glass-subcard p-3.5 rounded-2xl border border-rose-500/25 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-bold text-rose-700 dark:text-[#FB7185]">
                        {t.caloOutLabel}
                      </label>
                      <button
                        type="button"
                        disabled={isFetchingWhoop}
                        onClick={handleFetchWhoopForDate}
                        className="text-[10px] font-bold px-2.5 py-1 rounded-lg glass-btn text-emerald-600 dark:text-[#34D399] flex items-center gap-1 shadow-xs disabled:opacity-50"
                      >
                        {isFetchingWhoop ? (
                          <RefreshCw className="w-3 h-3 animate-spin" />
                        ) : (
                          <Watch className="w-3 h-3" />
                        )}
                        <span>{whoopConnected ? (language === 'vi' ? 'Lấy từ WHOOP' : 'Fetch WHOOP') : (language === 'vi' ? 'Kết nối WHOOP' : 'Connect WHOOP')}</span>
                      </button>
                    </div>
                    {whoopMsg && (
                      <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 glass-card px-2.5 py-1.5 rounded-lg">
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
                        className="w-full glass-card rounded-xl px-3 py-2 text-sm font-bold text-rose-600 dark:text-[#FB7185] tabular-nums"
                      />
                      <span className="absolute right-3 top-2.5 text-xs font-medium text-slate-400">kcal</span>
                    </div>
                  </div>

                  <div className="glass-subcard p-3.5 rounded-2xl border border-emerald-500/25 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-bold text-emerald-700 dark:text-[#34D399] uppercase tracking-wider flex items-center gap-1.5">
                        <Dumbbell className="w-3.5 h-3.5" /> {t.workoutSection}
                      </h3>
                      <span className="text-xs font-bold text-amber-600 dark:text-[#FACC15] glass-card px-2.5 py-0.5 rounded-lg font-mono">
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
                          className="w-full glass-card rounded-xl px-2 py-2 text-sm font-extrabold text-amber-600 dark:text-[#FACC15] text-center tabular-nums"
                        />
                        <span className="block text-[10px] font-bold text-slate-400 text-center mt-0.5">
                          {language === 'vi' ? 'Giờ' : 'Hours'}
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
                          className="w-full glass-card rounded-xl px-2 py-2 text-sm font-extrabold text-amber-600 dark:text-[#FACC15] text-center tabular-nums"
                        />
                        <span className="block text-[10px] font-bold text-slate-400 text-center mt-0.5">
                          {language === 'vi' ? 'Phút' : 'Mins'}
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
                          className="w-full glass-card rounded-xl px-2 py-2 text-sm font-extrabold text-amber-600 dark:text-[#FACC15] text-center tabular-nums"
                        />
                        <span className="block text-[10px] font-bold text-slate-400 text-center mt-0.5">
                          {language === 'vi' ? 'Giây' : 'Secs'}
                        </span>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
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
                          className="w-full glass-card rounded-xl px-3 py-2 text-sm font-bold text-emerald-600 dark:text-[#34D399] tabular-nums"
                        />
                        <span className="absolute right-3 top-2.5 text-xs font-medium text-slate-400">kcal</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Sticky Footer Buttons with double-submit guard */}
          <div className="sticky bottom-0 z-10 -mx-1 px-1 pt-2.5 pb-1 bg-white/95 dark:bg-[#12161D]/95 backdrop-blur-xl border-t border-slate-200/70 dark:border-white/[0.08] flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 text-xs font-semibold text-slate-700 dark:text-slate-100 glass-btn rounded-xl"
            >
              {language === 'vi' ? 'Hủy' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex-1 py-3 text-xs font-semibold glass-btn-primary rounded-xl flex items-center justify-center gap-1.5 disabled:opacity-60"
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

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
};
