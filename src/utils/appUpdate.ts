export interface AppUpdateCheckResult {
  hasUpdate: boolean;
  latestBuildId?: string;
  offline?: boolean;
}

export function getCurrentBuildId(): string {
  try {
    return typeof __APP_BUILD_ID__ !== 'undefined' && __APP_BUILD_ID__ ? __APP_BUILD_ID__ : 'dev';
  } catch {
    return 'dev';
  }
}

/**
 * Checks `/version.json` with cache-busting so standalone PWAs detect new Vercel deployments.
 */
export async function checkForAppUpdate(): Promise<AppUpdateCheckResult> {
  const currentId = getCurrentBuildId();
  try {
    const res = await fetch(`/version.json?t=${Date.now()}`, {
      method: 'GET',
      cache: 'no-store',
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        Pragma: 'no-cache',
      },
    });
    if (!res.ok) {
      return { hasUpdate: false };
    }
    const data = await res.json().catch(() => null);
    const remoteId = typeof data?.buildId === 'string' ? data.buildId : '';
    if (!remoteId) {
      return { hasUpdate: false };
    }
    return {
      hasUpdate: currentId !== 'dev' && remoteId !== currentId,
      latestBuildId: remoteId,
    };
  } catch {
    return { hasUpdate: false, offline: true };
  }
}

/**
 * Clears WebView / CacheStorage HTTP caches without touching localStorage data,
 * then navigates with a clean cache-buster so iOS/Android PWAs load fresh HTML & bundles.
 */
export async function forceReloadApp(): Promise<void> {
  if (typeof window === 'undefined') return;

  try {
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map(k => caches.delete(k)));
    }
  } catch {}

  try {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map(r => r.unregister()));
    }
  } catch {}

  try {
    const url = new URL(window.location.href);
    url.searchParams.set('_refresh', Date.now().toString());
    window.location.replace(url.toString());
  } catch {
    window.location.reload();
  }
}
