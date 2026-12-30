import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Activity,
  Anchor,
  Aperture,
  Apple,
  Atom,
  Award,
  Backpack,
  Badge,
  BatteryCharging,
  Beef,
  BicepsFlexed,
  Bike,
  Binoculars,
  Bolt,
  Brain,
  Calendar,
  Castle,
  Cat,
  CheckCircle2,
  ChefHat,
  Cherry,
  ChevronLeft,
  ChevronRight,
  Clock,
  CloudLightning,
  Clover,
  Compass,
  Crosshair,
  Crown,
  Diamond,
  Dna,
  Dog,
  Download,
  Dumbbell,
  Earth,
  Egg,
  Feather,
  Fish,
  Flag,
  Flame,
  Flashlight,
  Flower,
  Footprints,
  Gauge,
  Gem,
  Globe,
  Hammer,
  HeartPulse,
  Hexagon,
  Hourglass,
  Infinity as InfinityIcon,
  Key,
  Landmark,
  Leaf,
  Lightbulb,
  Lock,
  MapPin,
  Medal,
  Milestone,
  Mountain,
  Nut,
  Octagon,
  Orbit,
  Palmtree,
  PartyPopper,
  PawPrint,
  Pentagon,
  PersonStanding,
  Pickaxe,
  Plane,
  Pyramid,
  Rabbit,
  Radar,
  Ribbon,
  Rocket,
  Route,
  Salad,
  Satellite,
  Share2,
  ShieldCheck,
  Ship,
  Snowflake,
  Sparkles,
  Sprout,
  Star,
  Sun,
  Sunrise,
  Sunset,
  Sword,
  Swords,
  Target,
  Telescope,
  Tent,
  ThumbsUp,
  Timer,
  Tornado,
  Trees,
  Trophy,
  Turtle,
  Utensils,
  WandSparkles,
  Watch,
  Waves,
  Wheat,
  Wind,
  Zap,
  LucideIcon,
} from 'lucide-react';
import { DailyLog, Language, UserGoals, UserProfile } from '../../types/health';
import {
  AchievementBadge,
  BadgeCategory,
  BadgeIconKey,
  evaluateBadges,
} from '../../utils/achievementBadges';
import {
  generateBadgeShareImage,
  shareOrDownloadBadgeCard,
} from '../../utils/badgeShareImage';
import { WhoopBadgeIcon } from '../common/WhoopBadgeIcon';

interface BadgesShowcaseProps {
  logs: DailyLog[];
  profile: UserProfile;
  goals?: UserGoals;
  language: Language;
}

type FilterMode = 'all' | 'unlocked' | 'next' | BadgeCategory;

const ICON_MAP: Record<BadgeIconKey, LucideIcon> = {
  'chef-hat': ChefHat,
  utensils: Utensils,
  flame: Flame,
  trophy: Trophy,
  sunrise: Sunrise,
  sprout: Sprout,
  sun: Sun,
  compass: Compass,
  shield: ShieldCheck,
  gem: Gem,
  mountain: Mountain,
  orbit: Orbit,
  star: Star,
  crown: Crown,
  zap: Zap,
  award: Award,
  bolt: Bolt,
  'cloud-lightning': CloudLightning,
  target: Target,
  diamond: Diamond,
  rocket: Rocket,
  pyramid: Pyramid,
  castle: Castle,
  dumbbell: Dumbbell,
  footprints: Footprints,
  bike: Bike,
  'biceps-flexed': BicepsFlexed,
  'person-standing': PersonStanding,
  sword: Sword,
  swords: Swords,
  anchor: Anchor,
  ship: Ship,
  plane: Plane,
  medal: Medal,
  activity: Activity,
  'heart-pulse': HeartPulse,
  gauge: Gauge,
  'battery-charging': BatteryCharging,
  wind: Wind,
  waves: Waves,
  tornado: Tornado,
  atom: Atom,
  sparkles: Sparkles,
  timer: Timer,
  watch: Watch,
  flashlight: Flashlight,
  lightbulb: Lightbulb,
  crosshair: Crosshair,
  aperture: Aperture,
  'wand-sparkles': WandSparkles,
  egg: Egg,
  fish: Fish,
  beef: Beef,
  salad: Salad,
  apple: Apple,
  wheat: Wheat,
  cherry: Cherry,
  nut: Nut,
  calendar: Calendar,
  clock: Clock,
  hourglass: Hourglass,
  milestone: Milestone,
  route: Route,
  'map-pin': MapPin,
  flag: Flag,
  binoculars: Binoculars,
  telescope: Telescope,
  earth: Earth,
  globe: Globe,
  infinity: InfinityIcon,
  cat: Cat,
  dog: Dog,
  turtle: Turtle,
  rabbit: Rabbit,
  'paw-print': PawPrint,
  feather: Feather,
  flower: Flower,
  clover: Clover,
  trees: Trees,
  leaf: Leaf,
  palmtree: Palmtree,
  landmark: Landmark,
  hexagon: Hexagon,
  octagon: Octagon,
  pentagon: Pentagon,
  tent: Tent,
  backpack: Backpack,
  key: Key,
  dna: Dna,
  brain: Brain,
  radar: Radar,
  satellite: Satellite,
  sunset: Sunset,
  snowflake: Snowflake,
  hammer: Hammer,
  pickaxe: Pickaxe,
  ribbon: Ribbon,
  badge: Badge,
  'thumbs-up': ThumbsUp,
  'party-popper': PartyPopper,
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

export const BadgesShowcase: React.FC<BadgesShowcaseProps> = ({
  logs,
  profile,
  goals,
  language,
}) => {
  const isVI = language === 'vi';
  const numLoc = isVI ? 'vi-VN' : 'en-US';
  const heroMedallionRef = useRef<HTMLDivElement>(null);

  const summary = useMemo(
    () => evaluateBadges(logs, profile, language, undefined, goals),
    [logs, profile, goals, language]
  );

  interface UpgradableTrackCard {
    trackId: string;
    displayBadge: AchievementBadge;
    highestUnlocked: AchievementBadge | null;
    nextTarget: AchievementBadge | null;
    isMaxed: boolean;
    totalLevels: number;
    tiers: AchievementBadge[];
  }

  const trackCards = useMemo<UpgradableTrackCard[]>(() => {
    const grouped = new Map<string, AchievementBadge[]>();
    for (const b of summary.badges) {
      const list = grouped.get(b.trackId) || [];
      list.push(b);
      grouped.set(b.trackId, list);
    }

    const cards: UpgradableTrackCard[] = [];
    for (const [trackId, tiers] of grouped.entries()) {
      const sorted = [...tiers].sort((a, b) => a.level - b.level);
      const unlockedTiers = sorted.filter(t => t.unlocked);
      const highestUnlocked = unlockedTiers.length > 0 ? unlockedTiers[unlockedTiers.length - 1] : null;
      const nextTarget = sorted.find(t => !t.unlocked) || null;
      const displayBadge = highestUnlocked || sorted[0];
      const isMaxed = Boolean(displayBadge.capped && highestUnlocked && !nextTarget);

      cards.push({
        trackId,
        displayBadge,
        highestUnlocked,
        nextTarget,
        isMaxed,
        totalLevels: sorted.length,
        tiers: sorted,
      });
    }
    return cards;
  }, [summary.badges]);

  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [showAllModal, setShowAllModal] = useState(false);
  const [selectedBadge, setSelectedBadge] = useState<AchievementBadge | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [exportNote, setExportNote] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedBadge && !showAllModal) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [selectedBadge, showAllModal]);

  const allBadgesSwipe = useHorizontalBackSwipe(showAllModal, () => setShowAllModal(false));
  const detailBadgeSwipe = useHorizontalBackSwipe(Boolean(selectedBadge), () => {
    setSelectedBadge(null);
    setExportNote(null);
  });

  // Compact 4-badge preview shown directly on Profile so the page scrolls effortlessly
  const featuredBadges = useMemo(() => {
    const unlockedHighestByTrack = new Map<string, AchievementBadge>();
    for (const b of summary.badges) {
      if (b.unlocked) {
        unlockedHighestByTrack.set(b.trackId, b);
      }
    }
    const unlockedList = Array.from(unlockedHighestByTrack.values()).sort(
      (a, b) => b.level - a.level
    );
    const upcomingList = summary.badges
      .filter(b => !b.unlocked && b.progressPct > 0)
      .sort((a, b) => b.progressPct - a.progressPct);
    const fallbackLocked = summary.badges.filter(b => !b.unlocked);

    const picked: AchievementBadge[] = [];
    const seenTracks = new Set<string>();
    for (const item of [...unlockedList, ...upcomingList, ...fallbackLocked]) {
      if (seenTracks.has(item.trackId)) continue;
      picked.push(item);
      seenTracks.add(item.trackId);
      if (picked.length >= 4) break;
    }
    return picked;
  }, [summary.badges]);

  const relatedTrackBadges = useMemo(() => {
    if (!selectedBadge) return [];
    const trackList = summary.badges.filter(b => b.trackId === selectedBadge.trackId);
    const activeIdx = trackList.findIndex(b => b.id === selectedBadge.id);
    if (trackList.length <= 6) return trackList;
    const start = Math.max(0, Math.min(trackList.length - 6, activeIdx - 2));
    return trackList.slice(start, start + 6);
  }, [summary.badges, selectedBadge]);

  const filteredTrackCards = useMemo(() => {
    if (filterMode === 'all') return trackCards;
    if (filterMode === 'unlocked') return trackCards.filter(tc => Boolean(tc.highestUnlocked));
    if (filterMode === 'next') {
      return trackCards
        .filter(tc => !tc.isMaxed && Boolean(tc.nextTarget))
        .sort((a, b) => (b.nextTarget?.progressPct || 0) - (a.nextTarget?.progressPct || 0));
    }
    return trackCards.filter(tc => tc.displayBadge.category === filterMode);
  }, [trackCards, filterMode]);

  const handleOpenBadgePreview = (badge: AchievementBadge) => {
    setSelectedBadge(badge);
    setExportNote(null);
  };

  const handleShareOrDownload = async (preferShareSheet: boolean) => {
    if (!selectedBadge || isExporting) return;
    setExportNote(null);
    setIsExporting(true);
    try {
      const heroSvg = heroMedallionRef.current?.querySelector('svg.whoop-badge-symbol') as SVGSVGElement | null;
      const card = await generateBadgeShareImage(
        selectedBadge,
        summary,
        profile.name || 'NutriFit',
        language,
        heroSvg
      );
      const result = await shareOrDownloadBadgeCard(
        card,
        selectedBadge,
        preferShareSheet
      );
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

  const renderUpgradableTrackCard = (card: UpgradableTrackCard) => {
    const badge = card.displayBadge;
    const progressSource = card.nextTarget || badge;
    const IconComp = ICON_MAP[badge.iconKey];
    const hasUnlocked = Boolean(card.highestUnlocked);
    const repeatTimes = badge.repeatCount ?? 0;

    return (
      <button
        key={card.trackId}
        type="button"
        onClick={() => handleOpenBadgePreview(badge)}
        className={`text-left rounded-2xl p-3 transition-all active:scale-[0.98] flex items-center gap-3 ${
          hasUnlocked
            ? 'bg-white/[0.06] border border-amber-400/30 hover:border-amber-400/60'
            : 'bg-white/[0.03] border border-white/[0.07] opacity-80 hover:opacity-100'
        }`}
      >
        <div className="flex-shrink-0 relative">
          <WhoopBadgeIcon
            icon={IconComp}
            tone={hasUnlocked ? badge.tone : 'slate'}
            variant={hasUnlocked ? 'ombre' : 'clean'}
            shape={badge.shape}
            size="lg"
          />
          {!hasUnlocked ? (
            <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#0B0F17] border border-white/20 flex items-center justify-center">
              <Lock className="w-2.5 h-2.5 text-slate-400" />
            </span>
          ) : (
            <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 px-1.5 py-0.2 rounded-full bg-amber-400 text-[#12161D] text-[9px] font-bold leading-tight whitespace-nowrap shadow">
              {card.isMaxed ? 'MAX' : `Lv.${badge.level}`}
            </span>
          )}
        </div>

        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-xs font-semibold text-white truncate">
              {badge.title}
            </span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <p className="text-[10px] text-slate-400 truncate flex-1 min-w-0">
              {badge.subtitle}
            </p>
            {badge.repeatable && repeatTimes > 0 && (
              <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-[#4ADE80] border border-emerald-500/30 whitespace-nowrap flex-shrink-0">
                {repeatTimes}×
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 pt-0.5 tabular-nums">
            <div className="flex-1 h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  card.isMaxed || hasUnlocked
                    ? 'bg-gradient-to-r from-[#FDE047] to-[#F59E0B]'
                    : 'bg-slate-500'
                }`}
                style={{
                  width: `${Math.max(
                    progressSource.progressPct > 0 ? 8 : 0,
                    card.isMaxed ? 100 : progressSource.progressPct
                  )}%`,
                }}
              />
            </div>
            <span className="text-[10px] font-medium text-slate-300 whitespace-nowrap">
              {card.isMaxed
                ? isVI ? 'Tối đa' : 'Maxed'
                : card.nextTarget && hasUnlocked
                ? `Lv.${card.nextTarget.level}: ${card.nextTarget.progressLabel}`
                : progressSource.progressLabel}
            </span>
          </div>
        </div>
      </button>
    );
  };

  return (
    <div className="glass-card rounded-3xl p-4 space-y-3.5">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <WhoopBadgeIcon icon={Trophy} tone="gold" size="md" />
          <div className="min-w-0">
            <h3 className="font-semibold text-slate-900 dark:text-white text-sm tracking-tight flex items-center gap-1.5">
              <span>{isVI ? 'Thành Tích & Huy Hiệu' : 'Streaks & Badges'}</span>
              <InfinityIcon className="w-3.5 h-3.5 text-amber-500 dark:text-[#FACC15]" />
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
              {summary.unlockedTracksCount}/{summary.totalTracksCount}{' '}
              {isVI ? 'huy hiệu' : 'badges'} · {summary.goalAlignedDays}{' '}
              {isVI ? 'ngày mục tiêu' : 'goal days'}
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

      {/* WHOOP Profile-style Top 3 Streaks Row (flat divider inside outer card) */}
      <div className="pt-3 border-t border-slate-200/70 dark:border-white/[0.06] grid grid-cols-3 gap-2 text-center tabular-nums">
        <div className="flex flex-col items-center gap-1">
          <WhoopBadgeIcon
            icon={Target}
            tone={summary.goalAlignedDays > 0 ? 'emerald' : 'slate'}
            variant={summary.goalAlignedDays > 0 ? 'ombre' : 'clean'}
            shape="hexagon"
            size="sm"
          />
          <span className="text-xs font-semibold text-slate-900 dark:text-white">
            {summary.goalAlignedDays} {isVI ? 'ngày' : 'd'}
          </span>
          <span className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight">
            {isVI ? 'Đạt mục tiêu' : 'Goal days'}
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
            {isVI ? 'Tự nấu bếp nhà' : 'Home-cooked'}
          </span>
        </div>

        <div className="flex flex-col items-center gap-1">
          <WhoopBadgeIcon
            icon={Dumbbell}
            tone={summary.bestWorkoutStreak > 0 ? 'gold' : 'slate'}
            variant={summary.bestWorkoutStreak > 0 ? 'ombre' : 'clean'}
            shape="octagon"
            size="sm"
          />
          <span className="text-xs font-semibold text-slate-900 dark:text-white">
            {summary.bestWorkoutStreak} {isVI ? 'ngày' : 'd'}
          </span>
          <span className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight">
            {isVI ? 'Chuỗi tập luyện' : 'Workout streak'}
          </span>
        </div>
      </div>

      {/* Compact Neutral Reference Records (2x2 borderless inside outer card) */}
      <div className="pt-3 border-t border-slate-200/70 dark:border-white/[0.06] space-y-2 tabular-nums">
        <span className="block text-[10px] font-medium uppercase tracking-wider text-slate-400 dark:text-slate-500">
          {isVI ? 'Thống kê nổi bật (tham khảo)' : 'Notable Records (reference)'}
        </span>
        <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
        {summary.notableStats.map(stat => {
          const StatIcon = ICON_MAP[stat.iconKey];
          return (
            <div
              key={stat.id}
              className="flex items-center gap-2.5 min-w-0 py-0.5"
            >
              <WhoopBadgeIcon icon={StatIcon} tone={stat.tone} shape={stat.shape} size="sm" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                  {stat.valueLabel}
                </p>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                  {stat.label}
                </p>
              </div>
            </div>
          );
        })}
        </div>
      </div>

      {/* Compact 4 Featured Badges Strip on Profile (borderless grid) */}
      <div className="pt-3 border-t border-slate-200/70 dark:border-white/[0.06] grid grid-cols-2 sm:grid-cols-4 gap-2">
        {featuredBadges.map(badge => {
          const IconComp = ICON_MAP[badge.iconKey];
          return (
            <button
              key={badge.id}
              type="button"
              onClick={() => handleOpenBadgePreview(badge)}
              className={`rounded-2xl p-2 text-center flex flex-col items-center gap-1.5 transition hover:bg-slate-900/[0.03] dark:hover:bg-white/[0.04] active:scale-95 ${
                badge.unlocked ? '' : 'opacity-75'
              }`}
            >
              <div className="relative">
                <WhoopBadgeIcon
                  icon={IconComp}
                  tone={badge.unlocked ? badge.tone : 'slate'}
                  variant={badge.unlocked ? 'ombre' : 'clean'}
                  shape={badge.shape}
                  size="md"
                />
                {!badge.unlocked && (
                  <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-slate-800 dark:bg-[#12161D] border border-white/20 flex items-center justify-center">
                    <Lock className="w-2 h-2 text-slate-400" />
                  </span>
                )}
              </div>
              <span className="text-[11px] font-semibold text-slate-900 dark:text-white line-clamp-1 w-full">
                {badge.title}
              </span>
              <span className="text-[10px] font-medium text-amber-600 dark:text-[#FACC15] tabular-nums">
                {badge.unlocked ? badge.heroMetric : `${badge.progressPct}%`}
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
                    {summary.unlockedTracksCount}/{summary.totalTracksCount}{' '}
                    {isVI ? 'huy hiệu' : 'badges'} · {summary.unlockedCount}{' '}
                    {isVI ? 'cấp đã nâng' : 'tiers unlocked'}
                  </p>
                </div>
                <div className="w-9" />
              </div>

              <div className="max-w-2xl mx-auto flex gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
                {([
                  { id: 'all', label: `${isVI ? 'Tất cả' : 'All'} (${trackCards.length})` },
                  {
                    id: 'unlocked',
                    label: `${isVI ? 'Đã đạt' : 'Unlocked'} (${summary.unlockedTracksCount})`,
                  },
                  { id: 'next', label: isVI ? 'Sắp nâng cấp' : 'Up Next' },
                  { id: 'deficit', label: isVI ? 'Mục tiêu' : 'Goals' },
                  { id: 'streak', label: isVI ? 'Thói quen' : 'Habits' },
                  { id: 'workout', label: isVI ? 'Tập luyện' : 'Workout' },
                  { id: 'longterm', label: isVI ? 'Bếp nhà & Kho' : 'Kitchen & Long' },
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

              {/* Distinct Geometric Shape Legend by Category */}
              <div className="max-w-2xl mx-auto flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[#34D399]" />
                  {isVI ? 'Viền sò: Thói quen (≤30d)' : 'Scallop: Habits'}
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rotate-45 bg-[#F59E0B]" />
                  {isVI ? 'Lục giác: Mục tiêu cá nhân' : 'Hexagon: Personal Goals'}
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-[2px] bg-[#F59E0B]" />
                  {isVI ? 'Bát giác: Tập luyện' : 'Octagon: Workout'}
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-b-full bg-[#34D399]" />
                  {isVI ? 'Khiên: Bếp nhà & Dài hạn' : 'Shield: Kitchen & Long'}
                </span>
              </div>
            </div>

            <div className="max-w-2xl w-full mx-auto px-4 py-4 pb-[max(2rem,env(safe-area-inset-bottom))] grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {filteredTrackCards.length === 0 ? (
                <p className="col-span-full text-center text-xs text-slate-400 py-10">
                  {isVI ? 'Chưa có huy hiệu ở mục này — tiếp tục ghi chép nhé!' : 'No badges here yet — keep logging!'}
                </p>
              ) : (
                filteredTrackCards.map(renderUpgradableTrackCard)
              )}
            </div>
          </div>,
          document.body
        )}

      {/* Full-Screen WHOOP-style Achievement Detail Portal */}
      {selectedBadge &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            {...detailBadgeSwipe.handlers}
            className="fixed inset-0 z-[80] bg-[#0B0F17] text-white overflow-y-auto overscroll-contain touch-pan-y animate-fadeIn flex flex-col will-change-transform"
            style={{
              ...detailBadgeSwipe.swipeStyle,
              backgroundImage: selectedBadge.unlocked
                ? selectedBadge.tone === 'emerald'
                  ? 'radial-gradient(circle at 50% 18%, rgba(16, 185, 129, 0.28), transparent 56%)'
                  : 'radial-gradient(circle at 50% 18%, rgba(245, 158, 11, 0.28), transparent 56%)'
                : 'radial-gradient(circle at 50% 18%, rgba(148, 163, 184, 0.14), transparent 52%)',
            }}
          >
            {/* Top Bar */}
            <div className="sticky top-0 z-10 flex items-center justify-between px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-3 backdrop-blur-md bg-[#0B0F17]/40">
              <button
                type="button"
                onClick={() => setSelectedBadge(null)}
                className="p-2 -ml-1 rounded-full hover:bg-white/10 active:scale-90 transition text-white"
                aria-label={isVI ? 'Quay lại' : 'Back'}
              >
                <ChevronLeft className="w-6 h-6" strokeWidth={2} />
              </button>

              <span className="text-xs font-semibold tracking-[0.18em] uppercase text-white/90">
                {isVI ? 'THÀNH TÍCH' : 'ACHIEVEMENT'}
              </span>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={isExporting}
                  onClick={() => handleShareOrDownload(false)}
                  className="p-2 rounded-full hover:bg-white/10 active:scale-90 transition text-white/85 disabled:opacity-40"
                  title={isVI ? 'Tải ảnh PNG' : 'Download PNG'}
                >
                  <Download className="w-5 h-5" strokeWidth={1.8} />
                </button>
                <button
                  type="button"
                  disabled={isExporting}
                  onClick={() => handleShareOrDownload(true)}
                  className="p-2 -mr-1 rounded-full hover:bg-white/10 active:scale-90 transition text-white disabled:opacity-40"
                  title={isVI ? 'Chia sẻ' : 'Share'}
                >
                  <Share2 className="w-5 h-5" strokeWidth={1.8} />
                </button>
              </div>
            </div>

            {/* Centered Hero Medallion + Metric + Related Milestones */}
            <div className="flex-1 max-w-md w-full mx-auto px-5 pt-4 pb-[max(2rem,env(safe-area-inset-bottom))] flex flex-col justify-between gap-6">
              <div className="flex flex-col items-center text-center pt-2">
                <div ref={heroMedallionRef}>
                  <WhoopBadgeIcon
                    icon={ICON_MAP[selectedBadge.iconKey]}
                    tone={selectedBadge.unlocked ? selectedBadge.tone : 'slate'}
                    variant={selectedBadge.unlocked ? 'ombre' : 'clean'}
                    shape={selectedBadge.shape}
                    size="xl"
                  />
                </div>

                <div className="mt-3 text-[40px] font-bold tracking-tight leading-none text-white tabular-nums drop-shadow-md">
                  {selectedBadge.heroMetric}
                </div>

                <h4 className="mt-3 text-xl font-semibold text-white tracking-tight">
                  {selectedBadge.title}
                </h4>
                <p className="mt-1 text-xs text-slate-300 font-normal">
                  {selectedBadge.subtitle}
                </p>

                {/* Unlocked Date / Progress Pill */}
                <div className="mt-4 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.07] border border-white/10 text-xs tabular-nums">
                  {selectedBadge.unlocked ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#4ADE80]" />
                      <span className="font-medium text-white">
                        {isVI ? 'Đã đạt' : 'Unlocked'}
                        {selectedBadge.unlockedDate
                          ? ` · ${selectedBadge.unlockedDate.split('-').reverse().join('/')}`
                          : ''}
                      </span>
                    </>
                  ) : (
                    <span className="font-medium text-slate-200">
                      {isVI ? 'Tiến độ' : 'Progress'}: {selectedBadge.progressLabel} ({selectedBadge.progressPct}%)
                    </span>
                  )}
                </div>

                {/* Compact Real Stats Summary */}
                <div className="mt-5 w-full grid grid-cols-3 gap-2 rounded-2xl bg-white/[0.05] border border-white/[0.08] p-3 tabular-nums">
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-slate-400">
                      {isVI ? 'Mục tiêu' : 'Goal days'}
                    </p>
                    <p className="text-sm font-semibold text-[#4ADE80] mt-0.5">
                      {summary.goalAlignedDays} {isVI ? 'ngày' : 'd'}
                    </p>
                  </div>
                  <div className="border-x border-white/[0.08]">
                    <p className="text-[10px] uppercase tracking-wider text-slate-400">
                      {isVI ? 'Tự nấu' : 'Home-cook'}
                    </p>
                    <p className="text-sm font-semibold text-[#FACC15] mt-0.5">
                      {summary.homeCookedMealsCount} {isVI ? 'bữa' : 'm'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-slate-400">
                      {isVI ? 'Tập luyện' : 'Workouts'}
                    </p>
                    <p className="text-sm font-semibold text-[#34D399] mt-0.5">
                      {summary.totalWorkoutDays} {isVI ? 'buổi' : 'd'}
                    </p>
                  </div>
                </div>

                {/* WHOOP-style Share Action Button */}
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
              </div>

              {/* Related Milestones Track Strip (matching WHOOP bottom Milestones) */}
              <div className="pt-3 border-t border-white/[0.08] space-y-3">
                <h5 className="text-sm font-semibold text-white">
                  {isVI ? 'Các cột mốc cùng nhánh' : 'Milestones'}
                </h5>
                <div className="grid grid-cols-3 gap-2.5">
                  {relatedTrackBadges.map(rel => {
                    const isCurrent = rel.id === selectedBadge.id;
                    const RelIcon = ICON_MAP[rel.iconKey];
                    return (
                      <button
                        key={rel.id}
                        type="button"
                        onClick={() => {
                          setSelectedBadge(rel);
                          setExportNote(null);
                        }}
                        className={`flex flex-col items-center text-center p-2 rounded-2xl transition active:scale-95 ${
                          isCurrent
                            ? 'bg-white/[0.10] border border-white/25'
                            : 'hover:bg-white/[0.05] border border-transparent'
                        }`}
                      >
                        <WhoopBadgeIcon
                          icon={RelIcon}
                          tone={rel.unlocked ? rel.tone : 'slate'}
                          variant={rel.unlocked ? 'ombre' : 'clean'}
                          shape={rel.shape}
                          size="md"
                        />
                        <span className="mt-1.5 text-xs font-bold text-white tabular-nums leading-tight">
                          {rel.heroMetric}
                        </span>
                        <span className="mt-0.5 text-[10px] text-slate-400 tabular-nums">
                          {rel.unlocked && rel.unlockedDate
                            ? rel.unlockedDate.split('-').reverse().join('/')
                            : `${rel.progressPct}%`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
