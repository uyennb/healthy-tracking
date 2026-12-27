import React, { useState, useRef, useEffect } from 'react';
import { User, Camera, Calendar, UserCheck, Scale, Ruler, Sparkles, Database, Download, Watch, Sun, Moon } from 'lucide-react';
import { UserProfile, Language } from '../../types/health';
import { ThemeMode } from '../../utils/themeUtils';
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
  onSaveProfile: (profile: UserProfile) => void;
  language: Language;
  onChangeLanguage: (lang: Language) => void;
  theme: ThemeMode;
  onChangeTheme: (theme: ThemeMode) => void;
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
  onSaveProfile,
  language,
  theme,
  onChangeTheme,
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
        alert('Dung lượng ảnh tối đa là 5MB');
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
    setTimeout(() => setSaveSuccess(false), 3000);
  };

  return (
    <div className="space-y-4 mb-6">
      {/* Theme Appearance Switcher */}
      <div className="glass-card rounded-2xl p-3.5 flex items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold text-slate-900 dark:text-white text-xs">
            {language === 'vi' ? 'Giao diện hiển thị' : 'Appearance'}
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {language === 'vi' ? 'Tối mềm có chiều sâu hoặc Sáng trong trẻo' : 'Layered Dark Glass or Crisp Light'}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-1 glass-subcard p-1 rounded-xl">
          <button
            type="button"
            onClick={() => onChangeTheme('dark')}
            className={`px-3 py-1.5 rounded-lg text-[11px] font-medium flex items-center gap-1.5 transition ${
              theme === 'dark'
                ? 'glass-btn text-teal-600 dark:text-teal-300 font-semibold'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Moon className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>{language === 'vi' ? 'Tối' : 'Dark'}</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeTheme('light')}
            className={`px-3 py-1.5 rounded-lg text-[11px] font-medium flex items-center gap-1.5 transition ${
              theme === 'light'
                ? 'glass-btn text-slate-900 font-semibold'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Sun className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>{language === 'vi' ? 'Sáng' : 'Light'}</span>
          </button>
        </div>
      </div>

      {/* Profile Card Header */}
      <div className="glass-card rounded-3xl p-5 text-center relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-16 bg-gradient-to-r from-teal-500/20 via-sky-500/15 to-emerald-500/20 dark:from-teal-400/15 dark:via-sky-400/12 dark:to-indigo-400/15" />

        {/* Avatar Section */}
        <div className="relative pt-4 mb-3 inline-block">
          <div className="w-24 h-24 rounded-full border-4 border-white/80 dark:border-white/15 shadow-lg overflow-hidden bg-slate-100 dark:bg-white/10 mx-auto flex items-center justify-center relative group">
            {formData.avatarUrl ? (
              <img src={formData.avatarUrl} alt={formData.name} className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full bg-gradient-to-tr from-teal-500/20 to-sky-500/20 text-teal-600 dark:text-teal-300 flex items-center justify-center font-semibold text-3xl">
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

        <h2 className="text-lg font-semibold text-slate-900 dark:text-white tracking-tight">{formData.name || 'Người dùng'}</h2>
        <p className="text-xs font-normal text-slate-500 dark:text-slate-400 mt-0.5">
          {age > 0 ? `${age} ${t.unitYears}` : ''} • {formData.gender === 'male' ? t.male : formData.gender === 'female' ? t.female : t.otherGender}
        </p>

        {/* Quick Health Stats Banner */}
        <div className="mt-4 grid grid-cols-3 gap-2 glass-subcard p-3 rounded-2xl text-center tabular-nums">
          <div>
            <span className="block text-[10px] font-medium text-slate-400 dark:text-slate-500 uppercase tracking-wider">{t.heightLabel}</span>
            <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">{formData.height} {t.unitCm}</span>
          </div>

          <div className="border-x border-slate-200/70 dark:border-white/[0.08]">
            <span className="block text-[10px] font-medium text-slate-400 dark:text-slate-500 uppercase tracking-wider">{t.weightLabel}</span>
            <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">{weightStr || formData.weight} {t.unitKg}</span>
          </div>

          <div>
            <span className="block text-[10px] font-medium text-slate-400 dark:text-slate-500 uppercase tracking-wider">{t.bmiTitle}</span>
            <span className={`text-sm font-semibold ${bmiInfo.color}`}>{bmiInfo.bmi} ({bmiInfo.category})</span>
          </div>
        </div>
      </div>

      {/* Edit Profile Form */}
      <form onSubmit={handleSubmit} className="glass-card rounded-3xl p-5 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200/70 dark:border-white/[0.07]">
          <h3 className="font-semibold text-slate-900 dark:text-white text-sm flex items-center gap-1.5">
            <UserCheck className="w-4 h-4 text-teal-600 dark:text-teal-300" strokeWidth={1.85} /> {t.profileTitle}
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
            className="w-full glass-subcard rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-400/35"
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
                    ? 'bg-teal-500/15 dark:bg-teal-400/15 border border-teal-500/40 dark:border-teal-300/40 text-teal-700 dark:text-teal-300 font-semibold'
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
              <Calendar className="w-3.5 h-3.5 text-teal-600 dark:text-teal-300 flex-shrink-0" strokeWidth={1.85} />
              <span>{t.birthDate}</span>
            </label>
            <div className="text-[11px] font-medium text-teal-700 dark:text-teal-300 bg-teal-500/10 dark:bg-teal-400/10 px-2.5 py-1 rounded-lg border border-teal-500/20 dark:border-teal-300/20">
              {t.ageCalculated}: {age} {t.unitYears}
            </div>
          </div>
          <input
            type="date"
            required
            value={formData.birthDate}
            onChange={e => setFormData({ ...formData, birthDate: e.target.value })}
            className="w-full glass-subcard rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-400/35"
          />
        </div>

        {/* Height & Weight */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5 flex items-center gap-1">
              <Ruler className="w-3.5 h-3.5 text-teal-600 dark:text-teal-300" strokeWidth={1.85} /> {t.heightLabel}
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
                className="w-full glass-subcard rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-400/35"
              />
              <span className="absolute right-3 top-2.5 text-xs font-normal text-slate-400">cm</span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5 flex items-center gap-1">
              <Scale className="w-3.5 h-3.5 text-teal-600 dark:text-teal-300" strokeWidth={1.85} /> {t.weightLabel}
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
                className="w-full glass-subcard rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-400/35"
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
              <span>Đã lưu thành công!</span>
            ) : (
              <span>{t.saveProfile}</span>
            )}
          </button>
        </div>
      </form>

      {/* Cloud Sync Section (Sole Sync entrypoint — deduplicated from Header) */}
      {onOpenCloudSync && (
        <div className="glass-card rounded-3xl p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-teal-500/15 dark:bg-teal-400/15 text-teal-600 dark:text-teal-300 border border-teal-500/20 flex items-center justify-center">
              <Sparkles className="w-4 h-4" strokeWidth={1.85} />
            </div>
            <div>
              <h4 className="font-semibold text-slate-900 dark:text-white text-xs">
                {language === 'vi' ? 'Đồng bộ Google Drive' : 'Google Drive Sync'}
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-normal">
                {gdriveConnected
                  ? (gdriveUser?.email || (language === 'vi' ? 'Đã kết nối Google Drive' : 'Google Drive Connected'))
                  : (syncCode
                      ? `Mã: ${syncCode}`
                      : (language === 'vi' ? 'Lưu trên Google Drive cá nhân, an toàn vĩnh viễn' : 'Safe sync on your personal Google Drive'))}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenCloudSync}
            className="flex items-center gap-1.5 text-xs font-semibold px-3.5 py-2 rounded-xl glass-btn text-teal-700 dark:text-teal-300 active:scale-95"
          >
            <span>{(gdriveConnected || syncCode) ? (language === 'vi' ? 'Mở Sync' : 'Manage Sync') : (language === 'vi' ? 'Bật Sync' : 'Enable Sync')}</span>
          </button>
        </div>
      )}

      {/* WHOOP Integration Card */}
      {onOpenWhoopSync && (
        <div className="glass-card rounded-3xl p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-sky-500/15 dark:bg-sky-400/15 text-sky-600 dark:text-sky-300 flex items-center justify-center border border-sky-400/25">
              <Watch className="w-4 h-4" strokeWidth={1.85} />
            </div>
            <div>
              <h4 className="font-semibold text-slate-900 dark:text-white text-xs">WHOOP Integration</h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-normal">
                {whoopConnected
                  ? (whoopUser?.name || whoopUser?.email || (language === 'vi' ? 'Đã liên kết WHOOP' : 'WHOOP Connected'))
                  : (language === 'vi' ? 'Tự lấy Thời gian tập, Calo tập & TDEE' : 'Auto-sync Workout Duration, Burn & TDEE')}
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

      {/* Data Management Section */}
      <div className="glass-card rounded-3xl p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl glass-subcard text-slate-600 dark:text-slate-300 flex items-center justify-center">
            <Database className="w-4 h-4 text-teal-600 dark:text-teal-300" strokeWidth={1.85} />
          </div>
          <div>
            <h4 className="font-semibold text-slate-900 dark:text-white text-xs">{language === 'vi' ? 'Quản lý Dữ liệu App' : 'App Data Management'}</h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-normal">{language === 'vi' ? 'Xuất Excel (.xlsx) / JSON, Khôi phục sao lưu' : 'Export Excel (.xlsx) / JSON, Restore backup'}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenDataManagement}
          className="flex items-center gap-1.5 text-xs font-medium px-3 py-2 rounded-xl glass-btn text-slate-700 dark:text-slate-200 active:scale-95"
        >
          <Download className="w-3.5 h-3.5 text-teal-600 dark:text-teal-300" strokeWidth={1.85} />
          <span>{t.navData}</span>
        </button>
      </div>
    </div>
  );
};
