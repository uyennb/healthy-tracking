import React from 'react';
import { Activity, RefreshCw, Sun, Moon } from 'lucide-react';
import { Language } from '../../types/health';
import { ThemeMode } from '../../utils/themeUtils';

interface HeaderProps {
  language: Language;
  onChangeLanguage: (lang: Language) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  hasAppUpdate?: boolean;
  isCheckingUpdate?: boolean;
  onRefreshApp?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  language,
  onChangeLanguage,
  theme,
  onToggleTheme,
  hasAppUpdate = false,
  isCheckingUpdate = false,
  onRefreshApp,
}) => {
  return (
    <header className="sticky top-0 z-30 bg-white/75 dark:bg-[#0E1525]/75 backdrop-blur-2xl border-b border-slate-200/75 dark:border-white/[0.08] px-4 py-2.5 transition-colors">
      <div className="app-header-container max-w-4xl mx-auto flex items-center justify-between gap-2">
        {/* Clean Brand Lockup */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-2xl glass-btn flex items-center justify-center text-teal-600 dark:text-teal-300 flex-shrink-0">
            <Activity className="w-[18px] h-[18px]" strokeWidth={1.9} />
          </div>
          <div className="flex items-center gap-2 min-w-0">
            <h1 className="font-semibold text-slate-900 dark:text-white text-[17px] tracking-tight leading-none">
              NutriFit
            </h1>
            <span className="text-[10px] font-medium tracking-wide px-2 py-0.5 rounded-full bg-teal-500/12 dark:bg-teal-400/15 text-teal-700 dark:text-teal-300 border border-teal-500/25 dark:border-teal-300/25">
              V2 Preview
            </span>
          </div>
        </div>

        {/* Minimalist Utility Controls (No duplicate Sync / Profile buttons) */}
        <div className="flex items-center gap-2">
          {/* Theme Switcher (Dark / Light) */}
          <button
            type="button"
            onClick={onToggleTheme}
            className="p-2 rounded-xl glass-btn text-slate-600 dark:text-slate-200 active:scale-95"
            title={theme === 'dark' ? 'Chuyển sang giao diện Sáng' : 'Chuyển sang giao diện Tối'}
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-300" strokeWidth={1.75} />
            ) : (
              <Moon className="w-4 h-4 text-slate-700" strokeWidth={1.75} />
            )}
          </button>

          {/* Refresh / Check Update Button */}
          {onRefreshApp && (
            <button
              type="button"
              onClick={onRefreshApp}
              disabled={isCheckingUpdate}
              className={`flex items-center gap-1.5 text-xs font-medium p-2 rounded-xl active:scale-95 ${
                hasAppUpdate
                  ? 'glass-btn-primary px-3'
                  : 'glass-btn text-slate-600 dark:text-slate-200'
              }`}
              title={
                hasAppUpdate
                  ? (language === 'vi' ? 'Có bản cập nhật mới — Bấm để tải lại app' : 'Update available — Tap to reload')
                  : (language === 'vi' ? 'Kiểm tra bản mới & đồng bộ' : 'Check for updates & sync')
              }
            >
              <RefreshCw className={`w-4 h-4 ${isCheckingUpdate ? 'animate-spin' : ''}`} strokeWidth={1.75} />
              {hasAppUpdate && (
                <span className="font-semibold whitespace-nowrap">
                  {language === 'vi' ? 'Cập nhật' : 'Update'}
                </span>
              )}
            </button>
          )}

          {/* Language Toggle Pill — keeps flag icon */}
          <button
            onClick={() => onChangeLanguage(language === 'vi' ? 'en' : 'vi')}
            className="flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-xl glass-btn text-slate-700 dark:text-slate-200 active:scale-95"
            title="Chuyển đổi ngôn ngữ / Switch language"
          >
            <span>{language === 'vi' ? '🇻🇳 VI' : '🇬🇧 EN'}</span>
          </button>
        </div>
      </div>
    </header>
  );
};
