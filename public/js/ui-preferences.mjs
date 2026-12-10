// Persisted UI preferences (Theme & Workspace Sidebar)
// Stores non-sensitive UI state in localStorage; auth tokens remain strictly in JS memory.

export const THEME_STORAGE_KEY = 'sk_pugaan_theme';
export const SIDEBAR_STORAGE_KEY = 'sk_pugaan_sidebar_collapsed';

export function resolveInitialTheme(storedValue, prefersDark) {
  if (storedValue === 'dark' || storedValue === 'light') {
    return storedValue;
  }
  return prefersDark ? 'dark' : 'light';
}

export function parseSidebarCollapsed(storedValue) {
  return storedValue === 'true';
}

export function getTheme() {
  if (typeof window === 'undefined') return 'light';
  let stored = null;
  try {
    stored = window.localStorage.getItem(THEME_STORAGE_KEY);
  } catch {
    stored = null;
  }
  const prefersDark =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;
  return resolveInitialTheme(stored, prefersDark);
}

export function applyTheme(theme) {
  const mode = theme === 'dark' ? 'dark' : 'light';
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', mode);
    document.documentElement.classList.toggle('dark', mode === 'dark');
  }
  return mode;
}

export function setTheme(theme) {
  const mode = applyTheme(theme);
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, mode);
  } catch {
    // Ignore storage errors in restricted contexts
  }
  return mode;
}

export function toggleTheme() {
  const current =
    typeof document !== 'undefined'
      ? document.documentElement.getAttribute('data-theme') || getTheme()
      : 'light';
  return setTheme(current === 'dark' ? 'light' : 'dark');
}

export function initTheme() {
  const mode = applyTheme(getTheme());
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e) => {
      try {
        if (!window.localStorage.getItem(THEME_STORAGE_KEY)) {
          applyTheme(e.matches ? 'dark' : 'light');
        }
      } catch {
        // Ignore
      }
    };
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onChange);
    }
  }
  return mode;
}

export function getSidebarCollapsed() {
  if (typeof window === 'undefined') return false;
  try {
    return parseSidebarCollapsed(window.localStorage.getItem(SIDEBAR_STORAGE_KEY));
  } catch {
    return false;
  }
}

export function setSidebarCollapsed(collapsed) {
  const next = Boolean(collapsed);
  try {
    window.localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? 'true' : 'false');
  } catch {
    // Ignore storage errors
  }
  return next;
}
