import { useState } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { useAuthStore } from '../../store/auth';
import { 
  Bell, 
  Menu, 
  Search, 
  HelpCircle, 
  Home, 
  ChevronRight,
  LogOut,
  User,
  Settings
} from 'lucide-react';

interface HeaderProps {
  setMobileOpen: (open: boolean) => void;
}

export function Header({ setMobileOpen }: HeaderProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Generate dynamic breadcrumb labels
  const pathParts = location.pathname.split('/').filter(Boolean);
  const getBreadcrumbs = () => {
    if (pathParts.length === 0) {
      return [
        { label: 'Overview', path: '/' },
        { label: 'Dashboard', path: '/' }
      ];
    }
    const crumbs = [{ label: 'Overview', path: '/' }];
    let currentPath = '';
    pathParts.forEach((part) => {
      currentPath += `/${part}`;
      // Clean display name
      const name = part.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
      crumbs.push({ label: name, path: currentPath });
    });
    return crumbs;
  };

  const breadcrumbs = getBreadcrumbs();
  const initials = user?.name
    ? user.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()
    : 'MO';

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    // Route to projects or users if matched
    const q = searchQuery.toLowerCase();
    if (q.includes('proj')) navigate('/projects');
    else if (q.includes('client') || q.includes('comp')) navigate('/clients');
    else if (q.includes('user')) navigate('/users');
    else if (q.includes('inv') || q.includes('fin')) navigate('/finance');
    else navigate('/projects');
  };

  return (
    <header className="h-16 border-b border-slate-200/80 bg-white/95 backdrop-blur-md flex items-center justify-between px-4 lg:px-8 sticky top-0 z-30 shadow-2xs">
      {/* Left: Mobile Toggle & Breadcrumbs */}
      <div className="flex items-center gap-3 min-w-0">
        <button 
          className="lg:hidden p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors"
          onClick={() => setMobileOpen(true)}
          aria-label="Open sidebar menu"
        >
          <Menu size={20} />
        </button>

        {/* Breadcrumb Navigation */}
        <nav className="flex items-center gap-1.5 text-xs text-slate-500 truncate">
          <Link 
            to="/" 
            className="p-1 hover:text-blue-600 transition-colors flex items-center gap-1 text-slate-500"
          >
            <Home size={15} />
          </Link>
          {breadcrumbs.map((crumb, idx) => (
            <div key={idx} className="flex items-center gap-1.5">
              <ChevronRight size={12} className="text-slate-300" />
              <Link 
                to={crumb.path} 
                className={idx === breadcrumbs.length - 1 
                  ? "font-semibold text-slate-800 hover:text-blue-600 transition-colors" 
                  : "hover:text-slate-800 transition-colors"
                }
              >
                {crumb.label}
              </Link>
            </div>
          ))}
        </nav>
      </div>

      {/* Center: Global Search Bar */}
      <div className="hidden md:flex items-center flex-1 max-w-md mx-6">
        <form onSubmit={handleSearch} className="w-full">
          <div className="relative flex items-center w-full">
            <Search size={15} className="absolute left-3.5 text-slate-400 pointer-events-none" />
            <input 
              type="text" 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search anything... (clients, projects, users, invoices)" 
              className="w-full pl-9 pr-14 py-2 bg-slate-50 hover:bg-slate-100/70 focus:bg-white border border-slate-200 focus:border-blue-500 rounded-xl text-xs text-slate-900 placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
            />
            <div className="absolute right-2.5 flex items-center gap-0.5">
              <kbd className="px-1.5 py-0.5 text-[10px] font-semibold text-slate-400 bg-white border border-slate-200 rounded shadow-2xs">
                Ctrl
              </kbd>
              <kbd className="px-1.5 py-0.5 text-[10px] font-semibold text-slate-400 bg-white border border-slate-200 rounded shadow-2xs">
                K
              </kbd>
            </div>
          </div>
        </form>
      </div>

      {/* Right: Actions & User Avatar */}
      <div className="flex items-center gap-3">
        {/* Help Icon */}
        <button 
          title="Help & Documentation"
          onClick={() => navigate('/settings')}
          className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-full transition-colors"
        >
          <HelpCircle size={18} />
        </button>

        {/* Notifications Bell */}
        <button 
          title="Notifications"
          onClick={() => navigate('/messages')}
          className="relative p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-full transition-colors"
        >
          <Bell size={18} />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-rose-500 rounded-full ring-2 ring-white"></span>
        </button>

        {/* User Avatar & Menu */}
        <div className="relative ml-1">
          <button
            onClick={() => setDropdownOpen(!dropdownOpen)}
            className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs font-semibold hover:ring-2 hover:ring-blue-500/30 transition-all select-none shadow-2xs"
          >
            {initials}
          </button>

          {dropdownOpen && (
            <div className="absolute right-0 mt-2 w-48 bg-white rounded-xl shadow-lg border border-slate-200 py-1.5 z-50 animate-in fade-in slide-in-from-top-1">
              <div className="px-3.5 py-2 border-b border-slate-100">
                <p className="text-xs font-semibold text-slate-900 truncate">{user?.name}</p>
                <p className="text-[11px] text-slate-500 truncate">{user?.email}</p>
              </div>
              <button
                onClick={() => {
                  navigate('/settings');
                  setDropdownOpen(false);
                }}
                className="w-full flex items-center gap-2 px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-50 transition-colors"
              >
                <User size={14} className="text-slate-400" />
                Profile Settings
              </button>
              <button
                onClick={() => {
                  navigate('/settings');
                  setDropdownOpen(false);
                }}
                className="w-full flex items-center gap-2 px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-50 transition-colors"
              >
                <Settings size={14} className="text-slate-400" />
                Preferences
              </button>
              <div className="my-1 border-t border-slate-100" />
              <button
                onClick={() => {
                  logout();
                  setDropdownOpen(false);
                }}
                className="w-full flex items-center gap-2 px-3.5 py-2 text-xs text-rose-600 hover:bg-rose-50 transition-colors"
              >
                <LogOut size={14} className="text-rose-500" />
                Sign Out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
