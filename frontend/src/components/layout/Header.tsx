import { useNavigate } from 'react-router-dom';
import { Bell, Menu, Search, HelpCircle, Sun, Moon } from 'lucide-react';
import { useThemeStore } from '@/store/theme';
import { useNotificationStore } from '@/store/notifications';
import { useUiStore } from '@/store/ui';
import { Breadcrumbs } from './Breadcrumbs';

interface HeaderProps {
  setMobileOpen: (open: boolean) => void;
  onOpenCommandPalette?: () => void;
  onOpenShortcuts?: () => void;
}

export function Header({ setMobileOpen, onOpenCommandPalette, onOpenShortcuts }: HeaderProps) {
  const navigate = useNavigate();
  const { theme, toggleTheme } = useThemeStore();
  const unreadCount = useNotificationStore((s) => s.unreadCount);
  const setCommandPaletteOpen = useUiStore((s) => s.setCommandPaletteOpen);
  const setShortcutsOpen = useUiStore((s) => s.setShortcutsOpen);

  const openCmd = () => {
    if (onOpenCommandPalette) onOpenCommandPalette();
    else setCommandPaletteOpen(true);
  };

  const openKeys = () => {
    if (onOpenShortcuts) onOpenShortcuts();
    else setShortcutsOpen(true);
  };

  return (
    <header className="h-16 border-b border-cv-border cv-glass-strong flex items-center justify-between px-4 lg:px-8 sticky top-0 z-30">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          className="lg:hidden p-2 text-cv-text-secondary hover:text-cv-text-primary hover:bg-cv-surface-hover rounded-xl transition-colors"
          onClick={() => setMobileOpen(true)}
          aria-label="Open sidebar menu"
        >
          <Menu size={20} />
        </button>
        <Breadcrumbs />
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={openCmd}
          title="Command Palette (Ctrl/Cmd + K)"
          className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 text-xs text-cv-text-muted bg-cv-surface-subtle border border-cv-border rounded-full hover:border-cv-primary-border transition-colors cursor-pointer"
        >
          <Search size={13} />
          <span>Search or run command...</span>
          <kbd className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-cv-surface border border-cv-border">
            ⌘K
          </kbd>
        </button>

        <button
          type="button"
          title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
          aria-label="Toggle theme"
          onClick={toggleTheme}
          className="p-2 text-cv-text-secondary hover:text-cv-text-primary hover:bg-cv-surface-hover rounded-full transition-colors cursor-pointer"
        >
          {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
        </button>

        <button
          type="button"
          title="Keyboard Shortcuts (?)"
          aria-label="Keyboard shortcuts"
          onClick={openKeys}
          className="p-2 text-cv-text-secondary hover:text-cv-text-primary hover:bg-cv-surface-hover rounded-full transition-colors cursor-pointer"
        >
          <HelpCircle size={18} />
        </button>

        <button
          type="button"
          title="Notifications"
          aria-label="Notifications"
          onClick={() => navigate('/notifications')}
          className="relative p-2 text-cv-text-secondary hover:text-cv-text-primary hover:bg-cv-surface-hover rounded-full transition-colors cursor-pointer"
        >
          <Bell size={18} />
          {unreadCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-cv-btn-primary text-white text-[10px] font-mono flex items-center justify-center">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>
      </div>
    </header>
  );
}
