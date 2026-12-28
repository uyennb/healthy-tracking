import React, { useRef, useState } from 'react';
import { Calendar, SlidersHorizontal } from 'lucide-react';
import { PeriodType, CustomDateRange, Language } from '../../types/health';
import { getTranslation } from '../../utils/i18n';

interface PeriodFilterProps {
  period: PeriodType;
  onChangePeriod: (period: PeriodType) => void;
  customRange: CustomDateRange;
  onChangeCustomRange: (range: CustomDateRange) => void;
  language?: Language;
}

export const PeriodFilter: React.FC<PeriodFilterProps> = ({
  period,
  onChangePeriod,
  customRange,
  onChangeCustomRange,
  language = 'vi',
}) => {
  const t = getTranslation(language);

  const periods: { id: PeriodType; label: string }[] = [
    { id: 'all', label: t.periodAll },
    { id: 'week', label: t.periodWeek },
    { id: 'month', label: t.periodMonth },
    { id: 'quarter', label: t.periodQuarter },
    { id: 'year', label: t.periodYear },
    { id: 'custom', label: t.periodCustom },
  ];

  const trackRef = useRef<HTMLDivElement>(null);
  const dragSessionRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    dragging: boolean;
  } | null>(null);
  const suppressClickRef = useRef<boolean>(false);
  const [dragFloatIdx, setDragFloatIdx] = useState<number | null>(null);

  const activeIdx = Math.max(
    0,
    periods.findIndex(p => p.id === period)
  );
  const currentFloatIdx = dragFloatIdx !== null ? dragFloatIdx : activeIdx;
  const highlightedIdx = Math.round(currentFloatIdx);

  const clientXToFloatIndex = (clientX: number): number => {
    const el = trackRef.current;
    if (!el) return activeIdx;
    const rect = el.getBoundingClientRect();
    const innerWidth = Math.max(1, rect.width - 8);
    const slotWidth = innerWidth / periods.length;
    const relX = clientX - rect.left - 4 - slotWidth / 2;
    return Math.max(0, Math.min(periods.length - 1, relX / slotWidth));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    dragSessionRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      dragging: false,
    };
    suppressClickRef.current = false;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const session = dragSessionRef.current;
    if (!session || session.pointerId !== e.pointerId) return;

    const dx = e.clientX - session.startX;
    const dy = e.clientY - session.startY;

    if (!session.dragging) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (Math.abs(dx) <= Math.abs(dy) * 1.1) {
        // Vertical scroll intent: abort horizontal scrub
        dragSessionRef.current = null;
        return;
      }
      session.dragging = true;
      suppressClickRef.current = true;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {}
    }

    const nextFloat = clientXToFloatIndex(e.clientX);
    setDragFloatIdx(nextFloat);
  };

  const finishPointerDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const session = dragSessionRef.current;
    if (!session || session.pointerId !== e.pointerId) return;
    const wasDragging = session.dragging;
    dragSessionRef.current = null;

    if (wasDragging) {
      const targetIdx = Math.round(clientXToFloatIndex(e.clientX));
      setDragFloatIdx(null);
      const chosen = periods[targetIdx];
      if (chosen && chosen.id !== period) {
        onChangePeriod(chosen.id);
      }
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 60);
    } else {
      setDragFloatIdx(null);
    }
  };

  return (
    <div className="glass-card rounded-2xl p-3.5 mb-4 w-full min-w-0 overflow-hidden transition-colors">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
          <SlidersHorizontal className="w-3.5 h-3.5 text-amber-600 dark:text-[#FACC15]" strokeWidth={1.75} />
          <span>{t.periodTitle}</span>
        </div>
      </div>

      {/* Interactive Touch-Scrub & Tap Segmented Selector */}
      <div
        ref={trackRef}
        data-no-tab-swipe="true"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishPointerDrag}
        onPointerCancel={finishPointerDrag}
        className="relative grid grid-cols-6 gap-0 bg-slate-900/[0.04] dark:bg-white/[0.03] p-1 rounded-xl w-full min-w-0 select-none touch-pan-y cursor-grab active:cursor-grabbing"
      >
        {/* Sliding Active Pill (follows finger/pointer 1:1 on scrub, glides on tap) */}
        <div
          aria-hidden="true"
          className="absolute top-1 bottom-1 left-1 rounded-lg glass-btn border border-amber-500/45 dark:border-amber-400/45 shadow-sm pointer-events-none will-change-transform"
          style={{
            width: `calc((100% - 8px) / ${periods.length})`,
            transform: `translate3d(${currentFloatIdx * 100}%, 0, 0)`,
            transition:
              dragFloatIdx === null
                ? 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)'
                : 'none',
          }}
        />

        {periods.map((p, idx) => {
          const isLit = idx === highlightedIdx;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                if (suppressClickRef.current) return;
                onChangePeriod(p.id);
              }}
              className={`relative z-10 min-w-0 py-1.5 px-1 text-[11px] rounded-lg transition-colors text-center truncate ${
                isLit
                  ? 'text-amber-600 dark:text-[#FACC15] font-semibold'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 font-normal'
              }`}
            >
              {p.label}
            </button>
          );
        })}
      </div>

      {period === 'custom' && (
        <div className="mt-3 pt-3 border-t border-slate-200/70 dark:border-white/[0.06] grid grid-cols-2 gap-2.5 w-full min-w-0 animate-fadeIn">
          <div className="min-w-0 overflow-hidden">
            <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1 flex items-center gap-1">
              <Calendar className="w-3 h-3 text-amber-600 dark:text-[#FACC15] flex-shrink-0" />
              <span className="truncate">{t.fromDate}</span>
            </label>
            <input
              type="date"
              value={customRange.startDate}
              onChange={e => onChangeCustomRange({ ...customRange, startDate: e.target.value })}
              className="block w-full min-w-0 max-w-full glass-subcard rounded-xl px-2.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 text-center focus:outline-none focus:ring-2 focus:ring-amber-400/40"
            />
          </div>

          <div className="min-w-0 overflow-hidden">
            <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1 flex items-center gap-1">
              <Calendar className="w-3 h-3 text-amber-600 dark:text-[#FACC15] flex-shrink-0" />
              <span className="truncate">{t.toDate}</span>
            </label>
            <input
              type="date"
              value={customRange.endDate}
              onChange={e => onChangeCustomRange({ ...customRange, endDate: e.target.value })}
              className="block w-full min-w-0 max-w-full glass-subcard rounded-xl px-2.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 text-center focus:outline-none focus:ring-2 focus:ring-amber-400/40"
            />
          </div>
        </div>
      )}
    </div>
  );
};
