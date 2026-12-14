import { useAuthStore } from '../../store/auth';
import { useNavigate, useLocation } from 'react-router-dom';
import { cn } from '../../lib/utils';
import { 
  Home, 
  Users, 
  Target, 
  Briefcase, 
  FolderOpen, 
  MessageSquare, 
  CreditCard, 
  Settings, 
  BarChart3, 
  FileText,
  ShieldCheck,
  LogOut,
  X,
  ChevronDown
} from 'lucide-react';
import { useState } from 'react';

interface SidebarProps {
  mobileOpen: boolean;
  setMobileOpen: (open: boolean) => void;
}

interface NavItem {
  name: string;
  path: string;
  icon: any;
  badge?: string;
  adminOnly?: boolean;
  clientOnly?: boolean;
  moduleName?: string;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

export function Sidebar({ mobileOpen, setMobileOpen }: SidebarProps) {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  if (!user) return null;

  const navGroups: NavGroup[] = [
    {
      title: 'MAIN',
      items: [
        { name: 'Overview', path: '/', icon: Home },
        { name: 'Company Profile', path: '/company-profile', icon: Briefcase, clientOnly: true },
      ]
    },
    {
      title: 'BUSINESS',
      items: [
        { name: 'User Management', path: '/users', icon: Users, adminOnly: true },
        { name: 'Project Briefs', path: '/project-briefs', icon: FolderOpen },
        { name: 'Acquisition', path: '/acquisition', icon: Target, adminOnly: true },
        { name: 'Clients', path: '/clients', icon: Users, adminOnly: true },
        { name: 'Projects', path: '/projects', icon: Briefcase },
      ]
    },
    {
      title: 'OPERATIONS',
      items: [
        { name: 'Messages', path: '/messages', icon: MessageSquare },
        { name: 'Files', path: '/files', icon: FileText },
        { name: 'Finance', path: '/finance', icon: CreditCard },
        { name: 'Team', path: '/team', icon: Users },
      ]
    },
    {
      title: 'SYSTEM',
      items: [
        { name: 'Analytics', path: '/analytics', icon: BarChart3 },
        { name: 'Settings', path: '/settings', icon: Settings },
        { name: 'Audit Logs', path: '/audit-logs', icon: ShieldCheck, adminOnly: true },
      ]
    }
  ];

  // Helper to check user permission for nav item
  const canViewItem = (item: any) => {
    if (item.adminOnly && !user.is_admin) return false;
    if (item.clientOnly && (user.is_admin || !user.company_id)) return false;
    if (item.moduleName && !user.is_admin) {
      if (!user.modules || !user.modules.includes(item.moduleName)) return false;
    }
    return true;
  };

  const initials = user.name
    ? user.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()
    : 'CV';

  return (
    <>
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div 
          className="fixed inset-0 bg-slate-900/40 z-40 lg:hidden backdrop-blur-xs transition-opacity"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar Container */}
      <aside className={cn(
        "fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-slate-200/90 flex flex-col justify-between transition-transform duration-200 ease-in-out lg:translate-x-0 lg:static",
        mobileOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        {/* Brand Header */}
        <div>
          <div className="h-16 px-6 flex items-center justify-between border-b border-slate-100">
            <div 
              className="flex items-center gap-3 cursor-pointer group select-none"
              onClick={() => { navigate('/'); setMobileOpen(false); }}
            >
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-rose-500 to-rose-600 flex items-center justify-center text-white font-bold text-sm shadow-xs group-hover:scale-105 transition-transform">
                CV
              </div>
              <div className="flex flex-col">
                <span className="text-base font-bold text-slate-900 tracking-tight leading-none group-hover:text-blue-600 transition-colors">
                  CodeVStudio
                </span>
                <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mt-1 leading-none">
                  ERP
                </span>
              </div>
            </div>

            <button 
              className="lg:hidden p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
              onClick={() => setMobileOpen(false)}
            >
              <X size={18} />
            </button>
          </div>

          {/* Navigation Links */}
          <div className="px-3 py-4 space-y-6 overflow-y-auto max-h-[calc(100vh-140px)]">
            {navGroups.map((group, groupIdx) => {
              const visibleItems = group.items.filter(canViewItem);
              if (visibleItems.length === 0) return null;

              return (
                <div key={groupIdx} className="space-y-1">
                  <div className="px-3 text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-2">
                    {group.title}
                  </div>
                  {visibleItems.map((item, itemIdx) => {
                    const Icon = item.icon;
                    const isActive = location.pathname === item.path || 
                      (item.path !== '/' && location.pathname.startsWith(item.path));

                    return (
                      <button
                        key={itemIdx}
                        onClick={() => {
                          navigate(item.path);
                          setMobileOpen(false);
                        }}
                        className={cn(
                          "w-full flex items-center justify-between px-3 py-2 rounded-xl text-sm font-medium transition-all group",
                          isActive 
                            ? "bg-blue-50 text-blue-600 font-semibold shadow-2xs" 
                            : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                        )}
                      >
                        <div className="flex items-center gap-3">
                          <Icon 
                            size={18} 
                            className={cn(
                              "transition-colors",
                              isActive 
                                ? "text-blue-600" 
                                : "text-slate-400 group-hover:text-slate-600"
                            )} 
                          />
                          <span>{item.name}</span>
                        </div>
                        {item.badge && (
                          <span className="w-5 h-5 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center leading-none">
                            {item.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>

        {/* Bottom User Profile Section */}
        <div className="p-3 border-t border-slate-100 bg-white relative">
          {profileMenuOpen && (
            <div className="absolute bottom-full left-3 right-3 mb-2 bg-white rounded-xl shadow-lg border border-slate-200 p-1.5 z-50 animate-in fade-in slide-in-from-bottom-2">
              <div className="px-3 py-2 border-b border-slate-100 mb-1">
                <p className="text-xs font-semibold text-slate-900">{user.name}</p>
                <p className="text-[11px] text-slate-500 truncate">{user.email}</p>
                <span className="inline-block mt-1 text-[10px] font-medium text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full">
                  {user.is_admin ? 'Super Administrator' : 'Client User'}
                </span>
              </div>
              <button
                onClick={() => {
                  navigate('/settings');
                  setProfileMenuOpen(false);
                }}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 rounded-lg transition-colors"
              >
                <Settings size={14} className="text-slate-400" />
                Account Settings
              </button>
              <button
                onClick={() => {
                  logout();
                  setProfileMenuOpen(false);
                }}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 rounded-lg transition-colors mt-0.5"
              >
                <LogOut size={14} className="text-rose-500" />
                Sign Out
              </button>
            </div>
          )}

          <div 
            onClick={() => setProfileMenuOpen(!profileMenuOpen)}
            className="flex items-center justify-between p-2 rounded-xl hover:bg-slate-50 cursor-pointer transition-colors group select-none border border-transparent hover:border-slate-200/60"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs font-bold shrink-0 shadow-2xs">
                {initials}
              </div>
              <div className="flex flex-col min-w-0 text-left">
                <span className="text-xs font-semibold text-slate-900 truncate leading-tight">
                  {user.name}
                </span>
                <span className="text-[11px] text-slate-400 truncate leading-tight mt-0.5">
                  {user.email}
                </span>
              </div>
            </div>
            <ChevronDown size={14} className={cn("text-slate-400 group-hover:text-slate-600 shrink-0 transition-transform", profileMenuOpen && "rotate-180")} />
          </div>
        </div>
      </aside>
    </>
  );
}
