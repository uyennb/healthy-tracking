export type ThemeMode = 'dark' | 'light';

const THEME_STORAGE_KEY = 'nutrifit_theme_v1';

export function getStoredTheme(): ThemeMode {
  try {
    const val = localStorage.getItem(THEME_STORAGE_KEY);
    if (val === 'light' || val === 'dark') return val;
  } catch {}
  return 'dark'; // Default WHOOP / Apple Fitness Obsidian Dark
}

let backdropObserverInitialized = false;

export function syncMetaThemeColor(): void {
  if (typeof document === 'undefined') return;
  const isDark = document.documentElement.classList.contains('dark');
  const hasDimmedBackdrop = Boolean(document.querySelector('.nf-modal-backdrop'));
  const hasDarkPortal = Boolean(document.querySelector('[data-nf-dark-portal="true"]'));
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    const color = hasDimmedBackdrop
      ? isDark || hasDarkPortal
        ? '#0C1211'
        : '#6C727D'
      : isDark || hasDarkPortal
      ? '#182120'
      : '#F4F6FA';
    if (meta.getAttribute('content') !== color) {
      meta.setAttribute('content', color);
    }
  }
}

export function ensureThemeBackdropObserver(): void {
  if (
    typeof document === 'undefined' ||
    typeof MutationObserver === 'undefined' ||
    !document.body ||
    backdropObserverInitialized
  ) {
    return;
  }
  backdropObserverInitialized = true;
  const observer = new MutationObserver(() => {
    syncMetaThemeColor();
  });
  observer.observe(document.body, { childList: true, subtree: true });
}

export function applyThemeToDocument(theme: ThemeMode): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (theme === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }

  ensureThemeBackdropObserver();
  syncMetaThemeColor();
}

export function saveTheme(theme: ThemeMode): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {}
  applyThemeToDocument(theme);
}
