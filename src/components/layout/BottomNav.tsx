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
        className={`relative flex flex-col items-center justify-center gap-0.5 py-1 px-2.5 min-w-[58px] rounded-xl transition-all duration-200 active:scale-95 ${
          isActive
            ? 'text-teal-600 dark:text-teal-300'
            : 'text-slate-400 dark:text-slate-400/80 hover:text-slate-700 dark:hover:text-slate-200'
        }`}
      >
        <Icon className="w-[20px] h-[20px]" strokeWidth={isActive ? 2.1 : 1.65} />
        <span className={`text-[10px] tracking-normal ${isActive ? 'font-semibold' : 'font-normal'}`}>
          {label}
        </span>
        {isActive && (
          <span className="w-1.5 h-1.5 rounded-full bg-teal-500 dark:bg-teal-300 shadow-[0_0_8px_rgba(45,212,191,0.75)] mt-0.5" />
        )}
      </button>
    );
  };

  return (
    <div className="fixed bottom-0 left-0 right-0 z-40 bg-white/80 dark:bg-[#0E1525]/80 backdrop-blur-2xl border-t border-slate-200/75 dark:border-white/[0.08] px-3 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] transition-colors">
      <div className="app-bottom-nav-container max-w-md mx-auto flex items-center justify-around relative">
        {navItem('dashboard', t.navOverview, LayoutGrid)}
        {navItem('charts', t.navCharts, Activity)}

        {/* Luminous Frosted Glass Quick Log CTA */}
        <button
          type="button"
          onClick={onOpenAddModal}
          className="-mt-6 w-12 h-12 rounded-[18px] glass-btn-primary active:scale-90 flex items-center justify-center ring-4 ring-white/70 dark:ring-[#0E1525]/90"
          title={t.addLogTitle}
        >
          <Plus className="w-6 h-6" strokeWidth={2.25} />
        </button>

        {navItem('table', t.navTable, Table2)}
        {navItem('profile', t.navProfile, User)}
      </div>
    </div>
  );
};
