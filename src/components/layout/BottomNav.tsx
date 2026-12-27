import React from 'react';
import { LayoutGrid, Activity, Table2, User, Plus } from 'lucide-react';
import { Language } from '../../types/health';
import { getTranslation } from '../../utils/i18n';

export type TabType = 'dashboard' | 'charts' | 'table' | 'profile';

interface BottomNavProps {
  activeTab: TabType;
  onChangeTab: (tab: TabType) => void;
  onOpenAddModal: () => void;
  language: Language;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onChangeTab,
  onOpenAddModal,
  language,
}) => {
  const t = getTranslation(language);

  const navItem = (id: TabType, label: string, Icon: React.ElementType) => {
    const isActive = activeTab === id;
    return (
      <button
        type="button"
        onClick={() => onChangeTab(id)}
        className={`relative flex flex-col items-center justify-center gap-0.5 py-1 px-2 min-w-[56px] transition-all duration-200 active:scale-95 ${
          isActive
            ? 'text-emerald-600 dark:text-[#00E599]'
            : 'text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
        }`}
      >
        <Icon className="w-[21px] h-[21px]" strokeWidth={isActive ? 2.25 : 1.75} />
        <span className={`text-[10px] tracking-tight ${isActive ? 'font-extrabold' : 'font-semibold'}`}>
          {label}
        </span>
        {isActive && (
          <span className="w-1 h-1 rounded-full bg-emerald-600 dark:bg-[#00E599] mt-0.5" />
        )}
      </button>
    );
  };

  return (
    <div className="fixed bottom-0 left-0 right-0 z-40 bg-white/90 dark:bg-[#0F141D]/90 backdrop-blur-xl border-t border-slate-200/80 dark:border-white/[0.08] px-3 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] transition-colors">
      <div className="app-bottom-nav-container max-w-md mx-auto flex items-center justify-around relative">
        {navItem('dashboard', t.navOverview, LayoutGrid)}
        {navItem('charts', t.navCharts, Activity)}

        {/* WHOOP / Apple Fitness inspired elevated Quick Log CTA */}
        <button
          type="button"
          onClick={onOpenAddModal}
          className="-mt-6 w-12 h-12 rounded-2xl bg-[#00E599] hover:bg-[#10F0A4] text-slate-950 shadow-[0_6px_24px_rgba(0,229,153,0.35)] hover:shadow-[0_8px_28px_rgba(0,229,153,0.5)] active:scale-90 transition-all duration-200 flex items-center justify-center border-2 border-white dark:border-[#0A0D12]"
          title={t.addLogTitle}
        >
          <Plus className="w-6 h-6" strokeWidth={2.75} />
        </button>

        {navItem('table', t.navTable, Table2)}
        {navItem('profile', t.navProfile, User)}
      </div>
    </div>
  );
};
