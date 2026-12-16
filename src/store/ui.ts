import { create } from 'zustand';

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

function applyDim(dim: number) {
  if (typeof document === 'undefined') return;
  const clamped = Math.min(100, Math.max(0, dim));
  document.documentElement.style.setProperty('--wallpaper-dim', (clamped / 100).toFixed(2));
  localStorage.setItem('codevstudio-wallpaper-dim', String(clamped));
}

function applyAccent(color: string) {
  if (typeof document === 'undefined' || !color) return;
  document.documentElement.style.setProperty('--cv-accent', color);
  localStorage.setItem('codevstudio-accent', color);
}

const storedDim =
  typeof window !== 'undefined'
    ? Number(localStorage.getItem('codevstudio-wallpaper-dim') || '82')
    : 82;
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
    applyDim(dim);
    set({ wallpaperDim: dim });
  },
  setBranding: ({ companyName, accentColor, wallpaperDim }) =>
    set((s) => {
      if (typeof wallpaperDim === 'number') applyDim(wallpaperDim);
      if (accentColor) applyAccent(accentColor);
      if (companyName) localStorage.setItem('codevstudio-company-name', companyName);
      return {
        companyName: companyName ?? s.companyName,
        accentColor: accentColor ?? s.accentColor,
        wallpaperDim: typeof wallpaperDim === 'number' ? wallpaperDim : s.wallpaperDim,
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
