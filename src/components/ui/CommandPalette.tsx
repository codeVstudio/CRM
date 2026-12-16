import { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  Home,
  Users,
  Briefcase,
  FolderOpen,
  CreditCard,
  BarChart3,
  Settings,
  Target,
  MessageSquare,
  FileText,
  Sun,
  Moon,
  Plus,
  GitBranch,
} from 'lucide-react';
import { useThemeStore } from '../../store/theme';
import { useAuthStore } from '../../store/auth';

interface CommandItem {
  id: string;
  label: string;
  section: 'Navigate' | 'Quick Actions' | 'Appearance';
  keywords?: string;
  shortcut?: string;
  icon: React.ReactNode;
  action: () => void;
  adminOnly?: boolean;
}

export function CommandPalette({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const { theme, toggleTheme } = useThemeStore();
  const { user } = useAuthStore();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);

  const items: CommandItem[] = useMemo(
    () => [
      {
        id: 'nav-pulse',
        label: 'Go to Pulse (Home)',
        section: 'Navigate',
        keywords: 'dashboard home pulse focus',
        shortcut: 'G H',
        icon: <Home size={16} />,
        action: () => navigate('/'),
      },
      {
        id: 'nav-projects',
        label: 'Go to Projects',
        section: 'Navigate',
        keywords: 'projects milestones tasks',
        shortcut: 'G P',
        icon: <Briefcase size={16} />,
        action: () => navigate('/projects'),
      },
      {
        id: 'nav-briefs',
        label: 'Go to Project Briefs',
        section: 'Navigate',
        keywords: 'briefs intake',
        icon: <FolderOpen size={16} />,
        action: () => navigate('/project-briefs'),
      },
      {
        id: 'nav-clients',
        label: 'Go to Clients',
        section: 'Navigate',
        keywords: 'clients companies contacts',
        shortcut: 'G C',
        icon: <Users size={16} />,
        action: () => navigate('/clients'),
        adminOnly: true,
      },
      {
        id: 'nav-leads',
        label: 'Go to Leads & Pipeline',
        section: 'Navigate',
        keywords: 'leads acquisition pipeline deals',
        shortcut: 'G L',
        icon: <Target size={16} />,
        action: () => navigate('/acquisition/leads'),
        adminOnly: true,
      },
      {
        id: 'nav-thread',
        label: 'Open Client Thread (Demo)',
        section: 'Navigate',
        keywords: 'client thread timeline lifecycle',
        icon: <GitBranch size={16} />,
        action: () => navigate('/clients/1/thread'),
      },
      {
        id: 'nav-finance',
        label: 'Go to Finance & Invoices',
        section: 'Navigate',
        keywords: 'finance invoices payments proposals',
        shortcut: 'G F',
        icon: <CreditCard size={16} />,
        action: () => navigate('/finance'),
      },
      {
        id: 'nav-messages',
        label: 'Go to Messages',
        section: 'Navigate',
        icon: <MessageSquare size={16} />,
        action: () => navigate('/messages'),
      },
      {
        id: 'nav-files',
        label: 'Go to Files',
        section: 'Navigate',
        icon: <FileText size={16} />,
        action: () => navigate('/files'),
      },
      {
        id: 'nav-analytics',
        label: 'Go to Analytics',
        section: 'Navigate',
        icon: <BarChart3 size={16} />,
        action: () => navigate('/analytics'),
      },
      {
        id: 'nav-settings',
        label: 'Go to Settings',
        section: 'Navigate',
        icon: <Settings size={16} />,
        action: () => navigate('/settings'),
      },
      {
        id: 'act-new-brief',
        label: 'Create Project Brief',
        section: 'Quick Actions',
        keywords: 'new brief',
        icon: <Plus size={16} />,
        action: () => navigate('/project-briefs'),
      },
      {
        id: 'act-new-lead',
        label: 'Create Lead',
        section: 'Quick Actions',
        keywords: 'new lead',
        icon: <Plus size={16} />,
        action: () => navigate('/acquisition/leads'),
        adminOnly: true,
      },
      {
        id: 'act-new-invoice',
        label: 'Create Invoice / Proposal',
        section: 'Quick Actions',
        keywords: 'new invoice proposal',
        icon: <Plus size={16} />,
        action: () => navigate('/finance'),
      },
      {
        id: 'app-theme',
        label: `Switch to ${theme === 'light' ? 'Dark' : 'Light'} Mode`,
        section: 'Appearance',
        keywords: 'theme dark light mode',
        icon: theme === 'light' ? <Moon size={16} /> : <Sun size={16} />,
        action: () => toggleTheme(),
      },
    ],
    [navigate, theme, toggleTheme]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (item.adminOnly && !user?.is_admin) return false;
      if (!q) return true;
      return (
        item.label.toLowerCase().includes(q) ||
        item.section.toLowerCase().includes(q) ||
        (item.keywords && item.keywords.includes(q))
      );
    });
  }, [items, query, user?.is_admin]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query, open]);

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
        setSelectedIndex((i) =>
          filtered.length ? (i - 1 + filtered.length) % filtered.length : 0
        );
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
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-xl rounded-2xl border border-cv-border bg-cv-surface shadow-2xl overflow-hidden">
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-cv-border">
          <Search size={18} className="text-cv-text-muted shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search pages, actions, or type a command..."
            className="w-full bg-transparent text-sm text-cv-text-primary placeholder:text-cv-text-muted focus:outline-none"
          />
          <kbd className="text-[11px] font-mono px-1.5 py-0.5 rounded border border-cv-border text-cv-text-muted">
            ESC
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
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
                className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-left text-sm transition-colors ${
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
