import React from 'react';
import {
  Calendar,
  ChefHat,
  ChevronLeft,
  ChevronRight,
  Flame,
  Scale,
  Timer,
  Trophy,
} from 'lucide-react';
import { ChartsPeriodMode, Language } from '../../types/health';
import {
  HighlightBadgeItem,
  PeriodKpiStats,
} from '../../utils/achievementBadges';
import { CalendarPeriodBounds } from '../../utils/dateUtils';
import { resolveChainBadgeArtwork, resolveSpecialBadgeArtwork } from '../../utils/badgeArtworkResolver';
import { OpticalGlassBadge } from '../common/OpticalGlassBadge';

interface ChartsPeriodSummaryProps {
  mode: ChartsPeriodMode;
  onChangeMode: (mode: ChartsPeriodMode) => void;
  bounds: CalendarPeriodBounds;
  onStepPeriod: (delta: number) => void;
  onResetCurrent: () => void;
  latestDataHint?: { label: string; onJump: () => void } | null;
  kpiStats: PeriodKpiStats;
  yearHighlights: {
    allInYear: HighlightBadgeItem[];
    topInYear: HighlightBadgeItem[];
  };
  onInspectHighlight: (item: HighlightBadgeItem) => void;
  onViewAllYearHighlights: (year: number) => void;
  language?: Language;
}

export const ChartsPeriodSummary: React.FC<ChartsPeriodSummaryProps> = ({
  mode,
  onChangeMode,
  bounds,
  onStepPeriod,
  onResetCurrent,
  latestDataHint,
  kpiStats,
  yearHighlights,
  onInspectHighlight,
  onViewAllYearHighlights,
  language = 'vi',
}) => {
  const isVI = language === 'vi';
  const numLoc = isVI ? 'vi-VN' : 'en-US';

  const modeTabs: { id: ChartsPeriodMode; label: string }[] = [
    { id: 'week', label: isVI ? 'Tuần' : 'Week' },
    { id: 'month', label: isVI ? 'Tháng' : 'Month' },
    { id: 'year', label: isVI ? 'Năm' : 'Year' },
  ];

  const periodLabel = isVI ? bounds.labelVi : bounds.labelEn;

  const formatDateDMY = (dateStr?: string) => {
    if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return '';
    return dateStr.split('-').reverse().join('/');
  };

  // Strict 4-KPI contract (NEVER add "Số ngày ghi nhật ký" or "Số buổi vận động" cards)
  const kpiCards: {
    id: string;
    label: string;
    value: string;
    subtext?: string;
    icon: React.ReactNode;
    accentClass: string;
  }[] = [
    {
      id: 'workout-duration',
      label: isVI ? 'Thời gian vận động' : 'Activity Time',
      value: kpiStats.workoutDurationFormatted,
      icon: <Timer className="w-4 h-4 text-violet-500 dark:text-violet-400" strokeWidth={1.9} />,
      accentClass: 'bg-violet-500/12 border-violet-500/20',
    },
    {
      id: 'home-cooked',
      label: isVI ? 'Bữa tự nấu' : 'Home Cooked',
      value: `${kpiStats.homeCookedMealsCount.toLocaleString(numLoc)} ${isVI ? 'bữa' : 'meals'}`,
      icon: <ChefHat className="w-4 h-4 text-amber-600 dark:text-[#FACC15]" strokeWidth={1.9} />,
      accentClass: 'bg-amber-500/12 border-amber-500/20',
    },
    {
      id: 'workout-calo',
      label: isVI ? 'Calo tập luyện' : 'Workout Burn',
      value:
        kpiStats.workoutCaloStatus === 'missing' || kpiStats.workoutCaloTotal === null
          ? '—'
          : `${kpiStats.workoutCaloTotal.toLocaleString(numLoc)} kcal`,
      subtext:
        kpiStats.workoutCaloStatus === 'missing'
          ? isVI
            ? 'Thiếu dữ liệu'
            : 'Missing kcal'
          : kpiStats.workoutCaloStatus === 'partial'
          ? isVI
            ? `Thiếu ${kpiStats.workoutCaloMissingCount} buổi`
            : `${kpiStats.workoutCaloMissingCount} missing`
          : undefined,
      icon: <Flame className="w-4 h-4 text-emerald-600 dark:text-[#4ADE80]" strokeWidth={1.9} />,
      accentClass: 'bg-emerald-500/12 border-emerald-500/20',
    },
    {
      id: 'balanced-macros',
      label: isVI ? 'Ngày cân đối 4 nhóm chất' : 'Balanced Macro Days',
      value: !kpiStats.balancedMacroDaysConfigured
        ? '—'
        : `${kpiStats.balancedMacroDaysCount.toLocaleString(numLoc)} ${isVI ? 'ngày' : 'days'}`,
      subtext: !kpiStats.balancedMacroDaysConfigured
        ? isVI
          ? 'Chưa thiết lập'
          : 'Unconfigured'
        : undefined,
      icon: <Scale className="w-4 h-4 text-sky-600 dark:text-[#38BDF8]" strokeWidth={1.9} />,
      accentClass: 'bg-sky-500/12 border-sky-500/20',
    },
  ];

  return (
    <div className="space-y-3.5">
      {/* Mode Switcher (Tuần / Tháng / Năm) + Prev / Next Navigation */}
      <div className="glass-card rounded-2xl p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="grid grid-cols-3 gap-1 bg-slate-900/[0.04] dark:bg-white/[0.04] p-1 rounded-xl w-full sm:w-auto sm:min-w-[240px]">
            {modeTabs.map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => onChangeMode(tab.id)}
                className={`py-1.5 px-3 rounded-lg text-xs transition ${
                  mode === tab.id
                    ? 'glass-btn-primary font-semibold'
                    : 'text-slate-600 dark:text-slate-300 font-medium hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-1.5 w-full sm:w-auto">
            {bounds.offset !== 0 && (
              <button
                type="button"
                onClick={onResetCurrent}
                className="text-[11px] font-semibold px-2.5 py-1.5 rounded-xl glass-btn text-amber-600 dark:text-[#FACC15] active:scale-95"
              >
                {isVI ? 'Hiện tại' : 'Current'}
              </button>
            )}
            <div className="flex items-center gap-1 glass-subcard rounded-xl p-1 flex-1 sm:flex-initial justify-between">
              <button
                type="button"
                onClick={() => onStepPeriod(-1)}
                className="p-1.5 rounded-lg hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.08] text-slate-700 dark:text-slate-200 active:scale-90 transition"
                aria-label={isVI ? 'Kỳ trước' : 'Previous period'}
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-2 text-xs font-semibold text-slate-900 dark:text-white tabular-nums text-center truncate">
                {periodLabel}
              </span>
              <button
                type="button"
                onClick={() => onStepPeriod(1)}
                className="p-1.5 rounded-lg hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.08] text-slate-700 dark:text-slate-200 active:scale-90 transition"
                aria-label={isVI ? 'Kỳ sau' : 'Next period'}
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {latestDataHint && kpiStats.daysLogged === 0 && (
          <div className="flex items-center justify-between gap-2 rounded-xl bg-amber-500/10 border border-amber-500/20 px-3 py-2 text-[11px]">
            <span className="text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-amber-600 dark:text-[#FACC15]" />
              {isVI ? 'Chưa có dữ liệu trong kỳ này.' : 'No logs in this period.'}
            </span>
            <button
              type="button"
              onClick={latestDataHint.onJump}
              className="font-semibold text-amber-600 dark:text-[#FACC15] hover:underline whitespace-nowrap"
            >
              {latestDataHint.label}
            </button>
          </div>
        )}

        {/* Reusable 4-KPI Summary Block (2x2 mobile, 4 cols desktop) */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 tabular-nums">
          {kpiCards.map(card => (
            <div
              key={card.id}
              className="glass-subcard rounded-xl p-3 flex flex-col justify-between gap-1.5 min-w-0"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 leading-snug">
                  {card.label}
                </span>
                <span className={`w-7 h-7 rounded-lg border flex items-center justify-center flex-shrink-0 ${card.accentClass}`}>
                  {card.icon}
                </span>
              </div>
              <div className="min-w-0">
                <p className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight truncate">
                  {card.value}
                </p>
                {card.subtext && (
                  <p className="text-[10px] font-medium text-amber-600 dark:text-amber-300 mt-0.5 truncate">
                    {card.subtext}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Dấu ấn trong năm (Strictly visible in Year mode ONLY) */}
      {mode === 'year' && (
        <div className="glass-card rounded-2xl p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Trophy className="w-4 h-4 text-amber-600 dark:text-[#FACC15] flex-shrink-0" strokeWidth={1.9} />
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-200 truncate">
                {isVI ? `Dấu ấn trong năm ${bounds.year}` : `${bounds.year} Highlights`}
              </h3>
            </div>
            {yearHighlights.allInYear.length > 0 && (
              <button
                type="button"
                onClick={() => onViewAllYearHighlights(bounds.year)}
                className="text-[11px] font-semibold text-amber-600 dark:text-[#FACC15] flex items-center gap-0.5 hover:underline whitespace-nowrap"
              >
                <span>
                  {isVI
                    ? `Xem tất cả (${yearHighlights.allInYear.length})`
                    : `View all (${yearHighlights.allInYear.length})`}
                </span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {yearHighlights.topInYear.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-1">
              {isVI
                ? `Chưa có thành tích xác thực trong năm ${bounds.year}.`
                : `No verified achievements unlocked in ${bounds.year}.`}
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {yearHighlights.topInYear.map(item => {
                const artwork =
                  item.kind === 'chain' && item.chainId
                    ? resolveChainBadgeArtwork({
                        chainId: item.chainId,
                        group: item.group as any,
                        level: item.level,
                        unlocked: true,
                      })
                    : resolveSpecialBadgeArtwork({
                        specialId: item.specialId || item.id,
                        unlocked: true,
                      });
                const itemLabel =
                  item.kind === 'chain'
                    ? `${item.title}, ${item.milestoneLabel}, ${isVI ? 'đã mở khóa' : 'unlocked'}`
                    : `${item.title}, ${isVI ? 'huy hiệu đặc biệt, đã mở khóa' : 'special badge, unlocked'}`;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-label={itemLabel}
                    onClick={() => onInspectHighlight(item)}
                    className="text-left glass-subcard rounded-xl p-2.5 flex items-center gap-2.5 hover:border-amber-500/45 transition active:scale-[0.98] min-w-0"
                  >
                    <OpticalGlassBadge
                      artwork={artwork}
                      alt={item.title}
                      size={48}
                      isExtended={Boolean(item.isExtended)}
                      milestoneThreshold={item.isExtended ? item.target : undefined}
                      decorative
                    />
                    <div className="flex-1 min-w-0 space-y-0.5">
                      <p className="text-xs font-semibold text-slate-900 dark:text-white leading-snug line-clamp-2">
                        {item.title}
                      </p>
                      <p className="text-[11px] font-medium text-amber-600 dark:text-[#FACC15] tabular-nums truncate">
                        {item.kind === 'chain'
                          ? item.milestoneLabel
                          : isVI
                          ? 'Đặc biệt'
                          : 'Special'}
                      </p>
                      {item.unlockedDate && (
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {formatDateDMY(item.unlockedDate)}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
