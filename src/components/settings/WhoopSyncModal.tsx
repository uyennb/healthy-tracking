import React, { useState, useEffect } from 'react';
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
import {
  WhoopUser,
  checkWhoopAuthStatus,
  startWhoopSignIn,
  fetchWhoopDays,
  applyWhoopMetricsToLogs,
  disconnectWhoop,
  getWhoopLastSyncTime,
} from '../../services/whoopService';
import { copyToClipboard } from './CloudSyncModal';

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
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [lastSync, setLastSync] = useState<string | null>(getWhoopLastSyncTime());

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
    setIsSyncing(true);
    const res = await fetchWhoopDays(daysRange);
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white rounded-3xl max-w-md w-full p-5 shadow-2xl border border-slate-100 relative max-h-[90vh] overflow-y-auto">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 transition"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="flex items-center gap-3 mb-4">
          <div className="w-12 h-12 rounded-2xl bg-slate-900 flex items-center justify-center text-emerald-400 shadow-md">
            <Watch className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-lg font-black text-slate-800">WHOOP Sync</h3>
            <p className="text-xs text-slate-500 font-medium">
              {isVI
                ? 'Tự động lấy Thời gian tập, Calo tập & Tổng Calo tiêu hao (TDEE)'
                : 'Auto-import Workout Duration, Burn & Daily TDEE'}
            </p>
          </div>
        </div>

        {whoopConnected ? (
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 bg-emerald-100 px-2.5 py-1 rounded-full border border-emerald-300/70">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                {isVI ? 'Đã kết nối WHOOP' : 'WHOOP Connected'}
              </span>
              {lastSync && (
                <span className="text-[10px] text-slate-500 flex items-center gap-1 font-medium">
                  <Clock className="w-3 h-3" />
                  {new Date(lastSync).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}{' '}
                  {new Date(lastSync).toLocaleDateString()}
                </span>
              )}
            </div>

            {whoopUser && (
              <div className="bg-white rounded-xl p-3 border border-slate-200 flex items-center justify-between">
                <div>
                  <p className="text-xs font-extrabold text-slate-800">{whoopUser.name || 'WHOOP Member'}</p>
                  {whoopUser.email && <p className="text-[11px] text-slate-500">{whoopUser.email}</p>}
                </div>
                <Activity className="w-5 h-5 text-emerald-600" />
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold text-slate-600">
                {isVI ? 'Khoảng thời gian lấy dữ liệu:' : 'Sync range:'}
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {[7, 14, 30].map(d => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDaysRange(d)}
                    className={`py-1.5 rounded-xl text-xs font-bold border transition ${
                      daysRange === d
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-600 border-slate-200'
                    }`}
                  >
                    {d} {isVI ? 'ngày' : 'days'}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              disabled={isSyncing}
              onClick={() => handleSyncNow()}
              className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-sm disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? 'Đang lấy dữ liệu WHOOP...' : 'Đồng bộ dữ liệu WHOOP ngay'}</span>
            </button>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={handleDisconnect}
                className="text-xs font-bold text-rose-600 hover:text-rose-800 flex items-center gap-1"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{isVI ? 'Ngắt kết nối WHOOP' : 'Disconnect WHOOP'}</span>
              </button>
            </div>
          </div>
        ) : configured === false ? (
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
            <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-xl p-3 text-amber-900 text-[11px] leading-relaxed">
              <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-extrabold">Cần tạo WHOOP Developer App (1 lần duy nhất)</p>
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
              <div className="bg-white border border-slate-200 rounded-xl p-2.5 space-y-1.5">
                <span className="block text-[10px] font-bold text-slate-500 uppercase">
                  WHOOP Redirect URI:
                </span>
                <div className="flex items-center gap-1.5">
                  <code className="text-[10px] bg-slate-100 px-2 py-1 rounded-lg text-slate-700 font-mono truncate flex-1">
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
                    className="px-2.5 py-1 rounded-lg bg-slate-800 text-white text-[10px] font-bold flex-shrink-0"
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
              className="w-full py-2 px-3 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-bold flex items-center justify-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isChecking ? 'animate-spin' : ''}`} />
              <span>Kiểm tra lại cấu hình</span>
            </button>
          </div>
        ) : (
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="bg-white border border-slate-200 rounded-xl p-2.5 flex items-center gap-2">
                <Dumbbell className="w-4 h-4 text-purple-600 flex-shrink-0" />
                <span className="font-bold text-slate-700">Thời gian & Calo tập</span>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-2.5 flex items-center gap-2">
                <Flame className="w-4 h-4 text-rose-600 flex-shrink-0" />
                <span className="font-bold text-slate-700">Tổng Calo tiêu hao</span>
              </div>
            </div>

            <button
              type="button"
              disabled={isConnecting || isChecking}
              onClick={handleConnect}
              className="w-full py-3 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-sm disabled:opacity-50"
            >
              {isConnecting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Watch className="w-4 h-4 text-emerald-400" />}
              <span>{isVI ? 'Đăng nhập & Liên kết WHOOP' : 'Connect WHOOP Account'}</span>
            </button>
          </div>
        )}

        {statusMsg && (
          <div className="mt-3 p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-semibold flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
            <span>{statusMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div className="mt-3 p-3 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl text-xs font-semibold flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>
    </div>
  );
};
