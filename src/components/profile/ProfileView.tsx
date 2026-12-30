import React, { useState, useRef, useEffect } from 'react';
import { User, Camera, Calendar, UserCheck, Scale, Ruler, Sparkles, Database, Download, Watch, Edit2, Bookmark, X } from 'lucide-react';
import { UserProfile, DailyLog, Language, UserGoals } from '../../types/health';
import { WhoopBadgeIcon } from '../common/WhoopBadgeIcon';
import { BadgesShowcase } from '../achievements/BadgesShowcase';
import { FoodLibraryManagerModal } from '../meals/FoodLibraryManagerModal';
import { WeightGoalHistoryCard } from './WeightGoalHistoryCard';
import { getCustomFoods } from '../../data/foodDatabase';
import { DEFAULT_GOALS } from '../../utils/storageUtils';
import { GoogleUser } from '../../services/googleDriveService';
import { WhoopUser } from '../../services/whoopService';
import { getTranslation } from '../../utils/i18n';
import { differenceInYears, parseISO } from 'date-fns';

function normalizeNumericInput(raw: string, isDecimal = false): string {
  if (raw === '') return '';
  let val = raw.trim();

  if (isDecimal) {
    // Allow digits, dot, and comma
    val = val.replace(/[^0-9.,]/g, '');

    // Allow at most one decimal separator (. or ,)
    const sepIndex = val.search(/[.,]/);
    if (sepIndex !== -1) {
      const firstSep = val[sepIndex];
      const integerPart = val.slice(0, sepIndex).replace(/[.,]/g, '');
      const decimalPart = val.slice(sepIndex + 1).replace(/[.,]/g, '');
      val = integerPart + firstSep + decimalPart;
    }

    if (val === '') return '';

    // Handle leading zeros while preserving "0", "0.", "0,", "0.x", "0,x"
    if (val.length > 1 && val.startsWith('0') && val[1] !== '.' && val[1] !== ',') {
      val = val.replace(/^0+/, '');
      if (val === '' || val.startsWith('.') || val.startsWith(',')) {
        val = '0' + val;
      }
    }
  } else {
    val = val.replace(/[^0-9]/g, '');
    if (val === '') return '';
    if (val.length > 1 && val.startsWith('0')) {
      val = val.replace(/^0+/, '');
      if (val === '') val = '0';
    }
  }

  return val;
}

function parseNumericValue(val: string): number {
  if (!val || val.trim() === '') return 0;
  const normalized = val.trim().replace(',', '.');
  const num = Number(normalized);
  return isNaN(num) ? 0 : num;
}

interface ProfileViewProps {
  profile: UserProfile;
  logs: DailyLog[];
  goals?: UserGoals;
  onSaveProfile: (profile: UserProfile) => void;
  onSaveGoals?: (goals: UserGoals) => void;
  language: Language;
  onChangeLanguage: (lang: Language) => void;
  onOpenDataManagement: () => void;
  onOpenCloudSync?: () => void;
  syncCode?: string;
  gdriveConnected?: boolean;
  gdriveUser?: GoogleUser | null;
  onOpenWhoopSync?: () => void;
  whoopConnected?: boolean;
  whoopUser?: WhoopUser | null;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  profile,
  logs,
  goals,
  onSaveProfile,
  onSaveGoals,
  language,
  onOpenDataManagement,
  onOpenCloudSync,
  syncCode,
  gdriveConnected = false,
  gdriveUser,
  onOpenWhoopSync,
  whoopConnected = false,
  whoopUser,
}) => {
  const t = getTranslation(language);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [formData, setFormData] = useState<UserProfile>(profile);
  const [weightStr, setWeightStr] = useState<string>(String(profile.weight ?? 54));
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [showFoodLibraryModal, setShowFoodLibraryModal] = useState(false);
  const [customFoodsCount, setCustomFoodsCount] = useState(() => getCustomFoods().length);

  useEffect(() => {
    setFormData(profile);
    setWeightStr(String(profile.weight ?? 54));
  }, [profile]);

  const handleWeightChange = (raw: string) => {
    const clean = normalizeNumericInput(raw, true);
    setWeightStr(clean);
    const parsed = parseNumericValue(clean);
    setFormData(prev => ({ ...prev, weight: parsed }));
  };

  // Dynamic Age calculation
  const calculateAge = (bDateStr: string): number => {
    try {
      if (!bDateStr) return 0;
      const bDate = parseISO(bDateStr);
      const age = differenceInYears(new Date(), bDate);
      return age >= 0 ? age : 0;
    } catch {
      return 0;
    }
  };

  const age = calculateAge(formData.birthDate);

  // Dynamic BMI Calculation
  const calculateBMI = (weight: number, heightCm: number) => {
    if (!weight || !heightCm || heightCm <= 0) return { bmi: 0, category: t.normalWeight, color: 'text-emerald-600', bg: 'bg-emerald-50' };
    const heightM = heightCm / 100;
    const bmi = Number((weight / (heightM * heightM)).toFixed(1));

    if (bmi < 18.5) return { bmi, category: t.underweight, color: 'text-amber-600', bg: 'bg-amber-50' };
    if (bmi < 24.9) return { bmi, category: t.normalWeight, color: 'text-emerald-600', bg: 'bg-emerald-50' };
    if (bmi < 29.9) return { bmi, category: t.overweight, color: 'text-orange-600', bg: 'bg-orange-50' };
    return { bmi, category: t.obese, color: 'text-rose-600', bg: 'bg-rose-50' };
  };

  const bmiInfo = calculateBMI(formData.weight, formData.height);

  // Handle Photo Upload
  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        alert(language === 'vi' ? 'Dung lượng ảnh tối đa là 5MB' : 'Max image size is 5MB');
        return;
      }
      const reader = new FileReader();
      reader.onload = (event) => {
        const base64Url = event.target?.result as string;
        setFormData(prev => ({ ...prev, avatarUrl: base64Url }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const finalWeight = parseNumericValue(weightStr);
    const updatedProfile: UserProfile = {
      ...formData,
      weight: finalWeight > 0 ? finalWeight : (formData.weight || 54),
    };
    onSaveProfile(updatedProfile);
    setSaveSuccess(true);
    setIsEditingProfile(false);
    setTimeout(() => setSaveSuccess(false), 3000);
  };

  return (
    <div className="space-y-4 mb-6">
      {/* Profile Card Header */}
      <div className="glass-card rounded-3xl p-5 text-center relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-16 bg-gradient-to-r from-amber-500/20 via-yellow-400/15 to-emerald-500/15 dark:from-amber-400/18 dark:via-yellow-400/10 dark:to-emerald-400/12" />

        {/* Avatar Section */}
        <div className="relative pt-4 mb-3 inline-block">
          <div className="w-24 h-24 rounded-full border-4 border-white/80 dark:border-white/15 shadow-lg overflow-hidden bg-slate-100 dark:bg-white/10 mx-auto flex items-center justify-center relative group">
            {formData.avatarUrl ? (
              <img src={formData.avatarUrl} alt={formData.name} className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full bg-gradient-to-tr from-amber-500/20 to-yellow-400/20 text-amber-600 dark:text-[#FACC15] flex items-center justify-center font-semibold text-3xl">
                {formData.name ? formData.name.charAt(0).toUpperCase() : <User className="w-10 h-10" />}
              </div>
            )}

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="absolute inset-0 bg-slate-950/55 text-white flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200"
              title={t.changePhoto}
            >
              <Camera className="w-6 h-6" strokeWidth={1.75} />
              <span className="text-[10px] font-medium mt-1">{t.changePhoto}</span>
            </button>
          </div>

          <input
            type="file"
            ref={fileInputRef}
            accept="image/*"
            onChange={handleAvatarChange}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="absolute bottom-3 right-0 glass-btn-primary p-2 rounded-full border-2 border-white dark:border-[#141C2E]"
            title={t.changePhoto}
          >
            <Camera className="w-3.5 h-3.5" strokeWidth={2} />
          </button>
        </div>

        <h2 className="text-lg font-semibold text-slate-900 dark:text-white tracking-tight">
          {formData.name || (language === 'vi' ? 'Người dùng' : 'User')}
        </h2>
        <p className="text-xs font-normal text-slate-500 dark:text-slate-400 mt-0.5">
          {age > 0 ? `${age} ${t.unitYears}` : ''} • {formData.gender === 'male' ? t.male : formData.gender === 'female' ? t.female : t.otherGender}
        </p>

        {/* Quick Health Stats Banner — Aligned Baseline for Height / Weight / BMI */}
        <div className="mt-4 pt-3.5 border-t border-slate-200/70 dark:border-white/[0.07] grid grid-cols-3 items-start gap-1 text-center tabular-nums">
          <div className="px-1">
            <span className="block text-[10px] font-medium text-slate-400 dark:text-slate-500 uppercase tracking-wider truncate">
              {language === 'vi' ? 'Chiều cao' : 'Height'}
            </span>
            <div className="mt-0.5 text-base font-bold text-slate-800 dark:text-slate-100 leading-tight">
              {formData.height}{' '}
              <span className="text-[11px] font-normal text-slate-400 dark:text-slate-500">{t.unitCm}</span>
            </div>
          </div>

          <div className="px-1 border-x border-slate-200/70 dark:border-white/[0.08]">
            <span className="block text-[10px] font-medium text-slate-400 dark:text-slate-500 uppercase tracking-wider truncate">
              {language === 'vi' ? 'Cân nặng' : 'Weight'}
            </span>
            <div className="mt-0.5 text-base font-bold text-slate-800 dark:text-slate-100 leading-tight">
              {weightStr || formData.weight}{' '}
              <span className="text-[11px] font-normal text-slate-400 dark:text-slate-500">{t.unitKg}</span>
            </div>
          </div>

          <div className="px-1">
            <span className="block text-[10px] font-medium text-slate-400 dark:text-slate-500 uppercase tracking-wider truncate">
              {t.bmiTitle}
            </span>
            <div className={`mt-0.5 text-base font-bold leading-tight ${bmiInfo.color}`}>
              {bmiInfo.bmi}
            </div>
            <span className={`block text-[10px] font-medium mt-0.5 leading-tight ${bmiInfo.color}`}>
              {bmiInfo.category}
            </span>
          </div>
        </div>
      </div>

      {/* Edit Profile Form */}
      {/* Compact Summary Action Bar + Collapsible Edit Profile Form */}
      <div className="flex items-center justify-between gap-2 px-1">
        <div className="text-[11px] text-slate-500 dark:text-slate-400">
          {age > 0 ? (language === 'vi' ? `${age} tuổi` : `${age} yrs`) : ''}
          {age > 0 ? ' · ' : ''}
          {formData.gender === 'male' ? t.male : formData.gender === 'female' ? t.female : t.otherGender}
          {' · '}
          {bmiInfo.category}
        </div>
        <button
          type="button"
          onClick={() => setIsEditingProfile(prev => !prev)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-btn text-xs font-semibold text-amber-600 dark:text-[#FACC15] active:scale-95"
        >
          {isEditingProfile ? <X className="w-3.5 h-3.5" /> : <Edit2 className="w-3.5 h-3.5" />}
          <span>
            {isEditingProfile
              ? (language === 'vi' ? 'Đóng' : 'Close')
              : (language === 'vi' ? 'Chỉnh sửa hồ sơ' : 'Edit Profile')}
          </span>
        </button>
      </div>

      {saveSuccess && !isEditingProfile && (
        <div className="px-3.5 py-2.5 rounded-2xl bg-emerald-500/12 border border-emerald-500/30 text-emerald-700 dark:text-[#34D399] text-xs font-semibold">
          ✅ {t.profileSaved}
        </div>
      )}

      {isEditingProfile && (
      <form onSubmit={handleSubmit} className="glass-card rounded-3xl p-5 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200/70 dark:border-white/[0.07]">
          <h3 className="font-semibold text-slate-900 dark:text-white text-sm flex items-center gap-1.5">
            <UserCheck className="w-4 h-4 text-amber-600 dark:text-[#FACC15]" strokeWidth={1.85} /> {t.profileTitle}
          </h3>
        </div>

        {/* Name */}
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">{t.fullName}</label>
          <input
            type="text"
            required
            value={formData.name}
            onChange={e => setFormData({ ...formData, name: e.target.value })}
            className="w-full glass-subcard rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-400/40"
          />
        </div>

        {/* Gender Selection */}
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">{t.gender}</label>
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: 'male', label: t.male },
              { id: 'female', label: t.female },
              { id: 'other', label: t.otherGender },
            ].map(g => (
              <button
                key={g.id}
                type="button"
                onClick={() => setFormData({ ...formData, gender: g.id as any })}
                className={`py-2 text-xs font-medium rounded-xl transition ${
                  formData.gender === g.id
                    ? 'bg-amber-500/15 dark:bg-amber-400/15 border border-amber-500/45 dark:border-amber-400/45 text-amber-700 dark:text-[#FACC15] font-semibold'
                    : 'glass-btn text-slate-600 dark:text-slate-300'
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>
        </div>

        {/* Date of birth & Age display */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-amber-600 dark:text-[#FACC15] flex-shrink-0" strokeWidth={1.85} />
              <span>{t.birthDate}</span>
            </label>
            <div className="text-[11px] font-medium text-amber-700 dark:text-[#FACC15] bg-amber-500/10 dark:bg-amber-400/10 px-2.5 py-1 rounded-lg border border-amber-500/25 dark:border-amber-400/25">
              {t.ageCalculated}: {age} {t.unitYears}
            </div>
          </div>
          <input
            type="date"
            required
            value={formData.birthDate}
            onChange={e => setFormData({ ...formData, birthDate: e.target.value })}
            className="w-full glass-subcard rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-400/40"
          />
        </div>

        {/* Height & Weight */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5 flex items-center gap-1">
              <Ruler className="w-3.5 h-3.5 text-amber-600 dark:text-[#FACC15]" strokeWidth={1.85} /> {t.heightLabel}
            </label>
            <div className="relative">
              <input
                type="number"
                min="50"
                max="250"
                required
                value={formData.height}
                onFocus={e => e.target.select()}
                onChange={e => setFormData({ ...formData, height: Number(e.target.value) })}
                className="w-full glass-subcard rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-amber-400/40"
              />
              <span className="absolute right-3 top-2.5 text-xs font-normal text-slate-400">cm</span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5 flex items-center gap-1">
              <Scale className="w-3.5 h-3.5 text-emerald-600 dark:text-[#34D399]" strokeWidth={1.85} /> {t.weightLabel}
            </label>
            <div className="relative">
              <input
                type="text"
                inputMode="decimal"
                required
                value={weightStr}
                onFocus={e => e.target.select()}
                onChange={e => handleWeightChange(e.target.value)}
                placeholder="54"
                className="w-full glass-subcard rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-amber-400/40"
              />
              <span className="absolute right-3 top-2.5 text-xs font-normal text-slate-400">kg</span>
            </div>
          </div>
        </div>

        {/* Save Button */}
        <div className="pt-2">
          <button
            type="submit"
            className="w-full glass-btn-primary font-semibold py-3 px-4 rounded-xl active:scale-[0.98] flex items-center justify-center gap-2 text-sm"
          >
            {saveSuccess ? (
              <span>{language === 'vi' ? 'Đã lưu thành công!' : 'Saved successfully!'}</span>
            ) : (
              <span>{t.saveProfile}</span>
            )}
          </button>
        </div>
      </form>
      )}

      {/* Weight Check-In & Effective-Date Goal History */}
      <WeightGoalHistoryCard
        profile={formData}
        goals={goals || DEFAULT_GOALS}
        language={language}
        onUpdateWeight={nextWeight => {
          setWeightStr(String(nextWeight));
          const updated = { ...formData, weight: nextWeight };
          setFormData(updated);
          onSaveProfile(updated);
        }}
      />

      {/* Achievement Badges & Shareable PNG Cards */}
      <BadgesShowcase
        logs={logs}
        profile={formData}
        goals={goals || DEFAULT_GOALS}
        onSaveGoals={onSaveGoals}
        language={language}
      />

      {/* Cloud Sync Section */}
      {onOpenCloudSync && (
        <div className="glass-card rounded-3xl p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <WhoopBadgeIcon icon={Sparkles} tone="emerald" size="md" />
            <div>
              <h4 className="font-semibold text-slate-900 dark:text-white text-xs">
                {language === 'vi' ? 'Đồng bộ Google Drive' : 'Google Drive Sync'}
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-normal">
                {gdriveConnected
                  ? (gdriveUser?.email || (language === 'vi' ? 'Đã kết nối' : 'Connected'))
                  : (syncCode
                      ? `Code: ${syncCode}`
                      : (language === 'vi' ? 'Lưu trên Drive cá nhân' : 'Save on personal Drive'))}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenCloudSync}
            className="flex items-center gap-1.5 text-xs font-semibold px-3.5 py-2 rounded-xl glass-btn text-amber-600 dark:text-[#FACC15] active:scale-95"
          >
            <span>{(gdriveConnected || syncCode) ? (language === 'vi' ? 'Mở Sync' : 'Manage') : (language === 'vi' ? 'Bật Sync' : 'Enable')}</span>
          </button>
        </div>
      )}

      {/* WHOOP Integration Card */}
      {onOpenWhoopSync && (
        <div className="glass-card rounded-3xl p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <WhoopBadgeIcon icon={Watch} tone="gold" size="md" />
            <div>
              <h4 className="font-semibold text-slate-900 dark:text-white text-xs">WHOOP</h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-normal">
                {whoopConnected
                  ? (whoopUser?.name || whoopUser?.email || (language === 'vi' ? 'Đã liên kết' : 'Connected'))
                  : (language === 'vi' ? 'Tự lấy Tập luyện & TDEE' : 'Auto-sync Workout & TDEE')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenWhoopSync}
            className="flex items-center gap-1.5 text-xs font-semibold px-3.5 py-2 rounded-xl glass-btn-primary active:scale-95"
          >
            <span>{whoopConnected ? (language === 'vi' ? 'Đồng bộ' : 'Sync') : (language === 'vi' ? 'Liên kết' : 'Connect')}</span>
          </button>
        </div>
      )}

      {/* Personal Food & Recipe Library Manager */}
      <div className="glass-card rounded-3xl p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <WhoopBadgeIcon icon={Bookmark} tone="gold" size="md" />
          <div>
            <h4 className="font-semibold text-slate-900 dark:text-white text-xs">
              {language === 'vi' ? 'Kho Món & Công Thức Cá Nhân' : 'Personal Food Library'}
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-normal">
              {language === 'vi'
                ? `${customFoodsCount} món & công thức đã lưu`
                : `${customFoodsCount} saved foods & recipes`}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowFoodLibraryModal(true)}
          className="flex items-center gap-1.5 text-xs font-medium px-3 py-2 rounded-xl glass-btn text-slate-700 dark:text-slate-200 active:scale-95"
        >
          <span>{language === 'vi' ? 'Quản lý' : 'Manage'}</span>
        </button>
      </div>

      {/* Data Management Section */}
      <div className="glass-card rounded-3xl p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <WhoopBadgeIcon icon={Database} tone="gold" size="md" />
          <div>
            <h4 className="font-semibold text-slate-900 dark:text-white text-xs">{language === 'vi' ? 'Dữ liệu & Sao lưu' : 'Data & Backup'}</h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-normal">{language === 'vi' ? 'Xuất Excel (.xlsx) / JSON' : 'Export Excel (.xlsx) / JSON'}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenDataManagement}
          className="flex items-center gap-1.5 text-xs font-medium px-3 py-2 rounded-xl glass-btn text-slate-700 dark:text-slate-200 active:scale-95"
        >
          <Download className="w-3.5 h-3.5 text-amber-600 dark:text-[#FACC15]" strokeWidth={1.8} />
          <span>{t.navData}</span>
        </button>
      </div>

      <FoodLibraryManagerModal
        isOpen={showFoodLibraryModal}
        onClose={() => {
          setShowFoodLibraryModal(false);
          setCustomFoodsCount(getCustomFoods().length);
        }}
        language={language}
        onLibraryChanged={() => setCustomFoodsCount(getCustomFoods().length)}
      />
    </div>
  );
};
