import React, { useState } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Cell,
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

interface EnergyBalanceChartProps {
  data: AggregatedData[];
  mode: DisplayMode;
  granularity?: ChartGranularity;
  showTrendLine?: boolean;
  onSelectDate?: (dateStr: string) => void;
  language?: Language;
  theme?: ThemeMode;
}

export const EnergyBalanceChart: React.FC<EnergyBalanceChartProps> = ({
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
  const [energyView, setEnergyView] = useState<'compare' | 'delta'>('compare');
  const [hiddenKeys, setHiddenKeys] = useState<Record<string, boolean>>({});

  if (data.length === 0) {
    return (
      <div className="h-64 flex items-center justify-center text-slate-400 text-xs font-medium glass-card rounded-2xl border border-dashed border-slate-200 dark:border-white/10">
        {t.tableEmpty}
      </div>
    );
  }

  const numLoc = isVI ? 'vi-VN' : 'en-US';
  const gridStroke = isDark ? 'rgba(255,255,255,0.06)' : '#f1f5f9';
  const axisStroke = isDark ? 'rgba(255,255,255,0.1)' : '#e2e8f0';
  const tickColor = isDark ? '#94a3b8' : '#64748b';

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
      const caloIn = row?.hasCaloIn ? row.caloIn : null;
      const caloOut = row?.hasCaloOut ? row.caloOut : null;
      const hasComplete = caloIn !== null && caloOut !== null;
      const diff = hasComplete ? caloIn - caloOut : 0;

      const diffText = !hasComplete
        ? (isVI ? 'Chưa đủ Calo-In & TDEE' : 'Incomplete (needs both)')
        : diff <= 0
        ? t.deficitText.replace('{amount}', String(Math.abs(diff)))
        : t.surplusText.replace('{amount}', String(diff));

      return (
        <div className="bg-slate-950/95 backdrop-blur-md text-white text-xs p-3 rounded-xl shadow-xl border border-white/10 tabular-nums">
          <p className="font-bold text-slate-300 mb-1.5 border-b border-white/10 pb-1">
            {label}
            {granularity !== 'day' && row?.count ? ` (${row.count} ${isVI ? 'ngày' : 'd'})` : ''}
          </p>
          <div className="space-y-1 font-medium">
            <div className="flex items-center justify-between gap-4">
              <span className="text-[#38BDF8]">{t.legendCaloIn}:</span>
              <span className="font-extrabold">
                {caloIn !== null ? `${caloIn.toLocaleString(numLoc)} kcal` : (isVI ? 'Chưa ghi nhận' : 'Not logged')}
              </span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-[#FF3B5C]">{t.legendCaloOut}:</span>
              <span className="font-extrabold">
                {caloOut !== null ? `${caloOut.toLocaleString(numLoc)} kcal` : (isVI ? 'Chưa ghi nhận' : 'Not logged')}
              </span>
            </div>
            <div className="pt-1.5 border-t border-white/10 flex items-center justify-between gap-4">
              <span>{t.netBalance}:</span>
              <span className={`font-black ${!hasComplete ? 'text-slate-400' : diff <= 0 ? 'text-[#00E599]' : 'text-amber-400'}`}>
                {diffText}
              </span>
            </div>
            {showTrendLine && row?.deficitMa7 != null && energyView === 'delta' && (
              <div className="flex items-center justify-between gap-4 text-[11px] text-amber-300">
                <span>{isVI ? 'Xu hướng TB:' : '7d Trend:'}</span>
                <span className="font-bold">{row.deficitMa7 > 0 ? `+${row.deficitMa7}` : row.deficitMa7} kcal</span>
              </div>
            )}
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

  return (
    <div className="glass-card rounded-2xl p-4 mb-4 transition-colors">
      <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
        <div>
          <h3 className="font-semibold text-slate-900 dark:text-white text-sm">
            {t.chartEnergyTitle}
          </h3>
          {(energyView === 'delta' || t.chartEnergySub) && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-normal">
              {energyView === 'delta'
                ? isVI
                  ? 'Âm (-) thâm hụt · Dương (+) dư'
                  : 'Negative (-) deficit · Positive (+) surplus'
                : t.chartEnergySub}
            </p>
          )}
        </div>

        <div className="flex items-center gap-1 glass-subcard p-0.5 rounded-xl text-[10px]">
          <button
            type="button"
            onClick={() => setEnergyView('compare')}
            className={`px-2 py-1 rounded-lg transition ${
              energyView === 'compare'
                ? 'glass-btn-primary font-semibold'
                : 'text-slate-500 dark:text-slate-300 font-medium'
            }`}
          >
            {isVI ? 'Nạp / Tiêu thụ' : 'In / Out'}
          </button>
          <button
            type="button"
            onClick={() => setEnergyView('delta')}
            className={`px-2 py-1 rounded-lg transition ${
              energyView === 'delta'
                ? 'glass-btn-primary font-semibold'
                : 'text-slate-500 dark:text-slate-300 font-medium'
            }`}
          >
            {isVI ? 'Chênh lệch' : 'Balance'}
          </button>
        </div>
      </div>

      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          {energyView === 'delta' ? (
            mode === 'bar' ? (
              <ComposedChart
                data={data}
                margin={{ top: 10, right: 10, left: 10, bottom: 0 }}
                onClick={handleChartClick}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: tickColor }} axisLine={{ stroke: axisStroke }} tickLine={false} />
                <YAxis unit=" kcal" tick={{ fontSize: 10, fill: tickColor }} axisLine={false} tickLine={false} />
                <ReferenceLine y={0} stroke={isDark ? 'rgba(255,255,255,0.45)' : '#64748b'} strokeWidth={1.5} />
                <Tooltip content={<CustomTooltip />} cursor={{ fill: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.04)' }} />
                <Legend
                  verticalAlign="top"
                  height={36}
                  onClick={handleLegendClick}
                  wrapperStyle={{ fontSize: '11px', fontWeight: 500, color: tickColor, cursor: 'pointer' }}
                />
                <Bar
                  hide={Boolean(hiddenKeys.energyBalancePlot)}
                  dataKey="energyBalancePlot"
                  name={t.netBalance}
                  radius={[4, 4, 4, 4]}
                >
                  {data.map((entry, idx) => (
                    <Cell
                      key={`cell-${idx}`}
                      fill={
                        entry.energyBalancePlot == null
                          ? 'transparent'
                          : entry.energyBalancePlot <= 0
                          ? '#22C55E'
                          : '#F43F5E'
                      }
                    />
                  ))}
                </Bar>
                {showTrendLine && (
                  <Line
                    connectNulls={false}
                    type="monotone"
                    dataKey="deficitMa7"
                    name={isVI ? 'TB 7 ngày' : '7d Avg'}
                    stroke="#FACC15"
                    strokeWidth={2.2}
                    strokeDasharray="4 3"
                    dot={false}
                  />
                )}
              </ComposedChart>
            ) : (
              <LineChart
                data={data}
                margin={{ top: 10, right: 10, left: 10, bottom: 0 }}
                onClick={handleChartClick}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: tickColor }} axisLine={{ stroke: axisStroke }} tickLine={false} />
                <YAxis unit=" kcal" tick={{ fontSize: 10, fill: tickColor }} axisLine={false} tickLine={false} />
                <ReferenceLine y={0} stroke={isDark ? 'rgba(255,255,255,0.45)' : '#64748b'} strokeWidth={1.5} />
                <Tooltip content={<CustomTooltip />} />
                <Legend
                  verticalAlign="top"
                  height={36}
                  onClick={handleLegendClick}
                  wrapperStyle={{ fontSize: '11px', fontWeight: 500, color: tickColor, cursor: 'pointer' }}
                />
                <Line
                  hide={Boolean(hiddenKeys.energyBalancePlot)}
                  connectNulls={false}
                  type="monotone"
                  dataKey="energyBalancePlot"
                  name={t.netBalance}
                  stroke="#34D399"
                  strokeWidth={2.5}
                  dot={{ r: 3.5 }}
                />
                {showTrendLine && (
                  <Line
                    connectNulls={false}
                    type="monotone"
                    dataKey="deficitMa7"
                    name={isVI ? 'TB 7 ngày' : '7d Avg'}
                    stroke="#FACC15"
                    strokeWidth={2}
                    strokeDasharray="4 3"
                    dot={false}
                  />
                )}
              </LineChart>
            )
          ) : mode === 'bar' ? (
            <ComposedChart
              data={data}
              margin={{ top: 10, right: 10, left: 15, bottom: 0 }}
              onClick={handleChartClick}
            >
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
              <Legend
                verticalAlign="top"
                height={36}
                onClick={handleLegendClick}
                wrapperStyle={{ fontSize: '11px', fontWeight: 500, color: tickColor, cursor: 'pointer' }}
              />
              <Bar hide={Boolean(hiddenKeys.caloInPlot)} dataKey="caloInPlot" name={t.legendCaloIn} fill="url(#barCaloIn)" radius={[6, 6, 0, 0]} />
              <Bar hide={Boolean(hiddenKeys.caloOutPlot)} dataKey="caloOutPlot" name={t.legendCaloOut} fill="url(#barCaloOut)" radius={[6, 6, 0, 0]} />
              {showTrendLine && (
                <>
                  <Line connectNulls={false} type="monotone" dataKey="caloInMa7" name={`${t.legendCaloIn} (TB)`} stroke="#93C5FD" strokeWidth={2} strokeDasharray="4 3" dot={false} />
                  <Line connectNulls={false} type="monotone" dataKey="caloOutMa7" name="TDEE (TB)" stroke="#FDA4AF" strokeWidth={2} strokeDasharray="4 3" dot={false} />
                </>
              )}
            </ComposedChart>
          ) : (
            <LineChart
              data={data}
              margin={{ top: 10, right: 10, left: 15, bottom: 0 }}
              onClick={handleChartClick}
            >
              <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 10, fill: tickColor }} axisLine={{ stroke: axisStroke }} tickLine={false} />
              <YAxis unit=" kcal" tick={{ fontSize: 10, fill: tickColor }} axisLine={false} tickLine={false} />
              <Tooltip content={<CustomTooltip />} />
              <Legend
                verticalAlign="top"
                height={36}
                onClick={handleLegendClick}
                wrapperStyle={{ fontSize: '11px', fontWeight: 500, color: tickColor, cursor: 'pointer' }}
              />
              <Line hide={Boolean(hiddenKeys.caloInPlot)} connectNulls={false} type="monotone" dataKey="caloInPlot" name={t.legendCaloIn} stroke="#3B82F6" strokeWidth={2.75} dot={{ r: 3.5 }} />
              <Line hide={Boolean(hiddenKeys.caloOutPlot)} connectNulls={false} type="monotone" dataKey="caloOutPlot" name={t.legendCaloOut} stroke="#F43F5E" strokeWidth={2.75} dot={{ r: 3.5 }} />
              {showTrendLine && (
                <>
                  <Line connectNulls={false} type="monotone" dataKey="caloInMa7" name={`${t.legendCaloIn} (TB)`} stroke="#93C5FD" strokeWidth={2} strokeDasharray="4 3" dot={false} />
                  <Line connectNulls={false} type="monotone" dataKey="caloOutMa7" name="TDEE (TB)" stroke="#FDA4AF" strokeWidth={2} strokeDasharray="4 3" dot={false} />
                </>
              )}
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
};
