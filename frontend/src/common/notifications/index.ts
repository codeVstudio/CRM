import { useToastStore, type ToastVariant } from '@/components/ui/Toast';
import { useNotificationStore, type AppNotification } from '@/store/notifications';
import { api } from '@/lib/api';

export { useNotificationStore, type AppNotification, type ToastVariant };

function push(variant: ToastVariant, title: string, description?: string) {
  useToastStore.getState().push({ title, description, variant });
}

/**
 * Common notification facade usable inside any module component, hook, or API service.
 * Avoids importing Toast stores directly in feature modules.
 */
export const notify = {
  success: (title: string, description?: string) => push('success', title, description),
  error: (title: string, description?: string) => push('error', title, description),
  info: (title: string, description?: string) => push('info', title, description),
  warning: (title: string, description?: string) => push('warning', title, description),
  fromError: (err: unknown, fallback = 'Something went wrong') =>
    push('error', err instanceof Error ? err.message : fallback),
};

export async function refreshNotifications(): Promise<AppNotification[]> {
  try {
    const items = await api.get<AppNotification[]>('/notifications');
    useNotificationStore.getState().setNotifications(items);
    return items;
  } catch {
    return useNotificationStore.getState().items;
  }
}

export async function markNotificationRead(id: number): Promise<void> {
  useNotificationStore.getState().markRead(id);
  try {
    await api.post(`/notifications/${id}/read`);
  } catch {
    // non-fatal optimistic sync
  }
}
