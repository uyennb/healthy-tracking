import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Activity,
  Award,
  BarChart3,
  Bike,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChefHat,
  ChevronLeft,
  ChevronRight,
  Compass,
  Crown,
  Download,
  Dumbbell,
  Flame,
  Footprints,
  Gem,
  Heart,
  Lock,
  Mountain,
  Play,
  Repeat,
  RotateCcw,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  Sunrise,
  Target,
  Timer,
  Trophy,
  Utensils,
  Watch,
  Zap,
  LucideIcon,
} from 'lucide-react';
import { DailyLog, Language, UserGoals, UserProfile } from '../../types/health';
import {
  BADGE_GROUP_META,
  BadgeGroupId,
  BadgeIconKey,
  BadgeSectionId,
} from '../../config/achievementsConfig';
import {
  AchievementBadge,
  ChainEvaluationSummary,
  SpecialBadgeEvaluation,
  evaluateBadges,
} from '../../utils/achievementBadges';
import {
  generateBadgeShareImage,
  shareOrDownloadBadgeCard,
} from '../../utils/badgeShareImage';
import { WhoopBadgeIcon } from '../common/WhoopBadgeIcon';
import { GoalsEditModal } from '../dashboard/TodayOverviewCard';

interface BadgesShowcaseProps {
  logs: DailyLog[];
  profile: UserProfile;
  goals?: UserGoals;
  onSaveGoals?: (nextGoals: UserGoals) => void;
  language: Language;
}

type FilterMode = 'all' | 'unlocked' | 'next' | BadgeSectionId;

const ICON_MAP: Record<BadgeIconKey, LucideIcon> = {
  target: Target,
  compass: Compass,
  dumbbell: Dumbbell,
  flame: Flame,
  calendar: Calendar,
  'check-circle': CheckCircle2,
  repeat: Repeat,
  play: Play,
  activity: Activity,
  sparkles: Sparkles,
  timer: Timer,
  'chef-hat': ChefHat,
  'book-open': BookOpen,
  sunrise: Sunrise,
  'rotate-ccw': RotateCcw,
  utensils: Utensils,
  heart: Heart,
  'bar-chart-3': BarChart3,
  watch: Watch,
  award: Award,
  crown: Crown,
  gem: Gem,
  star: Star,
  trophy: Trophy,
  shield: ShieldCheck,
  zap: Zap,
  bike: Bike,
  footprints: Footprints,
  mountain: Mountain,
};

function useHorizontalBackSwipe(active: boolean, onBack: () => void) {
  const [dragX, setDragX] = useState(0);
  const gestureRef = useRef<{
    x: number;
    y: number;
    time: number;
    locked: 'x' | 'y' | null;
  } | null>(null);

  useEffect(() => {
    setDragX(0);
    gestureRef.current = null;
  }, [active]);

  const hasInnerHorizontalScroll = (target: EventTarget | null, root: HTMLElement): boolean => {
    if (!(target instanceof HTMLElement)) return false;
    let node: HTMLElement | null = target;
    while (node && node !== root) {
      if (node.scrollWidth > node.clientWidth + 2) {
        const ov = window.getComputedStyle(node).overflowX;
        if (ov === 'auto' || ov === 'scroll') return true;
      }
      node = node.parentElement;
    }
    return false;
  };

  const handlers = {
    'data-no-tab-swipe': 'true',
    onTouchStart: (e: React.TouchEvent<HTMLDivElement>) => {
      e.stopPropagation();
      if (e.touches.length !== 1 || hasInnerHorizontalScroll(e.target, e.currentTarget)) {
        gestureRef.current = null;
        return;
      }
      gestureRef.current = {
        x: e.touches[0].clientX,
        y: e.touches[0].clientY,
        time: Date.now(),
        locked: null,
      };
    },
    onTouchMove: (e: React.TouchEvent<HTMLDivElement>) => {
      e.stopPropagation();
      const st = gestureRef.current;
      if (!st || e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - st.x;
      const dy = e.touches[0].clientY - st.y;
      if (!st.locked) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        st.locked = Math.abs(dx) > Math.abs(dy) * 1.15 ? 'x' : 'y';
      }
      if (st.locked === 'x') {
        setDragX(dx > 0 ? dx : 0);
      }
    },
    onTouchEnd: (e: React.TouchEvent<HTMLDivElement>) => {
      e.stopPropagation();
      const st = gestureRef.current;
      gestureRef.current = null;
      if (!st || st.locked !== 'x') {
        setDragX(0);
        return;
      }
      const touch = e.changedTouches[0];
      const dx = touch ? touch.clientX - st.x : 0;
      const dt = Math.max(1, Date.now() - st.time);
      const vx = dx / dt;
      setDragX(0);
      if (dx >= 68 || (dx >= 30 && vx > 0.35)) {
        onBack();
      }
    },
    onTouchCancel: (e: React.TouchEvent<HTMLDivElement>) => {
      e.stopPropagation();
      gestureRef.current = null;
      setDragX(0);
    },
  };

  const swipeStyle: React.CSSProperties =
    dragX > 0
      ? { transform: `translateX(${dragX}px)`, transition: 'none' }
      : { transform: 'translateX(0px)', transition: 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)' };

  return { handlers, swipeStyle };
}

type SelectedDetailState =
  | { kind: 'chain'; chainId: string; level?: number }
  | { kind: 'special'; specialId: string }
  | null;

export const BadgesShowcase: React.FC<BadgesShowcaseProps> = ({
  logs,
  profile,
  goals,
  onSaveGoals,
  language,
}) => {
  const isVI = language === 'vi';
  const heroMedallionRef = useRef<HTMLDivElement>(null);

  const summary = useMemo(
    () =>
      evaluateBadges({
        logs,
        profile,
        goals,
        language,
      }),
    [logs, profile, goals, language]
  );

  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [showAllModal, setShowAllModal] = useState(false);
  const [showTierPreview, setShowTierPreview] = useState(false);
  const [selectedDetail, setSelectedDetail] = useState<SelectedDetailState>(null);
  const [showGoalsConfigModal, setShowGoalsConfigModal] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportNote, setExportNote] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedDetail && !showAllModal) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [selectedDetail, showAllModal]);

  const allBadgesSwipe = useHorizontalBackSwipe(showAllModal, () => setShowAllModal(false));
  const detailBadgeSwipe = useHorizontalBackSwipe(Boolean(selectedDetail), () => {
    setSelectedDetail(null);
    setExportNote(null);
  });

  // Top 2-3 "Up Next" chains strictly excluding completed, unconfigured, or zero-progress chains
  const upNextChains = useMemo(() => {
    return summary.chains
      .filter(
        c =>
          !c.isCompleted &&
          !c.needsConfig &&
          c.nextTier !== null &&
          c.currentValue > 0 &&
          !c.nextTier.unlocked
      )
      .sort((a, b) => (b.nextTier?.progressPct || 0) - (a.nextTier?.progressPct || 0))
      .slice(0, 3);
  }, [summary.chains]);

  // Compact 4-badge preview directly inside Profile card
  const featuredChains = useMemo(() => {
    const unlocked = summary.chains
      .filter(c => c.highestUnlockedLevel > 0)
      .sort((a, b) => b.highestUnlockedLevel - a.highestUnlockedLevel);
    const inProgress = summary.chains
      .filter(c => c.highestUnlockedLevel === 0 && !c.needsConfig && c.currentValue > 0)
      .sort((a, b) => (b.nextTier?.progressPct || 0) - (a.nextTier?.progressPct || 0));
    const rest = summary.chains;

    const picked: ChainEvaluationSummary[] = [];
    const seen = new Set<string>();
    for (const c of [...unlocked, ...inProgress, ...rest]) {
      if (seen.has(c.config.id)) continue;
      picked.push(c);
      seen.add(c.config.id);
      if (picked.length >= 4) break;
    }
    return picked;
  }, [summary.chains]);

  const activeChainDetail = useMemo(() => {
    if (!selectedDetail || selectedDetail.kind !== 'chain') return null;
    const chain = summary.chains.find(c => c.config.id === selectedDetail.chainId) || null;
    if (!chain) return null;
    const focusedTier =
      (selectedDetail.level
        ? chain.tiers.find(t => t.level === selectedDetail.level)
        : null) || chain.currentBadge;
    return { chain, focusedTier };
  }, [selectedDetail, summary.chains]);

  const activeSpecialDetail = useMemo(() => {
    if (!selectedDetail || selectedDetail.kind !== 'special') return null;
    return summary.specialBadges.find(s => s.id === selectedDetail.specialId) || null;
  }, [selectedDetail, summary.specialBadges]);

  const filteredChains = useMemo(() => {
    if (filterMode === 'special') return [];
    if (filterMode === 'unlocked') return summary.chains.filter(c => c.highestUnlockedLevel > 0);
    if (filterMode === 'next') return upNextChains;
    if (
      filterMode === 'nutrition' ||
      filterMode === 'habit' ||
      filterMode === 'workout' ||
      filterMode === 'kitchen'
    ) {
      return summary.chains.filter(c => c.group === filterMode);
    }
    return summary.chains;
  }, [summary.chains, upNextChains, filterMode]);

  const filteredSpecials = useMemo(() => {
    if (filterMode === 'all' || filterMode === 'special') return summary.specialBadges;
    if (filterMode === 'unlocked') return summary.specialBadges.filter(s => s.unlocked);
    return [];
  }, [summary.specialBadges, filterMode]);

  const formatDateDMY = (dateStr?: string) => {
    if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return '';
    return dateStr.split('-').reverse().join('/');
  };

  const levelWord = (lvl: number) => (isVI ? `Cấp ${lvl}` : `Level ${lvl}`);

  const buildSharePayload = (): AchievementBadge | null => {
    if (activeChainDetail) {
      return activeChainDetail.focusedTier;
    }
    if (activeSpecialDetail) {
      return {
        id: activeSpecialDetail.id,
        trackId: 'special',
        level: 1,
        maxLevel: 1,
        target: 1,
        currentValue: activeSpecialDetail.unlocked ? 1 : 0,
        category: 'habit',
        shape: activeSpecialDetail.shape,
        tone: activeSpecialDetail.tone,
        iconKey: activeSpecialDetail.iconKey,
        title: activeSpecialDetail.title,
        subtitle: activeSpecialDetail.conditionText,
        criteriaDetail: activeSpecialDetail.conditionText,
        unitLabel: isVI ? 'đặc biệt' : 'special',
        heroMetric: isVI ? 'ĐẶC BIỆT' : 'SPECIAL',
        unlocked: activeSpecialDetail.unlocked,
        achievedInLiveData: activeSpecialDetail.achievedInLiveData,
        progressPct: activeSpecialDetail.unlocked ? 100 : 0,
        progressLabel: activeSpecialDetail.unlocked
          ? isVI ? 'Đã mở khóa' : 'Unlocked'
          : isVI ? 'Chưa mở khóa' : 'Locked',
        unlockedDate: activeSpecialDetail.unlockedDate,
        unlockedAt: activeSpecialDetail.unlockedAt,
      };
    }
    return null;
  };

  const handleShareOrDownload = async (preferShareSheet: boolean) => {
    const shareTarget = buildSharePayload();
    if (!shareTarget || isExporting) return;
    setExportNote(null);
    setIsExporting(true);
    try {
      const heroSvg = heroMedallionRef.current?.querySelector('svg.whoop-badge-symbol') as SVGSVGElement | null;
      const card = await generateBadgeShareImage(
        shareTarget,
        summary as any,
        profile.name || 'NutriFit',
        language,
        heroSvg
      );
      const result = await shareOrDownloadBadgeCard(card, shareTarget, preferShareSheet);
      if (result === 'shared') {
        setExportNote(isVI ? 'Đã mở bảng chia sẻ!' : 'Share sheet opened!');
      } else if (result === 'downloaded') {
        setExportNote(isVI ? 'Đã tải ảnh PNG thành tích!' : 'Badge PNG downloaded!');
      }
    } catch (err) {
      console.error('Badge export error:', err);
      setExportNote(isVI ? 'Xuất ảnh thất bại, vui lòng thử lại.' : 'Export failed, please retry.');
    } finally {
      setIsExporting(false);
    }
  };

  const getChainDirectMetric = (chain: ChainEvaluationSummary): { label: string; value: string }[] => {
    const id = chain.config.id;
    if (id === 'target-hit') {
      return [
        {
          label: isVI ? 'Số ngày đạt' : 'Qualified days',
          value: `${summary.targetHitDays} ${chain.unitLabel}`,
        },
      ];
    }
    if (id === 'perfect-balance') {
      return [
        {
          label: isVI ? 'Ngày cân bằng' : 'Balanced days',
          value: `${summary.perfectBalanceDays} ${chain.unitLabel}`,
        },
      ];
    }
    if (id === 'protein-foundation') {
      return [
        {
          label: isVI ? 'Ngày đủ đạm' : 'Protein days',
          value: `${summary.proteinFoundationDays} ${chain.unitLabel}`,
        },
      ];
    }
    if (id === 'daily-mark') {
      return [
        {
          label: isVI ? 'Ngày đã ghi' : 'Logged days',
          value: `${summary.dailyMarkDays} ${chain.unitLabel}`,
        },
        ...(summary.bestLoggingStreak > 0
          ? [
              {
                label: isVI ? 'Chuỗi tham khảo' : 'Streak (ref)',
                value: `${summary.bestLoggingStreak} ${chain.unitLabel}`,
              },
            ]
          : []),
      ];
    }
    if (id === 'complete-day') {
      return [
        {
          label: isVI ? 'Ngày trọn vẹn' : 'Complete days',
          value: `${summary.completeDaysCount} ${chain.unitLabel}`,
        },
      ];
    }
    if (id === 'keep-rhythm') {
      return [
        {
          label: isVI ? 'Tuần đạt (≥5 ngày)' : 'Qualified weeks',
          value: `${summary.keepRhythmWeeksCount} ${chain.unitLabel}`,
        },
        {
          label: isVI ? 'Tuần hiện tại' : 'Current week',
          value: `${summary.currentWeekProgressDays}/5 ${isVI ? 'ngày' : 'days'}`,
        },
      ];
    }
    if (id === 'in-the-groove') {
      return [
        {
          label: isVI ? 'Buổi hoàn thành' : 'Sessions',
          value: `${summary.totalWorkoutSessions} ${chain.unitLabel}`,
        },
      ];
    }
    if (id === 'always-moving') {
      return [
        {
          label: isVI ? 'Ngày vận động' : 'Active days',
          value: `${summary.activeDaysCount} ${chain.unitLabel}`,
        },
      ];
    }
    if (id === 'versatile-mover') {
      return [
        {
          label: isVI ? 'Số loại hoạt động' : 'Activity types',
          value: `${summary.activityTypes.length} ${chain.unitLabel}`,
        },
      ];
    }
    if (id === 'long-distance') {
      const mins = Math.round(summary.totalWorkoutSeconds / 60);
      return [
        {
          label: isVI ? 'Tổng thời lượng' : 'Accumulated time',
          value: `${summary.totalWorkoutHours} ${chain.unitLabel} (${mins} ${isVI ? 'phút' : 'min'})`,
        },
      ];
    }
    if (id === 'head-chef') {
      return [
        {
          label: isVI ? 'Bữa tự nấu' : 'Homemade meals',
          value: `${summary.homeCookedMealsCount} ${chain.unitLabel}`,
        },
      ];
    }
    return [
      {
        label: isVI ? 'Món / công thức cá nhân' : 'Saved items',
        value: `${summary.personalLibraryCount} ${chain.unitLabel}`,
      },
    ];
  };

  const renderChainCard = (chain: ChainEvaluationSummary) => {
    const hasUnlocked = chain.highestUnlockedLevel > 0;
    const IconComp = ICON_MAP[chain.config.iconKey];
    const progressTarget = chain.nextTier;
    const progressRatio = chain.isCompleted
      ? 100
      : progressTarget
      ? Math.min(100, Math.round((Math.min(chain.currentValue, progressTarget.target) / progressTarget.target) * 100))
      : 0;

    return (
      <button
        key={chain.config.id}
        type="button"
        onClick={() => {
          setSelectedDetail({ kind: 'chain', chainId: chain.config.id });
          setExportNote(null);
        }}
        className={`text-left rounded-2xl p-3 transition-all active:scale-[0.98] flex items-center gap-3 ${
          hasUnlocked
            ? 'bg-white/[0.06] border border-amber-400/30 hover:border-amber-400/60'
            : 'bg-white/[0.03] border border-white/[0.07] opacity-85 hover:opacity-100'
        }`}
      >
        <div className="flex-shrink-0 relative">
          <WhoopBadgeIcon
            icon={IconComp}
            tone={hasUnlocked ? chain.config.tone : 'slate'}
            variant={hasUnlocked ? 'ombre' : 'clean'}
            shape={chain.config.shape}
            size="lg"
            tierLevel={hasUnlocked ? chain.highestUnlockedLevel : chain.currentBadge.level}
            maxTier={chain.maxLevel}
          />
          {!hasUnlocked ? (
            <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#0B0F17] border border-white/20 flex items-center justify-center">
              <Lock className="w-2.5 h-2.5 text-slate-400" />
            </span>
          ) : (
            <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 px-1.5 py-0.2 rounded-full bg-amber-400 text-[#12161D] text-[9px] font-bold leading-tight whitespace-nowrap shadow">
              {chain.isCompleted
                ? isVI ? 'Hoàn thành' : 'Done'
                : levelWord(chain.highestUnlockedLevel)}
            </span>
          )}
        </div>

        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-xs font-semibold text-white truncate">
              {chain.title}
            </span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
          </div>

          <p className="text-[10px] text-slate-400 truncate">
            {chain.shortDesc}
          </p>

          {chain.needsConfig ? (
            <div className="pt-0.5">
              <span className="inline-flex items-center gap-1 text-[10px] font-medium text-amber-300 bg-amber-500/15 border border-amber-400/30 rounded-md px-2 py-0.5">
                <SlidersHorizontal className="w-2.5 h-2.5" />
                <span>{isVI ? 'Cần thiết lập mục tiêu' : 'Needs goal setup'}</span>
              </span>
            </div>
          ) : chain.isCompleted ? (
            <div className="flex items-center gap-1.5 pt-0.5 text-[10px] font-semibold text-[#4ADE80]">
              <CheckCircle2 className="w-3 h-3" />
              <span>
                {isVI
                  ? `Hoàn thành (${chain.maxLevel}/${chain.maxLevel} cấp)`
                  : `Completed (${chain.maxLevel}/${chain.maxLevel})`}
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2 pt-0.5 tabular-nums">
              <div className="flex-1 h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    hasUnlocked
                      ? 'bg-gradient-to-r from-[#FDE047] to-[#F59E0B]'
                      : 'bg-slate-500'
                  }`}
                  style={{ width: `${progressRatio > 0 ? Math.max(8, progressRatio) : 0}%` }}
                />
              </div>
              <span className="text-[10px] font-medium text-slate-300 whitespace-nowrap">
                {progressTarget?.progressLabel}
              </span>
            </div>
          )}
        </div>
      </button>
    );
  };

  const renderSpecialCard = (spec: SpecialBadgeEvaluation) => {
    const IconComp = ICON_MAP[spec.iconKey];
    return (
      <button
        key={spec.id}
        type="button"
        onClick={() => {
          setSelectedDetail({ kind: 'special', specialId: spec.id });
          setExportNote(null);
        }}
        className={`text-left rounded-2xl p-3 transition-all active:scale-[0.98] flex items-center gap-3 ${
          spec.unlocked
            ? 'bg-white/[0.06] border border-amber-400/30 hover:border-amber-400/60'
            : 'bg-white/[0.03] border border-white/[0.07] opacity-80 hover:opacity-100'
        }`}
      >
        <div className="flex-shrink-0 relative">
          <WhoopBadgeIcon
            icon={spec.unlocked ? IconComp : Lock}
            tone={spec.unlocked ? spec.tone : 'slate'}
            variant={spec.unlocked ? 'ombre' : 'clean'}
            shape={spec.shape}
            size="lg"
          />
        </div>
        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-xs font-semibold text-white truncate">{spec.title}</span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
          </div>
          <p className="text-[10px] text-slate-400 line-clamp-2">
            {spec.unlocked ? spec.conditionText : spec.hint}
          </p>
          <span
            className={`inline-block text-[9px] font-semibold ${
              spec.unlocked ? 'text-[#4ADE80]' : 'text-slate-400'
            }`}
          >
            {spec.unlocked
              ? `${isVI ? 'Đã mở' : 'Unlocked'}${spec.unlockedDate ? ` · ${formatDateDMY(spec.unlockedDate)}` : ''}`
              : isVI ? 'Chưa mở khóa' : 'Locked'}
          </span>
        </div>
      </button>
    );
  };

  const orderedGroups: BadgeGroupId[] = ['nutrition', 'habit', 'workout', 'kitchen'];

  return (
    <div className="glass-card rounded-3xl p-4 space-y-3.5">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <WhoopBadgeIcon icon={Trophy} tone="gold" size="md" />
          <div className="min-w-0">
            <h3 className="font-semibold text-slate-900 dark:text-white text-sm tracking-tight">
              {isVI ? 'Thành Tích & Huy Hiệu' : 'Achievements'}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
              {summary.unlockedCount}/{summary.totalCount}{' '}
              {isVI ? 'mốc' : 'unlocked'} · {summary.unlockedChainsCount}/{summary.totalChainsCount}{' '}
              {isVI ? 'chuỗi' : 'chains'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowAllModal(true)}
          className="text-[11px] font-semibold px-2.5 py-1.5 rounded-xl glass-btn text-amber-600 dark:text-[#FACC15] flex items-center gap-0.5 active:scale-95 flex-shrink-0"
        >
          <span>{isVI ? 'Xem tất cả' : 'View all'}</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Compact Top Summary Metrics */}
      <div className="pt-3 border-t border-slate-200/70 dark:border-white/[0.06] grid grid-cols-3 gap-2 text-center tabular-nums">
        <div className="flex flex-col items-center gap-1">
          <WhoopBadgeIcon
            icon={Calendar}
            tone={summary.dailyMarkDays > 0 ? 'emerald' : 'slate'}
            variant={summary.dailyMarkDays > 0 ? 'ombre' : 'clean'}
            shape="scallop"
            size="sm"
          />
          <span className="text-xs font-semibold text-slate-900 dark:text-white">
            {summary.dailyMarkDays} {isVI ? 'ngày' : 'd'}
          </span>
          <span className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight">
            {isVI ? 'Dấu ấn mỗi ngày' : 'Daily Mark'}
          </span>
        </div>

        <div className="flex flex-col items-center gap-1 border-x border-slate-200/70 dark:border-white/[0.08]">
          <WhoopBadgeIcon
            icon={ChefHat}
            tone={summary.homeCookedMealsCount > 0 ? 'gold' : 'slate'}
            variant={summary.homeCookedMealsCount > 0 ? 'ombre' : 'clean'}
            shape="shield"
            size="sm"
          />
          <span className="text-xs font-semibold text-slate-900 dark:text-white">
            {summary.homeCookedMealsCount} {isVI ? 'bữa' : 'meals'}
          </span>
          <span className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight">
            {isVI ? 'Bếp trưởng' : 'Home-cooked'}
          </span>
        </div>

        <div className="flex flex-col items-center gap-1">
          <WhoopBadgeIcon
            icon={Play}
            tone={summary.totalWorkoutSessions > 0 ? 'gold' : 'slate'}
            variant={summary.totalWorkoutSessions > 0 ? 'ombre' : 'clean'}
            shape="octagon"
            size="sm"
          />
          <span className="text-xs font-semibold text-slate-900 dark:text-white">
            {summary.totalWorkoutSessions} {isVI ? 'buổi' : 'sess'}
          </span>
          <span className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight">
            {isVI ? 'Vào guồng' : 'Sessions'}
          </span>
        </div>
      </div>

      {/* Compact Up Next (2-3 closest non-completed configured chains) */}
      {upNextChains.length > 0 && (
        <div className="pt-3 border-t border-slate-200/70 dark:border-white/[0.06] space-y-1.5">
          <span className="block text-[10px] font-medium uppercase tracking-wider text-slate-400 dark:text-slate-500">
            {isVI ? 'Sắp nâng cấp' : 'Up Next'}
          </span>
          <div className="space-y-1.5">
            {upNextChains.map(c => (
              <button
                key={c.config.id}
                type="button"
                onClick={() => {
                  setSelectedDetail({ kind: 'chain', chainId: c.config.id });
                  setExportNote(null);
                }}
                className="w-full flex items-center justify-between gap-2 text-left rounded-xl px-2.5 py-1.5 glass-subcard hover:border-amber-500/40 transition text-[11px] tabular-nums"
              >
                <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                  {c.title} · {levelWord(c.nextTier!.level)}
                </span>
                <span className="text-[10px] font-medium text-amber-600 dark:text-[#FACC15] whitespace-nowrap">
                  {c.nextTier!.progressLabel}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Compact 4 Featured Badges Strip on Profile */}
      <div className="pt-3 border-t border-slate-200/70 dark:border-white/[0.06] grid grid-cols-2 sm:grid-cols-4 gap-2">
        {featuredChains.map(chain => {
          const IconComp = ICON_MAP[chain.config.iconKey];
          const unlocked = chain.highestUnlockedLevel > 0;
          return (
            <button
              key={chain.config.id}
              type="button"
              onClick={() => {
                setSelectedDetail({ kind: 'chain', chainId: chain.config.id });
                setExportNote(null);
              }}
              className={`rounded-2xl p-2 text-center flex flex-col items-center gap-1.5 transition hover:bg-slate-900/[0.03] dark:hover:bg-white/[0.04] active:scale-95 ${
                unlocked ? '' : 'opacity-75'
              }`}
            >
              <div className="relative">
                <WhoopBadgeIcon
                  icon={IconComp}
                  tone={unlocked ? chain.config.tone : 'slate'}
                  variant={unlocked ? 'ombre' : 'clean'}
                  shape={chain.config.shape}
                  size="md"
                  tierLevel={unlocked ? chain.highestUnlockedLevel : chain.currentBadge.level}
                  maxTier={chain.maxLevel}
                />
                {!unlocked && (
                  <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-slate-800 dark:bg-[#12161D] border border-white/20 flex items-center justify-center">
                    <Lock className="w-2 h-2 text-slate-400" />
                  </span>
                )}
              </div>
              <span className="text-[11px] font-semibold text-slate-900 dark:text-white line-clamp-1 w-full">
                {chain.title}
              </span>
              <span className="text-[10px] font-medium text-amber-600 dark:text-[#FACC15] tabular-nums">
                {chain.isCompleted
                  ? isVI ? 'Hoàn thành' : 'Completed'
                  : unlocked
                  ? levelWord(chain.highestUnlockedLevel)
                  : chain.needsConfig
                  ? isVI ? 'Chưa thiết lập' : 'Unconfigured'
                  : chain.nextTier?.progressLabel}
              </span>
            </button>
          );
        })}
      </div>

      {/* Full-Screen ALL ACHIEVEMENTS Portal */}
      {showAllModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            {...allBadgesSwipe.handlers}
            style={allBadgesSwipe.swipeStyle}
            className="fixed inset-0 z-[65] bg-[#0B0F17] text-white overflow-y-auto overscroll-contain touch-pan-y animate-fadeIn flex flex-col will-change-transform"
          >
            <div className="sticky top-0 z-10 bg-[#0B0F17]/90 backdrop-blur-xl border-b border-white/[0.08] px-4 pt-[max(0.85rem,env(safe-area-inset-top))] pb-3 space-y-2.5">
              <div className="max-w-2xl mx-auto flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setShowAllModal(false)}
                  className="p-2 -ml-1 rounded-full hover:bg-white/10 active:scale-90 transition text-white"
                  aria-label={isVI ? 'Quay lại' : 'Back'}
                >
                  <ChevronLeft className="w-6 h-6" strokeWidth={2} />
                </button>
                <div className="text-center">
                  <h4 className="text-xs font-semibold tracking-[0.16em] uppercase text-white">
                    {isVI ? 'TẤT CẢ THÀNH TÍCH' : 'ALL ACHIEVEMENTS'}
                  </h4>
                  <p className="text-[10px] text-slate-400 tabular-nums">
                    {summary.unlockedCount}/{summary.totalCount}{' '}
                    {isVI ? 'mốc' : 'unlocked'} · {summary.unlockedChainTiersCount}/{summary.totalChainTiersCount}{' '}
                    {isVI ? 'cấp chuỗi' : 'tiers'} · {summary.unlockedSpecialCount}/{summary.totalSpecialCount}{' '}
                    {isVI ? 'đặc biệt' : 'special'}
                  </p>
                </div>
                <div className="w-9" />
              </div>

              <div className="max-w-2xl mx-auto flex gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
                {([
                  { id: 'all', label: isVI ? 'Tất cả' : 'All' },
                  { id: 'unlocked', label: `${isVI ? 'Đã mở' : 'Unlocked'} (${summary.unlockedChainsCount + summary.unlockedSpecialCount})` },
                  { id: 'next', label: `${isVI ? 'Sắp nâng cấp' : 'Up Next'} (${upNextChains.length})` },
                  { id: 'nutrition', label: BADGE_GROUP_META.nutrition[isVI ? 'labelVi' : 'labelEn'] },
                  { id: 'habit', label: BADGE_GROUP_META.habit[isVI ? 'labelVi' : 'labelEn'] },
                  { id: 'workout', label: BADGE_GROUP_META.workout[isVI ? 'labelVi' : 'labelEn'] },
                  { id: 'kitchen', label: BADGE_GROUP_META.kitchen[isVI ? 'labelVi' : 'labelEn'] },
                  { id: 'special', label: `${isVI ? 'Đặc biệt' : 'Special'} (${summary.unlockedSpecialCount}/11)` },
                ] as { id: FilterMode; label: string }[]).map(tab => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilterMode(tab.id)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] whitespace-nowrap flex-shrink-0 transition ${
                      filterMode === tab.id
                        ? 'glass-btn-primary font-semibold'
                        : 'bg-white/[0.06] border border-white/10 text-slate-300 font-medium'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="max-w-2xl w-full mx-auto px-4 py-4 pb-[max(2rem,env(safe-area-inset-bottom))] space-y-6">
              {summary.validRealLogsCount === 0 && summary.sampleDemoLogsCount > 0 && (
                <div className="rounded-2xl bg-slate-800/70 border border-white/10 px-3.5 py-2.5 text-[11px] text-slate-300 leading-relaxed">
                  {isVI
                    ? 'Đang hiển thị dữ liệu mẫu dùng thử (không tính vào thành tích thật). Hãy ghi nhận nhật ký đầu tiên để mở khóa huy hiệu.'
                    : 'Showing sample demo records (excluded from real achievements). Log your first real entry to start unlocking badges.'}
                </div>
              )}

              {/* Tier Evolution Preview Panel (5-tier & 6-tier · Unlocked vs Locked) */}
              <div className="rounded-2xl bg-white/[0.04] border border-white/[0.09] p-3 space-y-2.5">
                <button
                  type="button"
                  onClick={() => setShowTierPreview(prev => !prev)}
                  className="w-full flex items-center justify-between gap-2 text-left"
                >
                  <div>
                    <span className="text-[11px] font-semibold text-white">
                      {isVI ? 'Bảng tiến hóa hình ảnh cấp độ (Cấp 1–6)' : 'Badge Tier Evolution Preview (Lv 1–6)'}
                    </span>
                    <span className="block text-[10px] text-slate-400">
                      {isVI
                        ? 'Đối chiếu chuỗi 5 cấp & 6 cấp ở trạng thái đã mở và chưa mở'
                        : 'Compare 5-tier & 6-tier progression across unlocked and locked states'}
                    </span>
                  </div>
                  <span className="text-[10px] font-semibold text-[#FACC15] flex-shrink-0">
                    {showTierPreview ? (isVI ? 'Thu gọn' : 'Hide') : (isVI ? 'Xem preview' : 'Preview')}
                  </span>
                </button>

                {showTierPreview && (
                  <div className="pt-2.5 border-t border-white/[0.08] space-y-4">
                    {[
                      {
                        label: isVI ? 'Chuỗi 5 cấp (VD: Chạm đích)' : '5-Tier Chain Sample',
                        levels: [1, 2, 3, 4, 5],
                        max: 5,
                        icon: Target,
                        tone: 'emerald' as const,
                        shape: 'hexagon' as const,
                      },
                      {
                        label: isVI ? 'Chuỗi 6 cấp (VD: Dấu ấn mỗi ngày)' : '6-Tier Chain Sample',
                        levels: [1, 2, 3, 4, 5, 6],
                        max: 6,
                        icon: Calendar,
                        tone: 'gold' as const,
                        shape: 'scallop' as const,
                      },
                    ].map(sample => (
                      <div key={sample.label} className="space-y-2">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-300">
                          {sample.label}
                        </p>
                        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center">
                          {sample.levels.map(lvl => (
                            <div key={lvl} className="rounded-xl bg-white/[0.04] border border-white/[0.06] p-1.5 flex flex-col items-center gap-1">
                              <div className="flex items-center gap-1">
                                <WhoopBadgeIcon
                                  icon={sample.icon}
                                  tone={sample.tone}
                                  variant="ombre"
                                  shape={sample.shape}
                                  size="sm"
                                  tierLevel={lvl}
                                  maxTier={sample.max}
                                />
                                <WhoopBadgeIcon
                                  icon={sample.icon}
                                  tone="slate"
                                  variant="clean"
                                  shape={sample.shape}
                                  size="sm"
                                  tierLevel={lvl}
                                  maxTier={sample.max}
                                />
                              </div>
                              <span className="text-[9px] font-semibold text-white">
                                {levelWord(lvl)}{lvl === sample.max ? (isVI ? ' · Đỉnh' : ' · Max') : ''}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {filterMode === 'all' ? (
                <>
                  {orderedGroups.map(groupId => {
                    const groupMeta = BADGE_GROUP_META[groupId];
                    const groupChains = summary.chains.filter(c => c.group === groupId);
                    return (
                      <section key={groupId} className="space-y-2.5">
                        <h5 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                          {isVI ? groupMeta.labelVi : groupMeta.labelEn}
                        </h5>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {groupChains.map(renderChainCard)}
                        </div>
                      </section>
                    );
                  })}

                  <section className="space-y-2.5 pt-2 border-t border-white/[0.08]">
                    <div className="flex items-center justify-between">
                      <h5 className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                        {isVI ? 'Huy hiệu đặc biệt (11)' : 'Special Badges (11)'}
                      </h5>
                      <span className="text-[10px] text-slate-400 tabular-nums">
                        {summary.unlockedSpecialCount}/{summary.totalSpecialCount}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {summary.specialBadges.map(renderSpecialCard)}
                    </div>
                  </section>
                </>
              ) : (
                <div className="space-y-4">
                  {filteredChains.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {filteredChains.map(renderChainCard)}
                    </div>
                  )}
                  {filteredSpecials.length > 0 && (
                    <div className="space-y-2.5">
                      {filteredChains.length > 0 && (
                        <h5 className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                          {isVI ? 'Huy hiệu đặc biệt' : 'Special Badges'}
                        </h5>
                      )}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {filteredSpecials.map(renderSpecialCard)}
                      </div>
                    </div>
                  )}
                  {filteredChains.length === 0 && filteredSpecials.length === 0 && (
                    <p className="text-center text-xs text-slate-400 py-10">
                      {isVI
                        ? 'Chưa có thành tích ở mục này — tiếp tục ghi nhận dữ liệu thực tế nhé.'
                        : 'No matching achievements yet.'}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>,
          document.body
        )}

      {/* Full-Screen Chain / Special Badge Detail Portal */}
      {(activeChainDetail || activeSpecialDetail) &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            {...detailBadgeSwipe.handlers}
            className="fixed inset-0 z-[80] bg-[#0B0F17] text-white overflow-y-auto overscroll-contain touch-pan-y animate-fadeIn flex flex-col will-change-transform"
            style={{
              ...detailBadgeSwipe.swipeStyle,
              backgroundImage: (activeChainDetail?.focusedTier.unlocked || activeSpecialDetail?.unlocked)
                ? (activeChainDetail?.chain.config.tone || activeSpecialDetail?.tone) === 'emerald'
                  ? 'radial-gradient(circle at 50% 18%, rgba(16, 185, 129, 0.28), transparent 56%)'
                  : 'radial-gradient(circle at 50% 18%, rgba(245, 158, 11, 0.28), transparent 56%)'
                : 'radial-gradient(circle at 50% 18%, rgba(148, 163, 184, 0.14), transparent 52%)',
            }}
          >
            {/* Top Bar */}
            <div className="sticky top-0 z-10 flex items-center justify-between px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-3 backdrop-blur-md bg-[#0B0F17]/40">
              <button
                type="button"
                onClick={() => {
                  setSelectedDetail(null);
                  setExportNote(null);
                }}
                className="p-2 -ml-1 rounded-full hover:bg-white/10 active:scale-90 transition text-white"
                aria-label={isVI ? 'Quay lại' : 'Back'}
              >
                <ChevronLeft className="w-6 h-6" strokeWidth={2} />
              </button>

              <span className="text-xs font-semibold tracking-[0.18em] uppercase text-white/90">
                {isVI ? 'THÀNH TÍCH' : 'ACHIEVEMENT'}
              </span>

              <div className="w-9 flex justify-end">
                {(activeChainDetail?.focusedTier.unlocked || activeSpecialDetail?.unlocked) && (
                  <button
                    type="button"
                    disabled={isExporting}
                    onClick={() => handleShareOrDownload(false)}
                    className="p-2 rounded-full hover:bg-white/10 active:scale-90 transition text-white/85 disabled:opacity-40"
                    title={isVI ? 'Tải ảnh PNG' : 'Download PNG'}
                  >
                    <Download className="w-5 h-5" strokeWidth={1.8} />
                  </button>
                )}
              </div>
            </div>

            {activeChainDetail ? (
              <div className="flex-1 max-w-md w-full mx-auto px-5 pt-4 pb-[max(2rem,env(safe-area-inset-bottom))] flex flex-col justify-between gap-6">
                <div className="flex flex-col items-center text-center pt-2">
                  <div ref={heroMedallionRef}>
                    <WhoopBadgeIcon
                      icon={ICON_MAP[activeChainDetail.chain.config.iconKey]}
                      tone={activeChainDetail.focusedTier.unlocked ? activeChainDetail.chain.config.tone : 'slate'}
                      variant={activeChainDetail.focusedTier.unlocked ? 'ombre' : 'clean'}
                      shape={activeChainDetail.chain.config.shape}
                      size="xl"
                      tierLevel={activeChainDetail.focusedTier.level}
                      maxTier={activeChainDetail.focusedTier.maxLevel}
                    />
                  </div>

                  <div className="mt-3 text-[34px] font-bold tracking-tight leading-none text-white tabular-nums">
                    {activeChainDetail.focusedTier.target} {activeChainDetail.chain.unitLabel.toUpperCase()}
                  </div>

                  <h4 className="mt-3 text-xl font-semibold text-white tracking-tight">
                    {activeChainDetail.chain.title} · {levelWord(activeChainDetail.focusedTier.level)}
                  </h4>
                  <p className="mt-1.5 text-xs text-slate-300 font-normal leading-relaxed">
                    {activeChainDetail.chain.criteriaDetail}
                  </p>

                  <div className="mt-4 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.07] border border-white/10 text-xs tabular-nums">
                    {activeChainDetail.focusedTier.unlocked ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#4ADE80]" />
                        <span className="font-medium text-white">
                          {isVI ? 'Đã mở khóa' : 'Unlocked'}
                          {activeChainDetail.focusedTier.unlockedDate
                            ? ` · ${formatDateDMY(activeChainDetail.focusedTier.unlockedDate)}`
                            : ''}
                        </span>
                      </>
                    ) : activeChainDetail.chain.needsConfig ? (
                      <span className="font-medium text-amber-300">
                        {activeChainDetail.chain.configHint}
                      </span>
                    ) : activeChainDetail.chain.nextTier?.id === activeChainDetail.focusedTier.id ? (
                      <span className="font-medium text-amber-300">
                        {isVI ? 'Mục tiêu tiếp theo' : 'Next target'} · {activeChainDetail.focusedTier.progressLabel}
                      </span>
                    ) : (
                      <>
                        <Lock className="w-3.5 h-3.5 text-slate-400" />
                        <span className="font-medium text-slate-300">
                          {isVI ? 'Chưa mở khóa' : 'Locked'} · {activeChainDetail.focusedTier.progressLabel}
                        </span>
                      </>
                    )}
                  </div>

                  {activeChainDetail.chain.needsConfig && onSaveGoals && (
                    <button
                      type="button"
                      onClick={() => setShowGoalsConfigModal(true)}
                      className="mt-3 px-4 py-2 rounded-xl glass-btn-primary text-xs font-semibold inline-flex items-center gap-1.5 active:scale-95"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      <span>{isVI ? 'Thiết lập Mục tiêu cá nhân' : 'Configure Personal Goals'}</span>
                    </button>
                  )}

                  {/* Relevant Metrics Only for This Chain */}
                  <div className="mt-5 w-full rounded-2xl bg-white/[0.05] border border-white/[0.08] p-3 space-y-2 tabular-nums">
                    <div className="flex items-center justify-around gap-3">
                      {getChainDirectMetric(activeChainDetail.chain).map(item => (
                        <div key={item.label}>
                          <p className="text-[10px] uppercase tracking-wider text-slate-400">
                            {item.label}
                          </p>
                          <p className="text-sm font-semibold text-[#FACC15] mt-0.5">
                            {item.value}
                          </p>
                        </div>
                      ))}
                    </div>
                    {activeChainDetail.chain.extraContext && (
                      <p className="text-[11px] text-slate-300 pt-2 border-t border-white/[0.08]">
                        {activeChainDetail.chain.extraContext}
                      </p>
                    )}
                  </div>

                  {activeChainDetail.focusedTier.unlocked && (
                    <div className="mt-5 w-full space-y-2">
                      <button
                        type="button"
                        disabled={isExporting}
                        onClick={() => handleShareOrDownload(true)}
                        className="w-full py-3 px-4 rounded-xl bg-white/[0.09] hover:bg-white/[0.14] border border-white/15 text-xs font-semibold tracking-wider uppercase text-white flex items-center justify-center gap-2 active:scale-[0.98] transition disabled:opacity-50"
                      >
                        <Share2 className="w-4 h-4" />
                        <span>
                          {isExporting
                            ? isVI ? 'Đang tạo ảnh...' : 'Generating PNG...'
                            : isVI ? 'CHIA SẺ THÀNH TÍCH (PNG)' : 'SHARE ACHIEVEMENT'}
                        </span>
                      </button>
                      {exportNote && (
                        <p className="text-xs font-medium text-[#4ADE80]">{exportNote}</p>
                      )}
                    </div>
                  )}
                </div>

                {/* Chain Level Tiers */}
                <div className="pt-3 border-t border-white/[0.08] space-y-3">
                  <h5 className="text-sm font-semibold text-white">
                    {isVI ? 'Các cấp độ trong chuỗi' : 'Chain Levels'}
                  </h5>
                  <div className="grid grid-cols-3 gap-2">
                    {activeChainDetail.chain.tiers.map(tier => {
                      const isCurrent = tier.id === activeChainDetail.focusedTier.id;
                      const isNextTarget = tier.id === activeChainDetail.chain.nextTier?.id;
                      const IconTier = ICON_MAP[activeChainDetail.chain.config.iconKey];
                      return (
                        <button
                          key={tier.id}
                          type="button"
                          onClick={() => {
                            setSelectedDetail({
                              kind: 'chain',
                              chainId: activeChainDetail.chain.config.id,
                              level: tier.level,
                            });
                            setExportNote(null);
                          }}
                          className={`flex flex-col items-center text-center p-2 rounded-2xl transition active:scale-95 ${
                            isCurrent
                              ? 'bg-white/[0.11] border border-white/30'
                              : isNextTarget
                              ? 'bg-amber-500/10 border border-amber-400/30'
                              : 'hover:bg-white/[0.05] border border-transparent'
                          }`}
                        >
                          <WhoopBadgeIcon
                            icon={IconTier}
                            tone={tier.unlocked ? tier.tone : 'slate'}
                            variant={tier.unlocked ? 'ombre' : 'clean'}
                            shape={tier.shape}
                            size="md"
                            tierLevel={tier.level}
                            maxTier={tier.maxLevel}
                          />
                          <span className="mt-1.5 text-[11px] font-semibold text-white tabular-nums">
                            {levelWord(tier.level)}
                          </span>
                          <span className="text-[10px] text-slate-300 tabular-nums">
                            {tier.target} {tier.unitLabel}
                          </span>
                          <span className={`mt-0.5 text-[9px] tabular-nums ${
                            isCurrent
                              ? 'text-white font-semibold'
                              : isNextTarget && !tier.unlocked
                              ? 'text-amber-300 font-semibold'
                              : 'text-slate-400'
                          }`}>
                            {tier.unlocked
                              ? tier.unlockedDate
                                ? formatDateDMY(tier.unlockedDate)
                                : isVI ? 'Đã đạt' : 'Unlocked'
                              : isNextTarget
                              ? `${isVI ? 'Kế tiếp' : 'Next'} · ${tier.progressPct}%`
                              : isVI ? 'Chưa mở' : 'Locked'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : activeSpecialDetail ? (
              <div className="flex-1 max-w-md w-full mx-auto px-5 pt-6 pb-[max(2rem,env(safe-area-inset-bottom))] flex flex-col items-center text-center">
                <div ref={heroMedallionRef}>
                  <WhoopBadgeIcon
                    icon={activeSpecialDetail.unlocked ? ICON_MAP[activeSpecialDetail.iconKey] : Lock}
                    tone={activeSpecialDetail.unlocked ? activeSpecialDetail.tone : 'slate'}
                    variant={activeSpecialDetail.unlocked ? 'ombre' : 'clean'}
                    shape={activeSpecialDetail.shape}
                    size="xl"
                  />
                </div>

                <span className="mt-4 text-[10px] font-semibold uppercase tracking-widest text-amber-300">
                  {isVI ? 'HUY HIỆU ĐẶC BIỆT' : 'SPECIAL BADGE'}
                </span>

                <h4 className="mt-2 text-2xl font-semibold text-white tracking-tight">
                  {activeSpecialDetail.title}
                </h4>
                <p className="mt-2 text-xs text-slate-300 leading-relaxed">
                  {activeSpecialDetail.unlocked
                    ? activeSpecialDetail.conditionText
                    : activeSpecialDetail.hint}
                </p>

                <div className="mt-5 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.07] border border-white/10 text-xs tabular-nums">
                  {activeSpecialDetail.unlocked ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#4ADE80]" />
                      <span className="font-medium text-white">
                        {isVI ? 'Đã mở khóa' : 'Unlocked'}
                        {activeSpecialDetail.unlockedDate
                          ? ` · ${formatDateDMY(activeSpecialDetail.unlockedDate)}`
                          : ''}
                      </span>
                    </>
                  ) : (
                    <>
                      <Lock className="w-3.5 h-3.5 text-slate-400" />
                      <span className="font-medium text-slate-300">
                        {isVI ? 'Mở khóa một lần' : 'One-time unlock'}
                      </span>
                    </>
                  )}
                </div>

                {activeSpecialDetail.unlocked && (
                  <div className="mt-6 w-full space-y-2">
                    <button
                      type="button"
                      disabled={isExporting}
                      onClick={() => handleShareOrDownload(true)}
                      className="w-full py-3 px-4 rounded-xl bg-white/[0.09] hover:bg-white/[0.14] border border-white/15 text-xs font-semibold tracking-wider uppercase text-white flex items-center justify-center gap-2 active:scale-[0.98] transition disabled:opacity-50"
                    >
                      <Share2 className="w-4 h-4" />
                      <span>
                        {isExporting
                          ? isVI ? 'Đang tạo ảnh...' : 'Generating PNG...'
                          : isVI ? 'CHIA SẺ THÀNH TÍCH (PNG)' : 'SHARE ACHIEVEMENT'}
                      </span>
                    </button>
                    {exportNote && (
                      <p className="text-xs font-medium text-[#4ADE80]">{exportNote}</p>
                    )}
                  </div>
                )}
              </div>
            ) : null}
          </div>,
          document.body
        )}

      {/* Interactive Goals Setup Modal launched directly from unconfigured nutrition badges */}
      {showGoalsConfigModal && goals && onSaveGoals && (
        <GoalsEditModal
          goals={goals}
          language={language}
          focusScope={
            activeChainDetail?.chain.config.id === 'perfect-balance'
              ? 'macros'
              : activeChainDetail?.chain.config.id === 'target-hit' ||
                activeChainDetail?.chain.config.id === 'protein-foundation'
              ? 'calo-protein'
              : 'all'
          }
          onSave={next => {
            onSaveGoals(next);
            setShowGoalsConfigModal(false);
          }}
          onClose={() => setShowGoalsConfigModal(false)}
        />
      )}
    </div>
  );
};
