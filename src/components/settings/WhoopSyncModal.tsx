import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Activity,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Clock,
  LogOut,
  Watch,
  Flame,
  Dumbbell,
} from 'lucide-react';
import { DailyLog, Language } from '../../types/health';
import { fetchWhoopDays, applyWhoopMetricsToLogs, disconnectWhoop, getWhoopLastSyncTime, WhoopUser, checkWhoopAuthStatus, startWhoopSignIn } from '../../services/whoopService';
import { copyToClipboard } from './CloudSyncModal';
import { useSwipeDownToDismiss, MODAL_PORTAL_ISOLATION_PROPS } from '../../hooks/useSwipeDownToDismiss';

interface WhoopSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
  whoopConnected: boolean;
  whoopUser: WhoopUser | null;
  onWhoopSynced: (activeLogs: DailyLog[], user?: WhoopUser | null) => void;
  onDisconnectWhoop: () => Promise<void> | void;
  language?: Language;
}

export const WhoopSyncModal: React.FC<WhoopSyncModalProps> = ({
  isOpen,
  onClose,
  whoopConnected,
  whoopUser,
  onWhoopSynced,
  onDisconnectWhoop,
  language = 'vi',
}) => {
  const isVI = language === 'vi';
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [redirectUri, setRedirectUri] = useState('');
  const [copiedRedirect, setCopiedRedirect] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [daysRange, setDaysRange] = useState<number>(14);
  const [rangeMode, setRangeMode] = useState<'days' | 'custom'>('days');
  const [customStartDate, setCustomStartDate] = useState<string>('2026-08-01');
  const [customEndDate, setCustomEndDate] = useState<string>('2026-10-31');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [lastSync, setLastSync] = useState<string | null>(getWhoopLastSyncTime());
  const { scrollContainerRef, sheetStyle, touchHandlers } = useSwipeDownToDismiss({ onClose });

  const refreshStatus = async () => {
    setIsChecking(true);
    const st = await checkWhoopAuthStatus();
    setConfigured(st.configured);
    setRedirectUri(
      st.redirectUri || (typeof window !== 'undefined' ? `${window.location.origin}/api/whoop-auth?action=callback` : '')
    );
    setIsChecking(false);
  };

  useEffect(() => {
    if (isOpen) {
      setErrorMsg('');
      setStatusMsg('');
      setLastSync(getWhoopLastSyncTime());
      refreshStatus();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleConnect = async () => {
    setErrorMsg('');
    setStatusMsg('');
    setIsConnecting(true);
    const res = await startWhoopSignIn();
    if (res.redirected) return;
    setIsConnecting(false);

    if (!res.success) {
      setErrorMsg(res.error || 'Không thể kết nối WHOOP.');
      return;
    }

    await handleSyncNow(res.user);
  };

  const handleSyncNow = async (overrideUser?: WhoopUser | null) => {
    setErrorMsg('');
    setStatusMsg('');
    if (rangeMode === 'custom') {
      if (!customStartDate || !customEndDate || customStartDate > customEndDate) {
        setErrorMsg(
          isVI
            ? 'Ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc.'
            : 'Start date must be on or before end date.'
        );
        return;
      }
    }
    setIsSyncing(true);
    const res = await fetchWhoopDays(
      rangeMode === 'custom'
        ? { startDate: customStartDate, endDate: customEndDate }
        : daysRange
    );
    setIsSyncing(false);

    if (!res.success || !res.days) {
      setErrorMsg(res.error || 'Không thể lấy dữ liệu từ WHOOP.');
      return;
    }

    const applied = applyWhoopMetricsToLogs(res.days);
    setLastSync(res.syncedAt || new Date().toISOString());
    onWhoopSynced(applied.activeLogs, overrideUser || res.user || whoopUser);
    setStatusMsg(
      isVI
        ? `Đã đồng bộ ${res.days.length} ngày từ WHOOP (${applied.updatedCount} ngày được cập nhật).`
        : `Synced ${res.days.length} days from WHOOP (${applied.updatedCount} updated).`
    );
  };

  const handleDisconnect = async () => {
    await disconnectWhoop();
    await onDisconnectWhoop();
    setStatusMsg('');
    setErrorMsg('');
  };

  const modalContent = (
    <div
      {...MODAL_PORTAL_ISOLATION_PROPS}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 nf-modal-backdrop backdrop-blur-md animate-fadeIn"
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={scrollContainerRef}
        style={sheetStyle}
        {...touchHandlers}
        className="glass-card rounded-t-3xl sm:rounded-3xl max-w-md w-full p-5 shadow-2xl relative max-h-[calc(100dvh-max(0.75rem,env(safe-area-inset-top,0px)))] sm:max-h-[90vh] overflow-y-auto overflow-x-hidden overscroll-contain animate-sheetUp"
      >
        <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-white/25 mx-auto mb-3 sm:hidden cursor-grab" />
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-full glass-btn text-slate-500 dark:text-slate-300 transition"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Header */}
        <div className="flex items-center gap-3 mb-4 pr-8">
          <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-[#34D399] shadow-sm flex-shrink-0">
            <Watch className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">WHOOP Sync</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
              {isVI
                ? 'Tự động lấy Thời gian tập, Calo tập & Tổng Calo tiêu hao (TDEE)'
                : 'Auto-import Workout Duration, Burn & Daily TDEE'}
            </p>
          </div>
        </div>

        {whoopConnected ? (
          <div className="glass-subcard rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-[#34D399] bg-emerald-500/15 px-2.5 py-1 rounded-full border border-emerald-500/30">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {isVI ? 'Đã kết nối WHOOP' : 'WHOOP Connected'}
              </span>
              {lastSync && (
                <span className="text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-1 font-medium tabular-nums">
                  <Clock className="w-3 h-3" />
                  {new Date(lastSync).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}{' '}
                  {new Date(lastSync).toLocaleDateString()}
                </span>
              )}
            </div>

            {whoopUser && (
              <div className="glass-card rounded-xl p-3 flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white">{whoopUser.name || 'WHOOP Member'}</p>
                  {whoopUser.email && <p className="text-[11px] text-slate-500 dark:text-slate-400">{whoopUser.email}</p>}
                </div>
                <Activity className="w-5 h-5 text-emerald-600 dark:text-[#34D399]" />
              </div>
            )}

            <div className="space-y-2">
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                {isVI ? 'Khoảng thời gian lấy dữ liệu:' : 'Sync range:'}
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {[7, 14, 30, 90, 180].map(d => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => {
                      setRangeMode('days');
                      setDaysRange(d);
                    }}
                    className={`py-1.5 rounded-xl text-xs transition ${
                      rangeMode === 'days' && daysRange === d
                        ? 'glass-btn-primary font-semibold'
                        : 'glass-btn text-slate-600 dark:text-slate-300 font-medium'
                    }`}
                  >
                    {d} {isVI ? 'ngày' : 'days'}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setRangeMode('custom')}
                  className={`py-1.5 rounded-xl text-xs transition ${
                    rangeMode === 'custom'
                      ? 'glass-btn-primary font-semibold'
                      : 'glass-btn text-slate-600 dark:text-slate-300 font-medium'
                  }`}
                >
                  {isVI ? 'Chọn ngày' : 'Custom'}
                </button>
              </div>

              {rangeMode === 'custom' && (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div>
                    <label className="block text-[10px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                      {isVI ? 'Từ ngày' : 'From'}
                    </label>
                    <input
                      type="date"
                      value={customStartDate}
                      max={customEndDate}
                      onChange={e => setCustomStartDate(e.target.value)}
                      className="w-full glass-card rounded-xl px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                      {isVI ? 'Đến ngày' : 'To'}
                    </label>
                    <input
                      type="date"
                      value={customEndDate}
                      min={customStartDate}
                      onChange={e => setCustomEndDate(e.target.value)}
                      className="w-full glass-card rounded-xl px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={isSyncing}
              onClick={() => handleSyncNow()}
              className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? (isVI ? 'Đang lấy dữ liệu WHOOP...' : 'Syncing WHOOP...') : (isVI ? 'Đồng bộ dữ liệu WHOOP ngay' : 'Sync WHOOP Now')}</span>
            </button>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={handleDisconnect}
                className="text-xs font-semibold text-rose-600 dark:text-[#FB7185] hover:opacity-80 flex items-center gap-1"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{isVI ? 'Ngắt kết nối WHOOP' : 'Disconnect WHOOP'}</span>
              </button>
            </div>
          </div>
        ) : configured === false ? (
          <div className="glass-subcard rounded-2xl p-4 space-y-3">
            <div className="flex items-start gap-2 bg-amber-500/12 border border-amber-500/30 rounded-xl p-3 text-amber-800 dark:text-[#FACC15] text-[11px] leading-relaxed">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Cần tạo WHOOP Developer App (1 lần duy nhất)</p>
                <ol className="list-decimal ml-4 mt-1 space-y-1">
                  <li>
                    Mở <strong>developer-dashboard.whoop.com</strong> → tạo App mới (OAuth 2.0).
                  </li>
                  <li>
                    Dán Redirect URI bên dưới vào mục Redirect URLs và bật quyền{' '}
                    <code>read:cycles</code>, <code>read:workout</code>, <code>read:profile</code>,{' '}
                    <code>offline</code>.
                  </li>
                  <li>
                    Thêm 2 biến <code>WHOOP_CLIENT_ID</code> và <code>WHOOP_CLIENT_SECRET</code> lên Vercel rồi Redeploy.
                  </li>
                </ol>
              </div>
            </div>

            {redirectUri && (
              <div className="glass-card rounded-xl p-2.5 space-y-1.5">
                <span className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase">
                  WHOOP Redirect URI:
                </span>
                <div className="flex items-center gap-1.5">
                  <code className="text-[10px] glass-subcard px-2 py-1 rounded-lg text-slate-700 dark:text-slate-200 font-mono truncate flex-1">
                    {redirectUri}
                  </code>
                  <button
                    type="button"
                    onClick={() => {
                      if (copyToClipboard(redirectUri)) {
                        setCopiedRedirect(true);
                        setTimeout(() => setCopiedRedirect(false), 2500);
                      }
                    }}
                    className="px-2.5 py-1 rounded-lg glass-btn-primary text-[10px] font-semibold flex-shrink-0"
                  >
                    {copiedRedirect ? 'Đã chép' : 'Copy'}
                  </button>
                </div>
              </div>
            )}

            <button
              type="button"
              disabled={isChecking}
              onClick={refreshStatus}
              className="w-full py-2 px-3 rounded-xl glass-btn text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isChecking ? 'animate-spin' : ''}`} />
              <span>Kiểm tra lại cấu hình</span>
            </button>
          </div>
        ) : (
          <div className="glass-subcard rounded-2xl p-4 space-y-3">
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="glass-card rounded-xl p-2.5 flex items-center gap-2">
                <Dumbbell className="w-4 h-4 text-emerald-600 dark:text-[#34D399] flex-shrink-0" />
                <span className="font-semibold text-slate-800 dark:text-slate-100">
                  {isVI ? 'Thời gian & Calo tập' : 'Workout & Burn'}
                </span>
              </div>
              <div className="glass-card rounded-xl p-2.5 flex items-center gap-2">
                <Flame className="w-4 h-4 text-rose-600 dark:text-[#FB7185] flex-shrink-0" />
                <span className="font-semibold text-slate-800 dark:text-slate-100">
                  {isVI ? 'Tổng Calo tiêu hao' : 'Daily TDEE'}
                </span>
              </div>
            </div>

            <button
              type="button"
              disabled={isConnecting || isChecking}
              onClick={handleConnect}
              className="w-full py-3 px-4 rounded-xl glass-btn-primary text-xs font-bold flex items-center justify-center gap-2 shadow-sm disabled:opacity-50"
            >
              {isConnecting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Watch className="w-4 h-4" />}
              <span>{isVI ? 'Đăng nhập & Liên kết WHOOP' : 'Connect WHOOP Account'}</span>
            </button>
          </div>
        )}

        {statusMsg && (
          <div className="mt-3 p-3 bg-emerald-500/12 border border-emerald-500/30 text-emerald-700 dark:text-[#34D399] rounded-xl text-xs font-semibold flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>{statusMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div className="mt-3 p-3 bg-amber-500/12 border border-amber-500/30 text-amber-800 dark:text-[#FACC15] rounded-xl text-xs font-semibold flex items-start gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>
    </div>
  );

  if (typeof document === 'undefined') return modalContent;
  return createPortal(modalContent, document.body);
};
