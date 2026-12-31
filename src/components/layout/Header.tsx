import React from 'react';
import { RefreshCw, Sun, Moon } from 'lucide-react';
import { Language } from '../../types/health';
import { ThemeMode } from '../../utils/themeUtils';
import { useScrollCollapse } from '../../hooks/useScrollCollapse';

interface HeaderProps {
  language: Language;
  onChangeLanguage: (lang: Language) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  hasAppUpdate?: boolean;
  isCheckingUpdate?: boolean;
  onRefreshApp?: () => void;
  syncKey?: string;
}

export const Header: React.FC<HeaderProps> = ({
  language,
  onChangeLanguage,
  theme,
  onToggleTheme,
  hasAppUpdate = false,
  isCheckingUpdate = false,
  onRefreshApp,
  syncKey,
}) => {
  const headerRef = useScrollCollapse<HTMLElement>({
    collapseDistance: 64,
    syncKey,
  });

  return (
    <header
      ref={headerRef}
      className="nf-header-shell fixed top-0 left-0 right-0 z-30 pointer-events-none"
    >
      {/* Feathered top edge mask + progressive blur scrim blending seamlessly into safe area */}
      <div className="nf-top-scrim" aria-hidden="true" />

      <div className="relative z-10 nf-header-row app-header-container max-w-4xl mx-auto px-4 pt-[calc(env(safe-area-inset-top,0px)+0.45rem)] pb-2 flex items-center justify-between gap-2">
        {/* Brand Lockup matching Home Screen Icon: 12-lobe Gold Scallop + Ombre Flame with Crisp White Outline */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="nf-header-emblem relative flex-shrink-0 w-9 h-9 flex items-center justify-center">
            <svg viewBox="0 0 64 64" className="w-full h-full drop-shadow-[0_0_8px_rgba(245,158,11,0.35)]" aria-hidden="true">
              <defs>
                <linearGradient id="hdrGoldBezel" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#FEF3C7" />
                  <stop offset="48%" stopColor="#F59E0B" />
                  <stop offset="100%" stopColor="#B45309" />
                </linearGradient>
                <linearGradient id="hdrFlameOmbre" x1="15%" y1="10%" x2="85%" y2="95%">
                  <stop offset="0%" stopColor="#FDE68A" />
                  <stop offset="50%" stopColor="#F59E0B" />
                  <stop offset="100%" stopColor="#D97706" />
                </linearGradient>
              </defs>
              {/* 12-lobe scalloped gold medallion */}
              <path
                d="M 58.0 32.0 Q 61.0 39.8 54.5 45.0 Q 53.2 53.2 45.0 54.5 Q 39.8 61.0 32.0 58.0 Q 24.2 61.0 19.0 54.5 Q 10.8 53.2 9.5 45.0 Q 3.0 39.8 6.0 32.0 Q 3.0 24.2 9.5 19.0 Q 10.8 10.8 19.0 9.5 Q 24.2 3.0 32.0 6.0 Q 39.8 3.0 45.0 9.5 Q 53.2 10.8 54.5 19.0 Q 61.0 24.2 58.0 32.0 Z"
                fill="rgba(245, 158, 11, 0.16)"
                stroke="url(#hdrGoldBezel)"
                strokeWidth="2.4"
                strokeLinejoin="round"
              />
              <circle
                cx="32"
                cy="32"
                r="21"
                fill="#12161D"
                stroke="url(#hdrGoldBezel)"
                strokeWidth="1.35"
                strokeOpacity="0.72"
              />
              {/* Ombre Gold Flame with Crisp White/Cream Outline */}
              <g transform="translate(17, 16.5) scale(1.25)">
                <path
                  d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"
                  fill="url(#hdrFlameOmbre)"
                  stroke="#FFFFFF"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            </svg>
          </div>
          <div className="nf-header-wordmark flex items-center gap-2 min-w-0">
            <h1 className="font-semibold text-slate-900 dark:text-white text-[17px] tracking-tight leading-none">
              NutriFit
            </h1>
          </div>
        </div>

        {/* Minimalist Utility Controls (frameless, kept interactive & lightly scaled when scrolled) */}
        <div className="nf-header-actions pointer-events-auto flex items-center gap-1">
          {/* Theme Switcher */}
          <button
            type="button"
            onClick={onToggleTheme}
            className="p-2 rounded-full text-slate-600 dark:text-slate-200 hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.08] active:scale-95 transition"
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
              <Sun className="w-4 h-4 text-[#FACC15]" strokeWidth={1.8} />
            ) : (
              <Moon className="w-4 h-4 text-amber-600" strokeWidth={1.8} />
            )}
          </button>

          {/* Refresh / Check Update */}
          {onRefreshApp && (
            <button
              type="button"
              onClick={onRefreshApp}
              disabled={isCheckingUpdate}
              className={`flex items-center gap-1.5 text-xs font-medium p-2 rounded-full active:scale-95 transition ${
                hasAppUpdate
                  ? 'glass-btn-primary px-3'
                  : 'text-slate-600 dark:text-slate-200 hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.08]'
              }`}
              title={language === 'vi' ? 'Kiểm tra bản mới' : 'Check updates'}
            >
              <RefreshCw className={`w-4 h-4 ${isCheckingUpdate ? 'animate-spin' : ''}`} strokeWidth={1.8} />
              {hasAppUpdate && (
                <span className="font-semibold whitespace-nowrap">
                  {language === 'vi' ? 'Cập nhật' : 'Update'}
                </span>
              )}
            </button>
          )}

          {/* Language Toggle Pill — keeps flag, minimal soft surface without heavy frame */}
          <button
            onClick={() => onChangeLanguage(language === 'vi' ? 'en' : 'vi')}
            className="flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-full bg-slate-900/[0.05] dark:bg-white/[0.07] hover:bg-slate-900/[0.09] dark:hover:bg-white/[0.12] text-slate-700 dark:text-slate-200 active:scale-95 transition"
            title="Ngôn ngữ / Language"
          >
            <span>{language === 'vi' ? '🇻🇳 VI' : '🇬🇧 EN'}</span>
          </button>
        </div>
      </div>
    </header>
  );
};
