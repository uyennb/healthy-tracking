import React, { useState } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
} from 'recharts';
import { ChartGranularity, DisplayMode, AggregatedData, Language } from '../../types/health';
import { ThemeMode } from '../../utils/themeUtils';
import { getTranslation } from '../../utils/i18n';

interface NutritionChartProps {
  data: AggregatedData[];
  mode: DisplayMode;
  granularity?: ChartGranularity;
  showTrendLine?: boolean;
  onSelectDate?: (dateStr: string) => void;
  language?: Language;
  theme?: ThemeMode;
}

export const NutritionChart: React.FC<NutritionChartProps> = ({
  data,
  mode,
  granularity = 'day',
  showTrendLine = false,
  onSelectDate,
  language = 'vi',
  theme = 'dark',
}) => {
  const t = getTranslation(language);
  const isVI = language === 'vi';
  const isDark = theme === 'dark';
  const [unitMode, setUnitMode] = useState<'grams' | 'percent'>('grams');
  const [hiddenKeys, setHiddenKeys] = useState<Record<string, boolean>>({});

  if (data.length === 0) {
    return (
      <div className="h-64 flex items-center justify-center text-slate-400 text-xs font-medium glass-card rounded-2xl border border-dashed border-slate-200 dark:border-white/10">
        {t.tableEmpty}
      </div>
    );
  }

  const gridStroke = isDark ? 'rgba(255,255,255,0.06)' : '#f1f5f9';
  const axisStroke = isDark ? 'rgba(255,255,255,0.1)' : '#e2e8f0';
  const tickColor = isDark ? '#94a3b8' : '#64748b';

  const keys =
    unitMode === 'grams'
      ? {
          p: 'proteinPlot',
          c: 'carbsPlot',
          f: 'fatsPlot',
          fib: 'fiberPlot',
          unit: ' g',
          axisUnit: 'g',
        }
      : {
          p: 'proteinPctPlot',
          c: 'carbsPctPlot',
          f: 'fatsPctPlot',
          fib: 'fiberPctPlot',
          unit: '%',
          axisUnit: '%',
        };

  const handleLegendClick = (entry: any) => {
    const key = String(entry?.dataKey || '');
    if (!key) return;
    setHiddenKeys(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const handleChartClick = (state: any) => {
    if (!onSelectDate || granularity !== 'day') return;
    const row = state?.activePayload?.[0]?.payload as AggregatedData | undefined;
    if (row?.dateStr) onSelectDate(row.dateStr);
  };

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const row = payload[0]?.payload as AggregatedData | undefined;
      return (
        <div className="bg-slate-950/95 backdrop-blur-md text-white text-xs p-3 rounded-xl shadow-xl border border-white/10 tabular-nums">
          <p className="font-bold text-slate-300 mb-1.5 border-b border-white/10 pb-1">
            {label}
            {granularity !== 'day' && row?.count ? ` (${row.count} ${isVI ? 'ngày' : 'd'})` : ''}
          </p>
          <div className="space-y-1 font-medium">
            {payload.map((p: any, i: number) => (
              <div key={i} className="flex items-center justify-between gap-4">
                <span className="flex items-center gap-1.5" style={{ color: p.color }}>
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: p.color }} />
                  {p.name}:
                </span>
                <span className="font-extrabold">
                  {p.value == null ? (isVI ? 'Chưa ghi nhận' : 'Not logged') : `${p.value}${keys.unit}`}
                </span>
              </div>
            ))}
          </div>
          {granularity === 'day' && onSelectDate && (
            <p className="text-[10px] text-amber-300/90 mt-1.5 pt-1 border-t border-white/10">
              {isVI ? 'Chạm để mở nhật ký ngày này' : 'Tap to inspect day'}
            </p>
          )}
        </div>
      );
    }
    return null;
  };

  const maLabel = granularity === 'day' ? 'Protein (TB 7n)' : 'Protein (TB)';

  return (
    <div className="glass-card rounded-2xl p-4 mb-4 transition-colors">
      <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
        <div>
          <h3 className="font-semibold text-slate-900 dark:text-white text-sm">
            {t.chartNutritionTitle}
          </h3>
          {(unitMode === 'percent' || t.chartNutritionSub) && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-normal">
              {unitMode === 'percent'
                ? isVI
                  ? '% so với mục tiêu'
                  : '% of target'
                : t.chartNutritionSub}
            </p>
          )}
        </div>

        <div className="flex items-center gap-1 glass-subcard p-0.5 rounded-xl text-[10px]">
          <button
            type="button"
            onClick={() => setUnitMode('grams')}
            className={`px-2 py-1 rounded-lg transition ${
              unitMode === 'grams'
                ? 'glass-btn-primary font-semibold'
                : 'text-slate-500 dark:text-slate-300 font-medium'
            }`}
          >
            Gram (g)
          </button>
          <button
            type="button"
            onClick={() => setUnitMode('percent')}
            className={`px-2 py-1 rounded-lg transition ${
              unitMode === 'percent'
                ? 'glass-btn-primary font-semibold'
                : 'text-slate-500 dark:text-slate-300 font-medium'
            }`}
          >
            {isVI ? '% Mục tiêu' : '% Target'}
          </button>
        </div>
      </div>

      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          {mode === 'bar' ? (
            <ComposedChart
              data={data}
              margin={{ top: 10, right: 10, left: -5, bottom: 0 }}
              onClick={handleChartClick}
            >
              <defs>
                <linearGradient id="barProtein" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#60A5FA" stopOpacity={1} />
                  <stop offset="100%" stopColor="#2563EB" stopOpacity={0.85} />
                </linearGradient>
                <linearGradient id="barCarbs" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#FACC15" stopOpacity={1} />
                  <stop offset="100%" stopColor="#CA8A04" stopOpacity={0.85} />
                </linearGradient>
                <linearGradient id="barFats" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#FB923C" stopOpacity={1} />
                  <stop offset="100%" stopColor="#EA580C" stopOpacity={0.85} />
                </linearGradient>
                <linearGradient id="barFiber" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#4ADE80" stopOpacity={1} />
                  <stop offset="100%" stopColor="#16A34A" stopOpacity={0.85} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 10, fill: tickColor }} axisLine={{ stroke: axisStroke }} tickLine={false} />
              <YAxis unit={keys.axisUnit} tick={{ fontSize: 10, fill: tickColor }} axisLine={false} tickLine={false} />
              {unitMode === 'percent' && (
                <ReferenceLine y={100} stroke="#FACC15" strokeDasharray="4 4" strokeOpacity={0.65} />
              )}
              <Tooltip content={<CustomTooltip />} cursor={{ fill: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.04)' }} />
              <Legend
                verticalAlign="top"
                height={36}
                onClick={handleLegendClick}
                wrapperStyle={{ fontSize: '11px', fontWeight: 500, color: tickColor, cursor: 'pointer' }}
              />
              <Bar hide={Boolean(hiddenKeys[keys.p])} dataKey={keys.p} name="Protein" fill="url(#barProtein)" radius={[6, 6, 0, 0]} />
              <Bar hide={Boolean(hiddenKeys[keys.c])} dataKey={keys.c} name="Carbs" fill="url(#barCarbs)" radius={[6, 6, 0, 0]} />
              <Bar hide={Boolean(hiddenKeys[keys.f])} dataKey={keys.f} name="Fats" fill="url(#barFats)" radius={[6, 6, 0, 0]} />
              <Bar hide={Boolean(hiddenKeys[keys.fib])} dataKey={keys.fib} name="Fiber" fill="url(#barFiber)" radius={[6, 6, 0, 0]} />
              {showTrendLine && unitMode === 'grams' && (
                <Line
                  connectNulls={false}
                  type="monotone"
                  dataKey="proteinMa7"
                  name={maLabel}
                  stroke="#93C5FD"
                  strokeWidth={2}
                  strokeDasharray="4 3"
                  dot={false}
                />
              )}
            </ComposedChart>
          ) : (
            <LineChart
              data={data}
              margin={{ top: 10, right: 10, left: -5, bottom: 0 }}
              onClick={handleChartClick}
            >
              <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 10, fill: tickColor }} axisLine={{ stroke: axisStroke }} tickLine={false} />
              <YAxis unit={keys.axisUnit} tick={{ fontSize: 10, fill: tickColor }} axisLine={false} tickLine={false} />
              {unitMode === 'percent' && (
                <ReferenceLine y={100} stroke="#FACC15" strokeDasharray="4 4" strokeOpacity={0.65} />
              )}
              <Tooltip content={<CustomTooltip />} />
              <Legend
                verticalAlign="top"
                height={36}
                onClick={handleLegendClick}
                wrapperStyle={{ fontSize: '11px', fontWeight: 500, color: tickColor, cursor: 'pointer' }}
              />
              <Line hide={Boolean(hiddenKeys[keys.p])} connectNulls={false} type="monotone" dataKey={keys.p} name="Protein" stroke="#3B82F6" strokeWidth={2.5} dot={{ r: 3 }} />
              <Line hide={Boolean(hiddenKeys[keys.c])} connectNulls={false} type="monotone" dataKey={keys.c} name="Carbs" stroke="#FACC15" strokeWidth={2.5} dot={{ r: 3 }} />
              <Line hide={Boolean(hiddenKeys[keys.f])} connectNulls={false} type="monotone" dataKey={keys.f} name="Fats" stroke="#FB923C" strokeWidth={2.5} dot={{ r: 3 }} />
              <Line hide={Boolean(hiddenKeys[keys.fib])} connectNulls={false} type="monotone" dataKey={keys.fib} name="Fiber" stroke="#22C55E" strokeWidth={2.5} dot={{ r: 3 }} />
              {showTrendLine && unitMode === 'grams' && (
                <Line
                  connectNulls={false}
                  type="monotone"
                  dataKey="proteinMa7"
                  name={maLabel}
                  stroke="#93C5FD"
                  strokeWidth={2}
                  strokeDasharray="4 3"
                  dot={false}
                />
              )}
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
};
