import React from 'react';
import { Flame, Zap, Dumbbell, Scale } from 'lucide-react';
import { MetricCard } from '../common/MetricCard';
import { calculateSummary, formatWorkoutDurationHMS } from '../../utils/dateUtils';
import { DailyLog, Language, UserGoals } from '../../types/health';
import { DEFAULT_GOALS } from '../../utils/storageUtils';
import { getTranslation } from '../../utils/i18n';

interface SummaryCardsProps {
  logs: DailyLog[];
  goals?: UserGoals;
  language?: Language;
}

export const SummaryCards: React.FC<SummaryCardsProps> = ({
  logs,
  goals,
  language = 'vi',
}) => {
  const t = getTranslation(language);
  const summary = calculateSummary(logs);
  const activeGoals = goals || DEFAULT_GOALS;

  const hasBalance = summary.validBalanceDays > 0;
  const isDeficit = summary.avgDeficit <= 0;
  const deficitText = isDeficit
    ? t.deficitText.replace('{amount}', String(Math.abs(summary.avgDeficit)))
    : t.surplusText.replace('{amount}', String(summary.avgDeficit));

  const numLoc = language === 'vi' ? 'vi-VN' : 'en-US';
  const totalDeficitAbs = Math.abs(Math.round(summary.totalDeficit)).toLocaleString(numLoc);
  const totalDeficitSigned = summary.totalDeficit <= 0 ? `-${totalDeficitAbs}` : `+${totalDeficitAbs}`;

  const balanceSubtitle = !hasBalance
    ? (language === 'vi' ? 'Thiếu Calo-In / TDEE' : 'Needs Calo-In & TDEE')
    : (language === 'vi'
        ? `Tổng ${totalDeficitSigned} kcal · ${summary.validBalanceDays}/${summary.totalDays} ngày`
        : `Total ${totalDeficitSigned} kcal · ${summary.validBalanceDays}/${summary.totalDays}d`);

  const macroRows = [
    {
      label: 'Protein',
      value: summary.avgProtein,
      ref: Math.max(1, activeGoals.targetProtein),
      bar: 'bg-gradient-to-r from-[#60A5FA] to-[#3B82F6]',
      text: 'text-sky-600 dark:text-[#60A5FA]',
    },
    {
      label: 'Carbs',
      value: summary.avgCarbs,
      ref: Math.max(1, activeGoals.targetCarbs),
      bar: 'bg-gradient-to-r from-[#FDE047] to-[#F59E0B]',
      text: 'text-amber-600 dark:text-[#FACC15]',
    },
    {
      label: 'Fats',
      value: summary.avgFats,
      ref: Math.max(1, activeGoals.targetFats),
      bar: 'bg-gradient-to-r from-[#FB923C] to-[#F97316]',
      text: 'text-orange-600 dark:text-[#FB923C]',
    },
    {
      label: 'Fiber',
      value: summary.avgFiber,
      ref: Math.max(1, activeGoals.targetFiber),
      bar: 'bg-gradient-to-r from-[#34D399] to-[#10B981]',
      text: 'text-emerald-600 dark:text-[#34D399]',
    },
  ];

  const isVI = language === 'vi';
  const caloInSub =
    summary.validCaloInDays > 0 && summary.validCaloInDays < summary.totalDays
      ? `${summary.validCaloInDays}/${summary.totalDays} ${isVI ? 'ngày có dữ liệu' : 'logged d'}`
      : undefined;
  const caloOutSub =
    summary.validCaloOutDays > 0 && summary.validCaloOutDays < summary.totalDays
      ? `${summary.validCaloOutDays}/${summary.totalDays} ${isVI ? 'ngày TDEE' : 'TDEE d'}`
      : undefined;

  return (
    <div className="glass-card rounded-3xl p-4 sm:p-5 mb-5 space-y-4 transition-colors">
      <div className="flex items-center justify-between">
        <h2 className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
          {t.avgPeriod} · {summary.totalDays} {isVI ? 'ngày' : 'd'}
        </h2>
        <span
          className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full border ${
            !hasBalance
              ? 'text-slate-500 dark:text-slate-400 border-slate-300/60 dark:border-white/10'
              : isDeficit
              ? 'text-emerald-700 dark:text-[#4ADE80] bg-emerald-500/12 border-emerald-500/25'
              : 'text-rose-700 dark:text-[#FB7185] bg-rose-500/12 border-rose-500/25'
          }`}
        >
          {!hasBalance
            ? (isVI ? 'Chưa đủ' : 'Incomplete')
            : isDeficit
            ? t.fatLossBadge
            : t.muscleGainBadge}
        </span>
      </div>

      {/* Unified Row 1: Calo In vs Calo Out */}
      <div className="pt-3 border-t border-slate-200/70 dark:border-white/[0.06] grid grid-cols-2 gap-3">
        <MetricCard
          flat
          title={t.avgCaloIn}
          value={summary.validCaloInDays > 0 ? summary.avgCaloIn.toLocaleString(numLoc) : '--'}
          unit={summary.validCaloInDays > 0 ? `${t.unitKcal}/${isVI ? 'ng' : 'd'}` : ''}
          subtitle={caloInSub}
          icon={Zap}
          tone="gold"
        />

        <div className="pl-3 border-l border-slate-200/70 dark:border-white/[0.06]">
          <MetricCard
            flat
            title={t.avgCaloOut}
            value={summary.validCaloOutDays > 0 ? summary.avgCaloOut.toLocaleString(numLoc) : '--'}
            unit={summary.validCaloOutDays > 0 ? `${t.unitKcal}/${isVI ? 'ng' : 'd'}` : ''}
            subtitle={caloOutSub}
            icon={Flame}
            tone="emerald"
          />
        </div>
      </div>

      {/* Unified Row 2: Deficit & Workout */}
      <div className="pt-3 border-t border-slate-200/70 dark:border-white/[0.06] grid grid-cols-2 gap-3">
        <MetricCard
          flat
          title={t.netBalance}
          value={hasBalance ? deficitText : '-- kcal'}
          subtitle={balanceSubtitle}
          icon={Scale}
          tone={!hasBalance ? 'slate' : isDeficit ? 'emerald' : 'gold'}
          badge={
            !hasBalance
              ? { text: language === 'vi' ? 'Thiếu' : 'Pending', type: 'neutral' }
              : {
                  text: isDeficit ? t.deficitLabel : t.surplusLabel,
                  type: isDeficit ? 'positive' : 'negative',
                }
          }
        />

        <div className="pl-3 border-l border-slate-200/70 dark:border-white/[0.06]">
          <MetricCard
            flat
            title={t.workoutTotal}
            value={formatWorkoutDurationHMS(summary.totalWorkoutDuration)}
            unit=""
            subtitle={`~${summary.totalWorkoutCalo.toLocaleString(numLoc)} ${t.unitKcal}`}
            icon={Dumbbell}
            tone="gold"
          />
        </div>
      </div>

      {/* Unified Row 3: Borderless Macro Telemetry */}
      <div className="pt-3 border-t border-slate-200/70 dark:border-white/[0.06] space-y-2.5">
        <span className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
          {t.avgNutrients}
        </span>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-2.5 tabular-nums">
          {macroRows.map(m => {
            const pct = Math.min(100, Math.round((m.value / m.ref) * 100));
            return (
              <div key={m.label} className="space-y-1">
                <div className="flex items-baseline justify-between text-[11px] gap-1">
                  <span className="font-medium text-slate-500 dark:text-slate-400">{m.label}</span>
                  <span className={`font-semibold text-xs ${m.text}`}>
                    {m.value}
                    <span className="text-[10px] font-normal text-slate-400 dark:text-slate-500">
                      /{m.ref}g
                    </span>
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-200/80 dark:bg-white/[0.09] overflow-hidden">
                  <div
                    className={`h-full rounded-full ${m.bar} transition-all duration-500`}
                    style={{ width: `${m.value > 0 ? Math.max(5, pct) : 0}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
