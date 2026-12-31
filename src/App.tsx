import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Header } from './components/layout/Header';
import { BottomNav, TabType } from './components/layout/BottomNav';
import { PeriodFilter } from './components/common/PeriodFilter';
import { SummaryCards } from './components/dashboard/SummaryCards';
import { TodayOverviewCard } from './components/dashboard/TodayOverviewCard';
import { NutritionChart } from './components/charts/NutritionChart';
import { EnergyBalanceChart } from './components/charts/EnergyBalanceChart';
import { WorkoutChart } from './components/charts/WorkoutChart';
import { LogDataTable } from './components/table/LogDataTable';
import { DailyLogModal, SingleMealSubmission } from './components/forms/DailyLogModal';
import { WorkoutLogModal } from './components/forms/WorkoutLogModal';
import { TdeeLogModal } from './components/forms/TdeeLogModal';
import { DataManagementModal } from './components/settings/DataManagementModal';
import { CloudSyncModal } from './components/settings/CloudSyncModal';
import { useModalIsolationLock, MODAL_PORTAL_ISOLATION_PROPS, isEventInsideModalOrExternal } from './hooks/useSwipeDownToDismiss';
import { WhoopSyncModal } from './components/settings/WhoopSyncModal';
import { ProfileView } from './components/profile/ProfileView';

import { DailyLog, PeriodType, ChartsPeriodMode, ChartGranularity, DisplayMode, CustomDateRange, UserProfile, UserGoals, Language, SyncStatus, WorkoutSession, TdeeSource } from './types/health';
import { ChartsPeriodSummary } from './components/charts/ChartsPeriodSummary';
import { AchievementModals, SelectedDetailState } from './components/achievements/AchievementModals';
import {
  computePeriodKpiStats,
  evaluateBadges,
  selectYearHighlightBadges,
  HighlightBadgeItem,
} from './utils/achievementBadges';
import {
  getStoredLogs,
  getAllStoredLogsWithTombstones,
  saveLogsWithTombstones,
  upsertLog,
  appendNutritionEntryToDate,
  saveWorkoutsForDate,
  saveTdeeForDate,
  getGoalHistory,
  addWeightRecord,
  deleteLog,
  resetToSampleData,
  clearAllLogs,
  saveLogs,
  getStoredProfile,
  saveProfile,
  getStoredGoals,
  saveGoals,
  getStoredLanguage,
  saveLanguage,
  getStoredSyncCode,
  saveSyncCode,
  clearSyncCode,
  saveSyncToken,
  getLastSyncTime,
  saveLastSyncTime,
  recordAnalystCompletedMonthEvent,
  applyRestoredBackupMetadata,
  ImportedBackupPayload,
} from './utils/storageUtils';
import {
  filterLogsByDateRange,
  filterLogsByPeriod,
  findLatestCompletedMonthWithData,
  getCalendarPeriodBounds,
  getLocalTodayDateStr,
  processChartData,
} from './utils/dateUtils';
import { checkForAppUpdate, forceReloadApp } from './utils/appUpdate';
import { ThemeMode, getStoredTheme, saveTheme, applyThemeToDocument } from './utils/themeUtils';
import { getTranslation } from './utils/i18n';
import { format, subDays } from 'date-fns';
import { BarChart3, LineChart as LineChartIcon, Table as TableIcon, Database, Download, Utensils, Dumbbell, Flame, X } from 'lucide-react';
import {
  pushDataToCloud,
  subscribeToCloudSync,
  reconcileWithCloud,
  decodeDataFromBase64,
  decodeDataFromBase64Async,
  formatDisplayCode,
  mergeLogsConflictSafe,
  mergeProfilesConflictSafe,
} from './services/cloudSyncService';
import {
  GoogleUser,
  isGoogleDriveConnected,
  getStoredGoogleUser,
  getGoogleDriveLastSyncTime,
  checkGoogleDriveAuthStatus,
  syncWithGoogleDrive,
  pushToGoogleDrive,
  subscribeToGoogleDriveSync,
  disconnectGoogleDrive,
} from './services/googleDriveService';
import {
  WhoopUser,
  isWhoopConnected,
  getStoredWhoopUser,
  checkWhoopAuthStatus,
  fetchWhoopDays,
  applyWhoopMetricsToLogs,
} from './services/whoopService';

export function App() {
  const [logs, setLogs] = useState<DailyLog[]>([]);
  const [profile, setProfile] = useState<UserProfile>(getStoredProfile());
  const [goals, setGoals] = useState<UserGoals>(getStoredGoals());
  const [language, setLanguage] = useState<Language>(getStoredLanguage());
  const [theme, setTheme] = useState<ThemeMode>(getStoredTheme());
  const [syncCode, setSyncCode] = useState<string>(getStoredSyncCode());

  useEffect(() => {
    applyThemeToDocument(theme);
  }, [theme]);

  const handleToggleTheme = () => {
    const next: ThemeMode = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    saveTheme(next);
  };

  const handleChangeTheme = (next: ThemeMode) => {
    setTheme(next);
    saveTheme(next);
  };
  const [gdriveConnected, setGdriveConnected] = useState<boolean>(isGoogleDriveConnected());
  const [gdriveUser, setGdriveUser] = useState<GoogleUser | null>(getStoredGoogleUser());
  const [gdriveNeedsReauth, setGdriveNeedsReauth] = useState<boolean>(false);
  const [whoopConnected, setWhoopConnected] = useState<boolean>(isWhoopConnected());
  const [whoopUser, setWhoopUser] = useState<WhoopUser | null>(getStoredWhoopUser());
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('synced');
  const [lastSyncTime, setLastSyncTime] = useState<string | null>(
    getGoogleDriveLastSyncTime() || getLastSyncTime()
  );

  const [period, setPeriod] = useState<PeriodType>('all');
  const [customRange, setCustomRange] = useState<CustomDateRange>({
    startDate: format(subDays(new Date(), 30), 'yyyy-MM-dd'),
    endDate: format(new Date(), 'yyyy-MM-dd'),
  });

  const [activeTab, setActiveTab] = useState<TabType>('dashboard');
  const [tabDragPx, setTabDragPx] = useState<number>(0);
  const [isTabAnimating, setIsTabAnimating] = useState<boolean>(false);
  const [tabViewportWidth, setTabViewportWidth] = useState<number>(390);
  const mainViewportRef = useRef<HTMLElement>(null);
  const tabTransitionTimerRef = useRef<number | null>(null);
  const tabSwipeRef = useRef<{
    x: number;
    y: number;
    time: number;
    locked: 'x' | 'y' | null;
  } | null>(null);
  const TAB_ORDER: TabType[] = ['dashboard', 'charts', 'table', 'profile'];

  useEffect(() => {
    return () => {
      if (tabTransitionTimerRef.current !== null) {
        window.clearTimeout(tabTransitionTimerRef.current);
      }
    };
  }, []);
  const [displayMode, setDisplayMode] = useState<DisplayMode>('bar');
  const [chartsPeriodMode, setChartsPeriodMode] = useState<ChartsPeriodMode>(() => {
    try {
      const saved = localStorage.getItem('nutrifit_charts_period_mode_v1');
      if (saved === 'week' || saved === 'month' || saved === 'year') return saved;
    } catch {}
    return 'month';
  });
  const [chartsPeriodOffset, setChartsPeriodOffset] = useState<number>(0);
  const [chartGranularity, setChartGranularity] = useState<ChartGranularity>(() => {
    try {
      const saved = localStorage.getItem('nutrifit_charts_period_mode_v1');
      if (saved === 'year') return 'month';
    } catch {}
    return 'day';
  });
  const [showChartTrend, setShowChartTrend] = useState<boolean>(false);
  const [chartsAllModalState, setChartsAllModalState] = useState<{
    open: boolean;
    year: number | null;
  }>({ open: false, year: null });
  const [chartsSelectedDetail, setChartsSelectedDetail] = useState<SelectedDetailState>(null);

  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);
  const [isQuickAddMenuOpen, setIsQuickAddMenuOpen] = useState<boolean>(false);
  const [isWorkoutModalOpen, setIsWorkoutModalOpen] = useState<boolean>(false);
  const [isTdeeModalOpen, setIsTdeeModalOpen] = useState<boolean>(false);
  const [activeOverviewDate, setActiveOverviewDate] = useState<string>(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
  const [editingLog, setEditingLog] = useState<DailyLog | null>(null);
  const [isDataModalOpen, setIsDataModalOpen] = useState<boolean>(false);
  const [isSyncModalOpen, setIsSyncModalOpen] = useState<boolean>(false);
  const [isWhoopModalOpen, setIsWhoopModalOpen] = useState<boolean>(false);
  const [isSyncingWhoopToday, setIsSyncingWhoopToday] = useState<boolean>(false);
  const [hasAppUpdate, setHasAppUpdate] = useState<boolean>(false);
  const [isCheckingUpdate, setIsCheckingUpdate] = useState<boolean>(false);

  const [toastMsg, setToastMsg] = useState<string>('');

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 4000);
  };

  const t = getTranslation(language);

  useEffect(() => {
    const onLogsUpdated = () => {
      setLogs(getStoredLogs());
      pushActiveCloudSync();
    };
    window.addEventListener('nutrifit:logs-updated', onLogsUpdated);
    return () => window.removeEventListener('nutrifit:logs-updated', onLogsUpdated);
  }, []);

  // 1. Initial Startup Flow: Read local storage first, handle Google Drive callback or sync
  useEffect(() => {
    const loadedLogs = getStoredLogs();
    const storedProfile = getStoredProfile();
    setLogs(loadedLogs);
    setProfile(storedProfile);
    setLanguage(getStoredLanguage());

    const runGoogleDriveStartupSync = async (isPostLoginRedirect = false) => {
      setSyncStatus('syncing');
      if (isPostLoginRedirect) {
        const status = await checkGoogleDriveAuthStatus();
        if (status.authenticated) {
          setGdriveConnected(true);
          setGdriveUser(status.user);
          setGdriveNeedsReauth(false);
        }
      }

      const res = await syncWithGoogleDrive(getAllStoredLogsWithTombstones(), getStoredProfile(), false);
      if (res.success && res.logs) {
        setLogs(res.logs);
        if (res.profile) setProfile(res.profile);
        setSyncStatus('synced');
        setGdriveNeedsReauth(false);
        if (res.updatedAt) setLastSyncTime(res.updatedAt);
        const latestUser = getStoredGoogleUser();
        if (latestUser) setGdriveUser(latestUser);
        if (isPostLoginRedirect) {
          showToast(language === 'vi' ? '✅ Đã kết nối và đồng bộ Google Drive thành công!' : '✅ Google Drive connected & synced!');
        }
      } else if (res.needsReauth) {
        setGdriveNeedsReauth(true);
        setSyncStatus('error');
      } else if (res.isOffline) {
        setSyncStatus('pending');
      } else {
        setSyncStatus('error');
      }
    };

    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.has('_refresh')) {
        params.delete('_refresh');
        const cleanQuery = params.toString();
        window.history.replaceState(
          {},
          '',
          `${window.location.pathname}${cleanQuery ? `?${cleanQuery}` : ''}`
        );
      }
      const gdriveParam = params.get('gdrive_connected');
      const gdriveErr = params.get('gdrive_error');
      const whoopParam = params.get('whoop_connected');
      const whoopErr = params.get('whoop_error');

      if (gdriveParam === '1') {
        window.history.replaceState({}, '', window.location.pathname);
        setGdriveConnected(true);
        runGoogleDriveStartupSync(true);
        return;
      }

      if (gdriveErr) {
        window.history.replaceState({}, '', window.location.pathname);
        showToast(`⚠️ ${gdriveErr}`);
        setIsSyncModalOpen(true);
      }

      if (whoopParam === '1') {
        window.history.replaceState({}, '', window.location.pathname);
        setWhoopConnected(true);
        checkWhoopAuthStatus().then(async status => {
          if (status.authenticated) {
            setWhoopUser(status.user);
            const res = await fetchWhoopDays(14);
            if (res.success && res.days) {
              const applied = applyWhoopMetricsToLogs(res.days);
              setLogs(applied.activeLogs);
              showToast(`⌚ Đã liên kết WHOOP và đồng bộ ${applied.updatedCount} ngày!`);
              if (isGoogleDriveConnected()) {
                runGoogleDriveStartupSync(false);
              }
            }
          }
        });
      }

      if (whoopErr) {
        window.history.replaceState({}, '', window.location.pathname);
        showToast(`⚠️ ${whoopErr}`);
        setIsWhoopModalOpen(true);
      }
    }

    if (isGoogleDriveConnected()) {
      runGoogleDriveStartupSync(false);
    } else {
      const currentSyncCode = getStoredSyncCode();
      if (currentSyncCode) {
        setSyncStatus('syncing');
        reconcileWithCloud(currentSyncCode, getAllStoredLogsWithTombstones(), storedProfile).then(result => {
          setLogs(result.logs);
          setProfile(result.profile);
          setSyncStatus(result.status);
          if (result.status === 'synced') {
            const nowIso = new Date().toISOString();
            setLastSyncTime(nowIso);
            saveLastSyncTime(nowIso);
          }
        }).catch(() => {
          setSyncStatus('error');
        });
      } else {
        setSyncStatus('pending');
      }
    }

    // Auto-sync WHOOP in background on startup if connected
    if (isWhoopConnected()) {
      fetchWhoopDays(14).then(res => {
        if (res.success && res.days) {
          const applied = applyWhoopMetricsToLogs(res.days);
          if (applied.updatedCount > 0) {
            setLogs(applied.activeLogs);
            if (isGoogleDriveConnected()) {
              pushToGoogleDrive(getAllStoredLogsWithTombstones(), getStoredProfile());
            }
          }
        }
      }).catch(() => {});
    }
  }, []);

  // 2. Realtime Background Sync Subscription (Google Drive preferred, legacy Upstash fallback)
  useEffect(() => {
    if (gdriveConnected) {
      const unsubscribe = subscribeToGoogleDriveSync(result => {
        if (result.logs) setLogs(result.logs);
        if (result.profile) setProfile(result.profile);
        setSyncStatus(result.status);
        if (typeof result.needsReauth === 'boolean') {
          setGdriveNeedsReauth(result.needsReauth);
        }
        if (result.updatedAt) setLastSyncTime(result.updatedAt);
      });
      return () => unsubscribe();
    }

    if (!syncCode) return;

    const unsubscribe = subscribeToCloudSync(syncCode, result => {
      setLogs(result.logs);
      setProfile(result.profile);
      setSyncStatus(result.status);
      if (result.status === 'synced') {
        const nowIso = new Date().toISOString();
        setLastSyncTime(nowIso);
        saveLastSyncTime(nowIso);
      }
    });

    return () => unsubscribe();
  }, [gdriveConnected, syncCode]);

  // 3. Check URL query string for direct 1-click sync link (?sync=XXX-XXX&token=...&d=PAYLOAD)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const querySync = params.get('sync');
      const queryToken = params.get('token');
      const queryData = params.get('data') || params.get('d');

      if (queryToken) {
        saveSyncToken(queryToken);
      }

      if (queryData) {
        const decoded = decodeDataFromBase64(queryData);
        if (decoded && decoded.logs && decoded.logs.length > 0) {
          const currentLocal = getAllStoredLogsWithTombstones();
          const mergedLogs = mergeLogsConflictSafe(currentLocal, decoded.logs);
          saveLogsWithTombstones(mergedLogs);
          setLogs(mergedLogs.filter(l => !l.deletedAt));

          const currentProfile = getStoredProfile();
          const mergedProf = mergeProfilesConflictSafe(currentProfile, decoded.profile);
          saveProfile(mergedProf);
          setProfile(mergedProf);

          if (querySync) {
            const clean = formatDisplayCode(querySync);
            saveSyncCode(clean);
            setSyncCode(clean);
            setSyncStatus('syncing');
            pushDataToCloud(clean, mergedLogs, mergedProf, queryToken || undefined).then(res => {
              if (res.success && res.data) {
                setLogs(res.data.logs.filter(l => !l.deletedAt));
                setProfile(res.data.profile);
                setSyncStatus('synced');
                saveLastSyncTime(res.data.updatedAt);
                setLastSyncTime(res.data.updatedAt);
                showToast(language === 'vi' ? '✅ Đã đồng bộ 100% dữ liệu thành công!' : '✅ Synced 100% data successfully!');
              } else {
                setSyncStatus('pending');
                showToast(language === 'vi' ? 'ℹ️ Đã nhập dữ liệu vào thiết bị nhưng chưa đồng bộ Cloud' : 'ℹ️ Data imported locally, cloud sync pending');
              }
            });
          } else {
            showToast(language === 'vi' ? '✅ Đã nhập dữ liệu vào thiết bị thành công!' : '✅ Data imported locally!');
          }
          window.history.replaceState({}, '', window.location.pathname);
          return;
        }

        decodeDataFromBase64Async(queryData).then(asyncDecoded => {
          if (asyncDecoded && asyncDecoded.logs && asyncDecoded.logs.length > 0) {
            const currentLocal = getAllStoredLogsWithTombstones();
            const mergedLogs = mergeLogsConflictSafe(currentLocal, asyncDecoded.logs);
            saveLogsWithTombstones(mergedLogs);
            setLogs(mergedLogs.filter(l => !l.deletedAt));

            const currentProfile = getStoredProfile();
            const mergedProf = mergeProfilesConflictSafe(currentProfile, asyncDecoded.profile);
            saveProfile(mergedProf);
            setProfile(mergedProf);

            if (querySync) {
              const clean = formatDisplayCode(querySync);
              saveSyncCode(clean);
              setSyncCode(clean);
              setSyncStatus('syncing');
              pushDataToCloud(clean, mergedLogs, mergedProf, queryToken || undefined).then(res => {
                if (res.success && res.data) {
                  setLogs(res.data.logs.filter(l => !l.deletedAt));
                  setProfile(res.data.profile);
                  setSyncStatus('synced');
                  saveLastSyncTime(res.data.updatedAt);
                  setLastSyncTime(res.data.updatedAt);
                  showToast(language === 'vi' ? '✅ Đã đồng bộ 100% dữ liệu thành công!' : '✅ Synced 100% data successfully!');
                } else {
                  setSyncStatus('pending');
                  showToast(language === 'vi' ? 'ℹ️ Đã nhập dữ liệu vào thiết bị nhưng chưa đồng bộ Cloud' : 'ℹ️ Data imported locally, cloud sync pending');
                }
              });
            } else {
              showToast(language === 'vi' ? '✅ Đã nhập dữ liệu vào thiết bị thành công!' : '✅ Data imported locally!');
            }
            window.history.replaceState({}, '', window.location.pathname);
          }
        });
        return;
      }

      if (querySync) {
        const clean = formatDisplayCode(querySync);
        saveSyncCode(clean);
        setSyncCode(clean);
        setSyncStatus('syncing');
        reconcileWithCloud(clean, getAllStoredLogsWithTombstones(), getStoredProfile(), queryToken || undefined).then(result => {
          setLogs(result.logs);
          setProfile(result.profile);
          setSyncStatus(result.status);
          if (result.status === 'synced') {
            const nowIso = new Date().toISOString();
            setLastSyncTime(nowIso);
            saveLastSyncTime(nowIso);
          }
        });
        window.history.replaceState({}, '', window.location.pathname);
      }
    }
  }, []);

  const filteredLogs = useMemo(() => {
    return filterLogsByPeriod(logs, period, customRange);
  }, [logs, period, customRange]);

  const goalHistory = useMemo(() => getGoalHistory(), [goals]);

  const chartsBounds = useMemo(
    () => getCalendarPeriodBounds(chartsPeriodMode, chartsPeriodOffset),
    [chartsPeriodMode, chartsPeriodOffset]
  );

  const chartsPeriodLogs = useMemo(
    () => filterLogsByDateRange(logs, chartsBounds.startDate, chartsBounds.endDateExclusive),
    [logs, chartsBounds]
  );

  const chartData = useMemo(() => {
    return processChartData(chartsPeriodLogs, chartGranularity, goals, goalHistory);
  }, [chartsPeriodLogs, chartGranularity, goals, goalHistory]);

  const chartsKpiStats = useMemo(
    () =>
      computePeriodKpiStats({
        logs,
        startDate: chartsBounds.startDate,
        endDateExclusive: chartsBounds.endDateExclusive,
        goals,
        goalHistory,
        language,
      }),
    [logs, chartsBounds, goals, goalHistory, language]
  );

  const achievementSummary = useMemo(
    () =>
      evaluateBadges({
        logs,
        profile,
        goals,
        goalHistory,
        language,
      }),
    [logs, profile, goals, goalHistory, language]
  );

  const yearHighlights = useMemo(
    () => selectYearHighlightBadges(achievementSummary, chartsBounds.year, 3),
    [achievementSummary, chartsBounds.year]
  );

  const handleChangeChartsPeriodMode = (nextMode: ChartsPeriodMode) => {
    setChartsPeriodMode(nextMode);
    setChartsPeriodOffset(0);
    setChartGranularity(nextMode === 'year' ? 'month' : 'day');
    try {
      localStorage.setItem('nutrifit_charts_period_mode_v1', nextMode);
    } catch {}
  };

  const latestChartsDataHint = useMemo(() => {
    if (chartsKpiStats.daysLogged > 0) return null;
    const activeSorted = (logs || [])
      .filter(l => l && !l.deletedAt && /^\d{4}-\d{2}-\d{2}$/.test(l.date))
      .sort((a, b) => b.date.localeCompare(a.date));
    const latest = activeSorted[0];
    if (!latest) return null;

    const latestDate = new Date(`${latest.date}T12:00:00`);
    const now = new Date();
    let targetOffset = 0;
    if (chartsPeriodMode === 'year') {
      targetOffset = latestDate.getFullYear() - now.getFullYear();
    } else if (chartsPeriodMode === 'month') {
      targetOffset =
        (latestDate.getFullYear() - now.getFullYear()) * 12 +
        (latestDate.getMonth() - now.getMonth());
    } else {
      const targetBounds = getCalendarPeriodBounds('week', 0, latestDate);
      const curBounds = getCalendarPeriodBounds('week', 0, now);
      const diffMs =
        new Date(`${targetBounds.startDate}T12:00:00`).getTime() -
        new Date(`${curBounds.startDate}T12:00:00`).getTime();
      targetOffset = Math.round(diffMs / (7 * 86400000));
    }
    if (targetOffset === chartsPeriodOffset) return null;
    const targetBounds = getCalendarPeriodBounds(chartsPeriodMode, targetOffset);
    return {
      label: language === 'vi' ? `Xem ${targetBounds.labelVi}` : `Go to ${targetBounds.labelEn}`,
      onJump: () => setChartsPeriodOffset(targetOffset),
    };
  }, [chartsKpiStats.daysLogged, logs, chartsPeriodMode, chartsPeriodOffset, language]);

  const completedMonthReport = useMemo(
    () => findLatestCompletedMonthWithData(logs),
    [logs]
  );

  useEffect(() => {
    if (activeTab !== 'charts') return;
    const todayMonthKey = getLocalTodayDateStr().slice(0, 7);
    const viewedCompletedMonthKey =
      chartsPeriodMode === 'month' &&
      chartsBounds.monthKey < todayMonthKey &&
      chartsKpiStats.daysLogged > 0
        ? chartsBounds.monthKey
        : chartGranularity === 'month' && completedMonthReport && completedMonthReport.daysCount > 0
        ? completedMonthReport.monthKey
        : null;

    if (!viewedCompletedMonthKey) return;
    // Wait briefly so casual horizontal swipes passing over Charts don't trigger Analyst falsely
    const timer = window.setTimeout(() => {
      recordAnalystCompletedMonthEvent(viewedCompletedMonthKey);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [activeTab, chartsPeriodMode, chartsBounds.monthKey, chartsKpiStats.daysLogged, chartGranularity, completedMonthReport]);

  const handleInspectChartHighlight = (item: HighlightBadgeItem) => {
    if (item.kind === 'chain' && item.chainId) {
      setChartsSelectedDetail({ kind: 'chain', chainId: item.chainId, level: item.level });
    } else {
      setChartsSelectedDetail({ kind: 'special', specialId: item.specialId || item.id });
    }
  };

  const handleSelectChartDate = (dateStr: string) => {
    if (chartGranularity !== 'day') return;
    const match = logs.find(l => l.date === dateStr && !l.deletedAt);
    if (match) {
      setEditingLog(match);
      setIsAddModalOpen(true);
    } else {
      setActiveOverviewDate(dateStr);
      setActiveTab('dashboard');
    }
  };

  const pushActiveCloudSync = (overrideProfile?: UserProfile) => {
    const targetProfile = overrideProfile || profile;

    if (gdriveConnected) {
      setSyncStatus('syncing');
      pushToGoogleDrive(getAllStoredLogsWithTombstones(), targetProfile)
        .then(res => {
          if (res.success && res.logs) {
            setLogs(res.logs);
            if (res.profile) setProfile(res.profile);
            setSyncStatus('synced');
            setGdriveNeedsReauth(false);
            if (res.updatedAt) setLastSyncTime(res.updatedAt);
          } else if (res.needsReauth) {
            setGdriveNeedsReauth(true);
            setSyncStatus('error');
          } else if (res.isOffline) {
            setSyncStatus('pending');
          } else {
            setSyncStatus('error');
          }
        })
        .catch(() => setSyncStatus('error'));
      return;
    }

    if (syncCode) {
      setSyncStatus('syncing');
      pushDataToCloud(syncCode, getAllStoredLogsWithTombstones(), targetProfile)
        .then(res => {
          if (res.success && res.data) {
            setLogs(res.data.logs.filter(l => !l.deletedAt));
            setProfile(res.data.profile);
            setSyncStatus('synced');
            setLastSyncTime(res.data.updatedAt);
          } else {
            setSyncStatus('error');
          }
        })
        .catch(() => setSyncStatus('error'));
    }
  };

  // Handle Save (Add/Edit) Day Log: full day edit from Data Table
  const handleSaveLog = (logData: Omit<DailyLog, 'id'> & { id?: string }) => {
    const updated = upsertLog(logData);
    setLogs(updated);
    setEditingLog(null);

    const dateFormatted = logData.date ? logData.date.split('-').reverse().join('/') : '';
    showToast(language === 'vi' ? `✅ Đã cập nhật nhật ký ngày ${dateFormatted}!` : `✅ Updated daily log for ${dateFormatted}!`);

    pushActiveCloudSync();
  };

  // Handle Single Meal Nutrition Entry from (+) button: accumulates into the day & lets Overview auto-calculate balance
  const handleAddSingleMeal = (entry: SingleMealSubmission) => {
    const updated = appendNutritionEntryToDate(entry);
    setLogs(updated);
    setEditingLog(null);

    const dateFormatted = entry.date ? entry.date.split('-').reverse().join('/') : '';
    showToast(
      language === 'vi'
        ? `✅ Đã thêm ${Math.round(entry.caloIn)} kcal vào ngày ${dateFormatted}`
        : `✅ Added ${Math.round(entry.caloIn)} kcal to ${dateFormatted}`
    );

    if (whoopConnected) {
      fetchWhoopDays(14)
        .then(res => {
          if (res.success && res.days) {
            const applied = applyWhoopMetricsToLogs(res.days);
            if (applied.updatedCount > 0) {
              setLogs(applied.activeLogs);
            }
          }
        })
        .finally(() => {
          pushActiveCloudSync();
        });
    } else {
      pushActiveCloudSync();
    }
  };

  const handleSaveWorkouts = (date: string, workouts: WorkoutSession[]) => {
    const updated = saveWorkoutsForDate(date, workouts);
    setLogs(updated);
    pushActiveCloudSync();
    showToast(
      language === 'vi'
        ? `🏋️ Đã lưu ${workouts.length} buổi tập (${date})`
        : `🏋️ Saved ${workouts.length} workout(s) (${date})`
    );
  };

  const handleSaveTdee = (date: string, caloOut: number, source: TdeeSource) => {
    const updated = saveTdeeForDate(date, caloOut, source);
    setLogs(updated);
    pushActiveCloudSync();
    showToast(
      language === 'vi'
        ? `🔥 Đã cập nhật TDEE ${caloOut.toLocaleString('en-US')} kcal (${date})`
        : `🔥 Updated TDEE ${caloOut.toLocaleString('en-US')} kcal (${date})`
    );
  };

  // Handle Delete Log: immediate local tombstone with deletedAt, then cloud sync
  const handleDeleteLog = (id: string) => {
    const updated = deleteLog(id);
    setLogs(updated);
    pushActiveCloudSync();
  };

  const handleQuickReset = () => {
    const resetLogs = resetToSampleData();
    setLogs(resetLogs.filter(l => !l.deletedAt));
    pushActiveCloudSync();
  };

  const handleClearAll = () => {
    const cleared = clearAllLogs();
    setLogs(cleared);
    pushActiveCloudSync();
  };

  const handleImportLogs = (
    imported: DailyLog[],
    importedProfile?: UserProfile,
    backupPayload?: ImportedBackupPayload
  ) => {
    const allStored = getAllStoredLogsWithTombstones();
    const merged = mergeLogsConflictSafe(allStored, imported);
    saveLogsWithTombstones(merged);
    setLogs(merged.filter(l => !l.deletedAt));

    if (backupPayload) {
      applyRestoredBackupMetadata(backupPayload);
      setGoals(getStoredGoals());
    }

    let nextProfile = profile;
    if (importedProfile) {
      const mergedProf = mergeProfilesConflictSafe(profile, importedProfile);
      saveProfile(mergedProf);
      setProfile(mergedProf);
      nextProfile = mergedProf;
    }

    pushActiveCloudSync(nextProfile);
  };

  const handleSaveProfile = (updatedProfile: UserProfile) => {
    const profileWithMeta: UserProfile = {
      ...updatedProfile,
      updatedAt: new Date().toISOString(),
    };
    if (profileWithMeta.weight > 0 && profileWithMeta.weight !== profile.weight) {
      addWeightRecord(profileWithMeta.weight);
    }
    saveProfile(profileWithMeta);
    setProfile(profileWithMeta);
    pushActiveCloudSync(profileWithMeta);
  };

  const handleChangeLanguage = (newLang: Language) => {
    saveLanguage(newLang);
    setLanguage(newLang);
  };

  const handleSaveGoals = (updatedGoals: UserGoals) => {
    saveGoals(updatedGoals);
    setGoals(updatedGoals);
    showToast(
      language === 'vi'
        ? '🎯 Đã cập nhật mục tiêu dinh dưỡng!'
        : '🎯 Daily macro targets saved!'
    );
  };

  const handleConnectSync = (code: string, cloudData?: { logs: DailyLog[]; profile: UserProfile }) => {
    saveSyncCode(code);
    setSyncCode(code);

    if (cloudData && cloudData.logs && cloudData.logs.length > 0) {
      const currentLocal = getAllStoredLogsWithTombstones();
      const mergedLogs = mergeLogsConflictSafe(currentLocal, cloudData.logs);
      saveLogsWithTombstones(mergedLogs);
      setLogs(mergedLogs.filter(l => !l.deletedAt));

      const currentProfile = getStoredProfile();
      const mergedProf = mergeProfilesConflictSafe(currentProfile, cloudData.profile);
      saveProfile(mergedProf);
      setProfile(mergedProf);

      setSyncStatus('syncing');
      pushDataToCloud(code, mergedLogs, mergedProf).then(res => {
        if (res.success && res.data) {
          setLogs(res.data.logs.filter(l => !l.deletedAt));
          setProfile(res.data.profile);
          setSyncStatus('synced');
          setLastSyncTime(res.data.updatedAt);
        } else {
          setSyncStatus('pending');
        }
      });
    } else {
      setSyncStatus('syncing');
      reconcileWithCloud(code, getAllStoredLogsWithTombstones(), getStoredProfile()).then(result => {
        setLogs(result.logs);
        setProfile(result.profile);
        setSyncStatus(result.status);
        if (result.status === 'synced') {
          const nowIso = new Date().toISOString();
          setLastSyncTime(nowIso);
          saveLastSyncTime(nowIso);
        }
      });
    }
  };

  const handleDisconnectSync = () => {
    clearSyncCode();
    setSyncCode('');
    if (!gdriveConnected) {
      setSyncStatus('pending');
    }
  };

  const handleGoogleDriveSynced = (data: {
    logs: DailyLog[];
    profile: UserProfile;
    updatedAt?: string;
    user?: GoogleUser | null;
  }) => {
    setGdriveConnected(true);
    setGdriveNeedsReauth(false);
    if (data.user) setGdriveUser(data.user);
    setLogs(data.logs.filter(l => !l.deletedAt));
    if (data.profile) setProfile(data.profile);
    setGoals(getStoredGoals());
    setSyncStatus('synced');
    if (data.updatedAt) setLastSyncTime(data.updatedAt);
  };

  const handleDisconnectGoogleDrive = async () => {
    await disconnectGoogleDrive();
    setGdriveConnected(false);
    setGdriveUser(null);
    setGdriveNeedsReauth(false);
    setSyncStatus('pending');
  };

  const handleWhoopSynced = (activeLogs: DailyLog[], user?: WhoopUser | null) => {
    setWhoopConnected(true);
    if (user) setWhoopUser(user);
    setLogs(activeLogs);
    pushActiveCloudSync();
  };

  const handleDisconnectWhoop = () => {
    setWhoopConnected(false);
    setWhoopUser(null);
  };

  const handleQuickRefreshWhoop = async () => {
    if (!whoopConnected || isSyncingWhoopToday) return;
    setIsSyncingWhoopToday(true);
    try {
      const res = await fetchWhoopDays(7);
      if (res.success && res.days) {
        const applied = applyWhoopMetricsToLogs(res.days);
        setLogs(applied.activeLogs);
        showToast(
          language === 'vi'
            ? `⌚ Đã cập nhật WHOOP (${applied.updatedCount} ngày thay đổi)`
            : `⌚ WHOOP synced (${applied.updatedCount} updated)`
        );
        if (applied.updatedCount > 0) {
          pushActiveCloudSync();
        }
      } else if (res.error) {
        showToast(`⚠️ ${res.error}`);
      }
    } finally {
      setIsSyncingWhoopToday(false);
    }
  };

  useEffect(() => {
    let lastCheckedAt = 0;

    const runCheck = async () => {
      const now = Date.now();
      if (now - lastCheckedAt < 30000) return;
      lastCheckedAt = now;
      const res = await checkForAppUpdate();
      if (res.hasUpdate) {
        setHasAppUpdate(true);
      }
    };

    runCheck();

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        runCheck();
      }
    };

    const handleModalOpen = () => {
      tabSwipeRef.current = null;
      setTabDragPx(0);
    };

    window.addEventListener('focus', runCheck);
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('nutrifit:modal-open', handleModalOpen);
    return () => {
      window.removeEventListener('focus', runCheck);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('nutrifit:modal-open', handleModalOpen);
    };
  }, []);

  useModalIsolationLock(isQuickAddMenuOpen);

  const handleRefreshApp = async () => {
    if (isCheckingUpdate) return;
    setIsCheckingUpdate(true);
    try {
      const res = await checkForAppUpdate();
      if (res.hasUpdate) {
        setHasAppUpdate(true);
        showToast(
          language === 'vi'
            ? '🚀 Phát hiện bản cập nhật mới — đang tải lại app...'
            : '🚀 Update available — reloading app...'
        );
        setTimeout(() => {
          forceReloadApp();
        }, 250);
        return;
      }

      if (res.offline) {
        showToast(
          language === 'vi'
            ? '⚠️ Không có kết nối mạng để kiểm tra bản mới.'
            : '⚠️ Offline — cannot check for app updates.'
        );
        return;
      }

      pushActiveCloudSync();
      if (whoopConnected) {
        handleQuickRefreshWhoop();
      }
      showToast(
        language === 'vi'
          ? '✅ App đã ở phiên bản mới nhất! Đang đồng bộ dữ liệu...'
          : '✅ App is up to date! Syncing latest data...'
      );
    } finally {
      setIsCheckingUpdate(false);
    }
  };

  const handleEditClick = (log: DailyLog) => {
    setEditingLog(log);
    setIsAddModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsAddModalOpen(false);
    setEditingLog(null);
  };

  const isHorizontalGestureReserved = (
    target: EventTarget | null,
    root: HTMLElement | null
  ): boolean => {
    if (!(target instanceof HTMLElement)) return false;
    if (
      target.closest(
        '[data-no-tab-swipe="true"], input, textarea, select, [contenteditable="true"], canvas, .recharts-wrapper, .recharts-surface'
      )
    ) {
      return true;
    }
    let node: HTMLElement | null = target;
    while (node && node !== root) {
      if (node.scrollWidth > node.clientWidth + 2) {
        const overflowX = window.getComputedStyle(node).overflowX;
        if (overflowX === 'auto' || overflowX === 'scroll') {
          return true;
        }
      }
      node = node.parentElement;
    }
    return false;
  };

  const handleMainTouchStart = (e: React.TouchEvent<HTMLElement>) => {
    if (
      e.touches.length !== 1 ||
      isTabAnimating ||
      isAddModalOpen ||
      isQuickAddMenuOpen ||
      isWorkoutModalOpen ||
      isTdeeModalOpen ||
      isDataModalOpen ||
      isSyncModalOpen ||
      isWhoopModalOpen ||
      isEventInsideModalOrExternal(e.target, e.currentTarget) ||
      isHorizontalGestureReserved(e.target, e.currentTarget)
    ) {
      tabSwipeRef.current = null;
      return;
    }
    const w = mainViewportRef.current?.offsetWidth || window.innerWidth || 390;
    setTabViewportWidth(w);
    tabSwipeRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
      time: Date.now(),
      locked: null,
    };
  };

  const handleMainTouchMove = (e: React.TouchEvent<HTMLElement>) => {
    const state = tabSwipeRef.current;
    if (
      !state ||
      e.touches.length !== 1 ||
      isTabAnimating ||
      isEventInsideModalOrExternal(e.target, e.currentTarget)
    ) {
      if (state) {
        tabSwipeRef.current = null;
        if (tabDragPx !== 0) settleTabCancel();
      }
      return;
    }
    const dx = e.touches[0].clientX - state.x;
    const dy = e.touches[0].clientY - state.y;

    if (!state.locked) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      state.locked = Math.abs(dx) > Math.abs(dy) * 1.15 ? 'x' : 'y';
    }

    if (state.locked !== 'x') return;

    const currentIdx = TAB_ORDER.indexOf(activeTab);
    const w = tabViewportWidth || 390;
    if ((dx < 0 && currentIdx >= TAB_ORDER.length - 1) || (dx > 0 && currentIdx <= 0)) {
      // Edge rubber-band when already on first/last tab
      setTabDragPx(Math.max(-28, Math.min(28, dx * 0.2)));
    } else {
      setTabDragPx(Math.max(-w, Math.min(w, dx)));
    }
  };

  const settleTabCancel = () => {
    if (tabTransitionTimerRef.current !== null) {
      window.clearTimeout(tabTransitionTimerRef.current);
      tabTransitionTimerRef.current = null;
    }
    setIsTabAnimating(true);
    setTabDragPx(0);
    tabTransitionTimerRef.current = window.setTimeout(() => {
      tabTransitionTimerRef.current = null;
      setIsTabAnimating(false);
    }, 220);
  };

  const commitTabSwipe = (nextTab: TabType, targetPx: number) => {
    if (tabTransitionTimerRef.current !== null) {
      window.clearTimeout(tabTransitionTimerRef.current);
      tabTransitionTimerRef.current = null;
    }
    setIsTabAnimating(true);
    setTabDragPx(targetPx);
    tabTransitionTimerRef.current = window.setTimeout(() => {
      tabTransitionTimerRef.current = null;
      setIsTabAnimating(false);
      setTabDragPx(0);
      setActiveTab(nextTab);
      window.scrollTo({ top: 0 });
    }, 250);
  };

  const handleMainTouchEnd = (e: React.TouchEvent<HTMLElement>) => {
    const state = tabSwipeRef.current;
    tabSwipeRef.current = null;
    if (!state || isEventInsideModalOrExternal(e.target, e.currentTarget)) {
      if (tabDragPx !== 0) settleTabCancel();
      return;
    }

    if (state.locked !== 'x' || e.changedTouches.length === 0) {
      if (tabDragPx !== 0) settleTabCancel();
      return;
    }

    const dx = e.changedTouches[0].clientX - state.x;
    const elapsed = Math.max(1, Date.now() - state.time);
    const velocity = Math.abs(dx) / elapsed;
    const w = mainViewportRef.current?.offsetWidth || tabViewportWidth || 390;
    const triggered = Math.abs(dx) >= Math.max(60, w * 0.22) || (velocity >= 0.32 && Math.abs(dx) >= 24);
    if (!triggered) {
      settleTabCancel();
      return;
    }

    const currentIdx = TAB_ORDER.indexOf(activeTab);
    if (dx < 0 && currentIdx < TAB_ORDER.length - 1) {
      commitTabSwipe(TAB_ORDER[currentIdx + 1], -w);
    } else if (dx > 0 && currentIdx > 0) {
      commitTabSwipe(TAB_ORDER[currentIdx - 1], w);
    } else {
      settleTabCancel();
    }
  };

  const renderTabContent = (tab: TabType) => {
    if (tab === 'profile') {
      return (
        <ProfileView
          profile={profile}
          logs={logs}
          goals={goals}
          onSaveProfile={handleSaveProfile}
          onSaveGoals={handleSaveGoals}
          language={language}
          onChangeLanguage={handleChangeLanguage}
          onOpenDataManagement={() => setIsDataModalOpen(true)}
          onOpenCloudSync={() => setIsSyncModalOpen(true)}
          syncCode={syncCode}
          gdriveConnected={gdriveConnected}
          gdriveUser={gdriveUser}
          onOpenWhoopSync={() => setIsWhoopModalOpen(true)}
          whoopConnected={whoopConnected}
          whoopUser={whoopUser}
          achievementSummary={achievementSummary}
        />
      );
    }

    if (tab === 'dashboard') {
      return (
        <>
          <TodayOverviewCard
            logs={logs}
            profile={profile}
            goals={goals}
            language={language}
            selectedDate={activeOverviewDate}
            onChangeSelectedDate={setActiveOverviewDate}
            whoopConnected={whoopConnected}
            isSyncingWhoop={isSyncingWhoopToday}
            onRefreshWhoop={handleQuickRefreshWhoop}
            onEditLog={handleEditClick}
            onQuickAddMeal={date => {
              setActiveOverviewDate(date);
              setEditingLog(null);
              setIsAddModalOpen(true);
            }}
            onQuickAddWorkout={date => {
              setActiveOverviewDate(date);
              setIsWorkoutModalOpen(true);
            }}
            onQuickEditTdee={date => {
              setActiveOverviewDate(date);
              setIsTdeeModalOpen(true);
            }}
            onUpdateLog={handleSaveLog}
            onSaveGoals={handleSaveGoals}
          />
          <PeriodFilter
            period={period}
            onChangePeriod={setPeriod}
            customRange={customRange}
            onChangeCustomRange={setCustomRange}
            language={language}
          />
          <SummaryCards logs={filteredLogs} goals={goals} language={language} />
        </>
      );
    }

    if (tab === 'charts') {
      return (
        <>
          <ChartsPeriodSummary
            mode={chartsPeriodMode}
            onChangeMode={handleChangeChartsPeriodMode}
            bounds={chartsBounds}
            onStepPeriod={delta => setChartsPeriodOffset(prev => prev + delta)}
            onResetCurrent={() => setChartsPeriodOffset(0)}
            latestDataHint={latestChartsDataHint}
            kpiStats={chartsKpiStats}
            yearHighlights={yearHighlights}
            onInspectHighlight={handleInspectChartHighlight}
            onViewAllYearHighlights={yr => setChartsAllModalState({ open: true, year: yr })}
            language={language}
          />

          {/* Chart View Controls: Granularity + 7d Trend + Bar/Line */}
          <div className="flex items-center justify-between gap-2 mt-4 mb-3 px-1 flex-wrap">
            <div className="flex items-center gap-1 glass-subcard p-1 rounded-xl text-[11px]">
              {(
                [
                  { id: 'day', label: language === 'vi' ? 'Ngày' : 'Day' },
                  { id: 'week', label: language === 'vi' ? 'Tuần' : 'Week' },
                  { id: 'month', label: language === 'vi' ? 'Tháng' : 'Month' },
                  { id: 'year', label: language === 'vi' ? 'Năm' : 'Year' },
                ] as const
              ).map(g => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setChartGranularity(g.id)}
                  className={`px-2.5 py-1 rounded-lg transition ${
                    chartGranularity === g.id
                      ? 'glass-btn-primary font-semibold'
                      : 'text-slate-500 dark:text-slate-300 font-medium'
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowChartTrend(prev => !prev)}
                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold transition ${
                  showChartTrend
                    ? 'glass-btn-primary'
                    : 'glass-btn text-slate-600 dark:text-slate-300'
                }`}
              >
                {language === 'vi' ? 'TB 7 ngày' : '7d Trend'}
              </button>

              <div className="flex items-center gap-1 glass-subcard p-1 rounded-xl">
                <button
                  onClick={() => setDisplayMode('bar')}
                  className={`p-1.5 rounded-lg transition ${
                    displayMode === 'bar'
                      ? 'glass-btn text-amber-600 dark:text-[#FACC15]'
                      : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                  }`}
                  title={t.modeBar}
                >
                  <BarChart3 className="w-4 h-4" strokeWidth={1.85} />
                </button>
                <button
                  onClick={() => setDisplayMode('line')}
                  className={`p-1.5 rounded-lg transition ${
                    displayMode === 'line'
                      ? 'glass-btn text-amber-600 dark:text-[#FACC15]'
                      : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                  }`}
                  title={t.modeLine}
                >
                  <LineChartIcon className="w-4 h-4" strokeWidth={1.85} />
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            {chartData.length === 0 ? (
              <div className="h-56 flex items-center justify-center text-slate-400 text-xs font-medium glass-card rounded-2xl border border-dashed border-slate-200 dark:border-white/10">
                {t.tableEmpty}
              </div>
            ) : (
              <>
                {/* Render All 3 Charts */}
                <NutritionChart
                  data={chartData}
                  mode={displayMode}
                  granularity={chartGranularity}
                  showTrendLine={showChartTrend}
                  onSelectDate={handleSelectChartDate}
                  language={language}
                  theme={theme}
                />
                <EnergyBalanceChart
                  data={chartData}
                  mode={displayMode}
                  granularity={chartGranularity}
                  showTrendLine={showChartTrend}
                  onSelectDate={handleSelectChartDate}
                  language={language}
                  theme={theme}
                />
                <WorkoutChart
                  data={chartData}
                  mode={displayMode}
                  granularity={chartGranularity}
                  showTrendLine={showChartTrend}
                  onSelectDate={handleSelectChartDate}
                  language={language}
                  theme={theme}
                />
              </>
            )}
          </div>
        </>
      );
    }

    return (
      <>
        <PeriodFilter
          period={period}
          onChangePeriod={setPeriod}
          customRange={customRange}
          onChangeCustomRange={setCustomRange}
          language={language}
        />
        <LogDataTable
          logs={filteredLogs}
          totalLogsCount={logs.length}
          onEdit={handleEditClick}
          onUpdateLog={handleSaveLog}
          onDelete={handleDeleteLog}
          onResetPeriod={() => setPeriod('all')}
          language={language}
        />
      </>
    );
  };

  const currentTabIdx = TAB_ORDER.indexOf(activeTab);
  const prevNeighborTab = currentTabIdx > 0 ? TAB_ORDER[currentTabIdx - 1] : null;
  const nextNeighborTab = currentTabIdx < TAB_ORDER.length - 1 ? TAB_ORDER[currentTabIdx + 1] : null;
  const showPrevNeighbor = tabDragPx > 0 && prevNeighborTab !== null;
  const showNextNeighbor = tabDragPx < 0 && nextNeighborTab !== null;
  const tabSlideTransition = isTabAnimating
    ? 'transform 250ms cubic-bezier(0.22, 1, 0.36, 1)'
    : 'none';

  return (
    <div className="min-h-[100dvh] app-atmospheric-bg text-slate-900 dark:text-slate-100 pb-24 transition-colors overflow-x-clip">
      {/* Toast Notification Banner */}
      {toastMsg && (
        <div className="fixed top-[calc(env(safe-area-inset-top,0px)+3.75rem)] left-1/2 -translate-x-1/2 z-50 glass-card text-amber-700 dark:text-[#FACC15] font-semibold text-xs px-4 py-2.5 rounded-2xl animate-fadeIn flex items-center gap-2">
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Edge-to-Edge Immersive Collapsing Header */}
      <Header
        language={language}
        onChangeLanguage={handleChangeLanguage}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        hasAppUpdate={hasAppUpdate}
        isCheckingUpdate={isCheckingUpdate}
        onRefreshApp={handleRefreshApp}
        syncKey={activeTab}
      />

      {hasAppUpdate && (
        <div className="mt-[calc(env(safe-area-inset-top,0px)+3.5rem)] bg-amber-400/90 dark:bg-amber-400 text-slate-950 px-4 py-2 backdrop-blur-md">
          <div className="max-w-xl mx-auto flex items-center justify-between gap-2 text-xs font-semibold">
            <span>
              {language === 'vi'
                ? '🚀 Có phiên bản mới của NutriFit!'
                : '🚀 A new version of NutriFit is live!'}
            </span>
            <button
              type="button"
              onClick={() => forceReloadApp()}
              className="bg-slate-950 text-amber-300 hover:bg-slate-900 font-semibold px-3 py-1 rounded-lg active:scale-95 transition whitespace-nowrap"
            >
              {language === 'vi' ? 'Cập nhật ngay' : 'Update now'}
            </button>
          </div>
        </div>
      )}

      {/* Main Container: 1:1 Horizontal Carousel across Overview -> Charts -> Data Table -> Profile */}
      <main
        ref={mainViewportRef}
        onTouchStart={handleMainTouchStart}
        onTouchMove={handleMainTouchMove}
        onTouchEnd={handleMainTouchEnd}
        onTouchCancel={() => {
          tabSwipeRef.current = null;
          if (tabDragPx !== 0) settleTabCancel();
        }}
        className={`app-main-container relative mx-auto ${
          hasAppUpdate ? 'pt-4' : 'pt-[calc(env(safe-area-inset-top,0px)+3.65rem)]'
        } min-h-[calc(100vh-8rem)] touch-pan-y overflow-x-clip transition-[max-width] duration-200 ${
          activeTab === 'table' || activeTab === 'charts' ? 'max-w-5xl' : 'max-w-xl'
        }`}
      >
        {/* Previous Tab Pane (slides in from left) */}
        {showPrevNeighbor && prevNeighborTab && (
          <div
            className={`absolute inset-x-0 ${
              hasAppUpdate ? 'top-4' : 'top-[calc(env(safe-area-inset-top,0px)+3.65rem)]'
            } w-full px-3.5 pointer-events-none will-change-transform`}
            style={{
              transform: `translate3d(${tabDragPx - tabViewportWidth}px, 0, 0)`,
              transition: tabSlideTransition,
            }}
          >
            {renderTabContent(prevNeighborTab)}
          </div>
        )}

        {/* Active Tab Pane (1:1 tracks user's horizontal drag) */}
        <div
          className="relative w-full px-3.5 will-change-transform"
          style={{
            transform: tabDragPx !== 0 || isTabAnimating ? `translate3d(${tabDragPx}px, 0, 0)` : undefined,
            transition: tabSlideTransition,
          }}
        >
          {renderTabContent(activeTab)}
        </div>

        {/* Next Tab Pane (slides in from right) */}
        {showNextNeighbor && nextNeighborTab && (
          <div
            className={`absolute inset-x-0 ${
              hasAppUpdate ? 'top-4' : 'top-[calc(env(safe-area-inset-top,0px)+3.65rem)]'
            } w-full px-3.5 pointer-events-none will-change-transform`}
            style={{
              transform: `translate3d(${tabDragPx + tabViewportWidth}px, 0, 0)`,
              transition: tabSlideTransition,
            }}
          >
            {renderTabContent(nextNeighborTab)}
          </div>
        )}
      </main>

      {/* Floating Bottom Navigation */}
      <BottomNav
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        onOpenAddModal={() => setIsQuickAddMenuOpen(prev => !prev)}
        language={language}
      />

      {/* Quick-Add (+) Action Menu Portal */}
      {isQuickAddMenuOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            {...MODAL_PORTAL_ISOLATION_PROPS}
            className="fixed inset-0 z-50 flex items-end justify-center pb-24 px-4 nf-modal-backdrop backdrop-blur-sm animate-fadeIn"
            onClick={e => {
              if (e.target === e.currentTarget) setIsQuickAddMenuOpen(false);
            }}
          >
            <div className="glass-card rounded-3xl p-2.5 w-full max-w-[260px] space-y-1.5 shadow-2xl border border-amber-500/25 animate-sheetUp">
              <div className="flex items-center justify-between px-1 pb-0.5">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  {activeOverviewDate}
                </span>
                <button
                  type="button"
                  onClick={() => setIsQuickAddMenuOpen(false)}
                  className="p-1 rounded-full glass-btn text-slate-500 dark:text-slate-300"
                  aria-label="Close quick add menu"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setIsQuickAddMenuOpen(false);
                  setEditingLog(null);
                  setIsAddModalOpen(true);
                }}
                className="w-full glass-subcard hover:border-amber-500/40 rounded-2xl p-2.5 flex items-center gap-3 text-left transition active:scale-[0.98]"
              >
                <div className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-600 dark:text-[#FACC15] border border-amber-500/30 flex items-center justify-center flex-shrink-0">
                  <Utensils className="w-4 h-4" />
                </div>
                <span className="text-xs font-semibold text-slate-900 dark:text-white">
                  {language === 'vi' ? 'Bữa ăn' : 'Meal'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsQuickAddMenuOpen(false);
                  setIsWorkoutModalOpen(true);
                }}
                className="w-full glass-subcard hover:border-amber-500/40 rounded-2xl p-2.5 flex items-center gap-3 text-left transition active:scale-[0.98]"
              >
                <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-[#34D399] border border-emerald-500/30 flex items-center justify-center flex-shrink-0">
                  <Dumbbell className="w-4 h-4" />
                </div>
                <span className="text-xs font-semibold text-slate-900 dark:text-white">
                  {language === 'vi' ? 'Buổi tập' : 'Workout'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsQuickAddMenuOpen(false);
                  setIsTdeeModalOpen(true);
                }}
                className="w-full glass-subcard hover:border-amber-500/40 rounded-2xl p-2.5 flex items-center gap-3 text-left transition active:scale-[0.98]"
              >
                <div className="w-8 h-8 rounded-xl bg-rose-500/15 text-rose-600 dark:text-[#FB7185] border border-rose-500/30 flex items-center justify-center flex-shrink-0">
                  <Flame className="w-4 h-4" />
                </div>
                <span className="text-xs font-semibold text-slate-900 dark:text-white">
                  {language === 'vi' ? 'Năng lượng tiêu thụ (TDEE)' : 'Daily Expenditure (TDEE)'}
                </span>
              </button>
            </div>
          </div>,
          document.body
        )}

      <WorkoutLogModal
        isOpen={isWorkoutModalOpen}
        initialDate={activeOverviewDate}
        logs={logs}
        language={language}
        whoopConnected={whoopConnected}
        onSaveWorkouts={handleSaveWorkouts}
        onOpenWhoopSync={() => {
          setIsWorkoutModalOpen(false);
          setIsWhoopModalOpen(true);
        }}
        onClose={() => setIsWorkoutModalOpen(false)}
      />

      <TdeeLogModal
        isOpen={isTdeeModalOpen}
        initialDate={activeOverviewDate}
        logs={logs}
        profile={profile}
        language={language}
        whoopConnected={whoopConnected}
        onSaveTdee={handleSaveTdee}
        onOpenWhoopSync={() => {
          setIsTdeeModalOpen(false);
          setIsWhoopModalOpen(true);
        }}
        onClose={() => setIsTdeeModalOpen(false)}
      />

      {/* Add / Edit Daily Log Modal */}
      <DailyLogModal
        isOpen={isAddModalOpen}
        onClose={handleCloseModal}
        onSave={handleSaveLog}
        onAddSingleMeal={handleAddSingleMeal}
        initialLog={editingLog}
        defaultDate={activeOverviewDate}
        logs={logs}
        language={language}
        whoopConnected={whoopConnected}
        onOpenWhoopSync={() => setIsWhoopModalOpen(true)}
      />

      {/* WHOOP Integration Sync Modal */}
      <WhoopSyncModal
        isOpen={isWhoopModalOpen}
        onClose={() => setIsWhoopModalOpen(false)}
        whoopConnected={whoopConnected}
        whoopUser={whoopUser}
        onWhoopSynced={handleWhoopSynced}
        onDisconnectWhoop={handleDisconnectWhoop}
        language={language}
      />

      {/* Data Management Modal (Export/Import/Reset) */}
      <DataManagementModal
        isOpen={isDataModalOpen}
        onClose={() => setIsDataModalOpen(false)}
        logs={logs}
        profile={profile}
        language={language}
        onImportLogs={handleImportLogs}
        onResetSample={handleQuickReset}
        onClearAll={handleClearAll}
      />

      {/* Multi-Device Realtime Cloud Sync Modal */}
      <CloudSyncModal
        isOpen={isSyncModalOpen}
        onClose={() => setIsSyncModalOpen(false)}
        syncCode={syncCode}
        syncStatus={syncStatus}
        lastSyncTime={lastSyncTime}
        onConnectSync={handleConnectSync}
        onDisconnectSync={handleDisconnectSync}
        gdriveConnected={gdriveConnected}
        gdriveUser={gdriveUser}
        gdriveNeedsReauth={gdriveNeedsReauth}
        onGoogleDriveSynced={handleGoogleDriveSynced}
        onDisconnectGoogleDrive={handleDisconnectGoogleDrive}
        logs={logs}
        profile={profile}
        language={language}
      />

      {/* Year Highlights / Detail Modals triggered from Charts tab */}
      <AchievementModals
        summary={achievementSummary}
        profile={profile}
        goals={goals}
        onSaveGoals={handleSaveGoals}
        language={language}
        showAllModal={chartsAllModalState.open}
        onCloseAllModal={() => setChartsAllModalState({ open: false, year: null })}
        selectedDetail={chartsSelectedDetail}
        onSelectDetail={setChartsSelectedDetail}
        yearFilter={chartsAllModalState.year}
        onClearYearFilter={() => setChartsAllModalState(prev => ({ ...prev, year: null }))}
      />
    </div>
  );
}

export default App;
