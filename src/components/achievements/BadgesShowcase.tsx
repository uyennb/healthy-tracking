import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Activity,
  Award,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  Crown,
  Download,
  Dumbbell,
  Flame,
  Infinity as InfinityIcon,
  Lock,
  Medal,
  Share2,
  ShieldCheck,
  Sparkles,
  Target,
  Trophy,
  Zap,
  LucideIcon,
} from 'lucide-react';
import { DailyLog, Language, UserProfile } from '../../types/health';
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
  language: Language;
}

type FilterMode = 'all' | 'unlocked' | 'next' | BadgeCategory;

const ICON_MAP: Record<BadgeIconKey, LucideIcon> = {
  flame: Flame,
  trophy: Trophy,
  zap: Zap,
  award: Award,
  dumbbell: Dumbbell,
  activity: Activity,
  shield: ShieldCheck,
  sparkles: Sparkles,
  crown: Crown,
  medal: Medal,
  target: Target,
  calendar: Calendar,
};

export const BadgesShowcase: React.FC<BadgesShowcaseProps> = ({
  logs,
  profile,
  language,
}) => {
  const isVI = language === 'vi';
  const numLoc = isVI ? 'vi-VN' : 'en-US';

  const summary = useMemo(
    () => evaluateBadges(logs, profile, language),
    [logs, profile, language]
  );

  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [selectedBadge, setSelectedBadge] = useState<AchievementBadge | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [exportNote, setExportNote] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedBadge) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [selectedBadge]);

  const relatedTrackBadges = useMemo(() => {
    if (!selectedBadge) return [];
    const trackList = summary.badges.filter(b => b.trackId === selectedBadge.trackId);
    const activeIdx = trackList.findIndex(b => b.id === selectedBadge.id);
    if (trackList.length <= 6) return trackList;
    const start = Math.max(0, Math.min(trackList.length - 6, activeIdx - 2));
    return trackList.slice(start, start + 6);
  }, [summary.badges, selectedBadge]);

  const filteredBadges = useMemo(() => {
    if (filterMode === 'all') return summary.badges;
    if (filterMode === 'unlocked') return summary.badges.filter(b => b.unlocked);
    if (filterMode === 'next') {
      // Nearest locked tier per track + high-progress locked milestones
      const seenTracks = new Set<string>();
      return summary.badges.filter(b => {
        if (b.unlocked || seenTracks.has(b.trackId)) return false;
        seenTracks.add(b.trackId);
        return true;
      });
    }
    return summary.badges.filter(b => b.category === filterMode);
  }, [summary.badges, filterMode]);

  const handleOpenBadgePreview = (badge: AchievementBadge) => {
    setSelectedBadge(badge);
    setExportNote(null);
  };

  const handleShareOrDownload = async (preferShareSheet: boolean) => {
    if (!selectedBadge || isExporting) return;
    setExportNote(null);
    setIsExporting(true);
    try {
      const card = await generateBadgeShareImage(
        selectedBadge,
        summary,
        profile.name || 'NutriFit',
        language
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

  return (
    <div className="glass-card rounded-3xl p-4 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <WhoopBadgeIcon icon={Trophy} tone="gold" size="md" />
          <div className="min-w-0">
            <h3 className="font-semibold text-slate-900 dark:text-white text-sm tracking-tight flex items-center gap-1.5">
              <span>{isVI ? 'Thành Tích & Huy Hiệu' : 'Streaks & Badges'}</span>
              <InfinityIcon className="w-3.5 h-3.5 text-amber-500 dark:text-[#FACC15]" />
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {summary.unlockedCount}/{summary.totalCount}+{' '}
              {isVI ? 'cấp bậc · Mở mốc mới bất tận' : 'tiers · Endless progression'}
            </p>
          </div>
        </div>
        <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-700 dark:text-[#FACC15] border border-amber-500/30 tabular-nums flex-shrink-0">
          -{summary.cumulativeDeficitKcal.toLocaleString(numLoc)} kcal
        </span>
      </div>

      {/* WHOOP Profile-style Top 3 Streaks Row */}
      <div className="grid grid-cols-3 gap-2 glass-subcard rounded-2xl p-3 text-center tabular-nums">
        <div className="flex flex-col items-center gap-1">
          <WhoopBadgeIcon
            icon={Flame}
            tone={summary.bestDeficitStreak > 0 ? 'emerald' : 'slate'}
            variant={summary.bestDeficitStreak > 0 ? 'ombre' : 'clean'}
            size="sm"
          />
          <span className="text-xs font-semibold text-slate-900 dark:text-white">
            {summary.bestDeficitStreak} {isVI ? 'ngày' : 'd'}
          </span>
          <span className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight">
            {isVI ? 'Chuỗi thâm hụt' : 'Deficit streak'}
          </span>
        </div>

        <div className="flex flex-col items-center gap-1 border-x border-slate-200/70 dark:border-white/[0.08]">
          <WhoopBadgeIcon
            icon={Dumbbell}
            tone={summary.bestWorkoutStreak > 0 ? 'violet' : 'slate'}
            variant={summary.bestWorkoutStreak > 0 ? 'ombre' : 'clean'}
            size="sm"
          />
          <span className="text-xs font-semibold text-slate-900 dark:text-white">
            {summary.bestWorkoutStreak} {isVI ? 'ngày' : 'd'}
          </span>
          <span className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight">
            {isVI ? 'Chuỗi tập luyện' : 'Workout streak'}
          </span>
        </div>

        <div className="flex flex-col items-center gap-1">
          <WhoopBadgeIcon
            icon={CheckCircle2}
            tone={summary.totalCompleteDays > 0 ? 'gold' : 'slate'}
            variant={summary.totalCompleteDays > 0 ? 'ombre' : 'clean'}
            size="sm"
          />
          <span className="text-xs font-semibold text-slate-900 dark:text-white">
            {summary.totalCompleteDays} {isVI ? 'ngày' : 'd'}
          </span>
          <span className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight">
            {isVI ? 'Đủ Calo + TDEE' : 'Full logged'}
          </span>
        </div>
      </div>

      {/* WHOOP Notable Stats / Personal Records */}
      <div className="space-y-2">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-0.5">
          {isVI ? 'Kỷ Lục Cá Nhân (Notable Stats)' : 'Notable Stats (Personal Records)'}
        </p>
        <div className="grid grid-cols-2 gap-2 tabular-nums">
          {summary.notableStats.map(stat => {
            const StatIcon = ICON_MAP[stat.iconKey];
            return (
              <div
                key={stat.id}
                className="glass-subcard rounded-xl px-2.5 py-2 flex items-center gap-2 min-w-0"
              >
                <WhoopBadgeIcon icon={StatIcon} tone={stat.tone} size="sm" />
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

      {/* Endless Filter Chips */}
      <div className="flex gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
        {([
          { id: 'all', label: `${isVI ? 'Tất cả' : 'All'} (${summary.totalCount}+)` },
          { id: 'unlocked', label: `${isVI ? 'Đã đạt' : 'Unlocked'} (${summary.unlockedCount})` },
          { id: 'next', label: isVI ? 'Mục tiêu kế' : 'Next Up' },
          { id: 'streak', label: isVI ? 'Chuỗi ngày' : 'Streaks' },
          { id: 'deficit', label: isVI ? 'Thâm hụt' : 'Deficit' },
          { id: 'workout', label: isVI ? 'Tập luyện' : 'Workout' },
          { id: 'longterm', label: isVI ? 'Dài hạn' : 'Long-Term' },
        ] as { id: FilterMode; label: string }[]).map(tab => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilterMode(tab.id)}
            className={`px-2.5 py-1 rounded-lg text-[10px] whitespace-nowrap flex-shrink-0 transition ${
              filterMode === tab.id
                ? 'glass-btn-primary font-semibold'
                : 'glass-btn text-slate-600 dark:text-slate-300 font-medium'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Scrollable Endless Achievements Catalog Grid */}
      <div className="max-h-[430px] overflow-y-auto pr-0.5 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {filteredBadges.length === 0 ? (
          <p className="col-span-full text-center text-xs text-slate-400 py-6">
            {isVI ? 'Chưa có huy hiệu ở mục này — tiếp tục ghi chép nhé!' : 'No badges here yet — keep logging!'}
          </p>
        ) : (
          filteredBadges.map(badge => {
            const IconComp = ICON_MAP[badge.iconKey];
            return (
              <button
                key={badge.id}
                type="button"
                onClick={() => handleOpenBadgePreview(badge)}
                className={`text-left rounded-2xl p-3 transition-all active:scale-[0.98] flex items-center gap-3 ${
                  badge.unlocked
                    ? 'glass-subcard border border-amber-500/35 dark:border-amber-400/30 hover:border-amber-500/60'
                    : 'glass-subcard opacity-85 hover:opacity-100'
                }`}
              >
                <div className="flex-shrink-0 relative">
                  <WhoopBadgeIcon
                    icon={IconComp}
                    tone={badge.unlocked ? badge.tone : 'slate'}
                    variant={badge.unlocked ? 'ombre' : 'clean'}
                    size="lg"
                  />
                  {!badge.unlocked && (
                    <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-slate-800 dark:bg-[#12161D] border border-white/20 flex items-center justify-center">
                      <Lock className="w-2.5 h-2.5 text-slate-400" />
                    </span>
                  )}
                </div>

                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                      {badge.title}
                    </span>
                    <Share2 className="w-3 h-3 text-amber-600 dark:text-[#FACC15] flex-shrink-0" />
                  </div>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                    {badge.subtitle}
                  </p>

                  <div className="flex items-center gap-2 pt-0.5 tabular-nums">
                    <div className="flex-1 h-1.5 rounded-full bg-slate-200/80 dark:bg-white/[0.08] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          badge.unlocked
                            ? 'bg-gradient-to-r from-[#FDE047] to-[#F59E0B]'
                            : 'bg-slate-400 dark:bg-slate-500'
                        }`}
                        style={{
                          width: `${Math.max(badge.progressPct > 0 ? 8 : 0, badge.progressPct)}%`,
                        }}
                      />
                    </div>
                    <span className="text-[10px] font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {badge.unlocked ? badge.heroMetric : badge.progressLabel}
                    </span>
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>

      {/* Full-Screen WHOOP-style Achievement Detail Portal */}
      {selectedBadge &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[70] bg-[#0B0F17] text-white overflow-y-auto overscroll-contain animate-fadeIn flex flex-col"
            style={{
              backgroundImage: selectedBadge.unlocked
                ? selectedBadge.tone === 'emerald'
                  ? 'radial-gradient(circle at 50% 18%, rgba(16, 185, 129, 0.34), transparent 56%)'
                  : selectedBadge.tone === 'violet'
                  ? 'radial-gradient(circle at 50% 18%, rgba(139, 92, 246, 0.34), transparent 56%)'
                  : selectedBadge.tone === 'coral'
                  ? 'radial-gradient(circle at 50% 18%, rgba(244, 63, 94, 0.32), transparent 56%)'
                  : selectedBadge.tone === 'blue'
                  ? 'radial-gradient(circle at 50% 18%, rgba(56, 189, 248, 0.32), transparent 56%)'
                  : 'radial-gradient(circle at 50% 18%, rgba(245, 158, 11, 0.32), transparent 56%)'
                : 'radial-gradient(circle at 50% 18%, rgba(148, 163, 184, 0.16), transparent 52%)',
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
                <WhoopBadgeIcon
                  icon={ICON_MAP[selectedBadge.iconKey]}
                  tone={selectedBadge.unlocked ? selectedBadge.tone : 'slate'}
                  variant={selectedBadge.unlocked ? 'ombre' : 'clean'}
                  size="xl"
                />

                <div className="-mt-3 text-[40px] font-bold tracking-tight leading-none text-white tabular-nums drop-shadow-md">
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
                      {isVI ? 'Chuỗi' : 'Streak'}
                    </p>
                    <p className="text-sm font-semibold text-[#4ADE80] mt-0.5">
                      {summary.bestDeficitStreak} {isVI ? 'ngày' : 'd'}
                    </p>
                  </div>
                  <div className="border-x border-white/[0.08]">
                    <p className="text-[10px] uppercase tracking-wider text-slate-400">
                      {isVI ? 'Tích lũy' : 'Deficit'}
                    </p>
                    <p className="text-sm font-semibold text-[#FACC15] mt-0.5">
                      -{summary.cumulativeDeficitKcal.toLocaleString(numLoc)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-slate-400">
                      {isVI ? 'Tập luyện' : 'Workouts'}
                    </p>
                    <p className="text-sm font-semibold text-[#A78BFA] mt-0.5">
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
