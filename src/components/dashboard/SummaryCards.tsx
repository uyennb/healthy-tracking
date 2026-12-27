import React from 'react';
import { Flame, Zap, Dumbbell, ShieldCheck, Scale } from 'lucide-react';
import { MetricCard } from '../common/MetricCard';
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
    ? (language === 'vi' ? 'Cần đủ Calo-In & TDEE từ WHOOP' : 'Needs Calo-In & WHOOP TDEE')
    : (language === 'vi'
        ? `Tổng ${totalDeficitSigned} kcal (${summary.validBalanceDays}/${summary.totalDays} ngày đủ dữ liệu)`
        : `Total ${totalDeficitSigned} kcal (${summary.validBalanceDays}/${summary.totalDays} complete days)`);

  const macroRows = [
    { label: 'Protein', value: summary.avgProtein, ref: 130, bar: 'bg-[#38BDF8]', text: 'text-sky-600 dark:text-[#38BDF8]' },
    { label: 'Carbs', value: summary.avgCarbs, ref: 200, bar: 'bg-[#F59E0B]', text: 'text-amber-600 dark:text-[#F59E0B]' },
    { label: 'Fats', value: summary.avgFats, ref: 70, bar: 'bg-[#FB7185]', text: 'text-rose-500 dark:text-[#FB7185]' },
    { label: 'Fiber', value: summary.avgFiber, ref: 28, bar: 'bg-[#00E599]', text: 'text-emerald-600 dark:text-[#00E599]' },
  ];

  return (
    <div className="space-y-3 mb-5">
      <div className="flex items-center justify-between px-1">
        <h2 className="text-[11px] font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
          {t.avgPeriod} ({summary.totalDays} {language === 'vi' ? 'ngày' : 'days'})
        </h2>
        <span
          className={`text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-md ${
            !hasBalance
              ? 'text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-white/[0.06]'
              : isDeficit
              ? 'text-emerald-700 dark:text-[#00E599] bg-emerald-500/15 dark:bg-[#00E599]/15'
              : 'text-amber-700 dark:text-amber-400 bg-amber-500/15'
          }`}
        >
          {!hasBalance
            ? (language === 'vi' ? 'Chưa đủ dữ liệu' : 'Incomplete')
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
          unit={`${t.unitKcal}/${language === 'vi' ? 'ngày' : 'day'}`}
          icon={Zap}
          iconBgColor="bg-sky-500/15 dark:bg-[#38BDF8]/15"
          iconColor="text-sky-600 dark:text-[#38BDF8]"
        />

        <MetricCard
          title={t.avgCaloOut}
          value={summary.avgCaloOut.toLocaleString(numLoc)}
          unit={`${t.unitKcal}/${language === 'vi' ? 'ngày' : 'day'}`}
          icon={Flame}
          iconBgColor="bg-rose-500/15 dark:bg-[#FF3B5C]/15"
          iconColor="text-rose-600 dark:text-[#FF3B5C]"
        />
      </div>

      {/* Row 2: Deficit & Workout */}
      <div className="grid grid-cols-2 gap-2.5">
        <MetricCard
          title={t.netBalance}
          value={hasBalance ? deficitText : '-- kcal'}
          subtitle={balanceSubtitle}
          icon={Scale}
          iconBgColor={
            !hasBalance
              ? 'bg-slate-100 dark:bg-white/[0.06]'
              : isDeficit
              ? 'bg-emerald-500/15 dark:bg-[#00E599]/15'
              : 'bg-amber-500/15'
          }
          iconColor={
            !hasBalance
              ? 'text-slate-500 dark:text-slate-400'
              : isDeficit
              ? 'text-emerald-600 dark:text-[#00E599]'
              : 'text-amber-600 dark:text-amber-400'
          }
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
          subtitle={`${language === 'vi' ? 'Đốt ~' : 'Burned ~'}${summary.totalWorkoutCalo.toLocaleString(numLoc)} ${t.unitKcal}`}
          icon={Dumbbell}
          iconBgColor="bg-purple-500/15"
          iconColor="text-purple-600 dark:text-purple-400"
        />
      </div>

      {/* Row 3: Garmin-style Macro Telemetry Card */}
      <div className="bg-white dark:bg-[#131822] rounded-2xl p-4 border border-slate-200/80 dark:border-white/[0.08] transition-colors">
        <div className="flex items-center justify-between mb-3">
          <span className="text-[11px] font-extrabold text-slate-600 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-[#00E599]" strokeWidth={2} />
            {t.avgNutrients}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
          {macroRows.map(m => {
            const pct = Math.min(100, Math.round((m.value / m.ref) * 100));
            return (
              <div key={m.label} className="bg-slate-50 dark:bg-[#0A0D12] p-2.5 rounded-xl border border-slate-200/60 dark:border-white/[0.06] space-y-1.5">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">{m.label}</span>
                  <span className={`font-black text-xs ${m.text}`}>{m.value}g</span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-200/80 dark:bg-white/[0.08] overflow-hidden">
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
