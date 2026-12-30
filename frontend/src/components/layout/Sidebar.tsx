import { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { PanelLeftClose, PanelLeftOpen, LogOut, X, Clock, ChevronUp, Search, KeyRound, Plug, ScrollText, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/store/auth';
import { useUiStore } from '@/store/ui';
import { MODULE_REGISTRY, type NavGroupKey } from '@/app/moduleRegistry';
import {
  canAccessModule,
  getRoleDisplayLabel,
  hasPermission,
  isAdminOrSuperAdmin,
  isInternUser,
  resolveRole,
} from '@/lib/permissions';
import { Logo } from '@/components/brand';
import { Avatar } from '@/components/ui/Avatar';

interface NavSection {
  title: string;
  badge?: string;
  items: Array<{ id: string; label: string; path: string; icon: LucideIcon }>;
}

const GROUP_ORDER: NavGroupKey[] = [
  'WORKSPACE',
  'HR WORKSPACE',
  'CRM & PIPELINE',
  'DELIVERY & FINANCE',
  'AUTOMATION',
  'ADMIN',
];

function getUserSections(isIntern: boolean): NavSection[] {
  const byId = (id: string) => MODULE_REGISTRY.find((m) => m.id === id)!;
  return [
    {
      title: 'OVERVIEW',
      items: [
        { id: 'home', label: 'Dashboard', path: '/', icon: byId('home').icon },
        { id: 'notifications', label: 'Notifications', path: '/notifications', icon: byId('notifications').icon },
        { id: 'calendar', label: 'Calendar', path: '/calendar', icon: byId('calendar').icon },
      ],
    },
    {
      title: 'MY WORK',
      items: [
        { id: 'daily-logs', label: 'Daily Standup', path: '/daily-standup', icon: byId('daily-logs').icon },
        { id: 'tasks', label: 'My Tasks', path: '/tasks', icon: byId('tasks').icon },
        { id: 'projects', label: 'My Projects', path: '/projects', icon: byId('projects').icon },
        { id: 'my-team', label: 'My Team', path: '/my-team', icon: byId('my-team').icon },
        { id: 'activities', label: 'Activity Log', path: '/activities', icon: byId('activities').icon },
        { id: 'messages', label: 'Messages', path: '/messages', icon: byId('messages').icon },
        { id: 'files', label: 'Files & Documents', path: '/files', icon: byId('files').icon },
      ],
    },
    {
      title: isIntern ? 'MY INTERNSHIP' : 'MY HR & GROWTH',
      items: [
        { id: 'my-attendance', label: 'Attendance', path: '/my-attendance', icon: byId('my-attendance').icon },
        { id: 'my-leave', label: 'Leave Requests', path: '/my-leave', icon: byId('my-leave').icon },
        ...(isIntern
          ? [{ id: 'my-progress', label: 'Internship Progress', path: '/my-progress', icon: byId('my-progress').icon }]
          : []),
        { id: 'my-performance', label: 'Performance & Feedback', path: '/my-performance', icon: byId('my-performance').icon },
        { id: 'resources', label: 'Learning & Resources', path: '/resources', icon: byId('resources').icon },
      ],
    },
    {
      title: 'ACCOUNT',
      items: [
        { id: 'profile', label: 'My Profile', path: '/profile', icon: byId('profile').icon },
        { id: 'settings', label: 'Settings', path: '/settings', icon: byId('settings').icon },
      ],
    },
  ];
}

function getHrSections(): NavSection[] {
  const byId = (id: string) => MODULE_REGISTRY.find((m) => m.id === id)!;
  return [
    {
      title: 'WORKSPACE',
      items: [
        { id: 'home', label: 'Pulse', path: '/', icon: byId('home').icon },
        { id: 'calendar', label: 'Calendar', path: '/calendar', icon: byId('calendar').icon },
        { id: 'notifications', label: 'Notifications', path: '/notifications', icon: byId('notifications').icon },
      ],
    },
    {
      title: 'HR WORKSPACE',
      items: [
        { id: 'hr-dashboard', label: 'HR Dashboard', path: '/hr', icon: byId('hr-dashboard').icon },
        { id: 'hr-people', label: 'People Management', path: '/hr/people', icon: byId('hr-people').icon },
        { id: 'hr-recruitment', label: 'Recruitment & Hiring', path: '/hr/recruitment', icon: byId('hr-recruitment').icon },
        { id: 'hr-onboarding', label: 'Onboarding', path: '/hr/onboarding', icon: byId('hr-onboarding').icon },
        { id: 'hr-attendance', label: 'Attendance & Time', path: '/hr/attendance', icon: byId('hr-attendance').icon },
        { id: 'hr-leave', label: 'Leave & Holidays', path: '/hr/leave', icon: byId('hr-leave').icon },
        { id: 'hr-performance', label: 'Performance & Feedback', path: '/hr/performance', icon: byId('hr-performance').icon },
        { id: 'hr-internships', label: 'Internship Management', path: '/hr/internships', icon: byId('hr-internships').icon },
        { id: 'hr-learning', label: 'Learning & Development', path: '/hr/learning', icon: byId('hr-learning').icon },
        { id: 'hr-documents', label: 'Employee Documents', path: '/hr/documents', icon: byId('hr-documents').icon },
        { id: 'hr-offboarding', label: 'Exit & Offboarding', path: '/hr/offboarding', icon: byId('hr-offboarding').icon },
        { id: 'hr-reports', label: 'HR Reports & Analytics', path: '/hr/reports', icon: byId('hr-reports').icon },
      ],
    },
    {
      title: 'OPERATIONS',
      items: [
        { id: 'activities', label: 'Activity Log', path: '/activities', icon: byId('activities').icon },
        { id: 'projects', label: 'Projects', path: '/projects', icon: byId('projects').icon },
        { id: 'tasks', label: 'Tasks', path: '/tasks', icon: byId('tasks').icon },
        { id: 'messages', label: 'Messages', path: '/messages', icon: byId('messages').icon },
        { id: 'files', label: 'Files & Documents', path: '/files', icon: byId('files').icon },
      ],
    },
    {
      title: 'ACCOUNT',
      items: [
        { id: 'profile', label: 'My Profile', path: '/profile', icon: byId('profile').icon },
        { id: 'settings', label: 'Settings', path: '/settings', icon: byId('settings').icon },
      ],
    },
  ];
}

function getSuperAdminSections(): NavSection[] {
  const byId = (id: string) => MODULE_REGISTRY.find((m) => m.id === id)!;
  return [
    {
      title: 'WORKSPACE',
      items: [
        { id: 'home', label: 'Pulse', path: '/', icon: byId('home').icon },
        { id: 'our-team', label: 'Our Team', path: '/our-team', icon: byId('our-team').icon },
        { id: 'activity-logs', label: 'Activity Logs', path: '/activity-logs', icon: byId('activity-logs').icon },
        { id: 'client-portal', label: 'Client Portal', path: '/client-portal', icon: byId('client-portal').icon },
        { id: 'calendar', label: 'Calendar', path: '/calendar', icon: byId('calendar').icon },
        { id: 'notifications', label: 'Notifications', path: '/notifications', icon: byId('notifications').icon },
      ],
    },
    {
      title: 'PEOPLE & HR',
      badge: 'Full access',
      items: [
        { id: 'hr-dashboard', label: 'HR Dashboard', path: '/hr', icon: byId('hr-dashboard').icon },
        { id: 'hr-people', label: 'People Management', path: '/hr/people', icon: byId('hr-people').icon },
        { id: 'hr-recruitment', label: 'Recruitment & Hiring', path: '/hr/recruitment', icon: byId('hr-recruitment').icon },
        { id: 'hr-onboarding', label: 'Onboarding', path: '/hr/onboarding', icon: byId('hr-onboarding').icon },
        { id: 'hr-attendance', label: 'Attendance & Time', path: '/hr/attendance', icon: byId('hr-attendance').icon },
        { id: 'hr-leave', label: 'Leave & Holidays', path: '/hr/leave', icon: byId('hr-leave').icon },
        { id: 'hr-performance', label: 'Performance & Feedback', path: '/hr/performance', icon: byId('hr-performance').icon },
        { id: 'hr-internships', label: 'Internship Management', path: '/hr/internships', icon: byId('hr-internships').icon },
        { id: 'hr-learning', label: 'Learning & Development', path: '/hr/learning', icon: byId('hr-learning').icon },
        { id: 'hr-documents', label: 'Employee Documents', path: '/hr/documents', icon: byId('hr-documents').icon },
        { id: 'hr-offboarding', label: 'Exit & Offboarding', path: '/hr/offboarding', icon: byId('hr-offboarding').icon },
        { id: 'hr-reports', label: 'HR Reports & Analytics', path: '/hr/reports', icon: byId('hr-reports').icon },
      ],
    },
    {
      title: 'CRM & SALES',
      items: [
        { id: 'leads', label: 'Leads', path: '/leads', icon: byId('leads').icon },
        { id: 'companies', label: 'Clients & Companies', path: '/clients', icon: byId('companies').icon },
        { id: 'contacts', label: 'Contacts', path: '/contacts', icon: byId('contacts').icon },
        { id: 'deals', label: 'Sales Pipeline', path: '/pipeline', icon: byId('deals').icon },
        { id: 'client-thread', label: 'Client Threads', path: '/threads', icon: byId('client-thread').icon },
      ],
    },
    {
      title: 'PROJECTS & DELIVERY',
      items: [
        { id: 'briefs', label: 'Project Briefs', path: '/briefs', icon: byId('briefs').icon },
        { id: 'proposals', label: 'Proposals', path: '/proposals', icon: byId('proposals').icon },
        { id: 'projects', label: 'Projects', path: '/projects', icon: byId('projects').icon },
        { id: 'tasks', label: 'Tasks', path: '/tasks', icon: byId('tasks').icon },
        { id: 'activities', label: 'Activities', path: '/activities', icon: byId('activities').icon },
        { id: 'team', label: 'Team & Capacity', path: '/capacity', icon: byId('team').icon },
      ],
    },
    {
      title: 'CONTRACTS & FINANCE',
      items: [
        { id: 'contracts', label: 'Contracts', path: '/contracts', icon: byId('contracts').icon },
        { id: 'finance', label: 'Finance', path: '/finance', icon: byId('finance').icon },
        { id: 'retention', label: 'Retention & NPS', path: '/retention', icon: byId('retention').icon },
      ],
    },
    {
      title: 'COMMUNICATION & FILES',
      items: [
        { id: 'messages', label: 'Messages', path: '/messages', icon: byId('messages').icon },
        { id: 'files', label: 'Files & Documents', path: '/files', icon: byId('files').icon },
      ],
    },
    {
      title: 'AUTOMATION & INTELLIGENCE',
      items: [
        { id: 'automations', label: 'Automations', path: '/automations', icon: byId('automations').icon },
        { id: 'emails', label: 'Email Sequences', path: '/sequences', icon: byId('emails').icon },
        { id: 'analytics', label: 'Analytics', path: '/analytics', icon: byId('analytics').icon },
        { id: 'ai-assist', label: 'AI Studio', path: '/ai-studio', icon: byId('ai-assist').icon },
      ],
    },
    {
      title: 'ADMINISTRATION',
      items: [
        { id: 'admin-users', label: 'User Accounts', path: '/admin/users', icon: byId('hr-people').icon },
        { id: 'admin-security', label: 'Admin & Security', path: '/admin/security', icon: byId('admin').icon },
        { id: 'admin-rbac', label: 'Roles & Permissions', path: '/admin/rbac', icon: KeyRound },
        { id: 'admin-audit-logs', label: 'Audit Logs', path: '/admin/audit-logs', icon: ScrollText },
        { id: 'admin-integrations', label: 'Integrations', path: '/admin/integrations', icon: Plug },
        { id: 'admin-settings', label: 'System Settings', path: '/admin/settings', icon: byId('settings').icon },
      ],
    },
    {
      title: 'ACCOUNT',
      items: [
        { id: 'profile', label: 'My Profile', path: '/profile', icon: byId('profile').icon },
        { id: 'settings', label: 'Personal Settings', path: '/settings', icon: byId('settings').icon },
      ],
    },
  ];
}

export function Sidebar({
  mobileOpen,
  setMobileOpen,
}: {
  mobileOpen: boolean;
  setMobileOpen: (open: boolean) => void;
}) {
  const { user, logout } = useAuthStore();
  const { sidebarCollapsed, toggleSidebar, recentItems, setCommandPaletteOpen } = useUiStore();
  const navigate = useNavigate();
  const location = useLocation();
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [hoveredNav, setHoveredNav] = useState<{ label: string; top: number; left: number } | null>(null);
  const [sidebarWidth, setSidebarWidth] = useState(256);
  const [resizing, setResizing] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!resizing) return;
    const onMove = (e: MouseEvent) => {
      const next = Math.min(400, Math.max(200, e.clientX));
      setSidebarWidth(next);
    };
    const onUp = () => setResizing(false);
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    return () => {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
  }, [resizing]);

  useEffect(() => {
    if (!userMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setUserMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [userMenuOpen]);

  if (!user) return null;
  const role = resolveRole(user);
  const isStandardUser = role === 'user';
  const isHrRole = role === 'hr';
  const isSuperAdminRole = role === 'super_admin';
  const isIntern = isInternUser(user);
  const roleLabel = getRoleDisplayLabel(user);
  const canOpenSettings = isStandardUser || isHrRole || isAdminOrSuperAdmin(user) || hasPermission(user, 'settings.view');

  const navSections: NavSection[] = isStandardUser
    ? getUserSections(isIntern)
    : isHrRole
      ? getHrSections()
      : isSuperAdminRole
        ? getSuperAdminSections()
        : GROUP_ORDER.map((group) => ({
        title: group,
        items: MODULE_REGISTRY.filter(
          (m) => m.showInNav && m.group === group && canAccessModule(user, m.id)
        ).map((m) => ({
          id: m.id,
          label: m.label,
          path: m.path,
          icon: m.icon,
        })),
      })).filter((s) => s.items.length > 0);

  const go = (path: string) => {
    navigate(path);
    setMobileOpen(false);
  };

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        style={!sidebarCollapsed ? { width: sidebarWidth } : undefined}
        className={cn(
          'group/sidebar fixed lg:static inset-y-0 left-0 z-50 flex flex-col cv-glass-strong border-r border-cv-border',
          !resizing && 'transition-all duration-200',
          sidebarCollapsed && 'lg:w-[72px]',
          mobileOpen ? 'translate-x-0 w-64' : '-translate-x-full lg:translate-x-0'
        )}
      >
        {!sidebarCollapsed && (
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize sidebar"
            onMouseDown={(e) => {
              e.preventDefault();
              setResizing(true);
            }}
            className={cn(
              'hidden lg:block absolute top-0 right-0 w-1 h-full cursor-col-resize z-50 transition-colors hover:bg-cv-primary/50',
              resizing && 'bg-cv-primary'
            )}
          />
        )}
        {/* Top Logo + Search + Collapse */}
        <div
          className={cn(
            'h-16 flex items-center border-b border-cv-border shrink-0',
            sidebarCollapsed ? 'px-2 justify-center' : 'px-4 justify-between'
          )}
        >
          {sidebarCollapsed ? (
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label="Expand sidebar"
              className="group/expand relative flex items-center justify-center w-10 h-10 rounded-xl hover:bg-cv-surface-hover transition-colors cursor-pointer"
            >
              <span className="group-hover/sidebar:opacity-0 transition-opacity">
                <Logo variant="mark" size="sm" />
              </span>
              <PanelLeftOpen
                size={18}
                className="absolute opacity-0 group-hover/sidebar:opacity-100 text-cv-text-primary transition-opacity"
              />
              <span className="pointer-events-none absolute left-full ml-2.5 px-2.5 py-1 rounded-lg cv-glass-strong border border-cv-border text-xs font-medium text-cv-text-primary whitespace-nowrap opacity-0 group-hover/expand:opacity-100 transition-opacity shadow-lg z-50">
                Expand sidebar
              </span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => go('/')}
                className="shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-cv-primary rounded-lg"
              >
                <Logo variant="full" size="sm" />
              </button>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setCommandPaletteOpen(true)}
                  aria-label="Search"
                  className="relative group/btn hidden lg:inline-flex shrink-0 p-1.5 rounded-lg text-cv-text-muted hover:text-cv-text-primary hover:bg-cv-surface-hover transition-colors cursor-pointer"
                >
                  <Search size={16} />
                  <span className="pointer-events-none absolute top-full right-0 mt-2 px-2.5 py-1 rounded-lg cv-glass-strong border border-cv-border text-xs font-medium text-cv-text-primary whitespace-nowrap opacity-0 group-hover/btn:opacity-100 transition-opacity shadow-lg z-50">
                    Search (Ctrl+K)
                  </span>
                </button>
                <button
                  type="button"
                  onClick={toggleSidebar}
                  aria-label="Collapse sidebar"
                  className="relative group/btn hidden lg:inline-flex shrink-0 p-1.5 rounded-lg text-cv-text-muted hover:text-cv-text-primary hover:bg-cv-surface-hover transition-colors cursor-pointer"
                >
                  <PanelLeftClose size={16} />
                  <span className="pointer-events-none absolute top-full right-0 mt-2 px-2.5 py-1 rounded-lg cv-glass-strong border border-cv-border text-xs font-medium text-cv-text-primary whitespace-nowrap opacity-0 group-hover/btn:opacity-100 transition-opacity shadow-lg z-50">
                    Collapse sidebar
                  </span>
                </button>
              </div>
            </>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
            className="lg:hidden p-1.5 rounded-lg text-cv-text-muted hover:text-cv-text-primary"
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Nav */}
        <nav className="flex-1 overflow-y-auto px-2.5 py-4 space-y-5" aria-label="Primary navigation">
          {/* Recent Section (Claude-style) */}
          {!sidebarCollapsed && recentItems.length > 0 && (
            <div className="space-y-1">
              <div className="px-2.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-cv-text-muted">
                <Clock size={11} />
                <span>Recent</span>
              </div>
              {recentItems.slice(0, 4).map((rec) => (
                <button
                  key={rec.path}
                  type="button"
                  onClick={() => go(rec.path)}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-xs text-cv-text-secondary hover:bg-cv-surface-hover hover:text-cv-text-primary transition-colors cursor-pointer"
                >
                  <span className="truncate">{rec.label}</span>
                  <span className="text-[10px] font-mono uppercase text-cv-text-muted">{rec.kind}</span>
                </button>
              ))}
            </div>
          )}

          {navSections.map((section) => (
            <div key={section.title} className="space-y-1">
              {!sidebarCollapsed && (
                <div className="px-2.5 flex items-center justify-between gap-2">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-cv-text-muted">
                    {section.title}
                  </span>
                  {section.badge && (
                    <span className="px-1.5 py-0.5 rounded-md text-[9px] font-semibold bg-sky-500/15 text-sky-400 border border-sky-400/25 whitespace-nowrap">
                      {section.badge}
                    </span>
                  )}
                </div>
              )}
              {section.items.map((item) => {
                const Icon = item.icon;
                const active =
                  item.path === '/' || item.path === '/hr' || item.path === '/clients'
                    ? location.pathname === item.path
                    : location.pathname === item.path || location.pathname.startsWith(`${item.path}/`);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => go(item.path)}
                    onMouseEnter={(e) => {
                      if (!sidebarCollapsed) return;
                      const rect = e.currentTarget.getBoundingClientRect();
                      setHoveredNav({
                        label: item.label,
                        top: rect.top + rect.height / 2,
                        left: rect.right + 10,
                      });
                    }}
                    onMouseLeave={() => setHoveredNav(null)}
                    className={cn(
                      'w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-sm font-medium transition-all duration-150 cursor-pointer',
                      sidebarCollapsed && 'justify-center px-0',
                      active
                        ? 'bg-cv-primary-light text-cv-primary border border-cv-primary-border dark:bg-[#1d3b66]/70 dark:text-[#93c5fd] dark:border-[#60a5fa]/45 font-semibold'
                        : 'text-cv-text-secondary hover:bg-cv-surface-hover hover:text-cv-text-primary border border-transparent'
                    )}
                  >
                    <Icon size={17} className="shrink-0" />
                    {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        {sidebarCollapsed && hoveredNav && (
          <div
            style={{ top: hoveredNav.top, left: hoveredNav.left }}
            className="pointer-events-none fixed -translate-y-1/2 px-2.5 py-1 rounded-lg cv-glass-strong border border-cv-border text-xs font-medium text-cv-text-primary whitespace-nowrap shadow-lg z-50"
          >
            {hoveredNav.label}
          </div>
        )}

        {/* Bottom User Menu */}
        <div ref={userMenuRef} className="p-2.5 border-t border-cv-border relative shrink-0">
          {userMenuOpen && (
            <div
              className={cn(
                'absolute bottom-full mb-2 rounded-2xl cv-glass-strong p-2 shadow-lg space-y-1 z-50',
                sidebarCollapsed ? 'left-2.5 w-56' : 'left-2.5 right-2.5'
              )}
            >
              <div className="px-2.5 py-1.5 border-b border-cv-border">
                <p className="text-xs font-semibold text-cv-text-primary truncate">{user.name}</p>
                <p className="text-[11px] text-cv-text-muted truncate">{user.email}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setUserMenuOpen(false);
                  go('/profile');
                }}
                className="w-full text-left px-2.5 py-1.5 text-xs rounded-lg text-cv-text-primary hover:bg-cv-surface-hover cursor-pointer"
              >
                My Profile
              </button>
              {canOpenSettings && (
                <button
                  type="button"
                  onClick={() => {
                    setUserMenuOpen(false);
                    go('/settings');
                  }}
                  className="w-full text-left px-2.5 py-1.5 text-xs rounded-lg text-cv-text-primary hover:bg-cv-surface-hover cursor-pointer"
                >
                  Workspace Settings
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  logout();
                  navigate('/login');
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs rounded-lg text-cv-danger hover:bg-cv-danger-light cursor-pointer"
              >
                <LogOut size={13} />
                Sign out
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setUserMenuOpen((o) => !o)}
            className={cn(
              'w-full flex items-center gap-2.5 p-2 rounded-xl hover:bg-cv-surface-hover transition-colors cursor-pointer',
              sidebarCollapsed && 'justify-center'
            )}
          >
            <Avatar name={user.name} size="sm" />
            {!sidebarCollapsed && (
              <>
                <div className="flex-1 text-left min-w-0">
                  <p className="text-xs font-semibold text-cv-text-primary truncate">{user.name}</p>
                  <span className="inline-flex items-center mt-1 px-2 py-0.5 rounded-md font-sans text-[11px] font-semibold tracking-wide bg-blue-50 text-blue-700 border border-blue-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-400/30 max-w-full truncate">
                    {roleLabel}
                  </span>
                  {isSuperAdminRole && (
                    <p className="text-[10px] text-cv-text-muted mt-1 truncate">
                      Super Admin · Full CRM access
                    </p>
                  )}
                </div>
                <ChevronUp size={14} className="text-cv-text-muted shrink-0" />
              </>
            )}
          </button>
        </div>
      </aside>
    </>
  );
}
