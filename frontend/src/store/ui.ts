import { create } from 'zustand';
import { useAuthStore } from '@/store/auth';
import { resolveRole } from '@/lib/permissions';

export interface RecentRecord {
  id: string;
  label: string;
  path: string;
  kind: 'lead' | 'client' | 'project' | 'deal' | 'invoice' | 'thread';
  visitedAt: string;
}

interface UiState {
  sidebarCollapsed: boolean;
  wallpaperDim: number; // 0-100
  accentColor: string;
  companyName: string;
  recentItems: RecentRecord[];
  commandPaletteOpen: boolean;
  shortcutsOpen: boolean;
  setSidebarCollapsed: (collapsed: boolean) => void;
  toggleSidebar: () => void;
  setWallpaperDim: (dim: number) => void;
  setBranding: (payload: { companyName?: string; accentColor?: string; wallpaperDim?: number }) => void;
  addRecentItem: (item: Omit<RecentRecord, 'visitedAt'>) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setShortcutsOpen: (open: boolean) => void;
}

export const USER_DEFAULT_WALLPAPER_DIM = 80;

export function getWallpaperDimStorageKey(userId?: number | null): string {
  return typeof userId === 'number'
    ? `codevstudio-wallpaper-dim-${userId}`
    : 'codevstudio-wallpaper-dim';
}

function applyDim(dim: number) {
  if (typeof document === 'undefined') return;
  const user = useAuthStore.getState().user;
  if (!user || resolveRole(user) !== 'super_admin') {
    document.documentElement.style.setProperty(
      '--wallpaper-dim',
      (USER_DEFAULT_WALLPAPER_DIM / 100).toFixed(2)
    );
    return;
  }
  const clamped = Math.min(100, Math.max(0, dim));
  document.documentElement.style.setProperty('--wallpaper-dim', (clamped / 100).toFixed(2));
  localStorage.setItem(getWallpaperDimStorageKey(user.id), String(clamped));
}

function hexLuminance(hex: string): number | null {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex.trim());
  if (!m) return null;
  const r = parseInt(m[1], 16) / 255;
  const g = parseInt(m[2], 16) / 255;
  const b = parseInt(m[3], 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function applyAccent(color: string) {
  if (typeof document === 'undefined' || !color) return;
  const isDark = document.documentElement.classList.contains('dark');
  const isDefaultBlue = color.trim().toLowerCase() === '#0066ff';
  const lum = hexLuminance(color);
  // Never let a dark saved accent color reduce text legibility in dark mode
  if (isDefaultBlue || (isDark && lum !== null && lum < 0.45)) {
    document.documentElement.style.removeProperty('--cv-accent');
    document.documentElement.style.removeProperty('--cv-accent-solid');
  } else {
    document.documentElement.style.setProperty('--cv-accent', color);
    document.documentElement.style.setProperty('--cv-accent-solid', color);
  }
  localStorage.setItem('codevstudio-accent', color);
}

const storedDim =
  typeof window !== 'undefined'
    ? (() => {
        const user = useAuthStore.getState().user;
        if (!user || resolveRole(user) !== 'super_admin') {
          return USER_DEFAULT_WALLPAPER_DIM;
        }
        const raw = localStorage.getItem(getWallpaperDimStorageKey(user.id));
        const parsed = raw !== null && raw.trim() !== '' ? Number(raw) : NaN;
        return Number.isFinite(parsed)
          ? Math.min(100, Math.max(0, parsed))
          : USER_DEFAULT_WALLPAPER_DIM;
      })()
    : USER_DEFAULT_WALLPAPER_DIM;
const storedAccent =
  typeof window !== 'undefined'
    ? localStorage.getItem('codevstudio-accent') || '#0066FF'
    : '#0066FF';
const storedRecent: RecentRecord[] =
  typeof window !== 'undefined'
    ? (() => {
        try {
          return JSON.parse(localStorage.getItem('codevstudio-recent') || '[]') as RecentRecord[];
        } catch {
          return [];
        }
      })()
    : [];

applyDim(storedDim);
applyAccent(storedAccent);

export const useUiStore = create<UiState>((set) => ({
  sidebarCollapsed:
    typeof window !== 'undefined' && localStorage.getItem('codevstudio-sidebar-collapsed') === 'true',
  wallpaperDim: storedDim,
  accentColor: storedAccent,
  companyName:
    typeof window !== 'undefined'
      ? localStorage.getItem('codevstudio-company-name') || 'codeVstudio'
      : 'codeVstudio',
  recentItems: storedRecent,
  commandPaletteOpen: false,
  shortcutsOpen: false,
  setSidebarCollapsed: (collapsed) => {
    localStorage.setItem('codevstudio-sidebar-collapsed', String(collapsed));
    set({ sidebarCollapsed: collapsed });
  },
  toggleSidebar: () =>
    set((s) => {
      const next = !s.sidebarCollapsed;
      localStorage.setItem('codevstudio-sidebar-collapsed', String(next));
      return { sidebarCollapsed: next };
    }),
  setWallpaperDim: (dim) => {
    const user = useAuthStore.getState().user;
    if (!user || resolveRole(user) !== 'super_admin') {
      applyDim(USER_DEFAULT_WALLPAPER_DIM);
      set({ wallpaperDim: USER_DEFAULT_WALLPAPER_DIM });
      return;
    }
    const clamped = Math.min(100, Math.max(0, dim));
    applyDim(clamped);
    set({ wallpaperDim: clamped });
  },
  setBranding: ({ companyName, accentColor, wallpaperDim }) =>
    set((s) => {
      const user = useAuthStore.getState().user;
      const canCustomizeDim = Boolean(user && resolveRole(user) === 'super_admin');
      const clampedDim =
        typeof wallpaperDim === 'number' ? Math.min(100, Math.max(0, wallpaperDim)) : undefined;
      if (clampedDim !== undefined) applyDim(canCustomizeDim ? clampedDim : USER_DEFAULT_WALLPAPER_DIM);
      if (accentColor) applyAccent(accentColor);
      if (companyName) localStorage.setItem('codevstudio-company-name', companyName);
      return {
        companyName: companyName ?? s.companyName,
        accentColor: accentColor ?? s.accentColor,
        wallpaperDim:
          canCustomizeDim && clampedDim !== undefined ? clampedDim : s.wallpaperDim,
      };
    }),
  addRecentItem: (item) =>
    set((s) => {
      const entry: RecentRecord = { ...item, visitedAt: new Date().toISOString() };
      const filtered = s.recentItems.filter((r) => r.path !== item.path);
      const next = [entry, ...filtered].slice(0, 6);
      localStorage.setItem('codevstudio-recent', JSON.stringify(next));
      return { recentItems: next };
    }),
  setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
  setShortcutsOpen: (open) => set({ shortcutsOpen: open }),
}));
