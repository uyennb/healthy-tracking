import React, { useMemo, useState } from 'react';
import {
  Activity,
  Award,
  Calendar,
  CheckCircle2,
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
  X,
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
  RenderedBadgeCard,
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
  const [renderedCard, setRenderedCard] = useState<RenderedBadgeCard | null>(null);
  const [isRendering, setIsRendering] = useState(false);
  const [exportNote, setExportNote] = useState<string | null>(null);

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

  const handleOpenBadgePreview = async (badge: AchievementBadge) => {
    setSelectedBadge(badge);
    setRenderedCard(null);
    setExportNote(null);
    setIsRendering(true);
    try {
      const card = await generateBadgeShareImage(
        badge,
        summary,
        profile.name || 'NutriFit',
        language
      );
      setRenderedCard(card);
    } catch (err) {
      console.error('Badge render error:', err);
      setExportNote(
        isVI ? 'Không thể tạo ảnh thẻ thành tích.' : 'Unable to generate share image.'
      );
    } finally {
      setIsRendering(false);
    }
  };

  const handleShareOrDownload = async (preferShareSheet: boolean) => {
    if (!renderedCard || !selectedBadge) return;
    setExportNote(null);
    try {
      const result = await shareOrDownloadBadgeCard(
        renderedCard,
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

      {/* Shareable Badge PNG Preview & Export Modal */}
      {selectedBadge && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-slate-950/75 backdrop-blur-md animate-fadeIn">
          <div className="glass-card rounded-t-3xl sm:rounded-3xl max-w-md w-full p-4 max-h-[92vh] overflow-y-auto space-y-3.5 animate-sheetUp">
            <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-white/25 mx-auto sm:hidden" />

            <div className="flex items-center justify-between">
              <div>
                <h4 className="font-semibold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Trophy className="w-4 h-4 text-amber-500 dark:text-[#FACC15]" />
                  <span>{isVI ? 'Thẻ Ảnh Thành Tích' : 'Share Badge Card'}</span>
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {selectedBadge.title} · 1080×1350 PNG
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBadge(null)}
                className="p-1.5 rounded-full glass-btn text-slate-500 dark:text-slate-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Rendered PNG Preview */}
            <div className="glass-subcard rounded-2xl p-2 flex items-center justify-center min-h-[280px]">
              {isRendering ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isVI ? 'Đang kết xuất thẻ PNG...' : 'Rendering badge card...'}
                </p>
              ) : renderedCard ? (
                <img
                  src={renderedCard.dataUrl}
                  alt={selectedBadge.title}
                  className="w-full max-w-[300px] rounded-xl shadow-xl border border-white/10"
                />
              ) : null}
            </div>

            {exportNote && (
              <p className="text-center text-xs font-medium text-emerald-600 dark:text-[#4ADE80]">
                {exportNote}
              </p>
            )}

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                disabled={!renderedCard || isRendering}
                onClick={() => handleShareOrDownload(false)}
                className="py-2.5 px-3 rounded-xl glass-btn text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                <Download className="w-4 h-4 text-amber-600 dark:text-[#FACC15]" />
                <span>{isVI ? 'Tải ảnh PNG' : 'Download PNG'}</span>
              </button>
              <button
                type="button"
                disabled={!renderedCard || isRendering}
                onClick={() => handleShareOrDownload(true)}
                className="py-2.5 px-3 rounded-xl glass-btn-primary text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                <Share2 className="w-4 h-4" />
                <span>{isVI ? 'Chia sẻ ngay' : 'Share Image'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
