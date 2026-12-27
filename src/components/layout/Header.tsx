import React from 'react';
import { Activity, RefreshCw, Sun, Moon } from 'lucide-react';
import { Language } from '../../types/health';
import { ThemeMode } from '../../utils/themeUtils';
import { WhoopBadgeIcon } from '../common/WhoopBadgeIcon';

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
    <header className="sticky top-0 z-30 bg-white/80 dark:bg-[#12161D]/80 backdrop-blur-2xl border-b border-slate-200/80 dark:border-white/[0.08] px-4 py-2.5 transition-colors">
      <div className="app-header-container max-w-4xl mx-auto flex items-center justify-between gap-2">
        {/* Clean WHOOP-inspired Brand Lockup (Sunlit Gold) */}
        <div className="flex items-center gap-2 min-w-0">
          <WhoopBadgeIcon icon={Activity} tone="gold" size="md" />
          <div className="flex items-center gap-2 min-w-0">
            <h1 className="font-semibold text-slate-900 dark:text-white text-[17px] tracking-tight leading-none">
              NutriFit
            </h1>
            <span className="text-[10px] font-semibold tracking-wide px-2 py-0.5 rounded-full bg-amber-500/15 dark:bg-amber-400/15 text-amber-700 dark:text-[#FACC15] border border-amber-500/30">
              V2 Preview
            </span>
          </div>
        </div>

        {/* Minimalist Utility Controls */}
        <div className="flex items-center gap-2">
          {/* Theme Switcher */}
          <button
            type="button"
            onClick={onToggleTheme}
            className="p-2 rounded-xl glass-btn text-slate-600 dark:text-slate-200 active:scale-95"
            title={
              theme === 'dark'
                ? language === 'vi'
                  ? 'Giao diện Sáng'
                  : 'Light Mode'
                : language === 'vi'
                ? 'Giao diện Tối'
                : 'Dark Mode'
            }
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-[#FACC15]" strokeWidth={1.7} />
            ) : (
              <Moon className="w-4 h-4 text-amber-600" strokeWidth={1.7} />
            )}
          </button>

          {/* Refresh / Check Update */}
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
              title={language === 'vi' ? 'Kiểm tra bản mới' : 'Check updates'}
            >
              <RefreshCw className={`w-4 h-4 ${isCheckingUpdate ? 'animate-spin' : ''}`} strokeWidth={1.7} />
              {hasAppUpdate && (
                <span className="font-semibold whitespace-nowrap">
                  {language === 'vi' ? 'Cập nhật' : 'Update'}
                </span>
              )}
            </button>
          )}

          {/* Language Toggle Pill — keeps flag */}
          <button
            onClick={() => onChangeLanguage(language === 'vi' ? 'en' : 'vi')}
            className="flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-xl glass-btn text-slate-700 dark:text-slate-200 active:scale-95"
            title="Ngôn ngữ / Language"
          >
            <span>{language === 'vi' ? '🇻🇳 VI' : '🇬🇧 EN'}</span>
          </button>
        </div>
      </div>
    </header>
  );
};
