import { create } from 'zustand';

export type ThemeMode = 'light' | 'dark';

const STORAGE_KEY = 'codevstudio-theme';

interface ThemeState {
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
}

function applyTheme(theme: ThemeMode, persist = true) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (theme === 'dark') {
    root.classList.add('dark');
    // Keep dark mode dim strong even if user chose a lower light-mode dim setting
    const storedDim = Number(localStorage.getItem('codevstudio-wallpaper-dim') || '0');
    if (storedDim && storedDim < 84) {
      root.style.removeProperty('--wallpaper-dim');
    }
    const storedAccent = (localStorage.getItem('codevstudio-accent') || '').trim().toLowerCase();
    const hexMatch = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(storedAccent);
    const lum = hexMatch
      ? (0.2126 * parseInt(hexMatch[1], 16) + 0.7152 * parseInt(hexMatch[2], 16) + 0.0722 * parseInt(hexMatch[3], 16)) / 255
      : null;
    if (!storedAccent || storedAccent === '#0066ff' || (lum !== null && lum < 0.45)) {
      root.style.removeProperty('--cv-accent');
      root.style.removeProperty('--cv-accent-solid');
    }
  } else {
    root.classList.remove('dark');
    const storedDim = localStorage.getItem('codevstudio-wallpaper-dim');
    if (storedDim) {
      const clamped = Math.min(100, Math.max(0, Number(storedDim)));
      root.style.setProperty('--wallpaper-dim', (clamped / 100).toFixed(2));
    }
  }
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
  if (persist) {
    localStorage.setItem(STORAGE_KEY, theme);
  }
}

function getSystemTheme(): ThemeMode {
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

function getInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored === 'dark' || stored === 'light') return stored;
  return getSystemTheme();
}

const initialTheme = getInitialTheme();
applyTheme(initialTheme, false);

export const useThemeStore = create<ThemeState>((set) => ({
  theme: initialTheme,
  setTheme: (theme) => {
    applyTheme(theme, true);
    set({ theme });
  },
  toggleTheme: () =>
    set((state) => {
      const next: ThemeMode = state.theme === 'light' ? 'dark' : 'light';
      applyTheme(next, true);
      return { theme: next };
    }),
}));

if (typeof window !== 'undefined') {
  // Respect system preference live when user hasn't picked an explicit override.
  const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
  mq?.addEventListener?.('change', (event) => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === 'dark' || stored === 'light') return;
    const next: ThemeMode = event.matches ? 'dark' : 'light';
    applyTheme(next, false);
    useThemeStore.setState({ theme: next });
  });

  // Sync theme changes across open browser tabs instantly.
  window.addEventListener('storage', (event) => {
    if (event.key !== STORAGE_KEY) return;
    const next: ThemeMode = event.newValue === 'dark' ? 'dark' : 'light';
    applyTheme(next, false);
    useThemeStore.setState({ theme: next });
  });
}
