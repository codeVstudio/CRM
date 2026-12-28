import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { cn } from '../../lib/utils';

interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  width?: 'sm' | 'md' | 'lg' | 'xl';
  headerActions?: ReactNode;
  children: ReactNode;
}

const widthMap = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-2xl',
};

export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  width = 'lg',
  headerActions,
  children,
}: DrawerProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={title || 'Inspector drawer'}
    >
      <div
        className="fixed inset-0 bg-black/35 backdrop-blur-[2px] transition-opacity duration-200"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        className={cn(
          'relative z-10 w-full h-full cv-glass-strong border-l border-cv-border shadow-2xl flex flex-col animate-in slide-in-from-right duration-200',
          widthMap[width]
        )}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-cv-border">
          <div className="min-w-0">
            {title && (
              <h2 className="text-base font-semibold text-cv-text-primary truncate">
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="text-xs text-cv-text-muted mt-0.5 truncate">{subtitle}</p>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {headerActions}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close drawer"
              className="p-1.5 rounded-lg text-cv-text-muted hover:text-cv-text-primary hover:bg-cv-surface-hover transition-colors"
            >
              <X size={18} />
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-6">{children}</div>
      </aside>
    </div>
  );
}
