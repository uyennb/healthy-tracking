import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Dumbbell,
  ChevronLeft,
  ChevronRight,
  Utensils,
  Watch,
  RefreshCw,
  Edit2,
  Calendar,
  Plus,
  SlidersHorizontal,
  X,
  RotateCcw,
  Info,
} from 'lucide-react';
import {
  addDays,
  addMonths,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
  eachDayOfInterval,
} from 'date-fns';
import { DailyLog, Language, UserGoals, UserProfile } from '../../types/health';
import { DEFAULT_GOALS, hasExplicitSavedGoals } from '../../utils/storageUtils';
import {
  formatWorkoutDurationHMS,
  hasCompleteEnergyBalanceData,
  hasRecordedNutrition,
  hasRecordedTdee,
} from '../../utils/dateUtils';
import { estimateRealtimeTdee } from '../../utils/tdeeUtils';
import { getTranslation } from '../../utils/i18n';
import { WhoopBadgeIcon } from '../common/WhoopBadgeIcon';
import { MealsDetailModal } from '../meals/MealsDetailModal';
import { WhoopDetailModal } from './WhoopDetailModal';
import { useSwipeDownToDismiss, MODAL_PORTAL_ISOLATION_PROPS, isEventInsideModalOrExternal } from '../../hooks/useSwipeDownToDismiss';

interface TodayOverviewCardProps {
  logs: DailyLog[];
  profile?: UserProfile;
  goals?: UserGoals;
  language?: Language;
  selectedDate?: string;
  onChangeSelectedDate?: (date: string) => void;
  whoopConnected?: boolean;
  isSyncingWhoop?: boolean;
  onRefreshWhoop?: () => void;
  onEditLog?: (log: DailyLog) => void;
  onQuickAddMeal?: (date: string) => void;
  onQuickAddWorkout?: (date: string) => void;
  onQuickEditTdee?: (date: string) => void;
  onUpdateLog?: (updatedLog: DailyLog) => void;
  onSaveGoals?: (goals: UserGoals) => void;
}

function cleanTargetInput(raw: string): string {
  if (raw === '') return '';
  let val = raw.replace(/[^0-9.,]/g, '').replace(',', '.');
  const firstDot = val.indexOf('.');
  if (firstDot !== -1) {
    val = val.slice(0, firstDot + 1) + val.slice(firstDot + 1).replace(/\./g, '');
  }
  if (val.length > 1 && val.startsWith('0') && val[1] !== '.') {
    val = val.replace(/^0+/, '');
    if (val === '' || val.startsWith('.')) val = '0' + val;
  }
  return val;
}

interface GoalsEditModalProps {
  goals: UserGoals;
  language: Language;
  focusScope?: 'calo-protein' | 'macros' | 'all';
  onSave: (nextGoals: UserGoals) => void;
  onClose: () => void;
}

export const GoalsEditModal: React.FC<GoalsEditModalProps> = ({
  goals,
  language,
  focusScope = 'all',
  onSave,
  onClose,
}) => {
  const isVI = language === 'vi';
  const hasExplicitCalorieGoal = Boolean(
    goals.isConfigured && (goals.targetCaloIn > 0 || goals.caloInMin !== undefined)
  ) && (typeof localStorage === 'undefined' ? true : hasExplicitSavedGoals());
  const [caloRef, setCaloRef] = useState(
    hasExplicitCalorieGoal && goals.targetCaloIn > 0 ? String(goals.targetCaloIn) : ''
  );
  const [protein, setProtein] = useState(String(goals.targetProtein));
  const [carbs, setCarbs] = useState(String(goals.targetCarbs));
  const [fats, setFats] = useState(String(goals.targetFats));
  const [fiber, setFiber] = useState(String(goals.targetFiber));

  // Personal ranges for nutrition targets & achievement evaluation (kept strictly empty until user configures)
  const [caloInMin, setCaloInMin] = useState(
    goals.caloInMin !== undefined && goals.caloInMin !== null ? String(goals.caloInMin) : ''
  );
  const [caloInMax, setCaloInMax] = useState(
    goals.caloInMax !== undefined && goals.caloInMax !== null ? String(goals.caloInMax) : ''
  );
  const [proteinMin, setProteinMin] = useState(
    goals.proteinMin !== undefined && goals.proteinMin !== null ? String(goals.proteinMin) : ''
  );
  const [proteinMax, setProteinMax] = useState(
    goals.proteinMax !== undefined && goals.proteinMax !== null ? String(goals.proteinMax) : ''
  );
  const [carbsMin, setCarbsMin] = useState(
    goals.carbsMin !== undefined && goals.carbsMin !== null ? String(goals.carbsMin) : ''
  );
  const [carbsMax, setCarbsMax] = useState(
    goals.carbsMax !== undefined && goals.carbsMax !== null ? String(goals.carbsMax) : ''
  );
  const [fatsMin, setFatsMin] = useState(
    goals.fatsMin !== undefined && goals.fatsMin !== null ? String(goals.fatsMin) : ''
  );
  const [fatsMax, setFatsMax] = useState(
    goals.fatsMax !== undefined && goals.fatsMax !== null ? String(goals.fatsMax) : ''
  );
  const [fiberMin, setFiberMin] = useState(
    goals.fiberMin !== undefined && goals.fiberMin !== null ? String(goals.fiberMin) : ''
  );
  const [fiberMax, setFiberMax] = useState(
    goals.fiberMax !== undefined && goals.fiberMax !== null ? String(goals.fiberMax) : ''
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [showBoundsInfo, setShowBoundsInfo] = useState(false);

  const { scrollContainerRef, sheetStyle, touchHandlers } = useSwipeDownToDismiss({
    onClose,
  });

  useEffect(() => {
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
  }, [onClose]);

  const handleReset = () => {
    setCaloRef('');
    setProtein(String(DEFAULT_GOALS.targetProtein));
    setCarbs(String(DEFAULT_GOALS.targetCarbs));
    setFats(String(DEFAULT_GOALS.targetFats));
    setFiber(String(DEFAULT_GOALS.targetFiber));
    setCaloInMin('');
    setCaloInMax('');
    setProteinMin('');
    setProteinMax('');
    setCarbsMin('');
    setCarbsMax('');
    setFatsMin('');
    setFatsMax('');
    setFiberMin('');
    setFiberMax('');
    setFormError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parseOr = (s: string, fallback: number) => {
      const n = Number(s.replace(',', '.'));
      return Number.isFinite(n) && n > 0 ? Math.round(n * 10) / 10 : fallback;
    };
    const parseOptional = (s: string, label: string): { ok: boolean; value?: number } => {
      const clean = s.trim();
      if (!clean) return { ok: true, value: undefined };
      const n = Number(clean.replace(',', '.'));
      if (!Number.isFinite(n) || n < 0) {
        setFormError(
          isVI ? `${label}: giá trị không hợp lệ.` : `${label}: invalid number.`
        );
        return { ok: false };
      }
      return { ok: true, value: Math.round(n * 10) / 10 };
    };

    const pCalMin = parseOptional(caloInMin, 'Calo min');
    const pCalMax = parseOptional(caloInMax, 'Calo max');
    const pProMin = parseOptional(proteinMin, 'Protein min');
    const pProMax = parseOptional(proteinMax, 'Protein max');
    const pCarbMin = parseOptional(carbsMin, 'Carbs min');
    const pCarbMax = parseOptional(carbsMax, 'Carbs max');
    const pFatMin = parseOptional(fatsMin, 'Fats min');
    const pFatMax = parseOptional(fatsMax, 'Fats max');
    const pFibMin = parseOptional(fiberMin, 'Fiber min');
    const pFibMax = parseOptional(fiberMax, 'Fiber max');

    if (
      !pCalMin.ok || !pCalMax.ok ||
      !pProMin.ok || !pProMax.ok ||
      !pCarbMin.ok || !pCarbMax.ok ||
      !pFatMin.ok || !pFatMax.ok ||
      !pFibMin.ok || !pFibMax.ok
    ) {
      return;
    }

    const pairChecks: Array<[string, number | undefined, number | undefined, boolean]> = [
      ['Calo (kcal)', pCalMin.value, pCalMax.value, true],
      ['Protein (g)', pProMin.value, pProMax.value, true],
      ['Carbs (g)', pCarbMin.value, pCarbMax.value, true],
      ['Fats (g)', pFatMin.value, pFatMax.value, true],
      ['Fiber (g)', pFibMin.value, pFibMax.value, false],
    ];

    for (const [label, lo, hi, requireBothIfOneSet] of pairChecks) {
      if (requireBothIfOneSet && ((lo !== undefined) !== (hi !== undefined))) {
        setFormError(
          isVI
            ? `${label}: vui lòng nhập cả ngưỡng dưới và ngưỡng trên.`
            : `${label}: please enter both lower and upper bounds.`
        );
        return;
      }
      if (lo !== undefined && hi !== undefined && lo > hi) {
        setFormError(
          isVI
            ? `${label}: ngưỡng dưới (${lo}) không được lớn hơn ngưỡng trên (${hi}).`
            : `${label}: minimum (${lo}) cannot exceed maximum (${hi}).`
        );
        return;
      }
    }

    const parsedCaloRef = caloRef.trim() ? parseOr(caloRef, 0) : 0;
    const nextTargetCalo =
      pCalMin.value !== undefined && pCalMax.value !== undefined
        ? Math.round((pCalMin.value + pCalMax.value) / 2)
        : parsedCaloRef > 0
        ? Math.round(parsedCaloRef)
        : goals.targetCaloIn;

    onSave({
      ...goals,
      targetCaloIn: nextTargetCalo,
      targetProtein: parseOr(protein, DEFAULT_GOALS.targetProtein),
      targetCarbs: parseOr(carbs, DEFAULT_GOALS.targetCarbs),
      targetFats: parseOr(fats, DEFAULT_GOALS.targetFats),
      targetFiber: parseOr(fiber, DEFAULT_GOALS.targetFiber),
      caloInMin: pCalMin.value,
      caloInMax: pCalMax.value,
      proteinMin: pProMin.value,
      proteinMax: pProMax.value,
      carbsMin: pCarbMin.value,
      carbsMax: pCarbMax.value,
      fatsMin: pFatMin.value,
      fatsMax: pFatMax.value,
      fiberMin: pFibMin.value,
      fiberMax: pFibMax.value,
      isConfigured: true,
    });
    onClose();
  };

  const unifiedNutrients = [
    {
      id: 'calo',
      label: isVI ? 'Năng lượng (kcal)' : 'Calories (kcal)',
      accent: 'text-amber-600 dark:text-[#FACC15]',
      refVal: caloRef,
      setRef: setCaloRef,
      refPlaceholder: 'kcal',
      minVal: caloInMin,
      setMin: setCaloInMin,
      maxVal: caloInMax,
      setMax: setCaloInMax,
      maxPlaceholder: 'Max',
      highlighted: focusScope === 'calo-protein',
    },
    {
      id: 'protein',
      label: 'Protein (g)',
      accent: 'text-sky-600 dark:text-[#60A5FA]',
      refVal: protein,
      setRef: setProtein,
      refPlaceholder: 'g',
      minVal: proteinMin,
      setMin: setProteinMin,
      maxVal: proteinMax,
      setMax: setProteinMax,
      maxPlaceholder: 'Max',
      highlighted: focusScope === 'calo-protein' || focusScope === 'macros',
    },
    {
      id: 'carbs',
      label: 'Carbs (g)',
      accent: 'text-amber-600 dark:text-[#FACC15]',
      refVal: carbs,
      setRef: setCarbs,
      refPlaceholder: 'g',
      minVal: carbsMin,
      setMin: setCarbsMin,
      maxVal: carbsMax,
      setMax: setCarbsMax,
      maxPlaceholder: 'Max',
      highlighted: focusScope === 'macros',
    },
    {
      id: 'fats',
      label: 'Fats (g)',
      accent: 'text-orange-600 dark:text-[#FB923C]',
      refVal: fats,
      setRef: setFats,
      refPlaceholder: 'g',
      minVal: fatsMin,
      setMin: setFatsMin,
      maxVal: fatsMax,
      setMax: setFatsMax,
      maxPlaceholder: 'Max',
      highlighted: focusScope === 'macros',
    },
    {
      id: 'fiber',
      label: 'Fiber (g)',
      accent: 'text-emerald-600 dark:text-[#34D399]',
      refVal: fiber,
      setRef: setFiber,
      refPlaceholder: 'g',
      minVal: fiberMin,
      setMin: setFiberMin,
      maxVal: fiberMax,
      setMax: setFiberMax,
      maxPlaceholder: isVI ? 'Không giới hạn' : 'Optional',
      highlighted: focusScope === 'macros',
    },
  ];

  const modalNode = (
    <div
      {...MODAL_PORTAL_ISOLATION_PROPS}
      className="fixed inset-0 z-[95] flex items-end sm:items-center justify-center sm:p-4 nf-modal-backdrop backdrop-blur-md animate-fadeIn"
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        ref={scrollContainerRef as unknown as React.RefObject<HTMLFormElement>}
        style={sheetStyle}
        {...touchHandlers}
        onSubmit={handleSubmit}
        className="glass-card rounded-t-3xl sm:rounded-3xl max-w-md w-full p-5 max-h-[88vh] overflow-y-auto overflow-x-hidden touch-pan-y space-y-3 animate-sheetUp"
      >
        <div
          className="w-10 h-1 rounded-full bg-slate-300 dark:bg-white/25 mx-auto sm:hidden cursor-grab"
          title={isVI ? 'Vuốt xuống để đóng' : 'Swipe down to close'}
        />
        <div className="flex items-center justify-between pb-2.5 border-b border-slate-200/70 dark:border-white/[0.08]">
          <div>
            <h4 className="font-semibold text-slate-900 dark:text-white text-sm">
              {isVI ? 'Mục tiêu cá nhân' : 'Personal Goals'}
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {isVI
                ? 'Áp dụng từ hôm nay, không ảnh hưởng dữ liệu trước đó.'
                : 'Applies from today; does not affect past data.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full glass-btn text-slate-500 dark:text-slate-300"
            aria-label={isVI ? 'Đóng' : 'Close'}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Shared Column Headers: Ref Target vs Badge Achievement Min/Max Range */}
        <div className="grid grid-cols-[1.15fr_1fr_1fr_1fr] gap-1.5 px-2 text-[10px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
          <span>{isVI ? 'Chỉ số' : 'Nutrient'}</span>
          <span className="text-center">{isVI ? 'Mục tiêu' : 'Target'}</span>
          <span className="text-center">{isVI ? 'Tối thiểu' : 'Min'}</span>
          <span className="text-center">{isVI ? 'Tối đa' : 'Max'}</span>
        </div>

        <div className="space-y-1.5 tabular-nums">
          {unifiedNutrients.map(row => (
            <div
              key={row.id}
              className={`glass-subcard rounded-xl px-2.5 py-2 grid grid-cols-[1.15fr_1fr_1fr_1fr] items-center gap-1.5 transition ${
                row.highlighted ? 'border border-amber-400/50 bg-amber-500/[0.05]' : ''
              }`}
            >
              <label className={`text-[11px] font-semibold leading-tight ${row.accent}`}>
                {row.label}
              </label>
              <input
                type="text"
                inputMode="decimal"
                aria-label={`${row.label} ${isVI ? 'Mục tiêu' : 'Target'}`}
                value={row.refVal}
                onFocus={e => e.target.select()}
                onChange={e => row.setRef(cleanTargetInput(e.target.value))}
                placeholder={row.refPlaceholder}
                className="w-full glass-card rounded-lg px-1.5 py-1.5 text-center text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-400/40"
              />
              <input
                type="text"
                inputMode="decimal"
                aria-label={`${row.label} ${isVI ? 'Tối thiểu' : 'Min'}`}
                value={row.minVal}
                onChange={e => row.setMin(cleanTargetInput(e.target.value))}
                placeholder="—"
                className="w-full glass-card rounded-lg px-1.5 py-1.5 text-center text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-400/40"
              />
              <input
                type="text"
                inputMode="decimal"
                aria-label={`${row.label} ${isVI ? 'Tối đa' : 'Max'}`}
                value={row.maxVal}
                onChange={e => row.setMax(cleanTargetInput(e.target.value))}
                placeholder={row.id === 'fiber' ? '∞' : '—'}
                className="w-full glass-card rounded-lg px-1.5 py-1.5 text-center text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-400/40"
              />
            </div>
          ))}
        </div>

        <div className="glass-subcard rounded-xl px-3 py-2 space-y-1.5">
          <div className="flex items-start justify-between gap-2">
            <ul className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300 space-y-0.5 list-disc pl-4">
              <li>{isVI ? 'Mục tiêu: dùng để theo dõi.' : 'Target: for daily tracking.'}</li>
              <li>{isVI ? 'Min–Max: dùng để xét huy hiệu.' : 'Min–Max: for badge evaluation.'}</li>
            </ul>
            <button
              type="button"
              onClick={() => setShowBoundsInfo(prev => !prev)}
              className="p-1 rounded-lg text-slate-400 hover:text-amber-500 dark:hover:text-[#FACC15] transition flex-shrink-0"
              aria-label={isVI ? 'Giải thích giới hạn mục tiêu' : 'About target bounds'}
              aria-expanded={showBoundsInfo}
            >
              <Info className="w-3.5 h-3.5" />
            </button>
          </div>
          {showBoundsInfo && (
            <p className="text-[10px] leading-relaxed text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-200/60 dark:border-white/[0.06]">
              {isVI
                ? 'Có thể để trống khoảng Min–Max nếu chưa cần xét huy hiệu. Riêng Fiber không bắt buộc nhập giới hạn tối đa.'
                : 'Leave Min–Max blank if unused. Upper bound for Fiber is optional.'}
            </p>
          )}
        </div>

        {formError && (
          <p className="text-xs font-medium text-rose-600 dark:text-[#FB7185] bg-rose-500/10 border border-rose-500/25 rounded-xl px-3 py-2">
            {formError}
          </p>
        )}

        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={handleReset}
            className="px-3 py-2.5 rounded-xl glass-btn text-xs font-medium text-slate-600 dark:text-slate-300 flex items-center gap-1 active:scale-95"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{isVI ? 'Mặc định' : 'Default'}</span>
          </button>
          <button
            type="submit"
            className="flex-1 py-2.5 px-4 rounded-xl glass-btn-primary text-xs font-semibold active:scale-[0.98]"
          >
            {isVI ? 'Lưu mục tiêu' : 'Save Targets'}
          </button>
        </div>
      </form>
    </div>
  );

  if (typeof document === 'undefined') return modalNode;
  return createPortal(modalNode, document.body);
};

export type DayBalanceDotStatus = 'deficit' | 'surplus' | 'none';

export function getDayBalanceStatus(
  dateStr: string,
  log: DailyLog | undefined,
  todayStr: string,
  profile?: UserProfile,
  now: Date = new Date()
): {
  status: DayBalanceDotStatus;
  net: number | null;
  effectiveCaloOut: number;
  isEstTdee: boolean;
} {
  const dIsToday = dateStr === todayStr;
  const savedCaloOut = Number(log?.caloOut) || 0;
  const liveTdee =
    dIsToday && savedCaloOut <= 0 && profile
      ? estimateRealtimeTdee(profile, log?.workoutCalo || 0, now).realtimeTdee
      : 0;
  const effectiveCaloOut = savedCaloOut > 0 ? savedCaloOut : liveTdee;
  const isEstTdee = dIsToday && savedCaloOut <= 0 && effectiveCaloOut > 0;
  const hasNutrition = hasRecordedNutrition(log);

  if (!hasNutrition || effectiveCaloOut <= 0) {
    return { status: 'none', net: null, effectiveCaloOut, isEstTdee };
  }

  const net = (Number(log?.caloIn) || 0) - effectiveCaloOut;
  return {
    status: net <= 0 ? 'deficit' : 'surplus',
    net,
    effectiveCaloOut,
    isEstTdee,
  };
}

interface OverviewCalendarModalProps {
  selectedDate: string;
  todayStr: string;
  logs: DailyLog[];
  profile?: UserProfile;
  now: Date;
  language: Language;
  onSelectDate: (dateStr: string) => void;
  onClose: () => void;
}

const OverviewCalendarModal: React.FC<OverviewCalendarModalProps> = ({
  selectedDate,
  todayStr,
  logs,
  profile,
  now,
  language,
  onSelectDate,
  onClose,
}) => {
  const isVI = language === 'vi';
  const [viewMonth, setViewMonth] = useState<Date>(() => {
    try {
      return startOfMonth(parseISO(selectedDate));
    } catch {
      return startOfMonth(new Date());
    }
  });
  const { scrollContainerRef, sheetStyle, touchHandlers } = useSwipeDownToDismiss({ onClose });

  const currentMonthStart = startOfMonth(parseISO(todayStr));
  const canGoNextMonth = viewMonth < currentMonthStart;

  const [monthDragPx, setMonthDragPx] = useState<number>(0);
  const [isMonthAnimating, setIsMonthAnimating] = useState<boolean>(false);
  const [gridWidth, setGridWidth] = useState<number>(320);
  const gridViewportRef = useRef<HTMLDivElement>(null);
  const monthSwipeRef = useRef<{ x: number; y: number; time: number; locked: 'x' | 'y' | null } | null>(null);
  const monthAnimTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (monthAnimTimerRef.current !== null) {
        window.clearTimeout(monthAnimTimerRef.current);
      }
    };
  }, []);

  const MONTH_GAP = 12;

  const logsByDate = React.useMemo(() => {
    const map = new Map<string, DailyLog>();
    for (const l of logs) {
      if (l && !l.deletedAt && l.date) {
        map.set(l.date, l);
      }
    }
    return map;
  }, [logs]);

  const getDaysForMonth = React.useCallback((targetMonth: Date) => {
    const start = startOfWeek(startOfMonth(targetMonth), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(targetMonth), { weekStartsOn: 1 });
    return eachDayOfInterval({ start, end });
  }, []);

  const prevMonthDate = React.useMemo(() => addMonths(viewMonth, -1), [viewMonth]);
  const nextMonthDate = React.useMemo(() => addMonths(viewMonth, 1), [viewMonth]);

  const commitMonthSlide = React.useCallback((delta: -1 | 1) => {
    if (delta === 1 && viewMonth >= currentMonthStart) return;
    if (monthAnimTimerRef.current !== null) {
      window.clearTimeout(monthAnimTimerRef.current);
      monthAnimTimerRef.current = null;
    }
    const w = gridViewportRef.current?.offsetWidth || gridWidth || 320;
    setGridWidth(w);
    setIsMonthAnimating(true);
    setMonthDragPx(delta === -1 ? w + MONTH_GAP : -(w + MONTH_GAP));

    monthAnimTimerRef.current = window.setTimeout(() => {
      monthAnimTimerRef.current = null;
      setIsMonthAnimating(false);
      setMonthDragPx(0);
      setViewMonth(prev => addMonths(prev, delta));
    }, 220);
  }, [currentMonthStart, gridWidth, viewMonth]);

  // Native non-passive touch listeners so horizontal month swipes call preventDefault() on iOS Safari
  // and completely block browser page/pan/rubber-band or outer Today/Tab gestures.
  useEffect(() => {
    const el = gridViewportRef.current;
    if (!el) return;

    const onTouchStart = (e: TouchEvent) => {
      e.stopPropagation();
      if (e.touches.length !== 1 || isMonthAnimating) return;
      const w = el.offsetWidth || 320;
      setGridWidth(w);
      monthSwipeRef.current = {
        x: e.touches[0].clientX,
        y: e.touches[0].clientY,
        time: Date.now(),
        locked: null,
      };
    };

    const onTouchMove = (e: TouchEvent) => {
      e.stopPropagation();
      const st = monthSwipeRef.current;
      if (!st || e.touches.length !== 1 || isMonthAnimating) return;
      const dx = e.touches[0].clientX - st.x;
      const dy = e.touches[0].clientY - st.y;

      if (!st.locked) {
        if (Math.abs(dx) < 7 && Math.abs(dy) < 7) return;
        st.locked = Math.abs(dx) > Math.abs(dy) * 1.1 ? 'x' : 'y';
      }
      if (st.locked !== 'x') return;

      if (e.cancelable) e.preventDefault();

      if (dx < 0 && !canGoNextMonth) {
        setMonthDragPx(Math.max(-24, dx * 0.22));
      } else {
        const w = el.offsetWidth || 320;
        const maxDrag = w + MONTH_GAP;
        setMonthDragPx(Math.max(-maxDrag, Math.min(maxDrag, dx)));
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      e.stopPropagation();
      const st = monthSwipeRef.current;
      monthSwipeRef.current = null;
      if (!st || e.changedTouches.length === 0) return;
      if (st.locked !== 'x') {
        setIsMonthAnimating(true);
        setMonthDragPx(0);
        monthAnimTimerRef.current = window.setTimeout(() => {
          monthAnimTimerRef.current = null;
          setIsMonthAnimating(false);
        }, 200);
        return;
      }

      const dx = e.changedTouches[0].clientX - st.x;
      const elapsed = Math.max(1, Date.now() - st.time);
      const w = el.offsetWidth || 320;
      const velocity = Math.abs(dx) / elapsed;
      const passedDist = Math.abs(dx) >= Math.max(52, w * 0.22);
      const passedFlick = velocity >= 0.35 && Math.abs(dx) >= 24;

      if (dx > 0 && (passedDist || passedFlick)) {
        commitMonthSlide(-1);
      } else if (dx < 0 && canGoNextMonth && (passedDist || passedFlick)) {
        commitMonthSlide(1);
      } else {
        setIsMonthAnimating(true);
        setMonthDragPx(0);
        monthAnimTimerRef.current = window.setTimeout(() => {
          monthAnimTimerRef.current = null;
          setIsMonthAnimating(false);
        }, 200);
      }
    };

    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd, { passive: true });
    el.addEventListener('touchcancel', onTouchEnd, { passive: true });

    return () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchEnd);
    };
  }, [canGoNextMonth, commitMonthSlide, isMonthAnimating]);

  const weekHeaders = isVI
    ? ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']
    : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  const monthTitle = isVI
    ? `Tháng ${format(viewMonth, 'MM / yyyy')}`
    : format(viewMonth, 'MMMM yyyy');

  const renderMonthGrid = (targetMonth: Date, isPreviewPane = false) => {
    const days = getDaysForMonth(targetMonth);
    return (
      <div className="grid grid-cols-7 gap-1 tabular-nums w-full">
        {days.map(day => {
          const dStr = format(day, 'yyyy-MM-dd');
          const inMonth = isSameMonth(day, targetMonth);
          const isFuture = dStr > todayStr;
          const isSelected = dStr === selectedDate;
          const isToday = dStr === todayStr;
          const dayLog = logsByDate.get(dStr);
          const { status } = isFuture
            ? { status: 'none' as DayBalanceDotStatus }
            : getDayBalanceStatus(dStr, dayLog, todayStr, profile, now);

          return (
            <button
              key={dStr}
              type="button"
              disabled={isFuture || isPreviewPane}
              onClick={() => onSelectDate(dStr)}
              data-calendar-date={isPreviewPane ? undefined : dStr}
              data-balance-status={isPreviewPane ? undefined : status}
              className={`h-11 rounded-xl flex flex-col items-center justify-center gap-0.5 border transition text-xs font-medium ${
                isFuture
                  ? 'opacity-25 border-transparent cursor-not-allowed text-slate-400 dark:text-slate-600'
                  : isSelected
                  ? 'border-amber-500/75 bg-amber-500/18 text-amber-700 dark:text-[#FACC15] font-semibold'
                  : isToday
                  ? 'border-slate-300/80 dark:border-white/25 bg-slate-900/[0.03] dark:bg-white/[0.05] text-slate-900 dark:text-white'
                  : inMonth
                  ? 'border-transparent hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.06] text-slate-800 dark:text-slate-100'
                  : 'border-transparent text-slate-400 dark:text-slate-500 opacity-45 hover:opacity-75'
              }`}
            >
              <span className="leading-none">{format(day, 'd')}</span>
              <span className="h-1.5 flex items-center justify-center">
                {status === 'deficit' && (
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-[#22C55E] dark:bg-[#4ADE80] shadow-[0_0_6px_rgba(74,222,128,0.7)]"
                    aria-label={isVI ? 'Thâm hụt' : 'Deficit'}
                  />
                )}
                {status === 'surplus' && (
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-rose-500 dark:bg-[#FB7185] shadow-[0_0_6px_rgba(251,113,133,0.7)]"
                    aria-label={isVI ? 'Dư thừa' : 'Surplus'}
                  />
                )}
              </span>
            </button>
          );
        })}
      </div>
    );
  };

  if (typeof document === 'undefined') return null;

  const monthGapShift = (gridWidth || 320) + MONTH_GAP;
  const monthTrackTransition = isMonthAnimating ? 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)' : 'none';
  const showPrevMonthPane = monthDragPx > 0;
  const showNextMonthPane = monthDragPx < 0 && canGoNextMonth;

  return createPortal(
    <div
      {...MODAL_PORTAL_ISOLATION_PROPS}
      className="fixed inset-0 z-50 nf-modal-backdrop backdrop-blur-md flex items-center justify-center p-4 animate-fadeIn overflow-x-hidden touch-none"
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={scrollContainerRef}
        {...touchHandlers}
        style={sheetStyle}
        className="glass-card rounded-3xl w-full max-w-sm shadow-2xl overflow-y-auto overflow-x-hidden max-h-[88vh] p-4 space-y-3.5 animate-sheetUp will-change-transform"
      >
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200/70 dark:border-white/[0.08]">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => commitMonthSlide(-1)}
              className="p-1.5 rounded-xl glass-btn text-slate-600 dark:text-slate-200 active:scale-95"
              aria-label={isVI ? 'Tháng trước' : 'Previous month'}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white px-1.5 min-w-[126px] text-center">
              {monthTitle}
            </h3>
            <button
              type="button"
              disabled={!canGoNextMonth}
              onClick={() => commitMonthSlide(1)}
              className="p-1.5 rounded-xl glass-btn text-slate-600 dark:text-slate-200 active:scale-95 disabled:opacity-30"
              aria-label={isVI ? 'Tháng sau' : 'Next month'}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full glass-btn text-slate-500 dark:text-slate-300"
            aria-label={isVI ? 'Đóng lịch' : 'Close calendar'}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Weekday headers */}
        <div className="grid grid-cols-7 gap-1 text-center">
          {weekHeaders.map(w => (
            <span
              key={w}
              className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 py-1"
            >
              {w}
            </span>
          ))}
        </div>

        {/* Swipeable 1:1 Months Viewport (native non-passive touch handling) */}
        <div
          ref={gridViewportRef}
          className="relative overflow-hidden touch-pan-y select-none"
        >
          {showPrevMonthPane && (
            <div
              className="absolute inset-x-0 top-0 w-full pointer-events-none will-change-transform"
              style={{
                transform: `translate3d(${monthDragPx - monthGapShift}px, 0, 0)`,
                transition: monthTrackTransition,
              }}
            >
              {renderMonthGrid(prevMonthDate, true)}
            </div>
          )}

          <div
            className="relative w-full will-change-transform"
            style={{
              transform:
                monthDragPx !== 0 || isMonthAnimating
                  ? `translate3d(${monthDragPx}px, 0, 0)`
                  : undefined,
              transition: monthTrackTransition,
            }}
          >
            {renderMonthGrid(viewMonth, false)}
          </div>

          {showNextMonthPane && (
            <div
              className="absolute inset-x-0 top-0 w-full pointer-events-none will-change-transform"
              style={{
                transform: `translate3d(${monthDragPx + monthGapShift}px, 0, 0)`,
                transition: monthTrackTransition,
              }}
            >
              {renderMonthGrid(nextMonthDate, true)}
            </div>
          )}
        </div>

        {/* Footer Legend + Quick Today */}
        <div className="pt-2.5 border-t border-slate-200/70 dark:border-white/[0.08] flex items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-3 text-slate-600 dark:text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#22C55E] dark:bg-[#4ADE80]" />
              <span>{isVI ? 'Thâm hụt' : 'Deficit'}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-rose-500 dark:bg-[#FB7185]" />
              <span>{isVI ? 'Dư thừa' : 'Surplus'}</span>
            </span>
          </div>

          <button
            type="button"
            onClick={() => onSelectDate(todayStr)}
            className="px-2.5 py-1 rounded-lg glass-btn text-[11px] font-semibold text-amber-600 dark:text-[#FACC15]"
          >
            {isVI ? 'Hôm nay' : 'Today'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export const TodayOverviewCard: React.FC<TodayOverviewCardProps> = ({
  logs,
  profile,
  goals,
  language = 'vi',
  selectedDate: controlledSelectedDate,
  onChangeSelectedDate,
  whoopConnected = false,
  isSyncingWhoop = false,
  onRefreshWhoop,
  onEditLog,
  onQuickAddMeal,
  onQuickAddWorkout,
  onQuickEditTdee,
  onUpdateLog,
  onSaveGoals,
}) => {
  const t = getTranslation(language);
  const isVI = language === 'vi';
  const numLoc = isVI ? 'vi-VN' : 'en-US';
  const activeGoals = goals || DEFAULT_GOALS;

  const todayStr = format(new Date(), 'yyyy-MM-dd');
  const [internalSelectedDate, setInternalSelectedDate] = useState<string>(todayStr);
  const selectedDate = controlledSelectedDate ?? internalSelectedDate;
  const setSelectedDate = (nextDate: string) => {
    setInternalSelectedDate(nextDate);
    onChangeSelectedDate?.(nextDate);
  };
  const [showMealsModal, setShowMealsModal] = useState<boolean>(false);
  const [showGoalsModal, setShowGoalsModal] = useState<boolean>(false);
  const [showCalendarModal, setShowCalendarModal] = useState<boolean>(false);
  const [showWhoopModal, setShowWhoopModal] = useState<boolean>(false);
  const [now, setNow] = useState<Date>(() => new Date());

  // 1:1 Interactive Horizontal Day Carousel State
  const viewportRef = useRef<HTMLDivElement>(null);
  const touchStartRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const swipeAxisRef = useRef<'x' | 'y' | null>(null);
  const transitionTimerRef = useRef<number | null>(null);
  const [dragPx, setDragPx] = useState<number>(0);
  const [isAnimating, setIsAnimating] = useState<boolean>(false);
  const [cardWidth, setCardWidth] = useState<number>(360);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60000);
    const onModalOpen = () => {
      touchStartRef.current = null;
      swipeAxisRef.current = null;
      setDragPx(0);
      setIsAnimating(false);
    };
    window.addEventListener('nutrifit:modal-open', onModalOpen);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('nutrifit:modal-open', onModalOpen);
      if (transitionTimerRef.current !== null) {
        window.clearTimeout(transitionTimerRef.current);
      }
    };
  }, []);

  const CARD_GAP = 12;

  const commitSlideToDate = (targetDate: string, targetPx: number) => {
    if (transitionTimerRef.current !== null) {
      window.clearTimeout(transitionTimerRef.current);
      transitionTimerRef.current = null;
    }
    setIsAnimating(true);
    setDragPx(targetPx);

    transitionTimerRef.current = window.setTimeout(() => {
      transitionTimerRef.current = null;
      setIsAnimating(false);
      setDragPx(0);
      setSelectedDate(targetDate);
    }, 250);
  };

  const shiftDay = (delta: number) => {
    try {
      const next = format(addDays(parseISO(selectedDate), delta), 'yyyy-MM-dd');
      if (next > todayStr) return;
      const w = viewportRef.current?.offsetWidth || cardWidth || 360;
      setCardWidth(w);
      // delta < 0 (going back to Yesterday): current exits right (+), incoming enters from left
      // delta > 0 (going forward toward Today): current exits left (-), incoming enters from right
      commitSlideToDate(next, delta < 0 ? w + CARD_GAP : -(w + CARD_GAP));
    } catch {}
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (
      e.touches.length !== 1 ||
      isAnimating ||
      showCalendarModal ||
      showMealsModal ||
      showGoalsModal ||
      isEventInsideModalOrExternal(e.target, e.currentTarget)
    ) {
      touchStartRef.current = null;
      return;
    }
    const w = viewportRef.current?.offsetWidth || 360;
    setCardWidth(w);
    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
      time: Date.now(),
    };
    swipeAxisRef.current = null;
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (
      !touchStartRef.current ||
      e.touches.length !== 1 ||
      isAnimating ||
      showCalendarModal ||
      showMealsModal ||
      showGoalsModal ||
      isEventInsideModalOrExternal(e.target, e.currentTarget)
    ) {
      if (touchStartRef.current) {
        touchStartRef.current = null;
        swipeAxisRef.current = null;
        setDragPx(0);
      }
      return;
    }
    const dx = e.touches[0].clientX - touchStartRef.current.x;
    const dy = e.touches[0].clientY - touchStartRef.current.y;

    if (!swipeAxisRef.current) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      swipeAxisRef.current = Math.abs(dx) > Math.abs(dy) * 1.15 ? 'x' : 'y';
    }

    if (swipeAxisRef.current !== 'x') return;

    // 1:1 tracking along finger; only rubber-band if swiping left while already on Today
    if (dx < 0 && selectedDate >= todayStr) {
      setDragPx(Math.max(-28, dx * 0.22));
    } else {
      const maxDrag = (cardWidth || 360) + CARD_GAP;
      setDragPx(Math.max(-maxDrag, Math.min(maxDrag, dx)));
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (
      !touchStartRef.current ||
      e.changedTouches.length === 0 ||
      showCalendarModal ||
      showMealsModal ||
      showGoalsModal ||
      isEventInsideModalOrExternal(e.target, e.currentTarget)
    ) {
      touchStartRef.current = null;
      swipeAxisRef.current = null;
      if (dragPx !== 0) setDragPx(0);
      return;
    }
    const dx = e.changedTouches[0].clientX - touchStartRef.current.x;
    const elapsed = Math.max(1, Date.now() - touchStartRef.current.time);
    const axis = swipeAxisRef.current;

    touchStartRef.current = null;
    swipeAxisRef.current = null;

    if (axis !== 'x') {
      if (dragPx !== 0) {
        setIsAnimating(true);
        setDragPx(0);
        transitionTimerRef.current = window.setTimeout(() => {
          transitionTimerRef.current = null;
          setIsAnimating(false);
        }, 220);
      }
      return;
    }

    const w = viewportRef.current?.offsetWidth || cardWidth || 360;
    const velocity = Math.abs(dx) / elapsed; // px per ms
    const passedDistance = Math.abs(dx) >= Math.max(52, w * 0.2);
    const passedFlick = velocity >= 0.35 && Math.abs(dx) >= 24;
    const canGoForward = selectedDate < todayStr;

    if (dx > 0 && (passedDistance || passedFlick)) {
      const prevDate = format(addDays(parseISO(selectedDate), -1), 'yyyy-MM-dd');
      commitSlideToDate(prevDate, w + CARD_GAP);
    } else if (dx < 0 && canGoForward && (passedDistance || passedFlick)) {
      const nextDate = format(addDays(parseISO(selectedDate), 1), 'yyyy-MM-dd');
      commitSlideToDate(nextDate, -(w + CARD_GAP));
    } else {
      // Snap gently back to 0 when cancelled
      setIsAnimating(true);
      setDragPx(0);
      transitionTimerRef.current = window.setTimeout(() => {
        transitionTimerRef.current = null;
        setIsAnimating(false);
      }, 220);
    }
  };

  const renderDayCard = (dateStr: string, svgPrefix: string, isPreviewPane = false) => {
    const dLog = logs.find(l => l.date === dateStr && !l.deletedAt);
    const dIsToday = dateStr === todayStr;

    const wDur = dLog?.workoutDuration || 0;
    const wCal = dLog?.workoutCalo || 0;

    const dLiveTdee = estimateRealtimeTdee(profile, wCal, now);
    const dayBalance = getDayBalanceStatus(dateStr, dLog, todayStr, profile, now);
    const dIsEstTdee = dayBalance.isEstTdee;
    const dCaloOut = dayBalance.effectiveCaloOut;

    const dCaloIn = dLog?.caloIn || 0;
    const dProtein = dLog?.protein || 0;
    const dCarbs = dLog?.carbs || 0;
    const dFats = dLog?.fats || 0;
    const dFiber = dLog?.fiber || 0;
    const dMeals = dLog?.meals || [];

    const dHasAny = Boolean(dLog);
    const dHasNutrition = hasRecordedNutrition(dLog);
    const dHasSavedTdee = hasRecordedTdee(dLog);
    const dHasValid = dayBalance.status !== 'none';
    const dNet = dayBalance.net ?? dCaloIn - dCaloOut;
    const dIsDeficit = dayBalance.status === 'deficit' || dNet <= 0;
    const dTdeeSourceLabel = dIsEstTdee
      ? isVI ? 'Tạm tính' : 'Estimated'
      : dLog?.whoopSyncedAt || dLog?.tdeeSource === 'whoop'
      ? 'WHOOP'
      : dHasSavedTdee
      ? isVI ? 'Tự nhập' : 'Logged'
      : null;
    const dHasWhoopData = Boolean(
      dLog?.whoopSyncedAt ||
        dLog?.tdeeSource === 'whoop' ||
        (typeof dLog?.steps === 'number' && dLog.steps >= 0) ||
        dLog?.workouts?.some(w => w.source === 'whoop')
    );

    const radius = 48;
    const circumference = 2 * Math.PI * radius;
    const rawRatio = dCaloOut > 0 ? dCaloIn / dCaloOut : dCaloIn > 0 ? 0.5 : 0;
    const clampedRatio = Math.min(1, Math.max(0, rawRatio));
    const dashOffset = circumference * (1 - clampedRatio);

    const innerRadius = 38;
    const innerCircumference = 2 * Math.PI * innerRadius;
    const overflowRatio = rawRatio > 1 ? Math.min(1, rawRatio - 1) : 0;
    const innerDashOffset = innerCircumference * (1 - overflowRatio);

    const ringGradId = !dHasValid
      ? dCaloIn > 0
        ? `${svgPrefix}-ringGold`
        : dCaloOut > 0
        ? `${svgPrefix}-ringEmerald`
        : `${svgPrefix}-ringMuted`
      : rawRatio > 1
      ? `${svgPrefix}-ringCoral`
      : `${svgPrefix}-ringEmerald`;

    const dFormattedDate = (() => {
      try {
        return format(parseISO(dateStr), 'dd/MM/yyyy');
      } catch {
        return dateStr;
      }
    })();

    const dTitleLabel = (() => {
      if (dIsToday) return isVI ? 'Hôm nay' : 'Today';
      try {
        const yesterdayStr = format(addDays(parseISO(todayStr), -1), 'yyyy-MM-dd');
        const dayBeforeStr = format(addDays(parseISO(todayStr), -2), 'yyyy-MM-dd');
        if (dateStr === yesterdayStr) return isVI ? 'Hôm qua' : 'Yesterday';
        if (dateStr === dayBeforeStr) return isVI ? 'Hôm kia' : '2 days ago';
      } catch {}
      return isVI ? 'Theo ngày' : 'Daily';
    })();

    const dMacroBars = [
      {
        label: 'Protein',
        val: dProtein,
        ref: Math.max(1, activeGoals.targetProtein),
        bar: 'bg-gradient-to-r from-[#60A5FA] to-[#3B82F6]',
        text: 'text-sky-600 dark:text-[#60A5FA]',
      },
      {
        label: 'Carbs',
        val: dCarbs,
        ref: Math.max(1, activeGoals.targetCarbs),
        bar: 'bg-gradient-to-r from-[#FDE047] to-[#F59E0B]',
        text: 'text-amber-600 dark:text-[#FACC15]',
      },
      {
        label: 'Fats',
        val: dFats,
        ref: Math.max(1, activeGoals.targetFats),
        bar: 'bg-gradient-to-r from-[#FB923C] to-[#F97316]',
        text: 'text-orange-600 dark:text-[#FB923C]',
      },
      {
        label: 'Fiber',
        val: dFiber,
        ref: Math.max(1, activeGoals.targetFiber),
        bar: 'bg-gradient-to-r from-[#34D399] to-[#10B981]',
        text: 'text-emerald-600 dark:text-[#34D399]',
      },
    ];

    return (
      <div className="glass-card rounded-3xl p-4 sm:p-5 space-y-3.5 transition-colors w-full">
        {/* Top Row: Live Status + Date Stepper + WHOOP Refresh */}
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              {dIsToday && (
                <span className="w-2 h-2 rounded-full bg-[#22C55E] shadow-[0_0_8px_rgba(34,197,94,0.85)] flex-shrink-0" />
              )}
              <h2 className="text-xs font-semibold text-slate-800 dark:text-white uppercase tracking-wider truncate">
                {dTitleLabel}
              </h2>
              <span className="text-xs font-medium text-slate-400 dark:text-slate-400 tabular-nums">
                {dFormattedDate}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1 flex-shrink-0">
            {(whoopConnected || dHasWhoopData) && !isPreviewPane && (
              <button
                type="button"
                onClick={() => setShowWhoopModal(true)}
                className="px-2 py-1.5 rounded-xl glass-btn text-amber-600 dark:text-[#FACC15] text-[11px] font-medium flex items-center gap-1 active:scale-95"
                title={isVI ? 'Xem chi tiết WHOOP' : 'View WHOOP details'}
                aria-label={isVI ? 'Xem chi tiết WHOOP' : 'View WHOOP details'}
              >
                {isSyncingWhoop ? (
                  <RefreshCw className="w-3 h-3 animate-spin" />
                ) : (
                  <Watch className="w-3 h-3" strokeWidth={1.75} />
                )}
                <span className="hidden xs:inline">WHOOP</span>
              </button>
            )}

            {dLog && onEditLog && !isPreviewPane && (
              <button
                type="button"
                onClick={() => onEditLog(dLog)}
                className="p-1.5 rounded-xl glass-btn text-slate-600 dark:text-slate-200 active:scale-95"
                title={t.editTooltip}
              >
                <Edit2 className="w-3.5 h-3.5" strokeWidth={1.7} />
              </button>
            )}

            {!isPreviewPane && (
              <button
                type="button"
                onClick={() => setShowCalendarModal(true)}
                className="p-1.5 rounded-xl glass-btn text-slate-600 dark:text-slate-200 active:scale-95 flex items-center justify-center"
                title={isVI ? 'Lịch theo dõi' : 'Calendar'}
                aria-label={isVI ? 'Mở lịch theo dõi' : 'Open calendar'}
              >
                <Calendar className="w-3.5 h-3.5 text-amber-600 dark:text-[#FACC15]" strokeWidth={1.75} />
              </button>
            )}

            <div className="flex items-center rounded-xl bg-slate-900/[0.04] dark:bg-white/[0.05] p-0.5">
              <button
                type="button"
                disabled={isPreviewPane}
                onClick={() => shiftDay(-1)}
                className="p-1 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-white/10 transition"
                title={isVI ? 'Ngày trước' : 'Prev'}
                aria-label={isVI ? 'Ngày trước' : 'Previous day'}
              >
                <ChevronLeft className="w-3.5 h-3.5" strokeWidth={1.8} />
              </button>
              {!dIsToday && !isPreviewPane && (
                <button
                  type="button"
                  onClick={() => {
                    const w = viewportRef.current?.offsetWidth || cardWidth || 360;
                    commitSlideToDate(todayStr, -(w + CARD_GAP));
                  }}
                  className="px-1.5 text-[10px] font-semibold text-amber-600 dark:text-[#FACC15] hover:underline"
                >
                  {isVI ? 'Hôm nay' : 'Today'}
                </button>
              )}
              <button
                type="button"
                disabled={isPreviewPane || dateStr >= todayStr}
                onClick={() => shiftDay(1)}
                className="p-1 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-white/10 transition disabled:opacity-30"
                title={isVI ? 'Ngày sau' : 'Next'}
                aria-label={isVI ? 'Ngày sau' : 'Next day'}
              >
                <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.8} />
              </button>
            </div>
          </div>
        </div>

        {/* Hero Activity Ring + Calo-In / TDEE (flat inside outer card) */}
        <div className="pt-3 border-t border-slate-200/70 dark:border-white/[0.06] flex items-center gap-4">
          <div className="relative w-[116px] h-[116px] flex-shrink-0 flex items-center justify-center">
            <svg className="w-full h-full" viewBox="0 0 120 120">
              <defs>
                <linearGradient id={`${svgPrefix}-ringEmerald`} x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#4ADE80" />
                  <stop offset="100%" stopColor="#16A34A" />
                </linearGradient>
                <linearGradient id={`${svgPrefix}-ringGold`} x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#FDE047" />
                  <stop offset="100%" stopColor="#EAB308" />
                </linearGradient>
                <linearGradient id={`${svgPrefix}-ringCoral`} x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#FB7185" />
                  <stop offset="100%" stopColor="#E11D48" />
                </linearGradient>
                <linearGradient id={`${svgPrefix}-ringMuted`} x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#64748B" />
                  <stop offset="100%" stopColor="#475569" />
                </linearGradient>
              </defs>

              <circle
                cx="60"
                cy="60"
                r={radius}
                fill="none"
                className="stroke-slate-200/90 dark:stroke-white/[0.08]"
                strokeWidth="9.5"
              />
              <circle
                cx="60"
                cy="60"
                r={radius}
                fill="none"
                stroke={`url(#${ringGradId})`}
                strokeWidth="9.5"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                transform="rotate(-90 60 60)"
                style={{
                  transition: 'stroke-dashoffset 0.7s cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              />
              {overflowRatio > 0 && (
                <circle
                  cx="60"
                  cy="60"
                  r={innerRadius}
                  fill="none"
                  stroke="#FB7185"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  strokeDasharray={innerCircumference}
                  strokeDashoffset={innerDashOffset}
                  transform="rotate(-90 60 60)"
                  style={{
                    transition: 'stroke-dashoffset 0.7s cubic-bezier(0.22, 1, 0.36, 1)',
                  }}
                />
              )}
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2 tabular-nums">
              <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 leading-tight">
                {!dHasValid
                  ? (dHasNutrition ? (isVI ? 'Chờ TDEE' : 'No TDEE') : dCaloOut > 0 ? (isVI ? 'Chờ ăn' : 'No In') : (isVI ? 'Cân bằng' : 'Balance'))
                  : dIsEstTdee
                  ? (isVI ? (dIsDeficit ? 'Tạm thâm' : 'Tạm dư') : (dIsDeficit ? 'Est. Def' : 'Est. Sur'))
                  : dIsDeficit
                  ? t.deficitLabel
                  : t.surplusLabel}
              </span>
              <span
                className={`text-lg font-semibold leading-tight tracking-tight ${
                  !dHasValid
                    ? 'text-slate-500 dark:text-slate-300'
                    : rawRatio > 1
                    ? 'text-rose-600 dark:text-[#FB7185]'
                    : 'text-emerald-600 dark:text-[#4ADE80]'
                }`}
              >
                {!dHasValid
                  ? '--'
                  : `${dIsDeficit ? '-' : '+'}${Math.abs(dNet).toLocaleString(numLoc)}`}
              </span>
              <span className="text-[9px] font-normal text-slate-400 dark:text-slate-400">
                {dHasValid ? `${Math.round(rawRatio * 100)}% TDEE` : 'kcal'}
              </span>
            </div>
          </div>

          <div className="flex-1 min-w-0 space-y-2.5 tabular-nums">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <span className="w-2 h-2 rounded-full bg-[#F59E0B] shadow-[0_0_8px_rgba(245,158,11,0.75)]" />
                  <span>{isVI ? 'Nạp vào' : 'Intake'}</span>
                </div>
                <div className="text-[19px] font-semibold text-slate-900 dark:text-white leading-tight mt-0.5">
                  {dHasNutrition ? (
                    <>
                      {dCaloIn.toLocaleString(numLoc)}{' '}
                      <span className="text-[11px] font-normal text-slate-400">kcal</span>
                    </>
                  ) : (
                    <span className="text-slate-400 dark:text-slate-500 text-base font-medium">
                      -- <span className="text-[11px] font-normal">{isVI ? 'chưa ghi' : 'not logged'}</span>
                    </span>
                  )}
                </div>
              </div>

              {dMeals.length > 0 && (
                <button
                  type="button"
                  disabled={isPreviewPane}
                  onClick={() => setShowMealsModal(true)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-xl text-xs font-semibold bg-emerald-500/12 text-emerald-700 dark:text-[#4ADE80] border border-emerald-500/35 hover:bg-emerald-500/20 active:scale-95 transition flex-shrink-0"
                  title={isVI ? `Xem & sửa ${dMeals.length} bữa ăn` : `View & edit ${dMeals.length} meals`}
                >
                  <Utensils className="w-3.5 h-3.5" strokeWidth={2} />
                  <span>{dMeals.length}</span>
                </button>
              )}
            </div>

            <div className="h-px bg-slate-200/70 dark:bg-white/[0.08]" />

            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <span className="w-2 h-2 rounded-full bg-[#F43F5E] shadow-[0_0_8px_rgba(244,63,94,0.75)]" />
                  <span>TDEE</span>
                  {dIsEstTdee && (
                    <span className="text-[9px] font-normal normal-case tracking-normal text-slate-400 dark:text-slate-400">
                      ({isVI ? `đến ${dLiveTdee.timeLabel}` : `by ${dLiveTdee.timeLabel}`})
                    </span>
                  )}
                </div>
                <div className="text-[19px] font-semibold text-slate-900 dark:text-white leading-tight mt-0.5">
                  {dCaloOut > 0 ? (
                    <>
                      {dIsEstTdee ? `~${dCaloOut.toLocaleString(numLoc)}` : dCaloOut.toLocaleString(numLoc)}{' '}
                      <span className="text-[11px] font-normal text-slate-400">kcal</span>
                    </>
                  ) : (
                    <span className="text-slate-400 dark:text-slate-500 text-base font-medium">
                      -- <span className="text-[11px] font-normal">{isVI ? 'chưa ghi' : 'not logged'}</span>
                    </span>
                  )}
                </div>
              </div>

              {dTdeeSourceLabel && (
                dTdeeSourceLabel === 'WHOOP' && !isPreviewPane ? (
                  <button
                    type="button"
                    onClick={() => setShowWhoopModal(true)}
                    title={isVI ? 'Xem chi tiết WHOOP' : 'View WHOOP details'}
                    className="text-[9px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full border flex-shrink-0 bg-amber-500/15 text-amber-700 dark:text-[#FACC15] border-amber-500/30 hover:bg-amber-500/25 active:scale-95 transition"
                  >
                    {dTdeeSourceLabel}
                  </button>
                ) : (
                  <span
                    title={
                      isVI
                        ? 'Tổng TDEE đã bao gồm cả năng lượng tập luyện (không cộng trùng)'
                        : 'Total TDEE already includes workout burn (not double-counted)'
                    }
                    className={`text-[9px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full border flex-shrink-0 ${
                      dIsEstTdee
                        ? 'bg-slate-500/12 text-slate-500 dark:text-slate-300 border-slate-400/25'
                        : 'bg-amber-500/15 text-amber-700 dark:text-[#FACC15] border-amber-500/30'
                    }`}
                  >
                    {dTdeeSourceLabel}
                  </span>
                )
              )}
            </div>
          </div>
        </div>

        {/* Borderless Macro Progress Bars with Achieved / Goal & Target Edit Trigger */}
        <div className="pt-3 border-t border-slate-200/70 dark:border-white/[0.06] space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              {isVI ? 'Dinh dưỡng' : 'Nutrition'}
            </span>
            {onSaveGoals && !isPreviewPane && (
              <button
                type="button"
                onClick={() => setShowGoalsModal(true)}
                className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-600 dark:text-[#FACC15] hover:opacity-80 active:scale-95 transition"
                title={isVI ? 'Mục tiêu cá nhân' : 'Personal Goals'}
              >
                <SlidersHorizontal className="w-3 h-3" strokeWidth={1.9} />
                <span>{isVI ? 'Mục tiêu' : 'Goals'}</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-2.5 tabular-nums">
            {dMacroBars.map(m => {
              const pct = Math.min(100, Math.round((m.val / m.ref) * 100));
              return (
                <div key={m.label} className="space-y-1">
                  <div className="flex items-baseline justify-between text-[11px] gap-1">
                    <span className="font-medium text-slate-500 dark:text-slate-400">{m.label}</span>
                    <span className={`font-semibold text-xs ${m.text}`}>
                      {m.val}
                      <span className="text-[10px] font-normal text-slate-400 dark:text-slate-500">
                        /{m.ref} g
                      </span>
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-200/80 dark:bg-white/[0.09] overflow-hidden">
                    <div
                      className={`h-full rounded-full ${m.bar} transition-all duration-500`}
                      style={{ width: `${m.val > 0 ? Math.max(6, pct) : 0}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Minimal Workout Strain Row with Harmonized Gold Octagon Badge */}
        <div className="pt-3 border-t border-slate-200/70 dark:border-white/[0.06] flex items-center justify-between gap-2 tabular-nums">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 min-w-0">
            <WhoopBadgeIcon icon={Dumbbell} tone="gold" shape="octagon" size="sm" />
            <span className="truncate">
              {isVI ? 'Tập luyện' : 'Workout'}
              {dLog?.workouts && dLog.workouts.length > 0 && (
                <span className="ml-1.5 text-[10px] font-semibold text-amber-600 dark:text-[#FACC15]">
                  ({dLog.workouts.length})
                </span>
              )}
            </span>
          </div>
          <div className="flex items-center gap-2.5 text-xs flex-shrink-0">
            <span className="font-mono font-semibold text-amber-600 dark:text-[#FACC15]">
              {formatWorkoutDurationHMS(wDur)}
            </span>
            <span className="text-slate-300 dark:text-white/15">|</span>
            <span className="font-medium text-slate-600 dark:text-slate-300">
              ~{wCal.toLocaleString(numLoc)} kcal
            </span>
            {onQuickAddWorkout && !isPreviewPane && (
              <button
                type="button"
                onClick={() => onQuickAddWorkout(dateStr)}
                className="p-1.5 rounded-xl glass-btn text-amber-600 dark:text-[#FACC15] active:scale-95"
                title={isVI ? 'Thêm / sửa buổi tập' : 'Add or edit workout'}
                aria-label={isVI ? 'Thêm buổi tập' : 'Add workout'}
              >
                <Plus className="w-3.5 h-3.5" strokeWidth={2.2} />
              </button>
            )}
          </div>
        </div>

        {!dHasAny && (
          <p className="text-[11px] text-center text-slate-400 dark:text-slate-400 font-normal">
            {isVI ? 'Chưa có dữ liệu' : 'No entries'}
          </p>
        )}
      </div>
    );
  };

  const activeDayLog = logs.find(l => l.date === selectedDate && !l.deletedAt);
  const activeDayBalance = getDayBalanceStatus(selectedDate, activeDayLog, todayStr, profile, now);
  const activeLiveTdee = estimateRealtimeTdee(profile, activeDayLog?.workoutCalo || 0, now);
  const activeFormattedDate = (() => {
    try {
      return format(parseISO(selectedDate), 'dd/MM/yyyy');
    } catch {
      return selectedDate;
    }
  })();

  const prevDateStr = format(addDays(parseISO(selectedDate), -1), 'yyyy-MM-dd');
  const nextDateStr = format(addDays(parseISO(selectedDate), 1), 'yyyy-MM-dd');
  const showIncomingLeft = dragPx > 0;
  const showIncomingRight = dragPx < 0 && selectedDate < todayStr;
  const trackTransition = isAnimating
    ? 'transform 250ms cubic-bezier(0.22, 1, 0.36, 1)'
    : 'none';
  const gapShift = (cardWidth || 360) + CARD_GAP;

  return (
    <>
      <div
        ref={viewportRef}
        data-no-tab-swipe="true"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={() => {
          touchStartRef.current = null;
          swipeAxisRef.current = null;
          setIsAnimating(true);
          setDragPx(0);
          transitionTimerRef.current = window.setTimeout(() => {
            transitionTimerRef.current = null;
            setIsAnimating(false);
          }, 220);
        }}
        className="relative overflow-hidden rounded-3xl mb-4 touch-pan-y select-none sm:select-auto"
      >
        {/* Incoming Previous Day (slides in from left while dragging right) */}
        {showIncomingLeft && (
          <div
            className="absolute inset-x-0 top-0 w-full pointer-events-none will-change-transform"
            style={{
              transform: `translate3d(${dragPx - gapShift}px, 0, 0)`,
              transition: trackTransition,
            }}
          >
            {renderDayCard(prevDateStr, 'prev', true)}
          </div>
        )}

        {/* Active Day Card (tracks 1:1 with user's horizontal drag) */}
        <div
          className="relative w-full will-change-transform"
          style={{
            transform: dragPx !== 0 || isAnimating ? `translate3d(${dragPx}px, 0, 0)` : undefined,
            transition: trackTransition,
          }}
        >
          {renderDayCard(selectedDate, 'active', false)}
        </div>

        {/* Incoming Next Day (slides in from right while dragging left) */}
        {showIncomingRight && (
          <div
            className="absolute inset-x-0 top-0 w-full pointer-events-none will-change-transform"
            style={{
              transform: `translate3d(${dragPx + gapShift}px, 0, 0)`,
              transition: trackTransition,
            }}
          >
            {renderDayCard(nextDateStr, 'next', true)}
          </div>
        )}
      </div>

      {/* Meals Breakdown & Inline Editor Bottom Sheet */}
      {showMealsModal && activeDayLog && (activeDayLog.meals || []).length > 0 && (
        <MealsDetailModal
          log={activeDayLog}
          dateTitle={activeFormattedDate}
          language={language}
          onUpdateLog={onUpdateLog}
          onClose={() => setShowMealsModal(false)}
        />
      )}

      {/* Editable Daily Macro Targets Modal */}
      {showGoalsModal && onSaveGoals && (
        <GoalsEditModal
          goals={activeGoals}
          language={language}
          onSave={onSaveGoals}
          onClose={() => setShowGoalsModal(false)}
        />
      )}

      {/* Overview Calendar Picker with Deficit (green) / Surplus (red) Dots */}
      {showCalendarModal && (
        <OverviewCalendarModal
          selectedDate={selectedDate}
          todayStr={todayStr}
          logs={logs}
          profile={profile}
          now={now}
          language={language}
          onSelectDate={pickedDate => {
            setShowCalendarModal(false);
            if (!pickedDate || pickedDate === selectedDate) return;
            const safeVal = pickedDate > todayStr ? todayStr : pickedDate;
            const w = viewportRef.current?.offsetWidth || cardWidth || 360;
            const dir = safeVal < selectedDate ? 1 : -1;
            commitSlideToDate(safeVal, dir * (w + CARD_GAP));
          }}
          onClose={() => setShowCalendarModal(false)}
        />
      )}

      {/* WHOOP Daily Summary Modal (Total Calories, Steps, Expandable Workouts) */}
      {showWhoopModal && (
        <WhoopDetailModal
          log={activeDayLog}
          dateStr={selectedDate}
          formattedDate={activeFormattedDate}
          effectiveCaloOut={activeDayBalance.effectiveCaloOut}
          isEstimatedTdee={activeDayBalance.isEstTdee}
          timeLabel={activeLiveTdee.timeLabel}
          whoopConnected={whoopConnected}
          isSyncingWhoop={isSyncingWhoop}
          onRefreshWhoop={onRefreshWhoop}
          language={language}
          onClose={() => setShowWhoopModal(false)}
        />
      )}
    </>
  );
};
