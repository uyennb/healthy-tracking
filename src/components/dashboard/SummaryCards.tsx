import React from 'react';
import { Flame, Zap, Dumbbell, ShieldCheck, Scale } from 'lucide-react';
import { MetricCard } from '../common/MetricCard';
import { WhoopBadgeIcon } from '../common/WhoopBadgeIcon';
import { calculateSummary, formatWorkoutDurationHMS } from '../../utils/dateUtils';
import { DailyLog, Language } from '../../types/health';
import { getTranslation } from '../../utils/i18n';

interface SummaryCardsProps {
  logs: DailyLog[];
  language?: Language;
}

export const SummaryCards: React.FC<SummaryCardsProps> = ({ logs, language = 'vi' }) => {
  const t = getTranslation(language);
  const summary = calculateSummary(logs);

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
      ref: 130,
      bar: 'bg-gradient-to-r from-[#38BDF8] to-[#3B82F6]',
      text: 'text-blue-600 dark:text-[#60A5FA]',
    },
    {
      label: 'Carbs',
      value: summary.avgCarbs,
      ref: 200,
      bar: 'bg-gradient-to-r from-[#FDE047] to-[#EAB308]',
      text: 'text-amber-600 dark:text-[#FACC15]',
    },
    {
      label: 'Fats',
      value: summary.avgFats,
      ref: 70,
      bar: 'bg-gradient-to-r from-[#FB7185] to-[#F43F5E]',
      text: 'text-rose-600 dark:text-[#FB7185]',
    },
    {
      label: 'Fiber',
      value: summary.avgFiber,
      ref: 28,
      bar: 'bg-gradient-to-r from-[#4ADE80] to-[#22C55E]',
      text: 'text-emerald-600 dark:text-[#4ADE80]',
    },
  ];

  return (
    <div className="space-y-3 mb-5">
      <div className="flex items-center justify-between px-1">
        <h2 className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
          {t.avgPeriod} · {summary.totalDays} {language === 'vi' ? 'ngày' : 'd'}
        </h2>
        <span
          className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full border ${
            !hasBalance
              ? 'text-slate-500 dark:text-slate-400 glass-subcard'
              : isDeficit
              ? 'text-emerald-700 dark:text-[#4ADE80] bg-emerald-500/12 border-emerald-500/25'
              : 'text-rose-700 dark:text-[#FB7185] bg-rose-500/12 border-rose-500/25'
          }`}
        >
          {!hasBalance
            ? (language === 'vi' ? 'Chưa đủ' : 'Incomplete')
            : isDeficit
            ? t.fatLossBadge
            : t.muscleGainBadge}
        </span>
      </div>

      {/* Row 1: Calo In vs Calo Out */}
      <div className="grid grid-cols-2 gap-2.5">
        <MetricCard
          title={t.avgCaloIn}
          value={summary.avgCaloIn.toLocaleString(numLoc)}
          unit={`${t.unitKcal}/${language === 'vi' ? 'ng' : 'd'}`}
          icon={Zap}
          tone="blue"
        />

        <MetricCard
          title={t.avgCaloOut}
          value={summary.avgCaloOut.toLocaleString(numLoc)}
          unit={`${t.unitKcal}/${language === 'vi' ? 'ng' : 'd'}`}
          icon={Flame}
          tone="coral"
        />
      </div>

      {/* Row 2: Deficit & Workout */}
      <div className="grid grid-cols-2 gap-2.5">
        <MetricCard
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

        <MetricCard
          title={t.workoutTotal}
          value={formatWorkoutDurationHMS(summary.totalWorkoutDuration)}
          unit=""
          subtitle={`~${summary.totalWorkoutCalo.toLocaleString(numLoc)} ${t.unitKcal}`}
          icon={Dumbbell}
          tone="violet"
        />
      </div>

      {/* Row 3: Crisp Macro Telemetry Card */}
      <div className="glass-card rounded-2xl p-4 transition-colors">
        <div className="flex items-center gap-2 mb-3">
          <WhoopBadgeIcon icon={ShieldCheck} tone="emerald" size="sm" />
          <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
            {t.avgNutrients}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 tabular-nums">
          {macroRows.map(m => {
            const pct = Math.min(100, Math.round((m.value / m.ref) * 100));
            return (
              <div key={m.label} className="glass-subcard p-2.5 rounded-xl space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-medium text-slate-500 dark:text-slate-400">{m.label}</span>
                  <span className={`font-semibold text-xs ${m.text}`}>{m.value}g</span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-200/80 dark:bg-white/[0.09] overflow-hidden">
                  <div className={`h-full rounded-full ${m.bar} transition-all duration-500`} style={{ width: `${Math.max(4, pct)}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
