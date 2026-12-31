import { DailyLog, WorkoutSession } from '../types/health';
import {
  getAllStoredLogsWithTombstones,
  getDeviceId,
  saveLogsWithTombstones,
  getStoredLogs,
  recordConnectedSyncEvent,
} from '../utils/storageUtils';
import { sanitizeLog } from '../utils/syncEngine';
import { mergeExternalSessions } from './activitySourceAdapter';

const WHOOP_CONNECTED_KEY = 'nutrifit_whoop_connected_v1';
const WHOOP_USER_KEY = 'nutrifit_whoop_user_v1';
const WHOOP_LAST_SYNC_KEY = 'nutrifit_whoop_last_sync_v1';

export interface WhoopUser {
  userId?: number | string;
  email?: string;
  name?: string;
}

export interface WhoopDailyMetrics {
  date: string; // YYYY-MM-DD
  caloOut: number; // TDEE in kcal
  steps?: number;
  workoutDuration: number; // seconds
  workoutCalo: number; // kcal
  workoutCount: number;
  sports: string[];
  workouts?: WorkoutSession[];
}

export interface WhoopStatus {
  configured: boolean;
  authenticated: boolean;
  user: WhoopUser | null;
  redirectUri?: string;
}

export function isWhoopConnected(): boolean {
  try {
    return localStorage.getItem(WHOOP_CONNECTED_KEY) === 'true';
  } catch {
    return false;
  }
}

export function getStoredWhoopUser(): WhoopUser | null {
  try {
    const raw = localStorage.getItem(WHOOP_USER_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function getWhoopLastSyncTime(): string | null {
  try {
    return localStorage.getItem(WHOOP_LAST_SYNC_KEY);
  } catch {
    return null;
  }
}

export function saveWhoopConnection(connected: boolean, user?: WhoopUser | null): void {
  try {
    if (connected) {
      localStorage.setItem(WHOOP_CONNECTED_KEY, 'true');
      if (user) {
        localStorage.setItem(WHOOP_USER_KEY, JSON.stringify(user));
      }
    } else {
      localStorage.removeItem(WHOOP_CONNECTED_KEY);
      localStorage.removeItem(WHOOP_USER_KEY);
      localStorage.removeItem(WHOOP_LAST_SYNC_KEY);
    }
  } catch {}
}

export async function checkWhoopAuthStatus(): Promise<WhoopStatus> {
  try {
    const res = await fetch('/api/whoop-auth?action=status', {
      method: 'GET',
      credentials: 'include',
    });
    const json = await res.json().catch(() => null);
    if (!json || typeof json.configured !== 'boolean') {
      return { configured: false, authenticated: false, user: null };
    }

    if (json.authenticated) {
      saveWhoopConnection(true, json.user || getStoredWhoopUser());
    } else if (res.ok && json.configured && json.authenticated === false) {
      saveWhoopConnection(false);
    }

    return {
      configured: Boolean(json.configured),
      authenticated: Boolean(json.authenticated),
      user: json.user || null,
      redirectUri: json.redirectUri,
    };
  } catch {
    return {
      configured: false,
      authenticated: isWhoopConnected(),
      user: getStoredWhoopUser(),
    };
  }
}

export function startWhoopSignIn(): Promise<{
  success: boolean;
  user?: WhoopUser | null;
  redirected?: boolean;
  error?: string;
}> {
  const isMobile =
    typeof navigator !== 'undefined' &&
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);

  if (isMobile || typeof window === 'undefined') {
    window.location.href = '/api/whoop-auth?action=login&mode=redirect';
    return Promise.resolve({ success: true, redirected: true });
  }

  return new Promise((resolve) => {
    const width = 500;
    const height = 650;
    const left = Math.max(0, (window.screenX || 0) + (window.outerWidth - width) / 2);
    const top = Math.max(0, (window.screenY || 0) + (window.outerHeight - height) / 2);
    const popup = window.open(
      '/api/whoop-auth?action=login&mode=popup',
      'nutrifit_whoop_auth',
      `width=${width},height=${height},left=${left},top=${top},scrollbars=yes,resizable=yes`
    );

    if (!popup || popup.closed) {
      window.location.href = '/api/whoop-auth?action=login&mode=redirect';
      resolve({ success: true, redirected: true });
      return;
    }

    let settled = false;
    const cleanup = () => {
      window.removeEventListener('message', handleMessage);
      clearInterval(closeTimer);
    };

    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const data = event.data;
      if (!data || data.type !== 'NUTRIFIT_WHOOP_AUTH') return;

      settled = true;
      cleanup();
      if (data.success) {
        saveWhoopConnection(true, data.user || null);
        resolve({ success: true, user: data.user || null });
      } else {
        resolve({ success: false, error: data.error || 'Kết nối WHOOP thất bại.' });
      }
    };

    window.addEventListener('message', handleMessage);

    const closeTimer = setInterval(() => {
      if (popup.closed && !settled) {
        settled = true;
        cleanup();
        resolve({ success: false, error: 'Bạn đã đóng cửa sổ đăng nhập WHOOP.' });
      }
    }, 400);
  });
}

export async function disconnectWhoop(): Promise<void> {
  saveWhoopConnection(false);
  try {
    await fetch('/api/whoop-auth?action=logout', {
      method: 'POST',
      credentials: 'include',
    });
  } catch {}
}

export type WhoopFetchOptions =
  | number
  | {
      days?: number;
      startDate?: string;
      endDate?: string;
    };

export async function fetchWhoopDays(daysOrOptions: WhoopFetchOptions = 14): Promise<{
  success: boolean;
  days?: WhoopDailyMetrics[];
  user?: WhoopUser | null;
  syncedAt?: string;
  needsReauth?: boolean;
  configured?: boolean;
  error?: string;
}> {
  try {
    const params = new URLSearchParams();
    if (typeof daysOrOptions === 'number') {
      params.set('days', String(daysOrOptions));
    } else if (daysOrOptions.startDate && daysOrOptions.endDate) {
      params.set('startDate', daysOrOptions.startDate);
      params.set('endDate', daysOrOptions.endDate);
    } else {
      params.set('days', String(daysOrOptions.days ?? 14));
    }
    const res = await fetch(`/api/whoop-sync?${params.toString()}`, {
      method: 'GET',
      credentials: 'include',
    });
    const json = await res.json().catch(() => null);

    if (!res.ok || !json?.success) {
      return {
        success: false,
        needsReauth: Boolean(json?.needsReauth || res.status === 401),
        configured: json?.configured,
        error: json?.error || `Lỗi đồng bộ WHOOP (${res.status})`,
      };
    }

    if (json.syncedAt) {
      try {
        localStorage.setItem(WHOOP_LAST_SYNC_KEY, json.syncedAt);
      } catch {}
    }

    return {
      success: true,
      days: Array.isArray(json.days) ? json.days : [],
      user: json.user || getStoredWhoopUser(),
      syncedAt: json.syncedAt,
    };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Lỗi mạng khi lấy dữ liệu WHOOP.',
    };
  }
}

/**
 * Merge WHOOP workoutDuration, workoutCalo, and caloOut (TDEE) into local logs
 * without overwriting existing nutrition macros/calories or deleting days.
 */
export function applyWhoopMetricsToLogs(whoopDays: WhoopDailyMetrics[]): {
  activeLogs: DailyLog[];
  updatedCount: number;
} {
  const allLogs = getAllStoredLogsWithTombstones();
  const map = new Map<string, DailyLog>();
  allLogs.forEach(l => map.set(l.date, l));

  const nowIso = new Date().toISOString();
  const devId = getDeviceId();
  let updatedCount = 0;

  for (const wDay of whoopDays) {
    if (!wDay.date) continue;
    // Skip days where WHOOP has zero useful metrics
    const hasStepsMetric = typeof wDay.steps === 'number' && Number.isFinite(wDay.steps) && wDay.steps >= 0;
    if (wDay.caloOut <= 0 && wDay.workoutDuration <= 0 && wDay.workoutCalo <= 0 && !hasStepsMetric) continue;

    const existing = map.get(wDay.date);
    if (existing && existing.deletedAt) continue; // Respect tombstones

    const sportHint = wDay.sports.length > 0 ? wDay.sports.join(', ') : '';
    const incomingWorkouts: WorkoutSession[] = Array.isArray(wDay.workouts)
      ? wDay.workouts
      : wDay.workoutDuration > 0
      ? [
          {
            id: `whoop-agg-${wDay.date}`,
            sportName: sportHint || 'Workout',
            durationSeconds: wDay.workoutDuration,
            calories: wDay.workoutCalo,
            source: 'whoop',
            completed: true,
          },
        ]
      : [];

    if (existing) {
      const mergedWorkouts =
        incomingWorkouts.length > 0
          ? mergeExternalSessions(existing.workouts || [], incomingWorkouts)
          : existing.workouts;
      const nextCaloOut = wDay.caloOut > 0 ? wDay.caloOut : existing.caloOut;
      const nextSteps =
        hasStepsMetric ? Math.round(Number(wDay.steps)) : existing.steps;
      const nextWorkoutDuration =
        mergedWorkouts && mergedWorkouts.length > 0
          ? mergedWorkouts.reduce((s, w) => s + (w.durationSeconds || 0), 0)
          : wDay.workoutDuration > 0 || wDay.workoutCount > 0
          ? wDay.workoutDuration
          : existing.workoutDuration;
      const nextWorkoutCalo =
        mergedWorkouts && mergedWorkouts.length > 0
          ? mergedWorkouts.reduce((s, w) => s + (w.calories || 0), 0)
          : wDay.workoutCalo > 0 || wDay.workoutCount > 0
          ? wDay.workoutCalo
          : existing.workoutCalo;
      const nextNote = existing.note || (sportHint ? `WHOOP: ${sportHint}` : '');

      const changed =
        nextCaloOut !== existing.caloOut ||
        nextSteps !== existing.steps ||
        nextWorkoutDuration !== existing.workoutDuration ||
        nextWorkoutCalo !== existing.workoutCalo ||
        JSON.stringify(mergedWorkouts) !== JSON.stringify(existing.workouts);

      if (changed) {
        const updated = sanitizeLog({
          ...existing,
          caloOut: nextCaloOut,
          ...(nextSteps !== undefined ? { steps: nextSteps } : {}),
          tdeeSource: wDay.caloOut > 0 ? 'whoop' : existing.tdeeSource,
          workoutDuration: nextWorkoutDuration,
          workoutCalo: nextWorkoutCalo,
          workouts: mergedWorkouts,
          note: nextNote,
          whoopSyncedAt: nowIso,
          updatedAt: nowIso,
          deviceId: devId,
          timestampConfidence: 'authoritative',
        });
        if (updated) {
          map.set(wDay.date, updated);
          updatedCount += 1;
        }
      }
    } else {
      const created = sanitizeLog({
        id: `log-${wDay.date}-whoop`,
        date: wDay.date,
        caloIn: 0,
        protein: 0,
        carbs: 0,
        fats: 0,
        fiber: 0,
        workoutDuration: wDay.workoutDuration,
        workoutCalo: wDay.workoutCalo,
        workouts: incomingWorkouts.length > 0 ? incomingWorkouts : undefined,
        caloOut: wDay.caloOut,
        ...(hasStepsMetric ? { steps: Math.round(Number(wDay.steps)) } : {}),
        tdeeSource: wDay.caloOut > 0 ? 'whoop' : undefined,
        note: sportHint ? `WHOOP: ${sportHint}` : 'WHOOP Sync',
        whoopSyncedAt: nowIso,
        createdAt: nowIso,
        updatedAt: nowIso,
        deletedAt: null,
        deviceId: devId,
        timestampConfidence: 'authoritative',
      });
      if (created) {
        map.set(wDay.date, created);
        updatedCount += 1;
      }
    }
  }

  saveLogsWithTombstones(Array.from(map.values()));
  if (
    whoopDays.some(
      d =>
        d.caloOut > 0 ||
        d.workoutDuration > 0 ||
        (typeof d.steps === 'number' && d.steps > 0) ||
        (d.workouts && d.workouts.length > 0)
    )
  ) {
    recordConnectedSyncEvent('whoop', nowIso);
  }
  return {
    activeLogs: getStoredLogs(),
    updatedCount,
  };
}
