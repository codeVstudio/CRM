import { useState, useEffect, useRef, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { Wallpaper } from '@/components/brand';
import { CommandPalette } from '@/components/ui/CommandPalette';
import { ShortcutsModal } from '@/components/ui/ShortcutsModal';
import { ToastContainer } from '@/components/ui/Toast';
import { useUiStore } from '@/store/ui';
import { MODULE_REGISTRY } from '@/app/moduleRegistry';

export function AppShell({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { commandPaletteOpen, setCommandPaletteOpen, shortcutsOpen, setShortcutsOpen } = useUiStore();
  const gPressedAt = useRef<number>(0);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen(!commandPaletteOpen);
        return;
      }
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;
      if (isTyping || e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === '?') {
        e.preventDefault();
        setShortcutsOpen(!shortcutsOpen);
        return;
      }

      const key = e.key.toLowerCase();
      const now = Date.now();
      if (gPressedAt.current && now - gPressedAt.current < 800) {
        const match = MODULE_REGISTRY.find(
          (m) => m.shortcut?.toLowerCase() === `g ${key}`
        );
        gPressedAt.current = 0;
        if (match) {
          e.preventDefault();
          navigate(match.path);
          return;
        }
      }
      if (key === 'g') {
        gPressedAt.current = now;
      } else {
        gPressedAt.current = 0;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [commandPaletteOpen, shortcutsOpen, setCommandPaletteOpen, setShortcutsOpen, navigate]);

  return (
    <div className="relative flex h-screen overflow-hidden text-cv-text-primary font-sans">
      <Wallpaper />
      <div className="relative z-10 flex flex-1 min-w-0 h-full overflow-hidden">
        <Sidebar mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />

        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          <Header
            setMobileOpen={setMobileOpen}
            onOpenCommandPalette={() => setCommandPaletteOpen(true)}
            onOpenShortcuts={() => setShortcutsOpen(true)}
          />

          <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
            <div className="max-w-7xl mx-auto space-y-6">{children}</div>
          </main>
        </div>
      </div>

      <CommandPalette open={commandPaletteOpen} onClose={() => setCommandPaletteOpen(false)} />
      <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
      <ToastContainer />
    </div>
  );
}
