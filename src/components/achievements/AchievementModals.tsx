import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Info,
  Lock,
  Share2,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { Language, UserGoals, UserProfile } from '../../types/health';
import { useModalIsolationLock } from '../../hooks/useSwipeDownToDismiss';
import { useScrollCollapse } from '../../hooks/useScrollCollapse';
import {
  BADGE_GROUP_META,
  BadgeGroupId,
  BadgeSectionId,
} from '../../config/achievementsConfig';
import {
  AchievementBadge,
  AchievementSummary,
  ChainEvaluationSummary,
  HighlightBadgeItem,
  SpecialBadgeEvaluation,
  selectYearHighlightBadges,
} from '../../utils/achievementBadges';
import {
  resolveChainBadgeArtwork,
  resolveSpecialBadgeArtwork,
} from '../../utils/badgeArtworkResolver';
import {
  generateBadgeShareImage,
  shareOrDownloadBadgeCard,
} from '../../utils/badgeShareImage';
import { OpticalGlassBadge } from '../common/OpticalGlassBadge';
import { GoalsEditModal } from '../dashboard/TodayOverviewCard';

export type FilterMode = 'all' | 'unlocked' | 'next' | BadgeSectionId;

export type SelectedDetailState =
  | { kind: 'chain'; chainId: string; level?: number }
  | { kind: 'special'; specialId: string }
  | null;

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
    'data-modal-root': 'true',
    'data-no-tab-swipe': 'true',
    role: 'dialog' as const,
    'aria-modal': true as const,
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

interface AchievementModalsProps {
  summary: AchievementSummary;
  profile: UserProfile;
  goals?: UserGoals;
  onSaveGoals?: (nextGoals: UserGoals) => void;
  language: Language;
  showAllModal: boolean;
  onCloseAllModal: () => void;
  selectedDetail: SelectedDetailState;
  onSelectDetail: (next: SelectedDetailState) => void;
  yearFilter?: number | null;
  onClearYearFilter?: () => void;
}

export const AchievementModals: React.FC<AchievementModalsProps> = ({
  summary,
  profile,
  goals,
  onSaveGoals,
  language,
  showAllModal,
  onCloseAllModal,
  selectedDetail,
  onSelectDetail,
  yearFilter = null,
  onClearYearFilter,
}) => {
  const isVI = language === 'vi';
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [showGoalsConfigModal, setShowGoalsConfigModal] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportNote, setExportNote] = useState<string | null>(null);

  const allScrollRef = useRef<HTMLDivElement | null>(null);
  const detailScrollRef = useRef<HTMLDivElement | null>(null);

  const allHeaderRef = useScrollCollapse<HTMLDivElement>({
    scrollTargetRef: allScrollRef,
    collapseDistance: 56,
    active: showAllModal,
    syncKey: `${showAllModal}-${filterMode}-${yearFilter}`,
  });

  const detailHeaderRef = useScrollCollapse<HTMLDivElement>({
    scrollTargetRef: detailScrollRef,
    collapseDistance: 56,
    active: Boolean(selectedDetail),
    syncKey: selectedDetail
      ? selectedDetail.kind === 'chain'
        ? `${selectedDetail.chainId}-${selectedDetail.level}`
        : selectedDetail.specialId
      : 'closed',
  });

  useModalIsolationLock(showAllModal || Boolean(selectedDetail));

  const allBadgesSwipe = useHorizontalBackSwipe(showAllModal, onCloseAllModal);
  const detailBadgeSwipe = useHorizontalBackSwipe(Boolean(selectedDetail), () => {
    onSelectDetail(null);
    setExportNote(null);
  });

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

  const yearFilteredItems = useMemo(() => {
    if (!yearFilter) return null;
    return selectYearHighlightBadges(summary, yearFilter, 999).allInYear;
  }, [summary, yearFilter]);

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
          ? isVI
            ? 'Đã mở khóa'
            : 'Unlocked'
          : isVI
          ? 'Chưa mở khóa'
          : 'Locked',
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
      const card = await generateBadgeShareImage(
        shareTarget,
        summary,
        profile.name || 'NutriFit',
        language
      );
      const result = await shareOrDownloadBadgeCard(card, shareTarget, preferShareSheet);
      if (result === 'shared') {
        setExportNote(isVI ? 'Đã mở bảng chia sẻ!' : 'Share sheet opened!');
      } else if (result === 'downloaded') {
        setExportNote(isVI ? 'Đã tải ảnh thành tích!' : 'Badge image downloaded!');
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
      return [{ label: isVI ? 'Ngày đạt' : 'Days met', value: `${summary.targetHitDays} ${chain.unitLabel}` }];
    }
    if (id === 'perfect-balance') {
      return [{ label: isVI ? 'Ngày cân bằng' : 'Balanced days', value: `${summary.perfectBalanceDays} ${chain.unitLabel}` }];
    }
    if (id === 'protein-foundation') {
      return [{ label: isVI ? 'Ngày đủ đạm' : 'Protein days', value: `${summary.proteinFoundationDays} ${chain.unitLabel}` }];
    }
    if (id === 'daily-mark') {
      return [
        { label: isVI ? 'Ngày đã ghi' : 'Logged days', value: `${summary.dailyMarkDays} ${chain.unitLabel}` },
        ...(summary.bestLoggingStreak > 0
          ? [{ label: isVI ? 'Chuỗi liên tiếp' : 'Streak', value: `${summary.bestLoggingStreak} ${chain.unitLabel}` }]
          : []),
      ];
    }
    if (id === 'complete-day') {
      return [
        { label: isVI ? 'Tháng đạt' : 'Qualified months', value: `${summary.completeMonthsCount} ${chain.unitLabel}` },
        {
          label: isVI ? 'Tháng này' : 'This month',
          value: `${summary.currentMonthCompleteDays}/${summary.currentMonthDaysInMonth} ${isVI ? 'ngày' : 'days'}`,
        },
      ];
    }
    if (id === 'keep-rhythm') {
      return [
        { label: isVI ? 'Tuần đạt' : 'Qualified weeks', value: `${summary.keepRhythmWeeksCount} ${chain.unitLabel}` },
        { label: isVI ? 'Tuần này' : 'This week', value: `${summary.currentWeekProgressDays}/5 ${isVI ? 'ngày' : 'days'}` },
      ];
    }
    if (id === 'in-the-groove') {
      return [{ label: isVI ? 'Buổi tập' : 'Workouts', value: `${summary.totalWorkoutSessions} ${chain.unitLabel}` }];
    }
    if (id === 'always-moving') {
      return [
        {
          label: isVI ? 'Quãng đường' : 'Distance',
          value:
            summary.qualifiedDistanceSessionsCount > 0
              ? `${summary.walkingRunningDistanceKm} ${chain.unitLabel}`
              : '—',
        },
      ];
    }
    if (id === 'versatile-mover') {
      return [{ label: isVI ? 'Loại hình' : 'Activities', value: `${summary.activityTypes.length} ${chain.unitLabel}` }];
    }
    if (id === 'long-distance') {
      const totalMins = Math.round(summary.totalWorkoutSeconds / 60);
      const hrs = Math.floor(totalMins / 60);
      const remMins = totalMins % 60;
      const durText = isVI
        ? hrs > 0
          ? `${hrs} giờ ${remMins} phút`
          : `${remMins} phút`
        : hrs > 0
        ? `${hrs}h ${remMins}m`
        : `${remMins}m`;
      return [
        {
          label: isVI ? 'Thời lượng' : 'Duration',
          value: durText,
        },
      ];
    }
    if (id === 'head-chef') {
      return [{ label: isVI ? 'Bữa tự nấu' : 'Homemade meals', value: `${summary.homeCookedMealsCount} ${chain.unitLabel}` }];
    }
    return [{ label: isVI ? 'Món đã lưu' : 'Saved items', value: `${summary.personalLibraryCount} ${chain.unitLabel}` }];
  };

  const renderChainCard = (chain: ChainEvaluationSummary) => {
    const hasUnlocked = chain.highestUnlockedLevel > 0;
    const progressTarget = chain.nextTier;
    const progressRatio = chain.isCompleted
      ? 100
      : progressTarget
      ? Math.min(100, Math.round((Math.min(chain.currentValue, progressTarget.target) / progressTarget.target) * 100))
      : 0;
    const chainArtwork = resolveChainBadgeArtwork({
      chainId: chain.config.id,
      group: chain.group,
      level: chain.highestUnlockedLevel,
      unlocked: hasUnlocked,
    });
    const badgeAlt = hasUnlocked
      ? `${chain.title} — ${chain.highestUnlockedMilestone} ${chain.unitLabel}`
      : `${chain.title} (${isVI ? 'Chưa mở khóa' : 'Locked'})`;

    const showExtendedOnChainCard = hasUnlocked && Boolean(chain.currentBadge.isExtended);
    const chainCardAria = hasUnlocked
      ? `${chain.title}, ${chain.highestUnlockedMilestone} ${chain.unitLabel}, ${
          isVI ? 'đã mở khóa' : 'unlocked'
        }`
      : `${chain.title}, ${
          chain.needsConfig
            ? isVI
              ? 'chưa đặt mục tiêu'
              : 'goals not set'
            : progressTarget
            ? `${isVI ? 'chưa mở khóa' : 'locked'}, ${progressTarget.progressLabel}`
            : isVI
            ? 'chưa mở khóa'
            : 'locked'
        }`;

    return (
      <button
        key={chain.config.id}
        type="button"
        aria-label={chainCardAria}
        onClick={() => {
          onSelectDetail({ kind: 'chain', chainId: chain.config.id });
          setExportNote(null);
        }}
        className={`text-left rounded-2xl p-3 transition-all active:scale-[0.98] flex items-center gap-3 ${
          hasUnlocked
            ? 'bg-white/[0.06] border border-amber-400/30 hover:border-amber-400/60'
            : 'bg-white/[0.03] border border-white/[0.07] opacity-85 hover:opacity-100'
        }`}
      >
        <OpticalGlassBadge
          artwork={chainArtwork}
          alt={badgeAlt}
          size={48}
          isExtended={showExtendedOnChainCard}
          milestoneThreshold={showExtendedOnChainCard ? chain.currentBadge.target : undefined}
          decorative
        />

        <div className="flex-1 min-w-0 space-y-1.5">
          <div className="flex items-start justify-between gap-1.5">
            <span className="text-xs font-semibold text-white leading-snug line-clamp-2">
              {chain.title}
            </span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 flex-shrink-0 mt-0.5" />
          </div>

          {hasUnlocked && !chain.isCompleted && (
            <div className="flex items-center gap-1.5 text-[10px] font-medium text-amber-300 tabular-nums">
              <span>
                {isVI ? 'Đã mở' : 'Unlocked'}: {chain.highestUnlockedMilestone} {chain.unitLabel}
              </span>
              {chain.extendedUnlockedCount > 0 && (
                <span className="text-emerald-300">
                  · +{chain.extendedUnlockedCount} {isVI ? 'mở rộng' : 'ext'}
                </span>
              )}
            </div>
          )}

          {chain.needsConfig ? (
            <div className="pt-0.5">
              <span className="inline-flex items-center gap-1 text-[10px] font-medium text-amber-300 bg-amber-500/15 border border-amber-400/30 rounded-md px-2 py-0.5">
                <SlidersHorizontal className="w-2.5 h-2.5" />
                <span>{isVI ? 'Chưa đặt mục tiêu' : 'Goals not set'}</span>
              </span>
            </div>
          ) : chain.isCompleted ? (
            <div className="flex items-center gap-1.5 pt-0.5 text-[10px] font-semibold text-[#4ADE80]">
              <CheckCircle2 className="w-3 h-3" />
              <span>
                {isVI ? 'Hoàn thành' : 'Completed'} · {chain.highestUnlockedMilestone} {chain.unitLabel}
              </span>
            </div>
          ) : progressTarget ? (
            <div className="flex items-center gap-2 pt-0.5 tabular-nums">
              <div className="flex-1 h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    hasUnlocked ? 'bg-gradient-to-r from-[#FDE047] to-[#F59E0B]' : 'bg-slate-500'
                  }`}
                  style={{ width: `${progressRatio > 0 ? Math.max(8, progressRatio) : 0}%` }}
                />
              </div>
              <span className="text-[10px] font-medium text-slate-300 whitespace-nowrap">
                {progressTarget.progressLabel}
              </span>
            </div>
          ) : null}
        </div>
      </button>
    );
  };

  const renderSpecialCard = (spec: SpecialBadgeEvaluation) => {
    const specialArtwork = resolveSpecialBadgeArtwork({
      specialId: spec.id,
      unlocked: spec.unlocked,
    });
    const badgeAlt = spec.unlocked
      ? spec.title
      : `${spec.title} (${isVI ? 'Chưa mở khóa' : 'Locked'})`;

    return (
      <button
        key={spec.id}
        type="button"
        onClick={() => {
          onSelectDetail({ kind: 'special', specialId: spec.id });
          setExportNote(null);
        }}
        className={`text-left rounded-2xl p-3 transition-all active:scale-[0.98] flex items-center gap-3 ${
          spec.unlocked
            ? 'bg-white/[0.06] border border-amber-400/30 hover:border-amber-400/60'
            : 'bg-white/[0.03] border border-white/[0.07] opacity-80 hover:opacity-100'
        }`}
      >
        <OpticalGlassBadge artwork={specialArtwork} alt={badgeAlt} size={48} />
        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-start justify-between gap-1.5">
            <span className="text-xs font-semibold text-white leading-snug line-clamp-2">{spec.title}</span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 flex-shrink-0 mt-0.5" />
          </div>
          {spec.unlocked && (
            <span className="inline-block text-[10px] font-medium text-[#4ADE80]">
              {spec.unlockedDate
                ? `${isVI ? 'Đã mở' : 'Unlocked'} · ${formatDateDMY(spec.unlockedDate)}`
                : isVI
                ? 'Đã mở'
                : 'Unlocked'}
            </span>
          )}
        </div>
      </button>
    );
  };

  const renderYearHighlightCard = (item: HighlightBadgeItem) => {
    const artwork =
      item.kind === 'chain' && item.chainId
        ? resolveChainBadgeArtwork({
            chainId: item.chainId,
            group: item.group as BadgeGroupId,
            level: item.level,
            unlocked: true,
          })
        : resolveSpecialBadgeArtwork({
            specialId: item.specialId || item.id,
            unlocked: true,
          });
    const highlightAria =
      item.kind === 'chain'
        ? `${item.title}, ${item.milestoneLabel}, ${isVI ? 'đã mở khóa' : 'unlocked'}`
        : `${item.title}, ${isVI ? 'huy hiệu đặc biệt, đã mở khóa' : 'special badge, unlocked'}`;
    return (
      <button
        key={item.id}
        type="button"
        aria-label={highlightAria}
        onClick={() => {
          if (item.kind === 'chain' && item.chainId) {
            onSelectDetail({ kind: 'chain', chainId: item.chainId, level: item.level });
          } else {
            onSelectDetail({ kind: 'special', specialId: item.specialId || item.id });
          }
          setExportNote(null);
        }}
        className="text-left rounded-2xl p-3 bg-white/[0.06] border border-amber-400/30 hover:border-amber-400/60 transition-all active:scale-[0.98] flex items-center gap-3"
      >
        <OpticalGlassBadge
          artwork={artwork}
          alt={item.title}
          size={48}
          isExtended={Boolean(item.isExtended)}
          milestoneThreshold={item.isExtended ? item.target : undefined}
          decorative
        />
        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-start justify-between gap-1.5">
            <span className="text-xs font-semibold text-white leading-snug line-clamp-2">{item.title}</span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 flex-shrink-0 mt-0.5" />
          </div>
          <p className="text-[10px] font-medium text-amber-300 tabular-nums">
            {item.kind === 'chain' ? item.milestoneLabel : isVI ? 'Đặc biệt' : 'Special'}
            {item.unlockedDate ? ` · ${formatDateDMY(item.unlockedDate)}` : ''}
          </p>
        </div>
      </button>
    );
  };

  const orderedGroups: BadgeGroupId[] = ['nutrition', 'habit', 'workout', 'kitchen'];

  return (
    <>
      {/* Full-Screen ALL ACHIEVEMENTS Portal */}
      {showAllModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={allScrollRef}
            data-nf-dark-portal="true"
            {...allBadgesSwipe.handlers}
            style={{
              ...allBadgesSwipe.swipeStyle,
              ['--nf-surface-rgb' as any]: '24, 33, 32',
              backgroundImage:
                'linear-gradient(180deg, #182120 0px, rgba(24, 33, 32, 0.78) calc(env(safe-area-inset-top, 0px) + 18px), rgba(24, 33, 32, 0) calc(env(safe-area-inset-top, 0px) + 74px)), radial-gradient(circle at 14% calc(env(safe-area-inset-top, 0px) + 150px), rgba(250, 204, 21, 0.08), transparent 44%), radial-gradient(circle at 88% calc(env(safe-area-inset-top, 0px) + 160px), rgba(34, 197, 94, 0.08), transparent 42%)',
            }}
            className="fixed inset-0 z-[65] bg-[#182120] text-white overflow-y-auto overscroll-contain touch-pan-y animate-fadeIn flex flex-col will-change-transform"
          >
            <div
              ref={allHeaderRef}
              style={{
                ['--nf-scrim-extra' as any]: '138px',
                ['--nf-scrim-opacity' as any]: 'var(--nf-fade-p, 0)',
              }}
              className="nf-header-shell sticky top-0 z-20 pointer-events-none"
            >
              <div className="nf-top-scrim" aria-hidden="true" />
              <div className="relative z-10 nf-header-row px-4 pt-[calc(env(safe-area-inset-top,0px)+0.5rem)] pb-3 space-y-2.5">
                <div className="max-w-2xl mx-auto flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={onCloseAllModal}
                    className="pointer-events-auto p-2 -ml-1 rounded-full hover:bg-white/10 active:scale-90 transition text-white"
                    aria-label={isVI ? 'Quay lại' : 'Back'}
                  >
                    <ChevronLeft className="w-6 h-6" strokeWidth={2} />
                  </button>
                  <div className="text-center">
                    <h4 className="text-xs font-semibold tracking-[0.16em] uppercase text-white">
                      {yearFilter
                        ? isVI
                          ? `DẤU ẤN NĂM ${yearFilter}`
                          : `${yearFilter} HIGHLIGHTS`
                        : isVI
                        ? 'THÀNH TÍCH'
                        : 'ACHIEVEMENTS'}
                    </h4>
                    <p className="nf-header-subtitle text-[10px] text-slate-400 tabular-nums">
                      {summary.unlockedBaseCount}/{summary.totalCount} {isVI ? 'mốc gốc' : 'base'}
                      {summary.unlockedExtendedCount > 0
                        ? ` · +${summary.unlockedExtendedCount} ${isVI ? 'mốc mở rộng' : 'extended'}`
                        : ''}
                    </p>
                  </div>
                  <div className="w-9" />
                </div>

                {yearFilter ? (
                  <div className="pointer-events-auto max-w-2xl mx-auto flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-semibold bg-amber-400/15 border border-amber-400/35 text-amber-300">
                      {isVI ? `Đang lọc theo năm ${yearFilter}` : `Filtered by ${yearFilter}`}
                    </span>
                    {onClearYearFilter && (
                      <button
                        type="button"
                        onClick={onClearYearFilter}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-medium bg-white/[0.08] hover:bg-white/[0.14] text-slate-200 transition"
                      >
                        <span>{isVI ? 'Xem tất cả thành tích' : 'Show all achievements'}</span>
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="pointer-events-auto max-w-2xl mx-auto flex gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
                    {(
                      [
                        { id: 'all', label: isVI ? 'Tất cả' : 'All' },
                        {
                          id: 'unlocked',
                          label: `${isVI ? 'Đã mở' : 'Unlocked'} (${
                            summary.unlockedChainsCount + summary.unlockedSpecialCount
                          })`,
                        },
                        { id: 'next', label: `${isVI ? 'Sắp nâng cấp' : 'Up Next'} (${upNextChains.length})` },
                        { id: 'nutrition', label: BADGE_GROUP_META.nutrition[isVI ? 'labelVi' : 'labelEn'] },
                        { id: 'habit', label: BADGE_GROUP_META.habit[isVI ? 'labelVi' : 'labelEn'] },
                        { id: 'workout', label: BADGE_GROUP_META.workout[isVI ? 'labelVi' : 'labelEn'] },
                        { id: 'kitchen', label: BADGE_GROUP_META.kitchen[isVI ? 'labelVi' : 'labelEn'] },
                        {
                          id: 'special',
                          label: isVI ? 'Đặc biệt' : 'Special',
                        },
                      ] as { id: FilterMode; label: string }[]
                    ).map(tab => (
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
                )}
              </div>
            </div>

            <div className="max-w-2xl w-full mx-auto px-4 py-4 pb-[max(2rem,env(safe-area-inset-bottom))] space-y-6">
              {summary.validRealLogsCount === 0 && summary.sampleDemoLogsCount > 0 && (
                <div className="rounded-2xl bg-slate-800/70 border border-white/10 px-3.5 py-2.5 text-[11px] text-slate-300 leading-relaxed">
                  {isVI
                    ? 'Đang hiển thị dữ liệu mẫu (không tính thành tích). Ghi nhận nhật ký đầu tiên để mở khóa.'
                    : 'Showing sample data (excluded from achievements). Log your first real entry to unlock.'}
                </div>
              )}

              {yearFilter && yearFilteredItems ? (
                yearFilteredItems.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {yearFilteredItems.map(renderYearHighlightCard)}
                  </div>
                ) : (
                  <p className="text-center text-xs text-slate-400 py-10">
                    {isVI
                      ? `Chưa có thành tích xác thực trong năm ${yearFilter}.`
                      : `No verified achievements unlocked in ${yearFilter}.`}
                  </p>
                )
              ) : filterMode === 'all' ? (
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
                        {isVI ? 'Đặc biệt' : 'Special'}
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
                          {isVI ? 'Đặc biệt' : 'Special'}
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
            ref={detailScrollRef}
            data-nf-dark-portal="true"
            {...detailBadgeSwipe.handlers}
            className="fixed inset-0 z-[80] bg-[#182120] text-white overflow-y-auto overscroll-contain touch-pan-y animate-fadeIn flex flex-col will-change-transform"
            style={{
              ...detailBadgeSwipe.swipeStyle,
              ['--nf-surface-rgb' as any]: '24, 33, 32',
              backgroundImage: `linear-gradient(180deg, #182120 0px, rgba(24, 33, 32, 0.72) calc(env(safe-area-inset-top, 0px) + 14px), rgba(24, 33, 32, 0) calc(env(safe-area-inset-top, 0px) + 64px)), ${
                activeChainDetail?.focusedTier.unlocked || activeSpecialDetail?.unlocked
                  ? (activeChainDetail?.chain.config.tone || activeSpecialDetail?.tone) === 'emerald'
                    ? 'radial-gradient(circle at 50% 24%, rgba(16, 185, 129, 0.28), transparent 56%)'
                    : 'radial-gradient(circle at 50% 24%, rgba(245, 158, 11, 0.28), transparent 56%)'
                  : 'radial-gradient(circle at 50% 24%, rgba(148, 163, 184, 0.14), transparent 52%)'
              }`,
            }}
          >
            {/* Immersive Progressive Top Bar (100% transparent at top so radial glow hits notch cleanly; fades in on scroll) */}
            <div
              ref={detailHeaderRef}
              style={{
                ['--nf-scrim-extra' as any]: '96px',
                ['--nf-scrim-opacity' as any]: 'var(--nf-fade-p, 0)',
              }}
              className="nf-header-shell sticky top-0 z-20 pointer-events-none"
            >
              <div className="nf-top-scrim" aria-hidden="true" />
              <div className="relative z-10 nf-header-row flex items-center justify-between px-4 pt-[calc(env(safe-area-inset-top,0px)+0.55rem)] pb-3">
                <button
                  type="button"
                  onClick={() => {
                    onSelectDetail(null);
                    setExportNote(null);
                  }}
                  className="pointer-events-auto p-2 -ml-1 rounded-full hover:bg-white/10 active:scale-90 transition text-white"
                  aria-label={isVI ? 'Quay lại' : 'Back'}
                >
                  <ChevronLeft className="w-6 h-6" strokeWidth={2} />
                </button>

                <span className="nf-header-wordmark text-xs font-semibold tracking-[0.18em] uppercase text-white/90">
                  {isVI ? 'THÀNH TÍCH' : 'ACHIEVEMENT'}
                </span>

                <div className="w-9 flex justify-end">
                  {(activeChainDetail?.focusedTier.unlocked || activeSpecialDetail?.unlocked) && (
                    <button
                      type="button"
                      disabled={isExporting}
                      onClick={() => handleShareOrDownload(false)}
                      className="pointer-events-auto p-2 rounded-full hover:bg-white/10 active:scale-90 transition text-white/85 disabled:opacity-40"
                      title={isVI ? 'Tải ảnh' : 'Download image'}
                    >
                      <Download className="w-5 h-5" strokeWidth={1.8} />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {activeChainDetail ? (
              <div className="flex-1 max-w-md w-full mx-auto px-5 pt-4 pb-[max(2rem,env(safe-area-inset-bottom))] flex flex-col justify-between gap-6">
                <div className="flex flex-col items-center text-center pt-2">
                  <OpticalGlassBadge
                    artwork={resolveChainBadgeArtwork({
                      chainId: activeChainDetail.chain.config.id,
                      group: activeChainDetail.chain.group,
                      level: activeChainDetail.focusedTier.level,
                      unlocked: activeChainDetail.focusedTier.unlocked,
                    })}
                    alt={
                      activeChainDetail.focusedTier.unlocked
                        ? `${activeChainDetail.chain.title} — ${activeChainDetail.focusedTier.target} ${activeChainDetail.chain.unitLabel}`
                        : `${activeChainDetail.chain.title} — ${activeChainDetail.focusedTier.target} ${activeChainDetail.chain.unitLabel} (${isVI ? 'Chưa mở khóa' : 'Locked'})`
                    }
                    accessibleLabel={
                      activeChainDetail.focusedTier.unlocked
                        ? `${activeChainDetail.chain.title}, ${activeChainDetail.focusedTier.target} ${activeChainDetail.chain.unitLabel}, ${
                            activeChainDetail.focusedTier.unlockedDate
                              ? `${isVI ? 'đã mở khóa' : 'unlocked'} ${formatDateDMY(activeChainDetail.focusedTier.unlockedDate)}`
                              : isVI
                              ? 'đã mở khóa'
                              : 'unlocked'
                          }`
                        : `${activeChainDetail.chain.title}, ${activeChainDetail.focusedTier.target} ${activeChainDetail.chain.unitLabel}, ${
                            activeChainDetail.chain.nextTier?.id === activeChainDetail.focusedTier.id
                              ? `${isVI ? 'chưa mở khóa, tiến độ' : 'locked, progress'} ${activeChainDetail.focusedTier.progressPct}%`
                              : isVI
                              ? 'chưa mở khóa'
                              : 'locked'
                          }`
                    }
                    size={144}
                    eager
                    isExtended={Boolean(activeChainDetail.focusedTier.isExtended)}
                    milestoneThreshold={
                      activeChainDetail.focusedTier.isExtended
                        ? activeChainDetail.focusedTier.target
                        : undefined
                    }
                  />

                  <div className="mt-3 text-[34px] font-bold tracking-tight leading-none text-white tabular-nums">
                    {activeChainDetail.focusedTier.target} {activeChainDetail.chain.unitLabel.toUpperCase()}
                  </div>

                  <h4 className="mt-3 text-xl font-semibold text-white tracking-tight">
                    {activeChainDetail.chain.title} ·{' '}
                    {activeChainDetail.focusedTier.isExtended
                      ? isVI
                        ? 'Mốc mở rộng'
                        : 'Extended'
                      : levelWord(activeChainDetail.focusedTier.level)}
                  </h4>
                  <p className="mt-1.5 text-xs text-slate-300 font-normal leading-relaxed">
                    {activeChainDetail.chain.shortDesc}
                  </p>
                  {activeChainDetail.chain.criteriaDetail && (
                    <details className="mt-2 group max-w-sm">
                      <summary className="cursor-pointer list-none inline-flex items-center gap-1 text-[11px] font-medium text-slate-400 hover:text-slate-200 transition">
                        <Info className="w-3.5 h-3.5 text-amber-300/85" />
                        <span>{isVI ? 'Điều kiện tính' : 'Details'}</span>
                      </summary>
                      <p className="mt-1.5 text-[11px] text-slate-300/90 leading-relaxed bg-white/[0.04] border border-white/[0.08] rounded-xl px-3 py-2">
                        {activeChainDetail.chain.criteriaDetail}
                      </p>
                    </details>
                  )}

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
                        {isVI ? 'Mốc tiếp theo' : 'Next milestone'} · {activeChainDetail.focusedTier.progressLabel}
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
                      <span>{isVI ? 'Đặt mục tiêu' : 'Set goals'}</span>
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
                    {activeChainDetail.chain.missingHistoryNote && (
                      <p className="text-[11px] text-amber-200/90 pt-2 border-t border-white/[0.08] text-left leading-relaxed">
                        {activeChainDetail.chain.missingHistoryNote}
                      </p>
                    )}
                    {activeChainDetail.chain.config.id === 'complete-day' && (
                      <div className="pt-2 border-t border-white/[0.08] text-left">
                        {summary.currentMonthMissingClosedDays.length > 0 ? (
                          <details className="group">
                            <summary className="cursor-pointer list-none flex items-center justify-between text-[11px] font-medium text-amber-200/90 hover:text-amber-100">
                              <span>
                                {isVI
                                  ? `Thiếu dữ liệu: ${summary.currentMonthMissingClosedDays.length} ngày đã qua`
                                  : `Missing data: ${summary.currentMonthMissingClosedDays.length} past day(s)`}
                              </span>
                              <span className="text-[10px] text-slate-400 group-open:hidden">
                                {isVI ? 'Xem chi tiết ▾' : 'Details ▾'}
                              </span>
                              <span className="text-[10px] text-slate-400 hidden group-open:inline">
                                {isVI ? 'Thu gọn ▴' : 'Hide ▴'}
                              </span>
                            </summary>
                            <ul className="mt-2 max-h-28 overflow-y-auto space-y-1 pr-1 text-[10.5px] text-slate-300">
                              {summary.currentMonthMissingClosedDays.slice(0, 12).map(item => (
                                <li key={item.date} className="flex items-start justify-between gap-2">
                                  <span className="font-mono text-slate-200 shrink-0">
                                    {item.date.slice(8, 10)}/{item.date.slice(5, 7)}
                                  </span>
                                  <span className="text-right text-slate-400">
                                    {(isVI ? item.missingItemsVi : item.missingItemsEn).join(', ')}
                                  </span>
                                </li>
                              ))}
                              {summary.currentMonthMissingClosedDays.length > 12 && (
                                <li className="text-[10px] text-slate-400 italic">
                                  {isVI
                                    ? `+ ${summary.currentMonthMissingClosedDays.length - 12} ngày trước đó chưa đạt đủ 2 điều kiện.`
                                    : `+ ${summary.currentMonthMissingClosedDays.length - 12} earlier day(s) incomplete.`}
                                </li>
                              )}
                            </ul>
                          </details>
                        ) : (
                          <p className="text-[11px] text-emerald-300/90">
                            {isVI
                              ? 'Các ngày đã đóng sổ từ đầu tháng đều đạt trọn vẹn.'
                              : 'All closed days so far this month are complete.'}
                          </p>
                        )}
                      </div>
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
                            ? isVI
                              ? 'Đang tạo ảnh...'
                              : 'Creating image...'
                            : isVI
                            ? 'CHIA SẺ'
                            : 'SHARE'}
                        </span>
                      </button>
                      {exportNote && (
                        <p className="text-xs font-medium text-[#4ADE80]">{exportNote}</p>
                      )}
                    </div>
                  )}
                </div>

                {/* Chain Level Tiers (Base + Extended up to Next Target) */}
                <div className="pt-3 border-t border-white/[0.08] space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h5 className="text-sm font-semibold text-white">
                      {isVI ? 'Các mốc' : 'Milestones'}
                    </h5>
                    <span className="text-[11px] text-slate-400 tabular-nums whitespace-nowrap">
                      {activeChainDetail.chain.baseUnlockedCount}/{activeChainDetail.chain.maxBaseLevel}{' '}
                      {isVI ? 'gốc' : 'base'}
                      {activeChainDetail.chain.extendedUnlockedCount > 0
                        ? ` · +${activeChainDetail.chain.extendedUnlockedCount} ${isVI ? 'mở rộng' : 'ext'}`
                        : ''}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {activeChainDetail.chain.tiers.map(tier => {
                      const isCurrent = tier.id === activeChainDetail.focusedTier.id;
                      const isNextTarget = tier.id === activeChainDetail.chain.nextTier?.id;
                      const tierArtwork = resolveChainBadgeArtwork({
                        chainId: activeChainDetail.chain.config.id,
                        group: activeChainDetail.chain.group,
                        level: tier.level,
                        unlocked: tier.unlocked,
                      });
                      const tierAlt = tier.unlocked
                        ? `${activeChainDetail.chain.title} — ${tier.target} ${tier.unitLabel}`
                        : `${activeChainDetail.chain.title} — ${tier.target} ${tier.unitLabel} (${isVI ? 'Chưa mở khóa' : 'Locked'})`;
                      const tierAriaLabel = `${activeChainDetail.chain.title}, ${tier.target} ${tier.unitLabel}, ${
                        tier.unlocked
                          ? tier.unlockedDate
                            ? `${isVI ? 'đã mở khóa' : 'unlocked'} ${formatDateDMY(tier.unlockedDate)}`
                            : isVI
                            ? 'đã mở khóa'
                            : 'unlocked'
                          : isNextTarget
                          ? `${isVI ? 'chưa mở khóa, kế tiếp' : 'locked, next'} ${tier.progressPct}%`
                          : isVI
                          ? 'chưa mở khóa'
                          : 'locked'
                      }`;
                      const statusLine = tier.unlocked
                        ? tier.unlockedDate
                          ? formatDateDMY(tier.unlockedDate)
                          : isVI
                          ? 'Đã đạt'
                          : 'Unlocked'
                        : isNextTarget
                        ? `${isVI ? 'Kế tiếp' : 'Next'} · ${tier.progressPct}%`
                        : null;

                      return (
                        <button
                          key={tier.id}
                          type="button"
                          aria-label={tierAriaLabel}
                          onClick={() => {
                            onSelectDetail({
                              kind: 'chain',
                              chainId: activeChainDetail.chain.config.id,
                              level: tier.level,
                            });
                            setExportNote(null);
                          }}
                          className={`flex flex-col items-center text-center p-2.5 rounded-2xl transition active:scale-95 ${
                            isCurrent
                              ? 'bg-white/[0.11] border border-white/30'
                              : isNextTarget
                              ? 'bg-amber-500/10 border border-amber-400/30'
                              : 'hover:bg-white/[0.05] border border-transparent'
                          }`}
                        >
                          <OpticalGlassBadge
                            artwork={tierArtwork}
                            alt={tierAlt}
                            size={96}
                            isExtended={Boolean(tier.isExtended)}
                            milestoneThreshold={tier.isExtended ? tier.target : undefined}
                            decorative
                          />
                          {tier.isExtended ? (
                            statusLine ? (
                              <span
                                className={`mt-1.5 text-[11px] font-medium tabular-nums ${
                                  isCurrent
                                    ? 'text-white font-semibold'
                                    : isNextTarget && !tier.unlocked
                                    ? 'text-amber-300 font-semibold'
                                    : 'text-slate-300'
                                }`}
                              >
                                {statusLine}
                              </span>
                            ) : null
                          ) : (
                            <>
                              <span className="mt-1.5 text-[11px] font-semibold text-white tabular-nums">
                                {levelWord(tier.level)}
                              </span>
                              <span className="text-[10px] text-slate-300 tabular-nums">
                                {tier.target} {tier.unitLabel}
                              </span>
                              {statusLine && (
                                <span
                                  className={`mt-0.5 text-[9px] tabular-nums ${
                                    isCurrent
                                      ? 'text-white font-semibold'
                                      : isNextTarget && !tier.unlocked
                                      ? 'text-amber-300 font-semibold'
                                      : 'text-slate-400'
                                  }`}
                                >
                                  {statusLine}
                                </span>
                              )}
                            </>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : activeSpecialDetail ? (
              <div className="flex-1 max-w-md w-full mx-auto px-5 pt-6 pb-[max(2rem,env(safe-area-inset-bottom))] flex flex-col items-center text-center">
                <OpticalGlassBadge
                  artwork={resolveSpecialBadgeArtwork({
                    specialId: activeSpecialDetail.id,
                    unlocked: activeSpecialDetail.unlocked,
                  })}
                  alt={
                    activeSpecialDetail.unlocked
                      ? activeSpecialDetail.title
                      : `${activeSpecialDetail.title} (${isVI ? 'Chưa mở khóa' : 'Locked'})`
                  }
                  size={144}
                  eager
                />

                <span className="mt-4 text-[10px] font-semibold uppercase tracking-widest text-amber-300">
                  {isVI ? 'ĐẶC BIỆT' : 'SPECIAL'}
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
                        {isVI ? 'Chưa mở khóa' : 'Locked'}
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
                          ? isVI
                            ? 'Đang tạo ảnh...'
                            : 'Creating image...'
                          : isVI
                          ? 'CHIA SẺ'
                          : 'SHARE'}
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
    </>
  );
};
