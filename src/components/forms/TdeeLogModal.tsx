import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Flame, Calendar, Save, X, Watch, RefreshCw } from 'lucide-react';
import { DailyLog, Language, TdeeSource, UserProfile } from '../../types/health';
import { normalizeDecimalDraft } from '../../utils/mealLogUtils';
import { estimateRealtimeTdee } from '../../utils/tdeeUtils';
import { fetchWhoopDays } from '../../services/whoopService';
import { useSwipeDownToDismiss, MODAL_PORTAL_ISOLATION_PROPS } from '../../hooks/useSwipeDownToDismiss';

interface TdeeLogModalProps {
  isOpen: boolean;
  initialDate: string;
  logs: DailyLog[];
  profile: UserProfile;
  language?: Language;
  whoopConnected?: boolean;
  onSaveTdee: (date: string, caloOut: number, source: TdeeSource) => void;
  onOpenWhoopSync?: () => void;
  onClose: () => void;
}

export const TdeeLogModal: React.FC<TdeeLogModalProps> = ({
  isOpen,
  initialDate,
  logs,
  profile,
  language = 'vi',
  whoopConnected = false,
  onSaveTdee,
  onOpenWhoopSync,
  onClose,
}) => {
  const isVI = language === 'vi';
  const [date, setDate] = useState(initialDate);
  const [caloOut, setCaloOut] = useState('');
  const [source, setSource] = useState<TdeeSource>('manual');
  const [isFetchingWhoop, setIsFetchingWhoop] = useState(false);
  const [whoopMsg, setWhoopMsg] = useState('');

  const { scrollContainerRef, sheetStyle, touchHandlers } = useSwipeDownToDismiss({
    onClose,
  });

  useEffect(() => {
    if (!isOpen) return;
    setDate(initialDate);
    setWhoopMsg('');
  }, [isOpen, initialDate]);

  useEffect(() => {
    if (!isOpen) return;
    const match = logs.find(l => l.date === date && !l.deletedAt);
    if (match && match.caloOut > 0) {
      setCaloOut(String(match.caloOut));
      setSource(match.tdeeSource || (match.whoopSyncedAt ? 'whoop' : 'manual'));
    } else {
      setCaloOut('');
      setSource('manual');
    }
  }, [isOpen, date, logs]);

  if (!isOpen) return null;

  const dayLog = logs.find(l => l.date === date && !l.deletedAt);
  const est = estimateRealtimeTdee(profile, dayLog?.workoutCalo || 0, new Date());

  const handlePullWhoop = async () => {
    if (!whoopConnected) {
      onOpenWhoopSync?.();
      return;
    }
    setIsFetchingWhoop(true);
    setWhoopMsg('');
    const res = await fetchWhoopDays({ startDate: date, endDate: date });
    setIsFetchingWhoop(false);

    if (!res.success || !res.days) {
      setWhoopMsg(res.error || (isVI ? 'Không thể lấy dữ liệu WHOOP.' : 'Could not fetch WHOOP.'));
      return;
    }
    const match = res.days.find(d => d.date === date);
    if (!match || match.caloOut <= 0) {
      setWhoopMsg(isVI ? 'WHOOP chưa có tổng tiêu thụ cho ngày này.' : 'No WHOOP TDEE available for this date.');
      return;
    }
    setCaloOut(String(match.caloOut));
    setSource('whoop');
    setWhoopMsg(isVI ? `Đã điền ${match.caloOut} kcal từ WHOOP` : `Loaded ${match.caloOut} kcal from WHOOP`);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Math.max(0, Math.round(Number(caloOut) || 0));
    onSaveTdee(date, numeric, source);
    onClose();
  };

  const modalNode = (
    <div
      {...MODAL_PORTAL_ISOLATION_PROPS}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 nf-modal-backdrop backdrop-blur-md animate-fadeIn"
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        ref={scrollContainerRef as unknown as React.RefObject<HTMLFormElement>}
        style={sheetStyle}
        {...touchHandlers}
        onSubmit={handleSubmit}
        className="glass-card rounded-t-3xl sm:rounded-3xl max-w-sm w-full p-4 sm:p-5 max-h-[calc(100dvh-max(0.75rem,env(safe-area-inset-top,0px)))] sm:max-h-[88vh] overflow-y-auto overflow-x-hidden touch-pan-y space-y-4 animate-sheetUp"
      >
        <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-white/25 mx-auto sm:hidden cursor-grab" />

        <div className="flex items-center justify-between pb-3 border-b border-slate-200/70 dark:border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-rose-500/15 text-rose-600 dark:text-[#FB7185] border border-rose-500/30 flex items-center justify-center">
              <Flame className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-semibold text-slate-900 dark:text-white text-sm">
                {isVI ? 'Tổng Tiêu Thụ (TDEE)' : 'Daily Expenditure (TDEE)'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {isVI ? 'Đã gồm tập luyện, không cộng trùng' : 'Total daily burn including exercise'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full glass-btn text-slate-500 dark:text-slate-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-end gap-2">
          <div className="flex-1">
            <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-amber-600 dark:text-[#FACC15]" />
              <span>{isVI ? 'Ngày' : 'Date'}</span>
            </label>
            <input
              type="date"
              required
              value={date}
              onChange={e => setDate(e.target.value)}
              className="w-full glass-subcard rounded-xl px-3 py-2 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-400/40"
            />
          </div>
          <button
            type="button"
            disabled={isFetchingWhoop}
            onClick={handlePullWhoop}
            className="px-3 py-2 rounded-xl glass-btn text-amber-600 dark:text-[#FACC15] text-[11px] font-semibold flex items-center gap-1.5 active:scale-95 disabled:opacity-50"
          >
            {isFetchingWhoop ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Watch className="w-3.5 h-3.5" />}
            <span>WHOOP</span>
          </button>
        </div>

        {whoopMsg && (
          <p className="text-[11px] font-medium text-amber-700 dark:text-[#FACC15] glass-subcard px-3 py-1.5 rounded-xl">
            {whoopMsg}
          </p>
        )}

        <div className="glass-subcard rounded-2xl p-3.5 space-y-2.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-medium text-slate-600 dark:text-slate-300">
              {isVI ? 'Tổng tiêu thụ cả ngày' : 'Full-day TDEE'}
            </span>
            <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-[#FACC15]">
              {source === 'whoop' ? 'WHOOP' : isVI ? 'Tự nhập' : 'Manual'}
            </span>
          </div>
          <div className="relative">
            <input
              type="text"
              inputMode="numeric"
              value={caloOut}
              onFocus={e => e.target.select()}
              onChange={e => {
                setCaloOut(normalizeDecimalDraft(e.target.value, false));
                setSource('manual');
              }}
              placeholder={String(est.fullDayBaselineTdee)}
              className="w-full glass-card rounded-xl px-3.5 py-2.5 text-base font-semibold text-rose-600 dark:text-[#FB7185] tabular-nums focus:outline-none focus:ring-2 focus:ring-rose-400/40"
            />
            <span className="absolute right-3.5 top-3 text-xs text-slate-400">kcal</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setCaloOut(String(est.fullDayBaselineTdee + (dayLog?.workoutCalo || 0)));
              setSource('manual');
            }}
            className="text-[11px] text-amber-600 dark:text-[#FACC15] hover:underline font-medium"
          >
            {isVI
              ? `Gợi ý theo hồ sơ: ~${est.fullDayBaselineTdee + (dayLog?.workoutCalo || 0)} kcal`
              : `Profile estimate: ~${est.fullDayBaselineTdee + (dayLog?.workoutCalo || 0)} kcal`}
          </button>
        </div>

        <div className="pt-1 flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl glass-btn text-xs font-medium text-slate-600 dark:text-slate-300"
          >
            {isVI ? 'Hủy' : 'Cancel'}
          </button>
          <button
            type="submit"
            className="flex-1 py-2.5 rounded-xl glass-btn-primary text-xs font-semibold flex items-center justify-center gap-1.5"
          >
            <Save className="w-4 h-4" />
            <span>{isVI ? 'Lưu TDEE' : 'Save TDEE'}</span>
          </button>
        </div>
      </form>
    </div>
  );

  if (typeof document === 'undefined') return modalNode;
  return createPortal(modalNode, document.body);
};
