import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Cloud,
  Copy,
  Check,
  QrCode,
  RefreshCw,
  ArrowRight,
  ShieldCheck,
  Link,
  Download,
  Upload,
  AlertCircle,
  CheckCircle2,
  Clock,
  LogOut,
  ChevronDown,
  HardDrive,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useSwipeDownToDismiss, MODAL_PORTAL_ISOLATION_PROPS } from '../../hooks/useSwipeDownToDismiss';
import { Language, DailyLog, UserProfile, SyncStatus } from '../../types/health';
import {
  exportFullBackup,
  importFullBackup,
  applyRestoredBackupMetadata,
  getAllStoredLogsWithTombstones,
  getStoredSyncToken,
  saveSyncToken,
  saveLogsWithTombstones,
  saveProfile,
} from '../../utils/storageUtils';
import {
  formatDisplayCode,
  normalizeSyncCode,
  pushDataToCloud,
  pullFromCloud,
  decodeDataFromBase64,
} from '../../services/cloudSyncService';
import {
  GoogleUser,
  checkGoogleDriveAuthStatus,
  startGoogleDriveSignIn,
  pushToGoogleDrive,
  pullFromGoogleDrive,
  syncWithGoogleDrive,
} from '../../services/googleDriveService';

export function copyToClipboard(text: string): boolean {
  if (!text) return false;
  try {
    const textArea = document.createElement('textarea');
    textArea.value = text;
    textArea.style.position = 'fixed';
    textArea.style.top = '0';
    textArea.style.left = '0';
    textArea.style.width = '2em';
    textArea.style.height = '2em';
    textArea.style.padding = '0';
    textArea.style.border = 'none';
    textArea.style.outline = 'none';
    textArea.style.boxShadow = 'none';
    textArea.style.background = 'transparent';
    document.body.appendChild(textArea);

    textArea.focus();
    textArea.select();

    const range = document.createRange();
    range.selectNodeContents(textArea);
    const selection = window.getSelection();
    if (selection) {
      selection.removeAllRanges();
      selection.addRange(range);
    }
    textArea.setSelectionRange(0, 999999);

    const successful = document.execCommand('copy');
    document.body.removeChild(textArea);
    if (successful) return true;
  } catch (err) {
    console.warn('execCommand copy failed:', err);
  }

  if (navigator.clipboard) {
    try {
      navigator.clipboard.writeText(text);
      return true;
    } catch (err) {
      console.warn('Clipboard API error:', err);
    }
  }

  return false;
}

const GoogleGIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
    />
    <path
      fill="#34A853"
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
    />
    <path
      fill="#FBBC05"
      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
    />
    <path
      fill="#EA4335"
      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
    />
  </svg>
);

interface CloudSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
  syncCode: string;
  onConnectSync: (code: string, cloudData?: { logs: DailyLog[]; profile: UserProfile }) => void;
  onDisconnectSync: () => void;
  gdriveConnected: boolean;
  gdriveUser: GoogleUser | null;
  gdriveNeedsReauth?: boolean;
  onGoogleDriveSynced: (data: { logs: DailyLog[]; profile: UserProfile; updatedAt?: string; user?: GoogleUser | null }) => void;
  onDisconnectGoogleDrive: () => Promise<void> | void;
  logs: DailyLog[];
  profile: UserProfile;
  syncStatus?: SyncStatus;
  lastSyncTime?: string | null;
  language?: Language;
}

export const CloudSyncModal: React.FC<CloudSyncModalProps> = ({
  isOpen,
  onClose,
  syncCode,
  onConnectSync,
  onDisconnectSync,
  gdriveConnected,
  gdriveUser,
  gdriveNeedsReauth = false,
  onGoogleDriveSynced,
  onDisconnectGoogleDrive,
  profile,
  syncStatus = 'synced',
  lastSyncTime,
  language = 'vi',
}) => {
  const [inputCode, setInputCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedRedirect, setCopiedRedirect] = useState(false);
  const [pushed, setPushed] = useState(false);
  const [pulled, setPulled] = useState(false);

  // Loading states
  const [isPushing, setIsPushing] = useState(false);
  const [isPulling, setIsPulling] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isCheckingStatus, setIsCheckingStatus] = useState(false);
  const [isSigningInGoogle, setIsSigningInGoogle] = useState(false);

  const [oauthConfigured, setOauthConfigured] = useState<boolean | null>(null);
  const [redirectUri, setRedirectUri] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState('');
  const [showQR, setShowQR] = useState(false);
  const { scrollContainerRef, sheetStyle, touchHandlers } = useSwipeDownToDismiss({ onClose });

  const isVI = language === 'vi';
  const displayCode = formatDisplayCode(syncCode);
  const syncToken = getStoredSyncToken();
  const currentUrl = typeof window !== 'undefined' ? window.location.origin : '';
  const cleanUrl = displayCode
    ? `${currentUrl}?sync=${encodeURIComponent(displayCode)}&token=${encodeURIComponent(syncToken)}`
    : currentUrl;

  const isStandalonePWA =
    typeof window !== 'undefined' &&
    Boolean((window.navigator as any).standalone || window.matchMedia?.('(display-mode: standalone)').matches);

  const refreshOAuthConfigStatus = async () => {
    setIsCheckingStatus(true);
    const status = await checkGoogleDriveAuthStatus();
    setOauthConfigured(status.configured);
    setRedirectUri(
      status.redirectUri || (typeof window !== 'undefined' ? `${window.location.origin}/api/google-auth?action=callback` : '')
    );
    setIsCheckingStatus(false);
  };

  useEffect(() => {
    if (isOpen) {
      setErrorMsg('');
      refreshOAuthConfigStatus();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const formatTimeStr = (isoString?: string | null) => {
    if (!isoString) return isVI ? 'Chưa đồng bộ' : 'Not synced yet';
    try {
      const d = new Date(isoString);
      if (isNaN(d.getTime())) return isoString;
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' ' + d.toLocaleDateString();
    } catch {
      return isoString;
    }
  };

  // --- Google Drive Handlers ---
  const handleGoogleSignIn = async () => {
    setErrorMsg('');
    setIsSigningInGoogle(true);
    try {
      const authRes = await startGoogleDriveSignIn();
      if (authRes.redirected) {
        return; // Browser navigating away
      }
      if (!authRes.success) {
        setIsSigningInGoogle(false);
        setErrorMsg(authRes.error || (isVI ? 'Đăng nhập Google thất bại.' : 'Google sign-in failed.'));
        return;
      }

      const allLogs = getAllStoredLogsWithTombstones();
      const syncRes = await syncWithGoogleDrive(allLogs, profile, false);
      setIsSigningInGoogle(false);

      if (syncRes.success && syncRes.logs) {
        onGoogleDriveSynced({
          logs: syncRes.logs,
          profile: syncRes.profile || profile,
          updatedAt: syncRes.updatedAt,
          user: authRes.user || gdriveUser,
        });
        setPushed(true);
        setTimeout(() => setPushed(false), 2500);
      } else {
        setErrorMsg(syncRes.error || (isVI ? 'Không thể đồng bộ Google Drive.' : 'Google Drive sync failed.'));
      }
    } catch (err: any) {
      setIsSigningInGoogle(false);
      setErrorMsg(err?.message || (isVI ? 'Lỗi kết nối Google Drive.' : 'Google Drive connection error.'));
    }
  };

  const handleGooglePush = async () => {
    setIsPushing(true);
    setErrorMsg('');
    try {
      const allLogs = getAllStoredLogsWithTombstones();
      const res = await pushToGoogleDrive(allLogs, profile);
      setIsPushing(false);
      if (res.success && res.logs) {
        onGoogleDriveSynced({
          logs: res.logs,
          profile: res.profile || profile,
          updatedAt: res.updatedAt,
          user: gdriveUser,
        });
        setPushed(true);
        setTimeout(() => setPushed(false), 2500);
      } else {
        setErrorMsg(res.error || (isVI ? 'Lỗi đẩy dữ liệu lên Google Drive.' : 'Failed to push to Google Drive.'));
      }
    } catch (err: any) {
      setIsPushing(false);
      setErrorMsg(err?.message || (isVI ? 'Lỗi kết nối Google Drive.' : 'Google Drive error.'));
    }
  };

  const handleGooglePull = async () => {
    setIsPulling(true);
    setErrorMsg('');
    try {
      const allLogs = getAllStoredLogsWithTombstones();
      const res = await pullFromGoogleDrive(allLogs, profile);
      setIsPulling(false);
      if (res.success && res.logs) {
        onGoogleDriveSynced({
          logs: res.logs,
          profile: res.profile || profile,
          updatedAt: res.updatedAt,
          user: gdriveUser,
        });
        setPulled(true);
        setTimeout(() => setPulled(false), 2500);
      } else {
        setErrorMsg(res.error || (isVI ? 'Không thể tải dữ liệu từ Google Drive.' : 'Failed to pull from Google Drive.'));
      }
    } catch (err: any) {
      setIsPulling(false);
      setErrorMsg(err?.message || (isVI ? 'Lỗi kết nối Google Drive.' : 'Google Drive error.'));
    }
  };

  // --- Legacy Upstash Handlers (Secondary Fallback) ---
  const handleManualPush = async () => {
    if (!syncCode) return;
    setIsPushing(true);
    setErrorMsg('');
    try {
      const allLogs = getAllStoredLogsWithTombstones();
      const res = await pushDataToCloud(syncCode, allLogs, profile);
      setIsPushing(false);
      if (res.success && res.data) {
        onConnectSync(syncCode, { logs: res.data.logs, profile: res.data.profile });
        setPushed(true);
        setTimeout(() => setPushed(false), 2500);
      } else {
        setErrorMsg(
          res.isAuthError
            ? (isVI
                ? 'Thiết bị này chưa được ghép nối đúng. Hãy dùng Link đồng bộ có Token từ thiết bị chính (hoặc quét mã QR).'
                : 'This device is not paired with the correct token.')
            : (res.error || (isVI ? 'Lỗi kết nối máy chủ Cloud.' : 'Cloud server error.'))
        );
      }
    } catch (err: any) {
      setIsPushing(false);
      setErrorMsg(err?.message || (isVI ? 'Lỗi kết nối máy chủ Cloud.' : 'Cloud server error.'));
    }
  };

  const handleManualPull = async () => {
    if (!syncCode) return;
    setIsPulling(true);
    setErrorMsg('');
    try {
      const allLogs = getAllStoredLogsWithTombstones();
      const res = await pullFromCloud(syncCode, allLogs, profile);
      setIsPulling(false);
      if (res.success && res.logs) {
        onConnectSync(syncCode, { logs: res.logs, profile: res.profile || profile });
        setPulled(true);
        setTimeout(() => setPulled(false), 2500);
      } else {
        setErrorMsg(
          res.isAuthError
            ? (isVI
                ? 'Thiết bị này chưa được ghép nối đúng. Hãy dùng Link đồng bộ có Token từ thiết bị chính (hoặc quét mã QR).'
                : 'This device is not paired with the correct token.')
            : (res.error || (isVI ? 'Chưa tìm thấy dữ liệu trên Cloud cho mã kết nối này.' : 'No Cloud data found.'))
        );
      }
    } catch (err: any) {
      setIsPulling(false);
      setErrorMsg(err?.message || (isVI ? 'Lỗi kết nối máy chủ Cloud.' : 'Cloud server error.'));
    }
  };

  const handleConnectExistingCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputCode.trim();
    if (!trimmed) return;

    setErrorMsg('');

    let extractedCode = '';
    let extractedToken = '';

    if (trimmed.includes('http') || trimmed.includes('?')) {
      try {
        const urlObj = new URL(trimmed.startsWith('http') ? trimmed : `https://example.com/${trimmed}`);
        extractedCode = urlObj.searchParams.get('sync') || '';
        extractedToken = urlObj.searchParams.get('token') || '';

        const dataParam = urlObj.searchParams.get('d') || urlObj.searchParams.get('data');
        if (dataParam) {
          const decoded = decodeDataFromBase64(dataParam);
          if (decoded && decoded.logs && decoded.logs.length > 0) {
            if (extractedToken) saveSyncToken(extractedToken);
            if (extractedCode) {
              onConnectSync(formatDisplayCode(extractedCode), {
                logs: decoded.logs,
                profile: decoded.profile || profile,
              });
            } else if (syncCode) {
              onConnectSync(syncCode, {
                logs: decoded.logs,
                profile: decoded.profile || profile,
              });
            } else {
              saveLogsWithTombstones(decoded.logs);
              if (decoded.profile) saveProfile(decoded.profile);
            }
            setInputCode('');
            return;
          }
        }
      } catch {}
    }

    const codeToUse = extractedCode || trimmed;
    const cleanDigits = normalizeSyncCode(codeToUse);

    if (!cleanDigits || cleanDigits.length < 4) {
      setErrorMsg(isVI ? 'Vui lòng dán link đồng bộ hợp lệ.' : 'Please paste a valid sync link.');
      return;
    }

    if (extractedToken) {
      saveSyncToken(extractedToken);
    }

    const formattedCode = formatDisplayCode(cleanDigits);
    setIsConnecting(true);

    try {
      const allLogs = getAllStoredLogsWithTombstones();
      const res = await pullFromCloud(cleanDigits, allLogs, profile, extractedToken || undefined);
      setIsConnecting(false);

      if (res.success && res.logs) {
        onConnectSync(formattedCode, { logs: res.logs, profile: res.profile || profile });
        setInputCode('');
      } else {
        setErrorMsg(
          res.isAuthError
            ? (isVI
                ? 'Thiết bị này chưa được ghép nối đúng. Hãy dùng Link đồng bộ có Token từ thiết bị chính (hoặc quét mã QR).'
                : 'This device is not paired with the correct token.')
            : (res.error || (isVI ? 'Không thể kết nối với link này.' : 'Failed to connect with this link.'))
        );
      }
    } catch (err: any) {
      setIsConnecting(false);
      setErrorMsg(err?.message || (isVI ? 'Lỗi kết nối máy chủ Cloud.' : 'Cloud server error.'));
    }
  };

  const handleCopyCode = () => {
    if (!displayCode) return;
    if (copyToClipboard(displayCode)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleCopyLink = () => {
    if (copyToClipboard(cleanUrl)) {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    }
  };

  const handleCopyRedirectUri = () => {
    if (!redirectUri) return;
    if (copyToClipboard(redirectUri)) {
      setCopiedRedirect(true);
      setTimeout(() => setCopiedRedirect(false), 2500);
    }
  };

  const renderStatusBadge = () => {
    if (gdriveNeedsReauth) {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-800 bg-amber-100/80 px-2.5 py-1 rounded-full border border-amber-300/60">
          <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
          {isVI ? 'Cần đăng nhập lại' : 'Re-auth required'}
        </span>
      );
    }
    switch (syncStatus) {
      case 'syncing':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-800 bg-amber-100/80 px-2.5 py-1 rounded-full border border-amber-300/60">
            <RefreshCw className="w-3.5 h-3.5 text-amber-600 animate-spin" />
            {isVI ? 'Đang đồng bộ...' : 'Syncing...'}
          </span>
        );
      case 'error':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-800 bg-rose-100/80 px-2.5 py-1 rounded-full border border-rose-300/60">
            <AlertCircle className="w-3.5 h-3.5 text-rose-600" />
            {isVI ? 'Lỗi kết nối' : 'Sync Error'}
          </span>
        );
      case 'pending':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 bg-slate-100 px-2.5 py-1 rounded-full border border-slate-300">
            <Clock className="w-3.5 h-3.5 text-slate-500" />
            {isVI ? 'Có thay đổi cục bộ' : 'Pending changes'}
          </span>
        );
      case 'synced':
      default:
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 bg-emerald-100/80 px-2.5 py-1 rounded-full border border-emerald-300/60">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            {isVI ? 'Đã đồng bộ' : 'Synced'}
          </span>
        );
    }
  };

  const isAnyActionBusy = isPushing || isPulling || isConnecting || isSigningInGoogle;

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
        {/* Close Button */}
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
            <HardDrive className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {isVI ? 'Đồng bộ Google Drive' : 'Google Drive Sync'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
              {isVI ? 'Lưu an toàn vĩnh viễn trên Google Drive cá nhân' : 'Forever-free safe sync in your Google Drive'}
            </p>
          </div>
        </div>

        {/* PRIMARY SECTION: GOOGLE DRIVE SYNC */}
        <div className="mb-4">
          {gdriveConnected ? (
            <div className="bg-emerald-500/10 rounded-2xl p-4 border border-emerald-500/25 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                {renderStatusBadge()}
                <span className="text-[11px] font-semibold text-emerald-700 dark:text-[#34D399] flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {isVI ? 'AppData Riêng tư' : 'Private AppData'}
                </span>
              </div>

              {/* Connected Google User Info */}
              <div className="glass-card rounded-xl p-3 space-y-2.5">
                <div className="flex items-center gap-3">
                  {gdriveUser?.picture ? (
                    <img
                      src={gdriveUser.picture}
                      alt={gdriveUser.name || gdriveUser.email}
                      className="w-10 h-10 rounded-full border border-slate-200 dark:border-white/15 object-cover flex-shrink-0"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-emerald-500/20 text-emerald-700 dark:text-[#34D399] flex items-center justify-center font-bold text-sm flex-shrink-0">
                      {(gdriveUser?.email || 'G').charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {gdriveUser?.name || (isVI ? 'Tài khoản Google' : 'Google Account')}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium truncate">
                      {gdriveUser?.email || (isVI ? 'Đã liên kết Google Drive' : 'Google Drive Linked')}
                    </p>
                  </div>
                  <GoogleGIcon className="w-5 h-5 flex-shrink-0" />
                </div>

                {/* Last Sync Time */}
                <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium flex items-center gap-1 pt-2 border-t border-slate-200/70 dark:border-white/[0.08]">
                  <Clock className="w-3 h-3" />
                  <span>
                    {isVI ? 'Lần đồng bộ gần nhất:' : 'Last synced:'}{' '}
                    <strong className="text-slate-800 dark:text-slate-200">{formatTimeStr(lastSyncTime)}</strong>
                  </span>
                </div>

                {/* Reauth CTA if needed */}
                {gdriveNeedsReauth && (
                  <button
                    type="button"
                    disabled={isAnyActionBusy}
                    onClick={handleGoogleSignIn}
                    className="w-full flex items-center justify-center gap-2 py-2.5 px-3 bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold rounded-xl shadow-sm transition active:scale-95 disabled:opacity-50"
                  >
                    {isSigningInGoogle ? <RefreshCw className="w-4 h-4 animate-spin" /> : <GoogleGIcon className="w-4 h-4 bg-white rounded-full p-0.5" />}
                    <span>{isVI ? 'Kết nối lại Google Drive' : 'Reconnect Google Drive'}</span>
                  </button>
                )}

                {/* Main Push & Pull Buttons */}
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    disabled={isAnyActionBusy}
                    onClick={handleGooglePush}
                    className="flex items-center justify-center gap-1.5 text-xs font-bold py-2.5 px-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white shadow-sm transition active:scale-95 disabled:opacity-50"
                  >
                    {pushed ? (
                      <>
                        <Check className="w-4 h-4" />
                        <span>{isVI ? 'Đã đồng bộ!' : 'Synced!'}</span>
                      </>
                    ) : (
                      <>
                        {isPushing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                        <span>{isVI ? 'Đẩy lên Drive' : 'Push to Drive'}</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={isAnyActionBusy}
                    onClick={handleGooglePull}
                    className="flex items-center justify-center gap-1.5 text-xs font-bold py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition active:scale-95 disabled:opacity-50"
                  >
                    {pulled ? (
                      <>
                        <Check className="w-4 h-4" />
                        <span>{isVI ? 'Đã tải về!' : 'Downloaded!'}</span>
                      </>
                    ) : (
                      <>
                        {isPulling ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                        <span>{isVI ? 'Tải từ Drive' : 'Pull from Drive'}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] text-emerald-700 dark:text-[#34D399] font-semibold">
                  {isVI ? 'Tự động gộp an toàn giữa các máy' : 'Auto conflict-safe multi-device merge'}
                </span>
                <button
                  type="button"
                  onClick={() => onDisconnectGoogleDrive()}
                  className="text-xs font-semibold text-rose-600 dark:text-[#FB7185] hover:opacity-80 flex items-center gap-1 transition"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{isVI ? 'Đăng xuất' : 'Sign out'}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="glass-subcard rounded-2xl p-4 space-y-3">
              {oauthConfigured === false ? (
                <div className="space-y-2.5">
                  <div className="flex items-start gap-2 text-amber-800 dark:text-[#FACC15] bg-amber-500/12 border border-amber-500/30 rounded-xl p-2.5">
                    <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                    <div className="text-[11px] leading-relaxed">
                      <p className="font-bold">
                        {isVI ? 'Cần thiết lập Google OAuth trên Vercel (1 lần duy nhất)' : 'One-time Google OAuth setup on Vercel'}
                      </p>
                      <p className="mt-1">
                        {isVI
                          ? 'Tạo OAuth Client ID (Web application) trên Google Cloud Console và thêm 2 biến môi trường vào Vercel: GOOGLE_CLIENT_ID & GOOGLE_CLIENT_SECRET.'
                          : 'Create a Web OAuth Client ID on Google Cloud Console and add GOOGLE_CLIENT_ID & GOOGLE_CLIENT_SECRET on Vercel.'}
                      </p>
                    </div>
                  </div>

                  {redirectUri && (
                    <div className="glass-card rounded-xl p-2.5 space-y-1.5">
                      <span className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase">
                        Authorized Redirect URI:
                      </span>
                      <div className="flex items-center gap-1.5">
                        <code className="text-[10px] glass-subcard px-2 py-1 rounded-lg text-slate-700 dark:text-slate-200 font-mono truncate flex-1">
                          {redirectUri}
                        </code>
                        <button
                          type="button"
                          onClick={handleCopyRedirectUri}
                          className="px-2.5 py-1 rounded-lg glass-btn-primary text-[10px] font-semibold flex-shrink-0"
                        >
                          {copiedRedirect ? (isVI ? 'Đã chép' : 'Copied') : 'Copy'}
                        </button>
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={isCheckingStatus}
                    onClick={refreshOAuthConfigStatus}
                    className="w-full py-2 px-3 rounded-xl glass-btn text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isCheckingStatus ? 'animate-spin' : ''}`} />
                    <span>{isVI ? 'Kiểm tra lại cấu hình' : 'Re-check Configuration'}</span>
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex items-start gap-2.5">
                    <div className="w-9 h-9 rounded-xl glass-card flex items-center justify-center shadow-xs flex-shrink-0">
                      <GoogleGIcon className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-900 dark:text-white">
                        {isVI ? 'Đăng nhập Google để tự động đồng bộ' : 'Sign in with Google to auto-sync'}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                        {isVI
                          ? 'Dữ liệu được lưu vào thư mục ẩn riêng của ứng dụng trên Google Drive của bạn. Không lo mất dữ liệu hay hết hạn server.'
                          : 'Saved securely in your personal Google Drive AppData folder. Never expires or loses data.'}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isAnyActionBusy || isCheckingStatus}
                    onClick={handleGoogleSignIn}
                    className="w-full flex items-center justify-center gap-2.5 py-3 px-4 glass-btn text-slate-900 dark:text-white rounded-xl text-xs font-bold shadow-sm transition active:scale-[0.98] disabled:opacity-50"
                  >
                    {isSigningInGoogle ? (
                      <RefreshCw className="w-4 h-4 animate-spin text-emerald-500" />
                    ) : (
                      <GoogleGIcon className="w-4 h-4" />
                    )}
                    <span>{isVI ? 'Đăng nhập bằng Google' : 'Sign in with Google'}</span>
                  </button>

                  {isStandalonePWA && (
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 text-center leading-relaxed">
                      {isVI
                        ? 'Mẹo iPhone: Nếu dùng icon ngoài Màn hình chính và gặp trở ngại khi đăng nhập Google, hãy mở link web bằng Safari để đăng nhập lần đầu.'
                        : 'iPhone tip: If using Home Screen PWA, opening in Safari for initial Google login works most smoothly.'}
                    </p>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {/* Error alert */}
        {errorMsg && (
          <div className="mb-4 p-3 bg-amber-500/12 border border-amber-500/30 text-amber-800 dark:text-[#FACC15] rounded-xl text-xs font-semibold flex items-start gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Backup / Restore via File Option */}
        <div className="pt-3 border-t border-slate-200/70 dark:border-white/[0.08] mt-2 space-y-2">
          <span className="block text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider">
            {isVI ? '📁 Xuất / Nhập File Dữ Liệu' : '📁 Backup / Restore File'}
          </span>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => exportFullBackup(getAllStoredLogsWithTombstones(), profile)}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 bg-emerald-500/12 hover:bg-emerald-500/20 text-emerald-700 dark:text-[#34D399] border border-emerald-500/30 rounded-xl text-xs font-semibold transition active:scale-95"
            >
              <Download className="w-4 h-4" />
              <span>{isVI ? 'Tải File JSON' : 'Export File'}</span>
            </button>

            <label className="flex items-center justify-center gap-1.5 py-2.5 px-3 glass-btn text-slate-800 dark:text-slate-100 rounded-xl text-xs font-semibold transition active:scale-95 cursor-pointer">
              <Upload className="w-4 h-4 text-amber-600 dark:text-[#FACC15]" />
              <span>{isVI ? 'Nhập File JSON' : 'Import File'}</span>
              <input
                type="file"
                accept=".json"
                className="hidden"
                onChange={e => {
                  const file = e.target.files?.[0];
                  if (file) {
                    const reader = new FileReader();
                    reader.onload = event => {
                      const content = event.target?.result as string;
                      if (content) {
                        const imported = importFullBackup(content);
                        if (imported && imported.logs && imported.logs.length > 0) {
                          saveLogsWithTombstones(imported.logs);
                          if (imported.profile) saveProfile(imported.profile);
                          applyRestoredBackupMetadata(imported);
                          if (gdriveConnected) {
                            const nextProfile = imported.profile || profile;
                            onGoogleDriveSynced({
                              logs: imported.logs,
                              profile: nextProfile,
                              user: gdriveUser,
                            });
                            pushToGoogleDrive(imported.logs, nextProfile).then(res => {
                              if (res.success && res.logs) {
                                onGoogleDriveSynced({
                                  logs: res.logs,
                                  profile: res.profile || nextProfile,
                                  updatedAt: res.updatedAt,
                                  user: gdriveUser,
                                });
                              }
                            });
                          } else if (syncCode) {
                            onConnectSync(syncCode, { logs: imported.logs, profile: imported.profile || profile });
                          }
                          onClose();
                        } else {
                          setErrorMsg(isVI ? 'File JSON không hợp lệ!' : 'Invalid JSON file!');
                        }
                      }
                    };
                    reader.readAsText(file);
                  }
                }}
              />
            </label>
          </div>
        </div>

        {/* Collapsible Legacy 6-Digit Server Sync Section */}
        <details className="mt-4 pt-3 border-t border-slate-200/70 dark:border-white/[0.08] group">
          <summary className="list-none cursor-pointer flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition">
            <span className="flex items-center gap-1.5">
              <Cloud className="w-3.5 h-3.5" />
              {isVI
                ? `Đồng bộ qua Mã 6 số (Server cũ${syncCode ? `: ${displayCode}` : ''})`
                : `Legacy 6-Digit Server Sync${syncCode ? ` (${displayCode})` : ''}`}
            </span>
            <ChevronDown className="w-3.5 h-3.5 transition-transform group-open:rotate-180" />
          </summary>

          <div className="mt-3 space-y-3">
            {syncCode ? (
              <div className="glass-subcard rounded-2xl p-3 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="block text-[10px] font-semibold text-slate-400 uppercase">
                      {isVI ? 'Mã 6 số cũ' : 'Legacy Code'}
                    </span>
                    <span className="text-lg font-black text-slate-800 dark:text-white font-mono">{displayCode}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowQR(!showQR)}
                      className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 px-2 py-1 rounded-lg glass-btn flex items-center gap-1"
                    >
                      <QrCode className="w-3 h-3" /> QR
                    </button>
                    <button
                      type="button"
                      onClick={handleCopyCode}
                      className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 px-2 py-1 rounded-lg glass-btn flex items-center gap-1"
                    >
                      {copied ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                      {copied ? 'OK' : 'Copy'}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={isAnyActionBusy}
                    onClick={handleManualPush}
                    className="py-2 px-2.5 rounded-xl glass-btn-primary text-[11px] font-semibold flex items-center justify-center gap-1 disabled:opacity-50"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Push</span>
                  </button>
                  <button
                    type="button"
                    disabled={isAnyActionBusy}
                    onClick={handleManualPull}
                    className="py-2 px-2.5 rounded-xl glass-btn text-slate-800 dark:text-slate-100 text-[11px] font-semibold flex items-center justify-center gap-1 disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Pull</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="w-full py-1.5 px-2.5 glass-btn text-slate-700 dark:text-slate-200 text-[11px] font-semibold rounded-xl flex items-center justify-center gap-1.5"
                >
                  <Link className="w-3 h-3" />
                  <span>{copiedLink ? (isVI ? 'Đã sao chép!' : 'Copied!') : (isVI ? 'Copy Link Đồng Bộ' : 'Copy Sync Link')}</span>
                </button>

                {showQR && (
                  <div className="p-2 bg-white rounded-xl border border-slate-200 text-center inline-block mx-auto">
                    <QRCodeSVG value={cleanUrl} size={130} />
                  </div>
                )}

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={onDisconnectSync}
                    className="text-[11px] font-semibold text-rose-600 dark:text-[#FB7185] hover:opacity-80"
                  >
                    {isVI ? 'Ngắt kết nối mã cũ' : 'Disconnect legacy code'}
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleConnectExistingCode} className="flex gap-2">
                <input
                  type="text"
                  value={inputCode}
                  onChange={e => setInputCode(e.target.value)}
                  placeholder={isVI ? 'Dán link đồng bộ cũ...' : 'Paste legacy sync link...'}
                  className="flex-1 px-3 py-2 glass-subcard rounded-xl text-xs font-mono text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-amber-400/40"
                />
                <button
                  type="submit"
                  disabled={isAnyActionBusy || !inputCode.trim()}
                  className="px-3 py-2 glass-btn-primary font-semibold rounded-xl text-xs disabled:opacity-50 flex items-center gap-1"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </form>
            )}
          </div>
        </details>
      </div>
    </div>
  );

  if (typeof document === 'undefined') return modalContent;
  return createPortal(modalContent, document.body);
};
