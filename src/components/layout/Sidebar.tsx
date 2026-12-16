import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { PanelLeftClose, PanelLeftOpen, LogOut, X, Clock, ChevronUp } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/store/auth';
import { useUiStore } from '@/store/ui';
import { MODULE_REGISTRY, type NavGroupKey } from '@/app/moduleRegistry';
import { canAccessModule, resolveRole } from '@/lib/permissions';
import { Logo } from '@/components/brand';
import { Avatar } from '@/components/ui/Avatar';

const GROUP_ORDER: NavGroupKey[] = [
  'WORKSPACE',
  'CRM & PIPELINE',
  'DELIVERY & FINANCE',
  'AUTOMATION',
  'ADMIN',
];

export function Sidebar({
  mobileOpen,
  setMobileOpen,
}: {
  mobileOpen: boolean;
  setMobileOpen: (open: boolean) => void;
}) {
  const { user, logout } = useAuthStore();
  const { sidebarCollapsed, toggleSidebar, recentItems } = useUiStore();
  const navigate = useNavigate();
  const location = useLocation();
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  if (!user) return null;
  const role = resolveRole(user);

  const visibleModules = MODULE_REGISTRY.filter(
    (m) => m.showInNav && canAccessModule(user, m.id)
  );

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
        className={cn(
          'fixed lg:static inset-y-0 left-0 z-50 flex flex-col cv-glass-strong border-r border-cv-border transition-all duration-200',
          sidebarCollapsed ? 'lg:w-[72px]' : 'lg:w-64',
          mobileOpen ? 'translate-x-0 w-64' : '-translate-x-full lg:translate-x-0'
        )}
      >
        {/* Top Logo + Collapse */}
        <div className="h-16 px-4 flex items-center justify-between border-b border-cv-border shrink-0">
          <button
            type="button"
            onClick={() => go('/')}
            className="cursor-pointer focus-visible:outline-2 focus-visible:outline-cv-primary rounded-lg"
          >
            <Logo variant={sidebarCollapsed ? 'mark' : 'full'} size="sm" />
          </button>

          <button
            type="button"
            onClick={toggleSidebar}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden lg:inline-flex p-1.5 rounded-lg text-cv-text-muted hover:text-cv-text-primary hover:bg-cv-surface-hover transition-colors cursor-pointer"
          >
            {sidebarCollapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
          </button>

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

          {GROUP_ORDER.map((group) => {
            const items = visibleModules.filter((m) => m.group === group);
            if (items.length === 0) return null;
            return (
              <div key={group} className="space-y-1">
                {!sidebarCollapsed && (
                  <div className="px-2.5 text-[10px] font-semibold uppercase tracking-wider text-cv-text-muted">
                    {group}
                  </div>
                )}
                {items.map((item) => {
                  const Icon = item.icon;
                  const active =
                    item.path === '/'
                      ? location.pathname === '/'
                      : location.pathname === item.path || location.pathname.startsWith(`${item.path}/`);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      title={sidebarCollapsed ? item.label : undefined}
                      onClick={() => go(item.path)}
                      className={cn(
                        'w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-sm font-medium transition-all duration-150 cursor-pointer',
                        sidebarCollapsed && 'justify-center px-0',
                        active
                          ? 'bg-cv-primary-light text-cv-primary border border-cv-primary-border'
                          : 'text-cv-text-secondary hover:bg-cv-surface-hover hover:text-cv-text-primary border border-transparent'
                      )}
                    >
                      <Icon size={17} className="shrink-0" />
                      {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </nav>

        {/* Bottom User Menu */}
        <div className="p-2.5 border-t border-cv-border relative shrink-0">
          {userMenuOpen && (
            <div className="absolute bottom-full left-2.5 right-2.5 mb-2 rounded-2xl cv-glass-strong p-2 shadow-lg space-y-1">
              <div className="px-2.5 py-1.5 border-b border-cv-border">
                <p className="text-xs font-semibold text-cv-text-primary truncate">{user.name}</p>
                <p className="text-[11px] text-cv-text-muted truncate">{user.email}</p>
              </div>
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
                  <p className="text-[10px] uppercase tracking-wider font-mono text-cv-primary">
                    {role}
                  </p>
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
