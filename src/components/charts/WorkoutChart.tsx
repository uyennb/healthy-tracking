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
} from 'recharts';
import { ChartGranularity, DisplayMode, AggregatedData, Language } from '../../types/health';
import { ThemeMode } from '../../utils/themeUtils';
import { getTranslation } from '../../utils/i18n';
import { formatWorkoutDurationHMS } from '../../utils/dateUtils';

interface WorkoutChartProps {
  data: AggregatedData[];
  mode: DisplayMode;
  granularity?: ChartGranularity;
  showTrendLine?: boolean;
  onSelectDate?: (dateStr: string) => void;
  language?: Language;
  theme?: ThemeMode;
}

export const WorkoutChart: React.FC<WorkoutChartProps> = ({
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

  const chartData = data.map(d => {
    let totalSeconds = Number(d.workoutDuration) || 0;
    if (totalSeconds > 0 && totalSeconds <= 300 && Number.isInteger(totalSeconds)) {
      totalSeconds = totalSeconds * 60;
    }
    const minutes = d.workoutMinutesPlot !== undefined ? d.workoutMinutesPlot : Math.round(totalSeconds / 60);
    const hasWo = d.hasWorkout !== undefined ? d.hasWorkout : (totalSeconds > 0 || (Number(d.workoutCalo) || 0) > 0);
    return {
      ...d,
      workoutMinutes: hasWo ? minutes : null,
      workoutCaloPlot: hasWo ? d.workoutCalo : null,
      rawWorkoutSeconds: totalSeconds,
    };
  });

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
            {payload.map((p: any, i: number) => {
              let displayVal =
                p.value == null
                  ? (isVI ? 'Chưa tập / chưa ghi' : 'Not logged')
                  : `${p.value} kcal`;
              if ((p.dataKey === 'workoutMinutes' || p.dataKey === 'workoutMinutesMa7') && p.value != null) {
                const rawSec = p.dataKey === 'workoutMinutes'
                  ? (p.payload.rawWorkoutSeconds ?? (p.value * 60))
                  : (p.value * 60);
                displayVal = `${p.value} ${isVI ? 'phút' : 'min'} (${formatWorkoutDurationHMS(rawSec)})`;
              }
              return (
                <div key={i} className="flex items-center justify-between gap-4">
                  <span className="flex items-center gap-1.5" style={{ color: p.color }}>
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: p.color }} />
                    {p.name}:
                  </span>
                  <span className="font-extrabold">{displayVal}</span>
                </div>
              );
            })}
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

  const minUnit = isVI ? ' phút' : ' min';

  return (
    <div className="glass-card rounded-2xl p-4 mb-4 transition-colors">
      <div className="flex items-center justify-between mb-3">
        <div>
          <h3 className="font-semibold text-slate-900 dark:text-white text-sm">
            {t.chartWorkoutTitle}
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 font-normal">
            {t.chartWorkoutSub}
          </p>
        </div>
      </div>

      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          {mode === 'bar' ? (
            <ComposedChart
              data={chartData}
              margin={{ top: 10, right: 15, left: 0, bottom: 0 }}
              onClick={handleChartClick}
            >
              <defs>
                <linearGradient id="barDuration" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#A78BFA" stopOpacity={1} />
                  <stop offset="100%" stopColor="#7C3AED" stopOpacity={0.85} />
                </linearGradient>
                <linearGradient id="barBurn" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#4ADE80" stopOpacity={1} />
                  <stop offset="100%" stopColor="#16A34A" stopOpacity={0.85} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 10, fill: tickColor }} axisLine={{ stroke: axisStroke }} tickLine={false} />
              <YAxis yAxisId="left" unit={minUnit} tick={{ fontSize: 10, fill: '#A78BFA' }} axisLine={false} tickLine={false} />
              <YAxis yAxisId="right" orientation="right" unit=" kcal" tick={{ fontSize: 10, fill: '#4ADE80' }} axisLine={false} tickLine={false} />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.04)' }} />
              <Legend
                verticalAlign="top"
                height={36}
                onClick={handleLegendClick}
                wrapperStyle={{ fontSize: '11px', fontWeight: 500, color: tickColor, cursor: 'pointer' }}
              />
              <Bar hide={Boolean(hiddenKeys.workoutMinutes)} yAxisId="left" dataKey="workoutMinutes" name={t.legendWorkoutDuration} fill="url(#barDuration)" radius={[6, 6, 0, 0]} />
              <Bar hide={Boolean(hiddenKeys.workoutCaloPlot)} yAxisId="right" dataKey="workoutCaloPlot" name={t.legendWorkoutCalo} fill="url(#barBurn)" radius={[6, 6, 0, 0]} />
              {showTrendLine && (
                <Line
                  connectNulls={false}
                  yAxisId="left"
                  type="monotone"
                  dataKey="workoutMinutesMa7"
                  name={`${t.legendWorkoutDuration} (TB)`}
                  stroke="#C4B5FD"
                  strokeWidth={2}
                  strokeDasharray="4 3"
                  dot={false}
                />
              )}
            </ComposedChart>
          ) : (
            <LineChart
              data={chartData}
              margin={{ top: 10, right: 15, left: 0, bottom: 0 }}
              onClick={handleChartClick}
            >
              <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 10, fill: tickColor }} axisLine={{ stroke: axisStroke }} tickLine={false} />
              <YAxis yAxisId="left" unit={minUnit} tick={{ fontSize: 10, fill: '#A78BFA' }} axisLine={false} tickLine={false} />
              <YAxis yAxisId="right" orientation="right" unit=" kcal" tick={{ fontSize: 10, fill: '#4ADE80' }} axisLine={false} tickLine={false} />
              <Tooltip content={<CustomTooltip />} />
              <Legend
                verticalAlign="top"
                height={36}
                onClick={handleLegendClick}
                wrapperStyle={{ fontSize: '11px', fontWeight: 500, color: tickColor, cursor: 'pointer' }}
              />
              <Line hide={Boolean(hiddenKeys.workoutMinutes)} connectNulls={false} yAxisId="left" type="monotone" dataKey="workoutMinutes" name={t.legendWorkoutDuration} stroke="#A78BFA" strokeWidth={2.75} dot={{ r: 3.5 }} />
              <Line hide={Boolean(hiddenKeys.workoutCaloPlot)} connectNulls={false} yAxisId="right" type="monotone" dataKey="workoutCaloPlot" name={t.legendWorkoutCalo} stroke="#4ADE80" strokeWidth={2.75} dot={{ r: 3.5 }} />
              {showTrendLine && (
                <Line
                  connectNulls={false}
                  yAxisId="left"
                  type="monotone"
                  dataKey="workoutMinutesMa7"
                  name={`${t.legendWorkoutDuration} (TB)`}
                  stroke="#C4B5FD"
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
