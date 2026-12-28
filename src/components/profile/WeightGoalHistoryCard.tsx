import React, { useMemo, useState } from 'react';
import { Scale, Target, Plus, Trash2, ChevronDown, TrendingDown, TrendingUp } from 'lucide-react';
import { GoalHistoryRecord, Language, UserGoals, UserProfile, WeightRecord } from '../../types/health';
import {
  addWeightRecord,
  deleteWeightRecord,
  getGoalHistory,
  getWeightHistory,
} from '../../utils/storageUtils';
import { normalizeDecimalDraft, parseDecimalNumber } from '../../utils/mealLogUtils';
import { WhoopBadgeIcon } from '../common/WhoopBadgeIcon';

interface WeightGoalHistoryCardProps {
  profile: UserProfile;
  goals: UserGoals;
  language: Language;
  onUpdateWeight?: (weightKg: number) => void;
}

export const WeightGoalHistoryCard: React.FC<WeightGoalHistoryCardProps> = ({
  profile,
  goals,
  language,
  onUpdateWeight,
}) => {
  const isVI = language === 'vi';
  const [weightHistory, setWeightHistory] = useState<WeightRecord[]>(() => getWeightHistory());
  const [goalHistory] = useState<GoalHistoryRecord[]>(() => getGoalHistory());
  const [showPanel, setShowPanel] = useState(false);
  const [newWeightStr, setNewWeightStr] = useState(() => String(profile.weight || 54));
  const [newWeightDate, setNewWeightDate] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });

  // Re-sync goalHistory whenever goals prop changes
  const latestGoalsList = useMemo(() => {
    void goals;
    return getGoalHistory();
  }, [goals, goalHistory]);

  const latestWeight = weightHistory[0]?.weight ?? profile.weight;
  const prevWeight = weightHistory[1]?.weight;
  const weightDelta =
    prevWeight !== undefined ? Math.round((latestWeight - prevWeight) * 10) / 10 : null;

  const handleLogWeight = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseDecimalNumber(newWeightStr);
    if (val <= 0) return;
    const next = addWeightRecord(val, newWeightDate);
    setWeightHistory(next);
    if (next[0]?.date === newWeightDate && onUpdateWeight) {
      onUpdateWeight(val);
    }
  };

  const handleDeleteWeight = (id: string) => {
    setWeightHistory(deleteWeightRecord(id));
  };

  return (
    <div className="glass-card rounded-3xl p-4 space-y-3">
      <button
        type="button"
        onClick={() => setShowPanel(prev => !prev)}
        className="w-full flex items-center justify-between gap-3 text-left"
      >
        <div className="flex items-center gap-3 min-w-0">
          <WhoopBadgeIcon icon={Scale} tone="emerald" size="md" />
          <div className="min-w-0">
            <h4 className="font-semibold text-slate-900 dark:text-white text-xs truncate">
              {isVI ? 'Lịch sử Cân nặng & Mục tiêu' : 'Weight & Goal History'}
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              {latestWeight} kg
              {weightDelta !== null && weightDelta !== 0 && (
                <span
                  className={`ml-1.5 font-semibold ${
                    weightDelta < 0
                      ? 'text-emerald-600 dark:text-[#34D399]'
                      : 'text-amber-600 dark:text-[#FACC15]'
                  }`}
                >
                  ({weightDelta > 0 ? `+${weightDelta}` : weightDelta} kg)
                </span>
              )}
              {' · '}
              {isVI
                ? `Mục tiêu: P ${goals.targetProtein}g · C ${goals.targetCarbs}g`
                : `Target: P ${goals.targetProtein}g · C ${goals.targetCarbs}g`}
            </p>
          </div>
        </div>

        <ChevronDown
          className={`w-4 h-4 text-slate-400 flex-shrink-0 transition-transform ${
            showPanel ? 'rotate-180' : ''
          }`}
        />
      </button>

      {showPanel && (
        <div className="pt-3 border-t border-slate-200/70 dark:border-white/[0.08] space-y-4 animate-fadeIn">
          {/* Quick Log Weight */}
          <form onSubmit={handleLogWeight} className="glass-subcard rounded-2xl p-3 space-y-2.5">
            <span className="block text-[11px] font-semibold text-emerald-700 dark:text-[#34D399] uppercase tracking-wider">
              {isVI ? 'Ghi nhận cân nặng' : 'Log Weight Check-In'}
            </span>
            <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
              <div className="relative flex-1 min-w-[90px]">
                <input
                  type="text"
                  inputMode="decimal"
                  value={newWeightStr}
                  onFocus={e => e.target.select()}
                  onChange={e => setNewWeightStr(normalizeDecimalDraft(e.target.value, true))}
                  placeholder="54.0"
                  className="w-full glass-card rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 dark:text-white pr-8 tabular-nums"
                />
                <span className="absolute right-2.5 top-2 text-[11px] text-slate-400">kg</span>
              </div>
              <input
                type="date"
                value={newWeightDate}
                onChange={e => setNewWeightDate(e.target.value)}
                className="glass-card rounded-xl px-2.5 py-2 text-xs text-slate-900 dark:text-white"
              />
              <button
                type="submit"
                className="px-3 py-2 rounded-xl glass-btn-primary text-xs font-semibold inline-flex items-center gap-1 active:scale-95"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isVI ? 'Lưu' : 'Save'}</span>
              </button>
            </div>

            {weightHistory.length > 0 && (
              <div className="space-y-1 max-h-36 overflow-y-auto pr-1 pt-1">
                {weightHistory.map((item, idx) => {
                  const older = weightHistory[idx + 1];
                  const diff = older
                    ? Math.round((item.weight - older.weight) * 10) / 10
                    : null;
                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between glass-card rounded-xl px-2.5 py-1.5 text-[11px] tabular-nums"
                    >
                      <span className="text-slate-600 dark:text-slate-300">{item.date}</span>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {item.weight} kg
                        </span>
                        {diff !== null && diff !== 0 && (
                          <span
                            className={`inline-flex items-center gap-0.5 text-[10px] font-semibold ${
                              diff < 0
                                ? 'text-emerald-600 dark:text-[#34D399]'
                                : 'text-amber-600 dark:text-[#FACC15]'
                            }`}
                          >
                            {diff < 0 ? (
                              <TrendingDown className="w-3 h-3" />
                            ) : (
                              <TrendingUp className="w-3 h-3" />
                            )}
                            {diff > 0 ? `+${diff}` : diff}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteWeight(item.id)}
                          className="p-0.5 text-slate-400 hover:text-rose-500"
                          title={isVI ? 'Xóa mốc cân nặng' : 'Delete entry'}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </form>

          {/* Effective-Date Macro Goal History */}
          <div className="glass-subcard rounded-2xl p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-amber-600 dark:text-[#FACC15] uppercase tracking-wider flex items-center gap-1">
                <Target className="w-3.5 h-3.5" />
                <span>{isVI ? 'Mốc mục tiêu theo thời gian' : 'Target Timeline'}</span>
              </span>
            </div>
            <p className="text-[10px] text-slate-500 dark:text-slate-400">
              {isVI
                ? 'Khi thay đổi mục tiêu, App giữ nguyên mục tiêu cũ cho các ngày trước đó để biểu đồ đánh giá chính xác.'
                : 'Updating targets applies from the effective date forward without rewriting historical progress.'}
            </p>
            <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
              {latestGoalsList.length === 0 ? (
                <div className="glass-card rounded-xl px-2.5 py-2 text-[11px] text-slate-600 dark:text-slate-300 tabular-nums">
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {isVI ? 'Hiện tại' : 'Current'}:
                  </span>{' '}
                  P {goals.targetProtein}g · C {goals.targetCarbs}g · F {goals.targetFats}g ·{' '}
                  {isVI ? 'Xơ' : 'Fib'} {goals.targetFiber}g
                </div>
              ) : (
                latestGoalsList.map(rec => (
                  <div
                    key={rec.id}
                    className="glass-card rounded-xl px-2.5 py-2 text-[11px] flex items-center justify-between gap-2 tabular-nums"
                  >
                    <span className="font-semibold text-amber-600 dark:text-[#FACC15]">
                      {isVI ? `Từ ${rec.effectiveFrom}` : `From ${rec.effectiveFrom}`}
                    </span>
                    <span className="text-slate-600 dark:text-slate-300 truncate">
                      P {rec.goals.targetProtein}g · C {rec.goals.targetCarbs}g · F {rec.goals.targetFats}g ·{' '}
                      {isVI ? 'Xơ' : 'Fib'} {rec.goals.targetFiber}g
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
