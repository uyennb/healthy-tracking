import React, { useMemo, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  ChefHat,
  ChevronRight,
  Scale,
  Trophy,
} from 'lucide-react';
import { DailyLog, Language, UserGoals, UserProfile } from '../../types/health';
import {
  AchievementSummary,
  PersonalRecordKey,
  computePersonalMonthlyRecords,
  evaluateBadges,
  selectFeaturedAchievements,
} from '../../utils/achievementBadges';
import {
  resolveChainBadgeArtwork,
  resolveSpecialBadgeArtwork,
} from '../../utils/badgeArtworkResolver';
import { BadgeGroupId } from '../../config/achievementsConfig';
import { OpticalGlassBadge } from '../common/OpticalGlassBadge';
import { WhoopBadgeIcon } from '../common/WhoopBadgeIcon';
import { AchievementModals, SelectedDetailState } from './AchievementModals';

interface BadgesShowcaseProps {
  logs: DailyLog[];
  profile: UserProfile;
  goals?: UserGoals;
  onSaveGoals?: (nextGoals: UserGoals) => void;
  language: Language;
  summaryOverride?: AchievementSummary;
}

const RECORD_ICON_MAP: Record<PersonalRecordKey, React.ReactNode> = {
  home_cooked: <ChefHat className="w-4 h-4 text-amber-600 dark:text-[#FACC15]" strokeWidth={1.9} />,
  balanced_macros: <Scale className="w-4 h-4 text-sky-600 dark:text-[#38BDF8]" strokeWidth={1.9} />,
  workout_variety: <Activity className="w-4 h-4 text-violet-600 dark:text-violet-400" strokeWidth={1.9} />,
  complete_days: <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-[#4ADE80]" strokeWidth={1.9} />,
};

export const BadgesShowcase: React.FC<BadgesShowcaseProps> = ({
  logs,
  profile,
  goals,
  onSaveGoals,
  language,
  summaryOverride,
}) => {
  const isVI = language === 'vi';

  const summary = useMemo(
    () =>
      summaryOverride ??
      evaluateBadges({
        logs,
        profile,
        goals,
        language,
      }),
    [summaryOverride, logs, profile, goals, language]
  );

  const featuredItems = useMemo(
    () => selectFeaturedAchievements(summary, 3),
    [summary]
  );

  const personalRecords = useMemo(
    () =>
      computePersonalMonthlyRecords({
        logs,
        goals,
      }),
    [logs, goals]
  );

  const [showAllModal, setShowAllModal] = useState(false);
  const [selectedDetail, setSelectedDetail] = useState<SelectedDetailState>(null);

  const formatDateDMY = (dateStr?: string) => {
    if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return '';
    return dateStr.split('-').reverse().join('/');
  };

  return (
    <div className="glass-card rounded-3xl p-4 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <WhoopBadgeIcon icon={Trophy} tone="gold" size="md" />
          <div className="min-w-0">
            <h3 className="font-semibold text-slate-900 dark:text-white text-sm tracking-tight">
              {isVI ? 'Thành Tích & Huy Hiệu' : 'Achievements'}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums leading-snug">
              {summary.unlockedBaseCount}/{summary.totalCount}{' '}
              {isVI ? 'mốc gốc' : 'base'}
              {summary.unlockedExtendedCount > 0
                ? ` · +${summary.unlockedExtendedCount} ${isVI ? 'mốc mở rộng' : 'extended'}`
                : ''}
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

      {/* Block 1: THÀNH TÍCH NỔI BẬT (Max 3 unlocked items, no locked/dummy cards, full 2-line titles) */}
      <section className="pt-3 border-t border-slate-200/70 dark:border-white/[0.06] space-y-2.5">
        <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {isVI ? 'Thành tích nổi bật' : 'Featured Achievements'}
        </h4>

        {featuredItems.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed py-1">
            {isVI
              ? 'Chưa có thành tích mở khóa. Ghi nhận nhật ký thực tế để đạt huy hiệu đầu tiên.'
              : 'No unlocked achievements yet. Log your first real entry to start unlocking.'}
          </p>
        ) : (
          <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
            {featuredItems.map(item => {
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

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.kind === 'chain' && item.chainId) {
                      setSelectedDetail({
                        kind: 'chain',
                        chainId: item.chainId,
                        level: item.level,
                      });
                    } else {
                      setSelectedDetail({
                        kind: 'special',
                        specialId: item.specialId || item.id,
                      });
                    }
                  }}
                  className="text-center glass-subcard rounded-2xl p-2 sm:p-2.5 flex flex-col items-center gap-1.5 hover:border-amber-500/45 transition active:scale-[0.98] min-w-0"
                >
                  <OpticalGlassBadge artwork={artwork} alt={item.title} size={48} />
                  <div className="w-full min-w-0 space-y-0.5">
                    <p className="text-[11px] sm:text-xs font-semibold text-slate-900 dark:text-white leading-tight line-clamp-2">
                      {item.title}
                    </p>
                    <p className="text-[10px] sm:text-[11px] font-medium text-amber-600 dark:text-[#FACC15] tabular-nums truncate">
                      {item.kind === 'chain'
                        ? item.milestoneLabel
                        : isVI
                        ? 'Đặc biệt'
                        : 'Special'}
                    </p>
                    {item.unlockedDate && (
                      <p className="text-[9.5px] sm:text-[10px] text-slate-500 dark:text-slate-400 tabular-nums truncate">
                        {formatDateDMY(item.unlockedDate)}
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Block 2: KỶ LỤC CÁ NHÂN (4 core monthly records with criteria) */}
      {personalRecords.length > 0 && (
        <section className="pt-3 border-t border-slate-200/70 dark:border-white/[0.06] space-y-2.5">
          <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {isVI ? 'Kỷ lục cá nhân' : 'Personal Records'}
          </h4>
          <div className="grid grid-cols-2 gap-2.5 tabular-nums">
            {personalRecords.map(rec => {
              const showDash = rec.isConfigured === false && rec.value === 0;
              return (
                <div
                  key={rec.key}
                  className="glass-subcard rounded-2xl p-3 flex flex-col justify-between gap-2 min-w-0"
                >
                  <div className="flex items-start justify-between gap-1.5">
                    <span className="text-[11px] font-semibold text-slate-800 dark:text-slate-100 leading-snug line-clamp-2">
                      {isVI ? rec.labelVi : rec.labelEn}
                    </span>
                    <span className="flex-shrink-0 mt-0.5">{RECORD_ICON_MAP[rec.key]}</span>
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-sm font-bold text-slate-900 dark:text-white tracking-tight">
                      {showDash ? '—' : `${rec.value} ${isVI ? rec.unitVi : rec.unitEn}`}
                    </p>
                    <p className="text-[10px] font-medium text-amber-600 dark:text-[#FACC15] truncate">
                      {isVI ? rec.monthLabelVi : rec.monthLabelEn}
                    </p>
                    <p className="text-[9.5px] text-slate-500 dark:text-slate-400 leading-tight line-clamp-2 pt-0.5">
                      {isVI ? rec.criteriaVi : rec.criteriaEn}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <AchievementModals
        summary={summary}
        profile={profile}
        goals={goals}
        onSaveGoals={onSaveGoals}
        language={language}
        showAllModal={showAllModal}
        onCloseAllModal={() => setShowAllModal(false)}
        selectedDetail={selectedDetail}
        onSelectDetail={setSelectedDetail}
      />
    </div>
  );
};
