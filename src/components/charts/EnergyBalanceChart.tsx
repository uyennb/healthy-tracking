import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { DisplayMode, AggregatedData, Language } from '../../types/health';
import { ThemeMode } from '../../utils/themeUtils';
import { getTranslation } from '../../utils/i18n';

interface EnergyBalanceChartProps {
  data: AggregatedData[];
  mode: DisplayMode;
  language?: Language;
  theme?: ThemeMode;
}

export const EnergyBalanceChart: React.FC<EnergyBalanceChartProps> = ({
  data,
  mode,
  language = 'vi',
  theme = 'dark',
}) => {
  const t = getTranslation(language);
  const isDark = theme === 'dark';

  if (data.length === 0) {
    return (
      <div className="h-64 flex items-center justify-center text-slate-400 text-xs font-medium bg-white dark:bg-[#131822] rounded-2xl border border-dashed border-slate-200 dark:border-white/10">
        {t.tableEmpty}
      </div>
    );
  }

  const numLoc = language === 'vi' ? 'vi-VN' : 'en-US';
  const gridStroke = isDark ? 'rgba(255,255,255,0.06)' : '#f1f5f9';
  const axisStroke = isDark ? 'rgba(255,255,255,0.1)' : '#e2e8f0';
  const tickColor = isDark ? '#94a3b8' : '#64748b';

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const caloIn = payload.find((p: any) => p.dataKey === 'caloIn')?.value || 0;
      const caloOut = payload.find((p: any) => p.dataKey === 'caloOut')?.value || 0;
      const hasComplete = caloIn > 0 && caloOut > 0;
      const diff = caloIn - caloOut;

      const diffText = !hasComplete
        ? (language === 'vi' ? 'Chưa đủ Calo-In & TDEE' : 'Incomplete (needs both)')
        : diff <= 0
        ? t.deficitText.replace('{amount}', String(Math.abs(diff)))
        : t.surplusText.replace('{amount}', String(diff));

      return (
        <div className="bg-slate-950/95 backdrop-blur-md text-white text-xs p-3 rounded-xl shadow-xl border border-white/10 tabular-nums">
          <p className="font-bold text-slate-300 mb-1.5 border-b border-white/10 pb-1">{label}</p>
          <div className="space-y-1 font-medium">
            <div className="flex items-center justify-between gap-4">
              <span className="text-[#38BDF8]">{t.legendCaloIn}:</span>
              <span className="font-extrabold">{caloIn.toLocaleString(numLoc)} kcal</span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-[#FF3B5C]">{t.legendCaloOut}:</span>
              <span className="font-extrabold">{caloOut.toLocaleString(numLoc)} kcal</span>
            </div>
            <div className="pt-1.5 border-t border-white/10 flex items-center justify-between gap-4">
              <span>{t.netBalance}:</span>
              <span className={`font-black ${!hasComplete ? 'text-slate-400' : diff <= 0 ? 'text-[#00E599]' : 'text-amber-400'}`}>
                {diffText}
              </span>
            </div>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="bg-white dark:bg-[#131822] rounded-2xl p-4 border border-slate-200/80 dark:border-white/[0.08] mb-4 transition-colors">
      <div className="flex items-center justify-between mb-3">
        <div>
          <h3 className="font-extrabold text-slate-900 dark:text-white text-sm">
            {t.chartEnergyTitle}
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
            {t.chartEnergySub}
          </p>
        </div>
      </div>

      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          {mode === 'bar' ? (
            <BarChart data={data} margin={{ top: 10, right: 10, left: 15, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 10, fill: tickColor }} axisLine={{ stroke: axisStroke }} tickLine={false} />
              <YAxis unit=" kcal" tick={{ fontSize: 10, fill: tickColor }} axisLine={false} tickLine={false} />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(15,23,42,0.04)' }} />
              <Legend verticalAlign="top" height={36} wrapperStyle={{ fontSize: '11px', fontWeight: 600, color: tickColor }} />
              <Bar dataKey="caloIn" name={t.legendCaloIn} fill="#38BDF8" radius={[6, 6, 0, 0]} />
              <Bar dataKey="caloOut" name={t.legendCaloOut} fill="#FF3B5C" radius={[6, 6, 0, 0]} />
            </BarChart>
          ) : (
            <LineChart data={data} margin={{ top: 10, right: 10, left: 15, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 10, fill: tickColor }} axisLine={{ stroke: axisStroke }} tickLine={false} />
              <YAxis unit=" kcal" tick={{ fontSize: 10, fill: tickColor }} axisLine={false} tickLine={false} />
              <Tooltip content={<CustomTooltip />} />
              <Legend verticalAlign="top" height={36} wrapperStyle={{ fontSize: '11px', fontWeight: 600, color: tickColor }} />
              <Line type="monotone" dataKey="caloIn" name={t.legendCaloIn} stroke="#38BDF8" strokeWidth={3} dot={{ r: 3.5 }} />
              <Line type="monotone" dataKey="caloOut" name={t.legendCaloOut} stroke="#FF3B5C" strokeWidth={3} dot={{ r: 3.5 }} />
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
};
