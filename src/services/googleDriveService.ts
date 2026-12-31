import { DailyLog, FoodItem, GoalHistoryRecord, SyncStatus, UserGoals, UserProfile, WeightRecord } from '../types/health';
import { getCustomFoods, mergeCustomFoods, setCustomFoods } from '../data/foodDatabase';
import {
  AchievementPersistedState,
  applyRestoredBackupMetadata,
  getAllStoredLogsWithTombstones,
  getGoalHistory,
  getStoredAchievementState,
  getStoredGoals,
  getStoredProfile,
  getWeightHistory,
  hasExplicitSavedGoals,
  saveLastSyncTime,
  saveLogsWithTombstones,
  saveProfile,
} from '../utils/storageUtils';
import {
  getTimestampMs,
  mergeLogsConflictSafe,
  mergeProfilesConflictSafe,
  sanitizeLog,
} from '../utils/syncEngine';

const GDRIVE_CONNECTED_KEY = 'nutrifit_gdrive_connected_v1';
const GDRIVE_USER_KEY = 'nutrifit_gdrive_user_v1';
const GDRIVE_FILE_ID_KEY = 'nutrifit_gdrive_file_id_v1';
const GDRIVE_LAST_SYNC_KEY = 'nutrifit_gdrive_last_sync_v1';
const GDRIVE_BACKUP_FILENAME = 'nutrifit_health_data_v1.json';

export interface GoogleUser {
  email: string;
  name?: string;
  picture?: string;
}

export interface GoogleDriveStatus {
  configured: boolean;
  authenticated: boolean;
  user: GoogleUser | null;
  redirectUri?: string;
}

export interface GoogleDriveSyncResult {
  success: boolean;
  logs?: DailyLog[];
  profile?: UserProfile;
  updatedAt?: string;
  error?: string;
  needsReauth?: boolean;
  isOffline?: boolean;
}

interface DriveFileMeta {
  id: string;
  name: string;
  modifiedTime?: string;
}

interface DriveBackupPayload {
  version: number;
  updatedAt: string;
  logs: DailyLog[];
  profile: UserProfile;
  customFoods?: FoodItem[];
  goals?: UserGoals;
  goalHistory?: GoalHistoryRecord[];
  weightHistory?: WeightRecord[];
  achievementState?: AchievementPersistedState;
}

// Short-lived access token kept strictly in memory
let cachedAccessToken = '';
let cachedTokenExpiresAt = 0;

// Mutex to prevent concurrent Drive create/update races
let syncQueue: Promise<any> = Promise.resolve();

function runSerialized<T>(fn: () => Promise<T>): Promise<T> {
  const next = syncQueue.then(fn, fn);
  syncQueue = next.catch(() => {});
  return next;
}

export function isGoogleDriveConnected(): boolean {
  try {
    return localStorage.getItem(GDRIVE_CONNECTED_KEY) === 'true';
  } catch {
    return false;
  }
}

export function getStoredGoogleUser(): GoogleUser | null {
  try {
    const raw = localStorage.getItem(GDRIVE_USER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && parsed.email ? parsed : null;
  } catch {
    return null;
  }
}

export function saveGoogleDriveConnection(connected: boolean, user?: GoogleUser | null): void {
  try {
    if (connected) {
      localStorage.setItem(GDRIVE_CONNECTED_KEY, 'true');
      if (user) {
        localStorage.setItem(GDRIVE_USER_KEY, JSON.stringify(user));
      }
    } else {
      localStorage.removeItem(GDRIVE_CONNECTED_KEY);
      localStorage.removeItem(GDRIVE_USER_KEY);
      localStorage.removeItem(GDRIVE_FILE_ID_KEY);
      localStorage.removeItem(GDRIVE_LAST_SYNC_KEY);
    }
  } catch {}
}

export function getGoogleDriveLastSyncTime(): string | null {
  try {
    return localStorage.getItem(GDRIVE_LAST_SYNC_KEY);
  } catch {
    return null;
  }
}

export function saveGoogleDriveLastSyncTime(iso: string): void {
  try {
    localStorage.setItem(GDRIVE_LAST_SYNC_KEY, iso);
    saveLastSyncTime(iso);
  } catch {}
}

export function clearCachedAccessToken(): void {
  cachedAccessToken = '';
  cachedTokenExpiresAt = 0;
}

/**
 * Query backend OAuth configuration and current HttpOnly session status.
 */
export async function checkGoogleDriveAuthStatus(): Promise<GoogleDriveStatus> {
  try {
    const res = await fetch('/api/google-auth?action=status', {
      method: 'GET',
      credentials: 'include',
    });
    const json = await res.json().catch(() => null);
    if (!json || typeof json.configured !== 'boolean') {
      return { configured: false, authenticated: false, user: null };
    }

    if (json.authenticated) {
      saveGoogleDriveConnection(true, json.user || getStoredGoogleUser());
    } else if (res.ok && json.configured && json.authenticated === false) {
      // Server explicitly confirmed no valid session cookie
      saveGoogleDriveConnection(false);
    }

    return {
      configured: Boolean(json.configured),
      authenticated: Boolean(json.authenticated),
      user: json.user || null,
      redirectUri: json.redirectUri,
    };
  } catch {
    return {
      configured: true,
      authenticated: isGoogleDriveConnected(),
      user: getStoredGoogleUser(),
    };
  }
}

/**
 * Fetch a valid short-lived Google Drive access token from the serverless refresh endpoint.
 */
async function getValidAccessToken(forceRefresh = false): Promise<{
  accessToken?: string;
  user?: GoogleUser | null;
  error?: string;
  needsReauth?: boolean;
  isOffline?: boolean;
}> {
  if (!forceRefresh && cachedAccessToken && Date.now() < cachedTokenExpiresAt - 60_000) {
    return { accessToken: cachedAccessToken, user: getStoredGoogleUser() };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    const res = await fetch('/api/google-auth?action=token', {
      method: 'GET',
      credentials: 'include',
      signal: controller.signal,
    });
    clearTimeout(timer);

    const json = await res.json().catch(() => null);

    if (res.ok && json?.success && json.accessToken) {
      const expiresInSec = Number(json.expiresIn) || 3600;
      cachedAccessToken = json.accessToken;
      cachedTokenExpiresAt = Date.now() + expiresInSec * 1000;
      if (json.user) {
        saveGoogleDriveConnection(true, json.user);
      } else {
        saveGoogleDriveConnection(true);
      }
      return { accessToken: cachedAccessToken, user: json.user || getStoredGoogleUser() };
    }

    if (res.status === 401) {
      clearCachedAccessToken();
      if (json?.revoked) {
        saveGoogleDriveConnection(false);
      }
      return {
        needsReauth: true,
        error: json?.error || 'Phiên đăng nhập Google Drive đã hết hạn. Vui lòng đăng nhập lại.',
      };
    }

    return {
      error: json?.error || 'Không thể lấy mã truy cập Google Drive.',
    };
  } catch (err: any) {
    return {
      isOffline: true,
      error: err?.message || 'Không có kết nối mạng để làm mới Google Drive.',
    };
  }
}

async function driveFetch(
  url: string,
  init: RequestInit,
  retryOn401 = true
): Promise<{ response?: Response; accessToken?: string; error?: string; needsReauth?: boolean; isOffline?: boolean }> {
  const tokenRes = await getValidAccessToken(false);
  if (!tokenRes.accessToken) {
    return {
      error: tokenRes.error,
      needsReauth: tokenRes.needsReauth,
      isOffline: tokenRes.isOffline,
    };
  }

  try {
    const res = await fetch(url, {
      ...init,
      headers: {
        ...(init.headers || {}),
        Authorization: `Bearer ${tokenRes.accessToken}`,
      },
    });

    if (res.status === 401 && retryOn401) {
      clearCachedAccessToken();
      const refreshed = await getValidAccessToken(true);
      if (!refreshed.accessToken) {
        return {
          error: refreshed.error,
          needsReauth: refreshed.needsReauth ?? true,
          isOffline: refreshed.isOffline,
        };
      }

      const retryRes = await fetch(url, {
        ...init,
        headers: {
          ...(init.headers || {}),
          Authorization: `Bearer ${refreshed.accessToken}`,
        },
      });
      return { response: retryRes, accessToken: refreshed.accessToken };
    }

    return { response: res, accessToken: tokenRes.accessToken };
  } catch (err: any) {
    return {
      isOffline: true,
      error: err?.message || 'Lỗi mạng khi kết nối Google Drive.',
    };
  }
}

async function findDriveBackupFiles(): Promise<{
  files?: DriveFileMeta[];
  error?: string;
  needsReauth?: boolean;
  isOffline?: boolean;
}> {
  const q = encodeURIComponent(`name='${GDRIVE_BACKUP_FILENAME}' and trashed=false`);
  const url = `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${q}&orderBy=modifiedTime%20desc&fields=files(id,name,modifiedTime)&pageSize=10`;
  const result = await driveFetch(url, { method: 'GET' });
  if (!result.response) {
    return { error: result.error, needsReauth: result.needsReauth, isOffline: result.isOffline };
  }

  if (!result.response.ok) {
    const errText = await result.response.text().catch(() => '');
    return {
      needsReauth: result.response.status === 401 || result.response.status === 403,
      error: `Google Drive API error (${result.response.status}): ${errText || result.response.statusText}`,
    };
  }

  const json = await result.response.json().catch(() => ({ files: [] }));
  return { files: Array.isArray(json.files) ? json.files : [] };
}

async function downloadDriveFile(fileId: string): Promise<{
  payload?: DriveBackupPayload | null;
  notFound?: boolean;
  error?: string;
  needsReauth?: boolean;
  isOffline?: boolean;
}> {
  const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`;
  const result = await driveFetch(url, { method: 'GET' });
  if (!result.response) {
    return { error: result.error, needsReauth: result.needsReauth, isOffline: result.isOffline };
  }

  if (result.response.status === 404) {
    return { notFound: true, payload: null };
  }

  if (!result.response.ok) {
    return {
      needsReauth: result.response.status === 401 || result.response.status === 403,
      error: `Không thể đọc tệp Google Drive (${result.response.status})`,
    };
  }

  try {
    const json = await result.response.json();
    if (!json || typeof json !== 'object') return { payload: null };
    const cleanLogs = (Array.isArray(json.logs) ? json.logs : [])
      .map((l: any) => sanitizeLog(l))
      .filter((l: DailyLog | null): l is DailyLog => l !== null);

    return {
      payload: {
        version: Number(json.version) || 1,
        updatedAt: typeof json.updatedAt === 'string' ? json.updatedAt : new Date().toISOString(),
        logs: cleanLogs,
        profile: json.profile || undefined,
        customFoods: Array.isArray(json.customFoods) ? json.customFoods : undefined,
        goals: json.goals && typeof json.goals === 'object' ? json.goals : undefined,
        goalHistory: Array.isArray(json.goalHistory) ? json.goalHistory : undefined,
        weightHistory: Array.isArray(json.weightHistory) ? json.weightHistory : undefined,
        achievementState:
          json.achievementState && typeof json.achievementState === 'object'
            ? json.achievementState
            : undefined,
      },
    };
  } catch {
    return { error: 'Dữ liệu trên Google Drive không đúng định dạng JSON.' };
  }
}

async function uploadDriveFile(
  payload: DriveBackupPayload,
  existingFileId?: string
): Promise<{
  fileId?: string;
  error?: string;
  needsReauth?: boolean;
  isOffline?: boolean;
}> {
  const boundary = `nutrifit_boundary_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const metadata = existingFileId
    ? { name: GDRIVE_BACKUP_FILENAME, mimeType: 'application/json' }
    : { name: GDRIVE_BACKUP_FILENAME, parents: ['appDataFolder'], mimeType: 'application/json' };

  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(payload)}\r\n` +
    `--${boundary}--`;

  const url = existingFileId
    ? `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(existingFileId)}?uploadType=multipart&fields=id,modifiedTime`
    : `https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,modifiedTime`;

  const result = await driveFetch(url, {
    method: existingFileId ? 'PATCH' : 'POST',
    headers: {
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body,
  });

  if (!result.response) {
    return { error: result.error, needsReauth: result.needsReauth, isOffline: result.isOffline };
  }

  // If cached/existing fileId was deleted remotely, fall back to creating a fresh file
  if (result.response.status === 404 && existingFileId) {
    try {
      localStorage.removeItem(GDRIVE_FILE_ID_KEY);
    } catch {}
    return uploadDriveFile(payload, undefined);
  }

  if (!result.response.ok) {
    const errText = await result.response.text().catch(() => '');
    return {
      needsReauth: result.response.status === 401 || result.response.status === 403,
      error: `Không thể lưu lên Google Drive (${result.response.status}): ${errText || result.response.statusText}`,
    };
  }

  const savedMeta = await result.response.json().catch(() => null);
  const newFileId = savedMeta?.id || existingFileId;
  if (newFileId) {
    try {
      localStorage.setItem(GDRIVE_FILE_ID_KEY, newFileId);
    } catch {}
  }

  return { fileId: newFileId };
}

function doesDriveNeedUpload(
  mergedLogs: DailyLog[],
  remoteLogs: DailyLog[],
  mergedProfile: UserProfile,
  remoteProfile?: UserProfile,
  mergedCustomFoods: FoodItem[] = [],
  remoteCustomFoods: FoodItem[] = []
): boolean {
  const remoteMap = new Map<string, DailyLog>();
  remoteLogs.forEach(r => {
    if (r && r.date) remoteMap.set(r.date, r);
  });

  if (mergedLogs.length !== remoteLogs.length) return true;

  for (const m of mergedLogs) {
    const r = remoteMap.get(m.date);
    if (!r) return true;
    if (Boolean(m.deletedAt) !== Boolean(r.deletedAt)) return true;
    if (getTimestampMs(m.updatedAt || m.createdAt) !== getTimestampMs(r.updatedAt || r.createdAt)) {
      return true;
    }
    if (
      m.caloIn !== r.caloIn ||
      m.caloOut !== r.caloOut ||
      m.protein !== r.protein ||
      m.carbs !== r.carbs ||
      m.fats !== r.fats ||
      m.fiber !== r.fiber ||
      m.workoutDuration !== r.workoutDuration ||
      m.workoutCalo !== r.workoutCalo ||
      (m.note || '') !== (r.note || '') ||
      (m.meals?.length || 0) !== (r.meals?.length || 0) ||
      (m.whoopSyncedAt || '') !== (r.whoopSyncedAt || '')
    ) {
      return true;
    }
  }

  if (!remoteProfile) return true;
  if (getTimestampMs(mergedProfile.updatedAt) > getTimestampMs(remoteProfile.updatedAt)) return true;
  if (
    mergedProfile.name !== remoteProfile.name ||
    mergedProfile.weight !== remoteProfile.weight ||
    mergedProfile.height !== remoteProfile.height ||
    mergedProfile.gender !== remoteProfile.gender ||
    mergedProfile.birthDate !== remoteProfile.birthDate ||
    (mergedProfile.avatarUrl || '') !== (remoteProfile.avatarUrl || '')
  ) {
    return true;
  }

  if (mergedCustomFoods.length !== remoteCustomFoods.length) return true;
  const remoteFoodIds = new Set(remoteCustomFoods.map(f => f.id));
  if (mergedCustomFoods.some(f => !remoteFoodIds.has(f.id))) return true;

  return false;
}

/**
 * Conflict-Safe Read -> Merge -> Conditional Write sync with Google Drive AppData.
 */
export function syncWithGoogleDrive(
  localLogs: DailyLog[],
  localProfile: UserProfile,
  forceUpload = false
): Promise<GoogleDriveSyncResult> {
  return runSerialized(async () => {
    const found = await findDriveBackupFiles();
    if (!found.files) {
      return {
        success: false,
        error: found.error || 'Không thể kết nối Google Drive.',
        needsReauth: found.needsReauth,
        isOffline: found.isOffline,
      };
    }

    let primaryFileId = found.files[0]?.id;
    let remoteLogs: DailyLog[] = [];
    let remoteProfile: UserProfile | undefined;
    let remoteCustomFoods: FoodItem[] = [];
    let remoteUpdatedAt = '';

    // Download & consolidate across any matching backup files in appDataFolder
    for (const f of found.files) {
      const dl = await downloadDriveFile(f.id);
      if (dl.error) {
        return {
          success: false,
          error: dl.error,
          needsReauth: dl.needsReauth,
          isOffline: dl.isOffline,
        };
      }
      if (dl.payload) {
        remoteLogs = mergeLogsConflictSafe(remoteLogs, dl.payload.logs);
        remoteProfile = remoteProfile
          ? mergeProfilesConflictSafe(remoteProfile, dl.payload.profile)
          : dl.payload.profile;
        if (Array.isArray(dl.payload.customFoods)) {
          remoteCustomFoods = mergeCustomFoods(remoteCustomFoods, dl.payload.customFoods);
        }
        applyRestoredBackupMetadata({
          goals: dl.payload.goals,
          goalHistory: dl.payload.goalHistory,
          weightHistory: dl.payload.weightHistory,
          achievementState: dl.payload.achievementState,
        });
        if (!remoteUpdatedAt || dl.payload.updatedAt > remoteUpdatedAt) {
          remoteUpdatedAt = dl.payload.updatedAt;
        }
      }
    }

    const mergedLogsAll = mergeLogsConflictSafe(localLogs, remoteLogs);
    const mergedProfile = mergeProfilesConflictSafe(localProfile, remoteProfile);
    const mergedCustomFoods = mergeCustomFoods(getCustomFoods(), remoteCustomFoods);

    saveLogsWithTombstones(mergedLogsAll);
    saveProfile(mergedProfile);
    setCustomFoods(mergedCustomFoods);

    const needsUpload =
      forceUpload ||
      !primaryFileId ||
      doesDriveNeedUpload(
        mergedLogsAll,
        remoteLogs,
        mergedProfile,
        remoteProfile,
        mergedCustomFoods,
        remoteCustomFoods
      );

    const nowIso = new Date().toISOString();

    if (needsUpload) {
      const uploadRes = await uploadDriveFile(
        {
          version: 2,
          updatedAt: nowIso,
          logs: mergedLogsAll,
          profile: mergedProfile,
          customFoods: mergedCustomFoods,
          ...(hasExplicitSavedGoals() ? { goals: getStoredGoals() } : {}),
          goalHistory: getGoalHistory(),
          weightHistory: getWeightHistory(),
          achievementState: getStoredAchievementState(),
        },
        primaryFileId
      );

      if (uploadRes.error) {
        return {
          success: false,
          logs: mergedLogsAll.filter(l => !l.deletedAt),
          profile: mergedProfile,
          error: uploadRes.error,
          needsReauth: uploadRes.needsReauth,
          isOffline: uploadRes.isOffline,
        };
      }
    }

    const finalSyncTime = needsUpload ? nowIso : (remoteUpdatedAt || nowIso);
    saveGoogleDriveLastSyncTime(finalSyncTime);

    return {
      success: true,
      logs: mergedLogsAll.filter(l => !l.deletedAt),
      profile: mergedProfile,
      updatedAt: finalSyncTime,
    };
  });
}

export function pushToGoogleDrive(
  localLogs: DailyLog[],
  localProfile: UserProfile
): Promise<GoogleDriveSyncResult> {
  return syncWithGoogleDrive(localLogs, localProfile, true);
}

/**
 * Strictly GET-only pull from Google Drive (merges into local storage without writing back to Drive).
 */
export function pullFromGoogleDrive(
  localLogs: DailyLog[],
  localProfile: UserProfile
): Promise<GoogleDriveSyncResult> {
  return runSerialized(async () => {
    const found = await findDriveBackupFiles();
    if (!found.files) {
      return {
        success: false,
        error: found.error || 'Không thể kết nối Google Drive.',
        needsReauth: found.needsReauth,
        isOffline: found.isOffline,
      };
    }

    if (found.files.length === 0) {
      return {
        success: false,
        error: 'Chưa có dữ liệu sao lưu nào trên Google Drive tài khoản này.',
      };
    }

    let remoteLogs: DailyLog[] = [];
    let remoteProfile: UserProfile | undefined;
    let remoteCustomFoods: FoodItem[] = [];
    let remoteUpdatedAt = '';

    for (const f of found.files) {
      const dl = await downloadDriveFile(f.id);
      if (dl.error) {
        return {
          success: false,
          error: dl.error,
          needsReauth: dl.needsReauth,
          isOffline: dl.isOffline,
        };
      }
      if (dl.payload) {
        remoteLogs = mergeLogsConflictSafe(remoteLogs, dl.payload.logs);
        remoteProfile = remoteProfile
          ? mergeProfilesConflictSafe(remoteProfile, dl.payload.profile)
          : dl.payload.profile;
        if (Array.isArray(dl.payload.customFoods)) {
          remoteCustomFoods = mergeCustomFoods(remoteCustomFoods, dl.payload.customFoods);
        }
        applyRestoredBackupMetadata({
          goals: dl.payload.goals,
          goalHistory: dl.payload.goalHistory,
          weightHistory: dl.payload.weightHistory,
          achievementState: dl.payload.achievementState,
        });
        if (!remoteUpdatedAt || dl.payload.updatedAt > remoteUpdatedAt) {
          remoteUpdatedAt = dl.payload.updatedAt;
        }
      }
    }

    const mergedLogsAll = mergeLogsConflictSafe(localLogs, remoteLogs);
    const mergedProfile = mergeProfilesConflictSafe(localProfile, remoteProfile);
    const mergedCustomFoods = mergeCustomFoods(getCustomFoods(), remoteCustomFoods);

    saveLogsWithTombstones(mergedLogsAll);
    saveProfile(mergedProfile);
    setCustomFoods(mergedCustomFoods);
    const syncTime = remoteUpdatedAt || new Date().toISOString();
    saveGoogleDriveLastSyncTime(syncTime);

    return {
      success: true,
      logs: mergedLogsAll.filter(l => !l.deletedAt),
      profile: mergedProfile,
      updatedAt: syncTime,
    };
  });
}

/**
 * Trigger Google OAuth sign-in. Uses popup on desktop when allowed, or same-tab redirect on mobile/fallback.
 */
export function startGoogleDriveSignIn(): Promise<{
  success: boolean;
  user?: GoogleUser | null;
  redirected?: boolean;
  error?: string;
}> {
  const isMobile =
    typeof navigator !== 'undefined' &&
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);

  // On mobile Safari / PWA, redirect flow is significantly more reliable than popups
  if (isMobile || typeof window === 'undefined') {
    window.location.href = '/api/google-auth?action=login&mode=redirect';
    return Promise.resolve({ success: true, redirected: true });
  }

  return new Promise((resolve) => {
    const width = 500;
    const height = 620;
    const left = Math.max(0, (window.screenX || 0) + (window.outerWidth - width) / 2);
    const top = Math.max(0, (window.screenY || 0) + (window.outerHeight - height) / 2);
    const popup = window.open(
      '/api/google-auth?action=login&mode=popup',
      'nutrifit_google_auth',
      `width=${width},height=${height},left=${left},top=${top},scrollbars=yes,resizable=yes`
    );

    if (!popup || popup.closed) {
      // Popup blocked -> cleanly fall back to full-page redirect
      window.location.href = '/api/google-auth?action=login&mode=redirect';
      resolve({ success: true, redirected: true });
      return;
    }

    let settled = false;

    const cleanup = () => {
      window.removeEventListener('message', handleMessage);
      clearInterval(closeCheckTimer);
    };

    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const data = event.data;
      if (!data || data.type !== 'NUTRIFIT_GDRIVE_AUTH') return;

      settled = true;
      cleanup();

      if (data.success) {
        saveGoogleDriveConnection(true, data.user || null);
        clearCachedAccessToken();
        resolve({ success: true, user: data.user || null });
      } else {
        resolve({ success: false, error: data.error || 'Đăng nhập Google thất bại' });
      }
    };

    window.addEventListener('message', handleMessage);

    const closeCheckTimer = setInterval(() => {
      if (popup.closed && !settled) {
        settled = true;
        cleanup();
        resolve({ success: false, error: 'Bạn đã đóng cửa sổ đăng nhập Google.' });
      }
    }, 400);
  });
}

export async function disconnectGoogleDrive(): Promise<void> {
  clearCachedAccessToken();
  saveGoogleDriveConnection(false);
  try {
    await fetch('/api/google-auth?action=logout', {
      method: 'POST',
      credentials: 'include',
    });
  } catch {}
}

/**
 * Subscribe to background Google Drive sync (visibilitychange, online reconnect, and periodic polling).
 */
export function subscribeToGoogleDriveSync(
  onReconciled: (result: {
    logs?: DailyLog[];
    profile?: UserProfile;
    status: SyncStatus;
    updatedAt?: string;
    needsReauth?: boolean;
    error?: string;
  }) => void,
  pollIntervalMs = 30000
): () => void {
  let isSubscribed = true;

  const performCheck = async () => {
    if (!isSubscribed || !isGoogleDriveConnected()) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

    try {
      const currentLocal = getAllStoredLogsWithTombstones();
      const currentProfile = getStoredProfile();
      const res = await syncWithGoogleDrive(currentLocal, currentProfile, false);
      if (!isSubscribed) return;

      if (res.success) {
        onReconciled({
          logs: res.logs,
          profile: res.profile,
          status: 'synced',
          updatedAt: res.updatedAt,
          needsReauth: false,
        });
      } else if (res.needsReauth) {
        onReconciled({
          status: 'error',
          needsReauth: true,
          error: res.error,
        });
      } else if (res.isOffline) {
        onReconciled({
          status: 'pending',
          error: res.error,
        });
      } else {
        onReconciled({
          status: 'error',
          error: res.error,
        });
      }
    } catch {}
  };

  const intervalId = setInterval(performCheck, pollIntervalMs);

  const handleVisibilityChange = () => {
    if (document.visibilityState === 'visible') {
      performCheck();
    }
  };

  const handleOnline = () => {
    performCheck();
  };

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibilityChange);
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('online', handleOnline);
  }

  return () => {
    isSubscribed = false;
    clearInterval(intervalId);
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', handleOnline);
    }
  };
}
