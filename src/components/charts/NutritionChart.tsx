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

interface NutritionChartProps {
  data: AggregatedData[];
  mode: DisplayMode;
  language?: Language;
  theme?: ThemeMode;
}

export const NutritionChart: React.FC<NutritionChartProps> = ({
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

  const gridStroke = isDark ? 'rgba(255,255,255,0.06)' : '#f1f5f9';
  const axisStroke = isDark ? 'rgba(255,255,255,0.1)' : '#e2e8f0';
  const tickColor = isDark ? '#94a3b8' : '#64748b';

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-slate-950/95 backdrop-blur-md text-white text-xs p-3 rounded-xl shadow-xl border border-white/10 tabular-nums">
          <p className="font-bold text-slate-300 mb-1.5 border-b border-white/10 pb-1">{label}</p>
          <div className="space-y-1 font-medium">
            {payload.map((p: any, i: number) => (
              <div key={i} className="flex items-center justify-between gap-4">
                <span className="flex items-center gap-1.5" style={{ color: p.color }}>
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: p.color }} />
                  {p.name}:
                </span>
                <span className="font-extrabold">{p.value} g</span>
              </div>
            ))}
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
            {t.chartNutritionTitle}
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 font-normal">
            {t.chartNutritionSub}
          </p>
        </div>
      </div>

      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          {mode === 'bar' ? (
            <BarChart data={data} margin={{ top: 10, right: 10, left: -5, bottom: 0 }}>
              <defs>
                <linearGradient id="barProtein" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#7DD3FC" stopOpacity={0.95} />
                  <stop offset="100%" stopColor="#38BDF8" stopOpacity={0.65} />
                </linearGradient>
                <linearGradient id="barCarbs" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#FDE047" stopOpacity={0.95} />
                  <stop offset="100%" stopColor="#F59E0B" stopOpacity={0.65} />
                </linearGradient>
                <linearGradient id="barFats" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#FDA4AF" stopOpacity={0.95} />
                  <stop offset="100%" stopColor="#F472B6" stopOpacity={0.65} />
                </linearGradient>
                <linearGradient id="barFiber" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#5EEAD4" stopOpacity={0.95} />
                  <stop offset="100%" stopColor="#2DD4BF" stopOpacity={0.65} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 10, fill: tickColor }} axisLine={{ stroke: axisStroke }} tickLine={false} />
              <YAxis unit="g" tick={{ fontSize: 10, fill: tickColor }} axisLine={false} tickLine={false} />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.04)' }} />
              <Legend verticalAlign="top" height={36} wrapperStyle={{ fontSize: '11px', fontWeight: 500, color: tickColor }} />
              <Bar dataKey="protein" name="Protein" fill="url(#barProtein)" radius={[6, 6, 0, 0]} />
              <Bar dataKey="carbs" name="Carbs" fill="url(#barCarbs)" radius={[6, 6, 0, 0]} />
              <Bar dataKey="fats" name="Fats" fill="url(#barFats)" radius={[6, 6, 0, 0]} />
              <Bar dataKey="fiber" name="Fiber" fill="url(#barFiber)" radius={[6, 6, 0, 0]} />
            </BarChart>
          ) : (
            <LineChart data={data} margin={{ top: 10, right: 10, left: -5, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 10, fill: tickColor }} axisLine={{ stroke: axisStroke }} tickLine={false} />
              <YAxis unit="g" tick={{ fontSize: 10, fill: tickColor }} axisLine={false} tickLine={false} />
              <Tooltip content={<CustomTooltip />} />
              <Legend verticalAlign="top" height={36} wrapperStyle={{ fontSize: '11px', fontWeight: 500, color: tickColor }} />
              <Line type="monotone" dataKey="protein" name="Protein" stroke="#7DD3FC" strokeWidth={2.5} dot={{ r: 3 }} />
              <Line type="monotone" dataKey="carbs" name="Carbs" stroke="#FDE047" strokeWidth={2.5} dot={{ r: 3 }} />
              <Line type="monotone" dataKey="fats" name="Fats" stroke="#FDA4AF" strokeWidth={2.5} dot={{ r: 3 }} />
              <Line type="monotone" dataKey="fiber" name="Fiber" stroke="#5EEAD4" strokeWidth={2.5} dot={{ r: 3 }} />
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
};
