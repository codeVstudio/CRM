import { create } from 'zustand';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';
import { cn } from '../../lib/utils';

export type ToastVariant = 'success' | 'error' | 'warning' | 'info';

interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: ToastVariant;
}

interface ToastState {
  toasts: ToastItem[];
  push: (toast: Omit<ToastItem, 'id'>) => void;
  dismiss: (id: string) => void;
}

export const useToastStore = create<ToastState>((set) => ({
  toasts: [],
  push: (toast) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    set((s) => ({ toasts: [...s.toasts, { ...toast, id }] }));
    setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    }, 4000);
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

export function ToastContainer() {
  const { toasts, dismiss } = useToastStore();
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[60] flex flex-col gap-2 max-w-sm w-full px-4 pointer-events-none"
      aria-live="polite"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className={cn(
            'pointer-events-auto flex items-start gap-3 p-3.5 rounded-xl border bg-cv-surface shadow-lg transition-all duration-200',
            t.variant === 'success' && 'border-emerald-500/40',
            t.variant === 'error' && 'border-rose-500/40',
            t.variant === 'warning' && 'border-amber-500/40',
            t.variant === 'info' && 'border-cv-border'
          )}
        >
          {t.variant === 'success' && (
            <CheckCircle2 size={18} className="text-emerald-500 shrink-0 mt-0.5" />
          )}
          {t.variant === 'error' && (
            <AlertCircle size={18} className="text-rose-500 shrink-0 mt-0.5" />
          )}
          {t.variant === 'warning' && (
            <AlertTriangle size={18} className="text-amber-500 shrink-0 mt-0.5" />
          )}
          {t.variant === 'info' && (
            <Info size={18} className="text-cv-primary shrink-0 mt-0.5" />
          )}
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-cv-text-primary">{t.title}</p>
            {t.description && (
              <p className="text-xs text-cv-text-secondary mt-0.5">{t.description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => dismiss(t.id)}
            aria-label="Dismiss notification"
            className="text-cv-text-muted hover:text-cv-text-primary p-0.5"
          >
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
