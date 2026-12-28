import { useEffect } from 'react';
import { X, Keyboard } from 'lucide-react';

const shortcuts = [
  { keys: ['Ctrl / ⌘', 'K'], description: 'Open Command Palette' },
  { keys: ['?'], description: 'Show Keyboard Shortcuts' },
  { keys: ['Esc'], description: 'Close active modal or drawer' },
  { keys: ['G', 'H'], description: 'Go to Pulse (Home)' },
  { keys: ['G', 'P'], description: 'Go to Projects' },
  { keys: ['G', 'L'], description: 'Go to Leads & Pipeline' },
  { keys: ['G', 'F'], description: 'Go to Finance' },
];

export function ShortcutsModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Keyboard shortcuts"
    >
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-md rounded-2xl border border-cv-border cv-glass-strong p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Keyboard size={18} className="text-cv-primary" />
            <h2 className="text-base font-semibold text-cv-text-primary">
              Keyboard Shortcuts
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shortcuts"
            className="p-1 rounded-lg text-cv-text-muted hover:text-cv-text-primary hover:bg-cv-surface-hover"
          >
            <X size={18} />
          </button>
        </div>

        <div className="divide-y divide-cv-border">
          {shortcuts.map((s) => (
            <div key={s.description} className="flex items-center justify-between py-2.5">
              <span className="text-sm text-cv-text-secondary">{s.description}</span>
              <div className="flex items-center gap-1">
                {s.keys.map((k) => (
                  <kbd
                    key={k}
                    className="px-2 py-0.5 text-xs font-mono rounded border border-cv-border bg-cv-surface-subtle text-cv-text-primary"
                  >
                    {k}
                  </kbd>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
