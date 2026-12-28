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
      const row = payload[0]?.payload as AggregatedData | undefined;
      const caloIn = row?.hasCaloIn ? row.caloIn : null;
      const caloOut = row?.hasCaloOut ? row.caloOut : null;
      const hasComplete = caloIn !== null && caloOut !== null;
      const diff = hasComplete ? caloIn - caloOut : 0;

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
              <span className="font-extrabold">
                {caloIn !== null ? `${caloIn.toLocaleString(numLoc)} kcal` : (language === 'vi' ? 'Chưa ghi nhận' : 'Not logged')}
              </span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-[#FF3B5C]">{t.legendCaloOut}:</span>
              <span className="font-extrabold">
                {caloOut !== null ? `${caloOut.toLocaleString(numLoc)} kcal` : (language === 'vi' ? 'Chưa ghi nhận' : 'Not logged')}
              </span>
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
    <div className="glass-card rounded-2xl p-4 mb-4 transition-colors">
      <div className="flex items-center justify-between mb-3">
        <div>
          <h3 className="font-semibold text-slate-900 dark:text-white text-sm">
            {t.chartEnergyTitle}
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 font-normal">
            {t.chartEnergySub}
          </p>
        </div>
      </div>

      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          {mode === 'bar' ? (
            <BarChart data={data} margin={{ top: 10, right: 10, left: 15, bottom: 0 }}>
              <defs>
                <linearGradient id="barCaloIn" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#60A5FA" stopOpacity={1} />
                  <stop offset="100%" stopColor="#2563EB" stopOpacity={0.85} />
                </linearGradient>
                <linearGradient id="barCaloOut" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#FB7185" stopOpacity={1} />
                  <stop offset="100%" stopColor="#E11D48" stopOpacity={0.85} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 10, fill: tickColor }} axisLine={{ stroke: axisStroke }} tickLine={false} />
              <YAxis unit=" kcal" tick={{ fontSize: 10, fill: tickColor }} axisLine={false} tickLine={false} />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.04)' }} />
              <Legend verticalAlign="top" height={36} wrapperStyle={{ fontSize: '11px', fontWeight: 500, color: tickColor }} />
              <Bar dataKey="caloInPlot" name={t.legendCaloIn} fill="url(#barCaloIn)" radius={[6, 6, 0, 0]} />
              <Bar dataKey="caloOutPlot" name={t.legendCaloOut} fill="url(#barCaloOut)" radius={[6, 6, 0, 0]} />
            </BarChart>
          ) : (
            <LineChart data={data} margin={{ top: 10, right: 10, left: 15, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 10, fill: tickColor }} axisLine={{ stroke: axisStroke }} tickLine={false} />
              <YAxis unit=" kcal" tick={{ fontSize: 10, fill: tickColor }} axisLine={false} tickLine={false} />
              <Tooltip content={<CustomTooltip />} />
              <Legend verticalAlign="top" height={36} wrapperStyle={{ fontSize: '11px', fontWeight: 500, color: tickColor }} />
              <Line connectNulls={false} type="monotone" dataKey="caloInPlot" name={t.legendCaloIn} stroke="#3B82F6" strokeWidth={2.75} dot={{ r: 3.5 }} />
              <Line connectNulls={false} type="monotone" dataKey="caloOutPlot" name={t.legendCaloOut} stroke="#F43F5E" strokeWidth={2.75} dot={{ r: 3.5 }} />
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
};
