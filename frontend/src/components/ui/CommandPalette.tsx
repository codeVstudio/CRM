import { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Sun, Moon, Plus } from 'lucide-react';
import { useThemeStore } from '@/store/theme';
import { useAuthStore } from '@/store/auth';
import { MODULE_REGISTRY } from '@/app/moduleRegistry';
import { canAccessModule, isInternUser, resolveRole } from '@/lib/permissions';
import { api } from '@/lib/api';

interface GlobalSearchHit {
  type: string;
  id: number;
  title: string;
  subtitle?: string;
  path: string;
}

interface CommandItem {
  id: string;
  label: string;
  section: 'Navigate' | 'Quick Actions' | 'Search Results' | 'Appearance';
  keywords?: string;
  shortcut?: string;
  icon: React.ReactNode;
  action: () => void;
}

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const { theme, toggleTheme } = useThemeStore();
  const { user } = useAuthStore();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [searchHits, setSearchHits] = useState<GlobalSearchHit[]>([]);

  useEffect(() => {
    if (!open || query.trim().length < 2) {
      setSearchHits([]);
      return;
    }
    const timer = setTimeout(() => {
      api
        .get<{ results: GlobalSearchHit[] }>(`/search?q=${encodeURIComponent(query.trim())}`)
        .then((res) => setSearchHits(res.results || []))
        .catch(() => setSearchHits([]));
    }, 180);
    return () => clearTimeout(timer);
  }, [open, query]);

  const isStandardUser = resolveRole(user) === 'user';
  const isIntern = isInternUser(user);

  const items: CommandItem[] = useMemo(() => {
    const navItems: CommandItem[] = MODULE_REGISTRY.filter((m) => {
      if (isStandardUser && m.id === 'my-progress' && !isIntern) return false;
      return canAccessModule(user, m.id);
    }).map(
      (m) => {
        const Icon = m.icon;
        return {
          id: `nav-${m.id}`,
          label: `Go to ${m.label}`,
          section: 'Navigate',
          keywords: `${m.label.toLowerCase()} ${m.keywords || ''}`,
          shortcut: m.shortcut,
          icon: <Icon size={16} />,
          action: () => navigate(m.path),
        };
      }
    );

    const allowedHitTypes = isStandardUser ? new Set(['task', 'project']) : null;
    const hits: CommandItem[] = searchHits
      .filter((h) => !allowedHitTypes || allowedHitTypes.has(h.type))
      .map((h) => ({
        id: `hit-${h.type}-${h.id}`,
        label: `${h.title} (${h.type})`,
        section: 'Search Results',
        keywords: h.subtitle,
        icon: <Search size={15} />,
        action: () => navigate(h.path),
      }));

    const quick: CommandItem[] = [
      ...(canAccessModule(user, 'leads')
        ? [
            {
              id: 'act-lead',
              label: 'Create Lead',
              section: 'Quick Actions' as const,
              keywords: 'new lead',
              icon: <Plus size={16} />,
              action: () => navigate('/leads'),
            },
          ]
        : []),
      ...(canAccessModule(user, 'finance')
        ? [
            {
              id: 'act-invoice',
              label: 'Create Invoice',
              section: 'Quick Actions' as const,
              keywords: 'new invoice bill',
              icon: <Plus size={16} />,
              action: () => navigate('/finance'),
            },
          ]
        : []),
      ...(isStandardUser
        ? [
            {
              id: 'act-standup',
              label: 'Submit Daily Standup',
              section: 'Quick Actions' as const,
              keywords: 'daily log standup github commits',
              icon: <Plus size={16} />,
              action: () => navigate('/daily-standup'),
            },
            {
              id: 'act-leave',
              label: 'Request Leave',
              section: 'Quick Actions' as const,
              keywords: 'apply leave sick casual exam',
              icon: <Plus size={16} />,
              action: () => navigate('/my-leave'),
            },
          ]
        : []),
      {
        id: 'app-theme',
        label: `Switch to ${theme === 'light' ? 'Dark' : 'Light'} Mode`,
        section: 'Appearance',
        keywords: 'theme dark light',
        icon: theme === 'light' ? <Moon size={16} /> : <Sun size={16} />,
        action: () => toggleTheme(),
      },
    ];

    return [...hits, ...navItems, ...quick];
  }, [user, isStandardUser, isIntern, navigate, theme, toggleTheme, searchHits]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items.slice(0, 14);
    return items.filter(
      (item) =>
        item.section === 'Search Results' ||
        item.label.toLowerCase().includes(q) ||
        (item.keywords && item.keywords.toLowerCase().includes(q))
    );
  }, [items, query]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((i) => (filtered.length ? (i + 1) % filtered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((i) => (filtered.length ? (i - 1 + filtered.length) % filtered.length : 0));
      } else if (e.key === 'Enter' && filtered[selectedIndex]) {
        e.preventDefault();
        filtered[selectedIndex].action();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, filtered, selectedIndex, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[14vh] px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
    >
      <div className="fixed inset-0 bg-black/40 backdrop-blur-[2px]" onClick={onClose} aria-hidden="true" />
      <div className="relative z-10 w-[92vw] max-w-2xl rounded-2xl cv-glass-strong border border-cv-border shadow-2xl overflow-hidden">
        <div className="flex items-center gap-3 px-5 py-4 border-b border-cv-border">
          <Search size={18} className="text-cv-text-muted shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            placeholder={
              isStandardUser
                ? 'Search tasks, projects, or jump anywhere...'
                : 'Search leads, clients, deals, invoices, or jump anywhere...'
            }
            className="w-full bg-transparent text-sm text-cv-text-primary placeholder:text-cv-text-muted border-0 outline-none shadow-none focus:outline-none focus:ring-0 focus-visible:outline-none focus-visible:ring-0"
          />
          <kbd className="text-[11px] font-mono px-2 py-1 rounded-lg border border-cv-border text-cv-text-muted shrink-0">
            ESC
          </kbd>
        </div>

        <div className="max-h-[60vh] overflow-y-auto py-2">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-sm text-cv-text-muted">
              No matching commands for &ldquo;{query}&rdquo;
            </div>
          ) : (
            filtered.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  item.action();
                  onClose();
                }}
                onMouseEnter={() => setSelectedIndex(idx)}
                className={`w-[calc(100%-1rem)] mx-2 my-0.5 flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-left text-sm transition-colors cursor-pointer ${
                  idx === selectedIndex
                    ? 'bg-cv-primary-light text-cv-primary'
                    : 'text-cv-text-primary hover:bg-cv-surface-hover'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className="text-cv-text-muted shrink-0">{item.icon}</span>
                  <span className="truncate font-medium">{item.label}</span>
                </span>
                <span className="flex items-center gap-2 shrink-0">
                  <span className="text-[11px] text-cv-text-muted">{item.section}</span>
                  {item.shortcut && (
                    <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded border border-cv-border text-cv-text-muted">
                      {item.shortcut}
                    </kbd>
                  )}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
