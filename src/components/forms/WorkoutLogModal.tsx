import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Dumbbell,
  Calendar,
  Plus,
  Trash2,
  Edit2,
  Save,
  X,
  Watch,
  RefreshCw,
} from 'lucide-react';
import { DailyLog, Language, WorkoutSession } from '../../types/health';
import { breakSeconds, formatWorkoutDurationHMS, toTotalSeconds } from '../../utils/dateUtils';
import { normalizeDecimalDraft } from '../../utils/mealLogUtils';
import { fetchWhoopDays } from '../../services/whoopService';
import { useSwipeDownToDismiss, MODAL_PORTAL_ISOLATION_PROPS } from '../../hooks/useSwipeDownToDismiss';

interface WorkoutLogModalProps {
  isOpen: boolean;
  initialDate: string;
  logs: DailyLog[];
  language?: Language;
  whoopConnected?: boolean;
  onSaveWorkouts: (date: string, workouts: WorkoutSession[]) => void;
  onOpenWhoopSync?: () => void;
  onClose: () => void;
}

const PRESET_SPORTS = [
  { id: 'Running', vi: 'Chạy bộ', en: 'Running' },
  { id: 'Walking', vi: 'Đi bộ', en: 'Walking' },
  { id: 'Cycling', vi: 'Đạp xe', en: 'Cycling' },
  { id: 'Strength Trainer', vi: 'Tập sức mạnh', en: 'Strength' },
  { id: 'Dance', vi: 'Dance', en: 'Dance' },
  { id: 'Yoga', vi: 'Yoga', en: 'Yoga' },
];

export const WorkoutLogModal: React.FC<WorkoutLogModalProps> = ({
  isOpen,
  initialDate,
  logs,
  language = 'vi',
  whoopConnected = false,
  onSaveWorkouts,
  onOpenWhoopSync,
  onClose,
}) => {
  const isVI = language === 'vi';
  const [date, setDate] = useState(initialDate);
  const [sessions, setSessions] = useState<WorkoutSession[]>([]);
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);

  const [sportName, setSportName] = useState('Strength Trainer');
  const [hours, setHours] = useState('00');
  const [minutes, setMinutes] = useState('45');
  const [seconds, setSeconds] = useState('00');
  const [calories, setCalories] = useState('200');
  const [note, setNote] = useState('');

  const [isFetchingWhoop, setIsFetchingWhoop] = useState(false);
  const [whoopMsg, setWhoopMsg] = useState('');

  const hoursRef = useRef<HTMLInputElement>(null);
  const minutesRef = useRef<HTMLInputElement>(null);
  const secondsRef = useRef<HTMLInputElement>(null);

  const { scrollContainerRef, sheetStyle, touchHandlers } = useSwipeDownToDismiss({
    onClose,
  });

  useEffect(() => {
    if (!isOpen) return;
    setDate(initialDate);
    setWhoopMsg('');
    setEditingSessionId(null);
  }, [isOpen, initialDate]);

  useEffect(() => {
    if (!isOpen) return;
    const dayLog = logs.find(l => l.date === date && !l.deletedAt);
    if (dayLog?.workouts && dayLog.workouts.length > 0) {
      setSessions(dayLog.workouts);
    } else if (dayLog && ((dayLog.workoutDuration || 0) > 0 || (dayLog.workoutCalo || 0) > 0)) {
      // Historical aggregate day without session array -> represent cleanly as 1 editable session
      setSessions([
        {
          id: `wo-legacy-${dayLog.date}`,
          sportName: dayLog.note || (isVI ? 'Buổi tập' : 'Workout'),
          durationSeconds: dayLog.workoutDuration || 0,
          calories: dayLog.workoutCalo || 0,
          source: dayLog.whoopSyncedAt ? 'whoop' : 'manual',
        },
      ]);
    } else {
      setSessions([]);
    }
    setEditingSessionId(null);
  }, [isOpen, date, logs, isVI]);

  if (!isOpen) return null;

  const resetComposer = () => {
    setEditingSessionId(null);
    setSportName('Strength Trainer');
    setHours('00');
    setMinutes('45');
    setSeconds('00');
    setCalories('200');
    setNote('');
  };

  const handleHoursChange = (raw: string) => {
    const clean = raw.replace(/\D/g, '').slice(0, 2);
    const fixed = clean.length === 2 && Number(clean) > 24 ? '24' : clean;
    setHours(fixed);
    if (fixed.length === 2 && minutesRef.current) {
      minutesRef.current.focus();
      minutesRef.current.select();
    }
  };

  const handleMinutesChange = (raw: string) => {
    const clean = raw.replace(/\D/g, '').slice(0, 2);
    const fixed = clean.length === 2 && Number(clean) > 59 ? '59' : clean;
    setMinutes(fixed);
    if (fixed.length === 2 && secondsRef.current) {
      secondsRef.current.focus();
      secondsRef.current.select();
    }
  };

  const handleSecondsChange = (raw: string) => {
    const clean = raw.replace(/\D/g, '').slice(0, 2);
    const fixed = clean.length === 2 && Number(clean) > 59 ? '59' : clean;
    setSeconds(fixed);
  };

  const handleTimeKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    field: 'hours' | 'minutes' | 'seconds'
  ) => {
    if (e.key !== 'Backspace') return;
    if (field === 'minutes' && !minutes) {
      e.preventDefault();
      hoursRef.current?.focus();
    } else if (field === 'seconds' && !seconds) {
      e.preventDefault();
      minutesRef.current?.focus();
    }
  };

  const handleAddOrUpdateSession = () => {
    const dur = toTotalSeconds(Number(hours) || 0, Number(minutes) || 0, Number(seconds) || 0);
    const cal = Math.max(0, Math.round(Number(calories) || 0));
    if (dur <= 0 && cal <= 0) return;

    const item: WorkoutSession = {
      id: editingSessionId || `wo-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      sportName: sportName.trim() || (isVI ? 'Tập luyện' : 'Workout'),
      durationSeconds: dur,
      calories: cal,
      source: 'manual',
      ...(note.trim() ? { note: note.trim() } : {}),
    };

    setSessions(prev =>
      editingSessionId ? prev.map(s => (s.id === editingSessionId ? item : s)) : [...prev, item]
    );
    resetComposer();
  };

  const startEditSession = (wo: WorkoutSession) => {
    setEditingSessionId(wo.id);
    setSportName(wo.sportName);
    const b = breakSeconds(wo.durationSeconds);
    setHours(String(b.hours).padStart(2, '0'));
    setMinutes(String(b.minutes).padStart(2, '0'));
    setSeconds(String(b.seconds).padStart(2, '0'));
    setCalories(String(wo.calories));
    setNote(wo.note || '');
  };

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
    if (!match || (match.workoutDuration <= 0 && match.workoutCalo <= 0 && (!match.workouts || match.workouts.length === 0))) {
      setWhoopMsg(isVI ? 'WHOOP chưa ghi nhận buổi tập ngày này.' : 'No WHOOP workouts for this date.');
      return;
    }
    const incomingSessions: WorkoutSession[] =
      match.workouts && match.workouts.length > 0
        ? match.workouts
        : [
            {
              id: `wo-whoop-${date}`,
              sportName: match.sports.join(', ') || 'WHOOP Workout',
              durationSeconds: match.workoutDuration,
              calories: match.workoutCalo,
              source: 'whoop',
            },
          ];
    setSessions(prev => [...prev.filter(s => s.source !== 'whoop'), ...incomingSessions]);
    setWhoopMsg(isVI ? `Đã thêm từ WHOOP (${match.workoutCalo} kcal)` : `Imported from WHOOP (${match.workoutCalo} kcal)`);
  };

  const totalSec = sessions.reduce((s, w) => s + w.durationSeconds, 0);
  const totalKcal = sessions.reduce((s, w) => s + w.calories, 0);

  const handleSaveDay = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveWorkouts(date, sessions);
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
        onSubmit={handleSaveDay}
        className="glass-card rounded-t-3xl sm:rounded-3xl max-w-md w-full p-4 sm:p-5 max-h-[calc(100dvh-max(0.75rem,env(safe-area-inset-top,0px)))] sm:max-h-[90vh] overflow-y-auto overflow-x-hidden touch-pan-y space-y-4 animate-sheetUp"
      >
        <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-white/25 mx-auto sm:hidden cursor-grab" />

        <div className="flex items-center justify-between pb-3 border-b border-slate-200/70 dark:border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-600 dark:text-[#FACC15] border border-amber-500/30 flex items-center justify-center">
              <Dumbbell className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-semibold text-slate-900 dark:text-white text-sm">
                {isVI ? 'Ghi nhận Tập luyện' : 'Log Workouts'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                {sessions.length} {isVI ? 'buổi' : 'sessions'} · {formatWorkoutDurationHMS(totalSec)} · {totalKcal} kcal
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

        {/* Date & WHOOP Quick Pull */}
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

        {/* Session List for Selected Date */}
        {sessions.length > 0 && (
          <div className="space-y-1.5 max-h-40 overflow-y-auto pr-0.5">
            {sessions.map(s => (
              <div
                key={s.id}
                className="glass-subcard rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="font-semibold text-slate-900 dark:text-white truncate">
                      {s.sportName}
                    </span>
                    {s.source && (
                      <span className="text-[9px] font-semibold uppercase px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-[#FACC15]">
                        {s.source}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums font-mono">
                    {formatWorkoutDurationHMS(s.durationSeconds)} · {s.calories} kcal
                    {s.note ? ` · ${s.note}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => startEditSession(s)}
                    className="p-1.5 rounded-lg glass-btn text-amber-600 dark:text-[#FACC15]"
                    title={isVI ? 'Sửa' : 'Edit'}
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSessions(prev => prev.filter(item => item.id !== s.id))}
                    className="p-1.5 rounded-lg glass-btn text-slate-400 hover:text-rose-500"
                    title={isVI ? 'Xóa' : 'Delete'}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Session Builder */}
        <div className="glass-subcard rounded-2xl p-3 space-y-3">
          <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {PRESET_SPORTS.map(sp => (
              <button
                key={sp.id}
                type="button"
                onClick={() => setSportName(isVI ? sp.vi : sp.en)}
                className={`px-2.5 py-1 rounded-lg text-[10px] whitespace-nowrap flex-shrink-0 transition ${
                  sportName === (isVI ? sp.vi : sp.en) || sportName === sp.id
                    ? 'glass-btn-primary font-semibold'
                    : 'glass-btn text-slate-600 dark:text-slate-300'
                }`}
              >
                {isVI ? sp.vi : sp.en}
              </button>
            ))}
          </div>

          <input
            type="text"
            value={sportName}
            onChange={e => setSportName(e.target.value)}
            placeholder={isVI ? 'Tên môn / hoạt động' : 'Activity name'}
            className="w-full glass-card rounded-xl px-3 py-2 text-xs font-medium text-slate-900 dark:text-white"
          />

          <div className="grid grid-cols-4 gap-2">
            <div>
              <input
                ref={hoursRef}
                type="text"
                inputMode="numeric"
                maxLength={2}
                value={hours}
                onFocus={e => e.target.select()}
                onChange={e => handleHoursChange(e.target.value)}
                onKeyDown={e => handleTimeKeyDown(e, 'hours')}
                className="w-full glass-card rounded-xl px-2 py-2 text-xs font-semibold text-center text-slate-900 dark:text-white tabular-nums"
              />
              <span className="block text-[10px] text-center text-slate-400 mt-0.5">{isVI ? 'Giờ' : 'Hr'}</span>
            </div>
            <div>
              <input
                ref={minutesRef}
                type="text"
                inputMode="numeric"
                maxLength={2}
                value={minutes}
                onFocus={e => e.target.select()}
                onChange={e => handleMinutesChange(e.target.value)}
                onKeyDown={e => handleTimeKeyDown(e, 'minutes')}
                className="w-full glass-card rounded-xl px-2 py-2 text-xs font-semibold text-center text-slate-900 dark:text-white tabular-nums"
              />
              <span className="block text-[10px] text-center text-slate-400 mt-0.5">{isVI ? 'Phút' : 'Min'}</span>
            </div>
            <div>
              <input
                ref={secondsRef}
                type="text"
                inputMode="numeric"
                maxLength={2}
                value={seconds}
                onFocus={e => e.target.select()}
                onChange={e => handleSecondsChange(e.target.value)}
                onKeyDown={e => handleTimeKeyDown(e, 'seconds')}
                className="w-full glass-card rounded-xl px-2 py-2 text-xs font-semibold text-center text-slate-900 dark:text-white tabular-nums"
              />
              <span className="block text-[10px] text-center text-slate-400 mt-0.5">{isVI ? 'Giây' : 'Sec'}</span>
            </div>
            <div>
              <input
                type="text"
                inputMode="numeric"
                value={calories}
                onFocus={e => e.target.select()}
                onChange={e => setCalories(normalizeDecimalDraft(e.target.value, false))}
                className="w-full glass-card rounded-xl px-2 py-2 text-xs font-semibold text-center text-amber-600 dark:text-[#FACC15] tabular-nums"
              />
              <span className="block text-[10px] text-center text-slate-400 mt-0.5">kcal</span>
            </div>
          </div>

          <input
            type="text"
            value={note}
            onChange={e => setNote(e.target.value)}
            placeholder={isVI ? 'Ghi chú buổi tập (tùy chọn)' : 'Session note (optional)'}
            className="w-full glass-card rounded-xl px-3 py-1.5 text-xs text-slate-900 dark:text-white"
          />

          <button
            type="button"
            onClick={handleAddOrUpdateSession}
            className="w-full py-2 rounded-xl glass-btn text-amber-600 dark:text-[#FACC15] text-xs font-semibold flex items-center justify-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>
              {editingSessionId
                ? (isVI ? 'Cập nhật buổi này' : 'Update Session')
                : (isVI ? 'Thêm buổi tập vào ngày' : 'Add Session to Day')}
            </span>
          </button>
        </div>

        {/* Sticky Footer */}
        <div className="pt-1 flex gap-2 sticky bottom-0">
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
            <span>{isVI ? 'Lưu tập luyện' : 'Save Workouts'}</span>
          </button>
        </div>
      </form>
    </div>
  );

  if (typeof document === 'undefined') return modalNode;
  return createPortal(modalNode, document.body);
};
