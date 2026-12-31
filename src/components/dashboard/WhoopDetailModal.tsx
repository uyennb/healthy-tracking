import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Watch,
  X,
  RefreshCw,
  Flame,
  Footprints,
  Dumbbell,
  ChevronDown,
  Clock,
  Route,
} from 'lucide-react';
import { format } from 'date-fns';
import { DailyLog, Language, WorkoutSession } from '../../types/health';
import { formatWorkoutDurationHMS } from '../../utils/dateUtils';
import { formatWorkoutSportName } from '../../services/activitySourceAdapter';
import { useSwipeDownToDismiss, MODAL_PORTAL_ISOLATION_PROPS } from '../../hooks/useSwipeDownToDismiss';

interface WhoopDetailModalProps {
  log?: DailyLog;
  dateStr: string;
  formattedDate: string;
  effectiveCaloOut: number;
  isEstimatedTdee: boolean;
  timeLabel: string;
  whoopConnected: boolean;
  isSyncingWhoop: boolean;
  onRefreshWhoop?: () => void;
  language?: Language;
  onClose: () => void;
}

export const WhoopDetailModal: React.FC<WhoopDetailModalProps> = ({
  log,
  dateStr,
  formattedDate,
  effectiveCaloOut,
  isEstimatedTdee,
  timeLabel,
  whoopConnected,
  isSyncingWhoop,
  onRefreshWhoop,
  language = 'vi',
  onClose,
}) => {
  const isVI = language === 'vi';
  const numLoc = isVI ? 'vi-VN' : 'en-US';
  const [expandedWorkoutId, setExpandedWorkoutId] = useState<string | null>(null);

  const { scrollContainerRef, sheetStyle, touchHandlers } = useSwipeDownToDismiss({
    onClose,
  });

  const workoutsList = useMemo<WorkoutSession[]>(() => {
    if (log?.workouts && log.workouts.length > 0) {
      return log.workouts;
    }
    if (log && log.workoutDuration > 0) {
      return [
        {
          id: `agg-${dateStr}`,
          sportName: isVI ? 'Tập luyện' : 'Workout',
          durationSeconds: log.workoutDuration,
          calories: log.workoutCalo || 0,
          source: log.tdeeSource === 'whoop' || log.whoopSyncedAt ? 'whoop' : 'manual',
          completed: true,
        },
      ];
    }
    return [];
  }, [log, dateStr, isVI]);

  const syncedTimeText = useMemo(() => {
    if (!log?.whoopSyncedAt) return null;
    try {
      const dt = new Date(log.whoopSyncedAt);
      if (isNaN(dt.getTime())) return null;
      return format(dt, 'HH:mm');
    } catch {
      return null;
    }
  }, [log?.whoopSyncedAt]);

  const formatSessionStart = (startedAt?: string): string | null => {
    if (!startedAt) return null;
    try {
      const dt = new Date(startedAt);
      if (isNaN(dt.getTime())) return null;
      return format(dt, 'HH:mm');
    } catch {
      return null;
    }
  };

  const formatDistance = (meters: number): string => {
    if (meters >= 1000) {
      return `${(meters / 1000).toLocaleString(numLoc, {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      })} km`;
    }
    return `${Math.round(meters).toLocaleString(numLoc)} m`;
  };

  const hasSteps = typeof log?.steps === 'number' && Number.isFinite(log.steps);

  const modalNode = (
    <div
      {...MODAL_PORTAL_ISOLATION_PROPS}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 nf-modal-backdrop backdrop-blur-md animate-fadeIn"
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={scrollContainerRef}
        style={sheetStyle}
        {...touchHandlers}
        className="glass-card rounded-t-3xl sm:rounded-3xl max-w-md w-full max-h-[calc(100dvh-max(0.75rem,env(safe-area-inset-top,0px)))] sm:max-h-[86vh] overflow-y-auto overflow-x-hidden touch-pan-y p-5 space-y-4 animate-sheetUp"
      >
        {/* Drag handle for mobile swipe-down */}
        <div className="sm:hidden flex justify-center -mt-2 pb-0.5">
          <div className="w-10 h-1 rounded-full bg-slate-400/40 dark:bg-white/20" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200/70 dark:border-white/[0.08]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center text-amber-600 dark:text-[#FACC15] flex-shrink-0">
              <Watch className="w-4 h-4" strokeWidth={1.85} />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white tracking-tight flex items-center gap-1.5">
                <span>WHOOP</span>
                <span className="text-xs font-medium text-slate-400 dark:text-slate-400 tabular-nums">
                  · {formattedDate}
                </span>
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {syncedTimeText
                  ? isVI
                    ? `Cập nhật lúc ${syncedTimeText}`
                    : `Synced at ${syncedTimeText}`
                  : isEstimatedTdee
                  ? isVI
                    ? `Tạm tính đến ${timeLabel}`
                    : `Estimated by ${timeLabel}`
                  : isVI
                  ? 'Tổng hợp hoạt động trong ngày'
                  : 'Daily activity summary'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0">
            {whoopConnected && onRefreshWhoop && (
              <button
                type="button"
                disabled={isSyncingWhoop}
                onClick={onRefreshWhoop}
                className="p-2 rounded-full glass-btn text-amber-600 dark:text-[#FACC15] active:scale-95 disabled:opacity-50"
                title={isVI ? 'Làm mới dữ liệu WHOOP' : 'Refresh WHOOP data'}
                aria-label={isVI ? 'Làm mới WHOOP' : 'Refresh WHOOP'}
              >
                <RefreshCw className={`w-4 h-4 ${isSyncingWhoop ? 'animate-spin' : ''}`} />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-full glass-btn text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white active:scale-95"
              title={isVI ? 'Đóng' : 'Close'}
              aria-label={isVI ? 'Đóng' : 'Close'}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Daily Metrics Grid: Calories Burned + Total Steps */}
        <div className="grid grid-cols-2 gap-2.5 tabular-nums">
          <div className="glass-subcard rounded-2xl p-3.5 space-y-1">
            <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <Flame className="w-3.5 h-3.5 text-rose-500 dark:text-[#FB7185]" strokeWidth={2} />
              <span>{isVI ? 'Tổng calo' : 'Calories'}</span>
            </div>
            <div className="text-xl font-semibold text-slate-900 dark:text-white leading-tight">
              {effectiveCaloOut > 0 ? (
                <>
                  {isEstimatedTdee ? `~${effectiveCaloOut.toLocaleString(numLoc)}` : effectiveCaloOut.toLocaleString(numLoc)}{' '}
                  <span className="text-[11px] font-normal text-slate-400">kcal</span>
                </>
              ) : (
                <span className="text-slate-400 dark:text-slate-500">--</span>
              )}
            </div>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-snug">
              {isEstimatedTdee
                ? isVI
                  ? `Đến ${timeLabel}`
                  : `By ${timeLabel}`
                : effectiveCaloOut > 0
                ? isVI
                  ? 'Đến hiện tại'
                  : 'Total to date'
                : isVI
                ? 'Chưa có dữ liệu'
                : 'No data'}
            </p>
          </div>

          <div className="glass-subcard rounded-2xl p-3.5 space-y-1">
            <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <Footprints className="w-3.5 h-3.5 text-emerald-500 dark:text-[#4ADE80]" strokeWidth={2} />
              <span>{isVI ? 'Bước chân' : 'Steps'}</span>
            </div>
            <div className="text-xl font-semibold text-slate-900 dark:text-white leading-tight">
              {hasSteps ? (
                <>
                  {log!.steps!.toLocaleString(numLoc)}{' '}
                  <span className="text-[11px] font-normal text-slate-400">
                    {isVI ? 'bước' : 'steps'}
                  </span>
                </>
              ) : (
                <span className="text-slate-400 dark:text-slate-500">--</span>
              )}
            </div>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-snug">
              {hasSteps
                ? isVI
                  ? 'Đến hiện tại'
                  : 'Total to date'
                : whoopConnected
                ? isVI
                  ? 'Bấm làm mới để tải'
                  : 'Refresh to sync'
                : isVI
                ? 'Chưa có dữ liệu'
                : 'No data'}
            </p>
          </div>
        </div>

        {/* Workout Sessions List (tap each workout to reveal Calories, Duration, Distance) */}
        <div className="space-y-2 nf-scroll-feather">
          <div className="flex items-center justify-between">
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Dumbbell className="w-3.5 h-3.5 text-amber-500 dark:text-[#FACC15]" />
              <span>
                {isVI ? 'Buổi tập' : 'Workouts'} ({workoutsList.length})
              </span>
            </h4>
            {workoutsList.length > 0 && (
              <span className="text-[10px] text-slate-400 dark:text-slate-500">
                {isVI ? 'Chạm để xem chi tiết' : 'Tap to expand'}
              </span>
            )}
          </div>

          {workoutsList.length === 0 ? (
            <div className="glass-subcard rounded-2xl p-4 text-center text-xs text-slate-500 dark:text-slate-400">
              {isVI ? 'Chưa có buổi tập nào trong ngày này.' : 'No workout sessions recorded for this day.'}
            </div>
          ) : (
            <div className="space-y-2 max-h-[38vh] overflow-y-auto pr-0.5">
              {workoutsList.map(wo => {
                const isExpanded = expandedWorkoutId === wo.id;
                const startLabel = formatSessionStart(wo.startedAt);
                const hasDistance =
                  typeof wo.distanceMeters === 'number' &&
                  Number.isFinite(wo.distanceMeters) &&
                  wo.distanceMeters > 0;

                return (
                  <div
                    key={wo.id}
                    className={`glass-subcard rounded-2xl transition overflow-hidden border ${
                      isExpanded
                        ? 'border-amber-400/45 bg-amber-500/[0.06] dark:bg-amber-500/[0.07]'
                        : 'border-slate-200/60 dark:border-white/[0.08]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedWorkoutId(prev => (prev === wo.id ? null : wo.id))}
                      aria-expanded={isExpanded}
                      className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left active:scale-[0.99] transition"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                            {formatWorkoutSportName(wo.sportName, language)}
                          </span>
                          {wo.source === 'whoop' && (
                            <span className="text-[9px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-[#FACC15] border border-amber-500/25 flex-shrink-0">
                              WHOOP
                            </span>
                          )}
                        </div>
                        {startLabel && (
                          <p className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                            {startLabel}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 flex-shrink-0 tabular-nums">
                        <span className="text-xs font-mono font-semibold text-amber-600 dark:text-[#FACC15]">
                          {formatWorkoutDurationHMS(wo.durationSeconds)}
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
                            isExpanded ? 'rotate-180 text-amber-500 dark:text-[#FACC15]' : ''
                          }`}
                        />
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="px-3.5 pb-3 pt-2 border-t border-slate-200/60 dark:border-white/[0.07] space-y-2 animate-fadeIn">
                        <div
                          className={`grid gap-2 tabular-nums ${
                            hasDistance ? 'grid-cols-3' : 'grid-cols-2'
                          }`}
                        >
                          <div className="glass-card rounded-xl px-2.5 py-2">
                            <div className="flex items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400">
                              <Flame className="w-3 h-3 text-rose-500 dark:text-[#FB7185]" />
                              <span>{isVI ? 'Năng lượng' : 'Calories'}</span>
                            </div>
                            <div className="text-xs font-semibold text-slate-900 dark:text-white mt-0.5">
                              {Math.round(wo.calories || 0).toLocaleString(numLoc)} kcal
                            </div>
                          </div>

                          <div className="glass-card rounded-xl px-2.5 py-2">
                            <div className="flex items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400">
                              <Clock className="w-3 h-3 text-amber-500 dark:text-[#FACC15]" />
                              <span>{isVI ? 'Thời lượng' : 'Duration'}</span>
                            </div>
                            <div className="text-xs font-mono font-semibold text-slate-900 dark:text-white mt-0.5">
                              {formatWorkoutDurationHMS(wo.durationSeconds)}
                            </div>
                          </div>

                          {hasDistance && (
                            <div className="glass-card rounded-xl px-2.5 py-2">
                              <div className="flex items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400">
                                <Route className="w-3 h-3 text-emerald-500 dark:text-[#4ADE80]" />
                                <span>{isVI ? 'Quãng đường' : 'Distance'}</span>
                              </div>
                              <div className="text-xs font-semibold text-slate-900 dark:text-white mt-0.5">
                                {formatDistance(wo.distanceMeters!)}
                              </div>
                            </div>
                          )}
                        </div>

                        {wo.note && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 italic">
                            {wo.note}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
};
