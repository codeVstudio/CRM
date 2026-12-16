import { create } from 'zustand';

export interface AppNotification {
  id: number;
  title: string;
  body: string;
  category: string;
  link?: string;
  is_read: boolean;
  created_at: string;
}

interface NotificationState {
  items: AppNotification[];
  unreadCount: number;
  setNotifications: (items: AppNotification[]) => void;
  markRead: (id: number) => void;
  markAllRead: () => void;
  pushLive: (item: AppNotification) => void;
}

export const useNotificationStore = create<NotificationState>((set) => ({
  items: [],
  unreadCount: 0,
  setNotifications: (items) =>
    set({
      items,
      unreadCount: items.filter((n) => !n.is_read).length,
    }),
  markRead: (id) =>
    set((s) => {
      const items = s.items.map((n) => (n.id === id ? { ...n, is_read: true } : n));
      return { items, unreadCount: items.filter((n) => !n.is_read).length };
    }),
  markAllRead: () =>
    set((s) => ({
      items: s.items.map((n) => ({ ...n, is_read: true })),
      unreadCount: 0,
    })),
  pushLive: (item) =>
    set((s) => {
      const exists = s.items.some((n) => n.id === item.id);
      if (exists) return s;
      const items = [item, ...s.items].slice(0, 50);
      return { items, unreadCount: items.filter((n) => !n.is_read).length };
    }),
}));
