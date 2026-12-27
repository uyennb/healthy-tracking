import React from 'react';
import { formatDisplayCode } from '../../services/cloudSyncService';
import { GoogleUser } from '../../services/googleDriveService';
import { Activity, User, Cloud, RefreshCw, AlertCircle, Sun, Moon } from 'lucide-react';
import { UserProfile, Language, SyncStatus } from '../../types/health';
import { ThemeMode } from '../../utils/themeUtils';
import { getTranslation } from '../../utils/i18n';

interface HeaderProps {
  logCount: number;
  profile: UserProfile;
  onOpenProfile: () => void;
  language: Language;
  onChangeLanguage: (lang: Language) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  syncCode?: string;
  syncStatus?: SyncStatus;
  gdriveConnected?: boolean;
  gdriveUser?: GoogleUser | null;
  onOpenCloudSync?: () => void;
  hasAppUpdate?: boolean;
  isCheckingUpdate?: boolean;
  onRefreshApp?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  profile,
  onOpenProfile,
  language,
  onChangeLanguage,
  theme,
  onToggleTheme,
  syncCode,
  syncStatus = 'synced',
  gdriveConnected = false,
  gdriveUser,
  onOpenCloudSync,
  hasAppUpdate = false,
  isCheckingUpdate = false,
  onRefreshApp,
}) => {
  const t = getTranslation(language);
  const hasAnySync = Boolean(gdriveConnected || syncCode);

  const renderSyncDot = () => {
    if (!hasAnySync) {
      return <Cloud className="w-3.5 h-3.5 text-slate-500 dark:text-slate-300" strokeWidth={1.85} />;
    }
    if (syncStatus === 'syncing') {
      return <RefreshCw className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400 animate-spin" strokeWidth={2} />;
    }
    if (syncStatus === 'error') {
      return <AlertCircle className="w-3.5 h-3.5 text-[#FF3B5C]" strokeWidth={2} />;
    }
    if (syncStatus === 'pending') {
      return <span className="w-2 h-2 rounded-full bg-amber-400 flex-shrink-0" />;
    }
    return <span className="w-2 h-2 rounded-full bg-[#00E599] shadow-[0_0_8px_rgba(0,229,153,0.8)] flex-shrink-0" />;
  };

  return (
    <header className="sticky top-0 z-30 bg-white/85 dark:bg-[#0A0D12]/85 backdrop-blur-xl border-b border-slate-200/80 dark:border-white/[0.07] px-4 py-2.5 transition-colors">
      <div className="app-header-container max-w-4xl mx-auto flex items-center justify-between gap-2">
        {/* Brand Lockup — clean WHOOP / Garmin style */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-slate-900 dark:bg-[#131822] border border-slate-800 dark:border-white/10 flex items-center justify-center text-[#00E599] shadow-sm flex-shrink-0">
            <Activity className="w-5 h-5" strokeWidth={2.25} />
          </div>
          <div className="flex items-center gap-1.5 min-w-0">
            <h1 className="font-extrabold text-slate-900 dark:text-white text-lg tracking-tight leading-none">
              NutriFit
            </h1>
            <span className="text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded-md bg-emerald-500/15 dark:bg-[#00E599]/15 text-emerald-700 dark:text-[#00E599] border border-emerald-500/20 dark:border-[#00E599]/25">
              V2 Preview
            </span>
          </div>
        </div>

        {/* Right Telemetry Utility Controls */}
        <div className="flex items-center gap-1.5">
          {onOpenCloudSync && (
            <button
              onClick={onOpenCloudSync}
              className="flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200/80 dark:bg-[#131822] dark:hover:bg-[#1A2130] text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-white/[0.08] transition active:scale-95"
              title={gdriveUser?.email ? `Google Drive: ${gdriveUser.email}` : 'Đồng bộ Google Drive / Cloud Sync'}
            >
              {renderSyncDot()}
              <span className="whitespace-nowrap">
                {gdriveConnected
                  ? 'Drive'
                  : syncCode
                  ? formatDisplayCode(syncCode)
                  : 'Sync'}
              </span>
            </button>
          )}

          {/* Theme Switcher (Dark / Light) */}
          <button
            type="button"
            onClick={onToggleTheme}
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200/80 dark:bg-[#131822] dark:hover:bg-[#1A2130] text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-white/[0.08] transition active:scale-95"
            title={theme === 'dark' ? 'Chuyển sang giao diện Sáng' : 'Chuyển sang giao diện Tối (WHOOP)'}
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-400" strokeWidth={1.85} />
            ) : (
              <Moon className="w-4 h-4 text-slate-700" strokeWidth={1.85} />
            )}
          </button>

          {/* Refresh / Check Update Button */}
          {onRefreshApp && (
            <button
              type="button"
              onClick={onRefreshApp}
              disabled={isCheckingUpdate}
              className={`flex items-center gap-1 text-[11px] font-bold p-2 rounded-xl border transition active:scale-95 ${
                hasAppUpdate
                  ? 'bg-amber-500 text-slate-950 border-amber-400 px-2.5'
                  : 'bg-slate-100 hover:bg-slate-200/80 dark:bg-[#131822] dark:hover:bg-[#1A2130] text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-white/[0.08]'
              }`}
              title={
                hasAppUpdate
                  ? (language === 'vi' ? 'Có bản cập nhật mới — Bấm để tải lại app' : 'Update available — Tap to reload')
                  : (language === 'vi' ? 'Kiểm tra bản mới & đồng bộ' : 'Check for updates & sync')
              }
            >
              <RefreshCw className={`w-4 h-4 ${isCheckingUpdate ? 'animate-spin' : ''}`} strokeWidth={1.85} />
              {hasAppUpdate && (
                <span className="font-extrabold whitespace-nowrap">
                  {language === 'vi' ? 'Cập nhật' : 'Update'}
                </span>
              )}
            </button>
          )}

          {/* Language Toggle Pill */}
          <button
            onClick={() => onChangeLanguage(language === 'vi' ? 'en' : 'vi')}
            className="text-[11px] font-extrabold tracking-wider px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200/80 dark:bg-[#131822] dark:hover:bg-[#1A2130] text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-white/[0.08] transition active:scale-95"
            title="Chuyển đổi ngôn ngữ / Switch language"
          >
            {language === 'vi' ? 'VI' : 'EN'}
          </button>

          {/* Profile Avatar */}
          <button
            onClick={onOpenProfile}
            className="flex items-center gap-1.5 p-0.5 rounded-full border border-slate-200 dark:border-white/15 bg-slate-100 dark:bg-[#131822] transition active:scale-95"
            title={t.profileTitle}
          >
            <div className="w-7 h-7 rounded-full bg-slate-800 dark:bg-[#1A2130] text-[#00E599] flex items-center justify-center text-xs font-extrabold overflow-hidden">
              {profile.avatarUrl ? (
                <img src={profile.avatarUrl} alt={profile.name} className="w-full h-full object-cover" />
              ) : (
                profile.name ? profile.name.charAt(0).toUpperCase() : <User className="w-3.5 h-3.5" strokeWidth={2} />
              )}
            </div>
          </button>
        </div>
      </div>
    </header>
  );
};
