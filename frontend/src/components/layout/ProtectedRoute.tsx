import { useEffect, useState, useCallback } from 'react';
import { Navigate, Outlet, Link } from 'react-router-dom';
import { AlertCircle, ShieldOff } from 'lucide-react';
import { useAuthStore } from '@/store/auth';
import { api } from '@/lib/api';
import { canAccessModule, isAdminOrSuperAdmin, isHrOrSuperAdmin, hasPermission } from '@/lib/permissions';
import type { User } from '@/types/crm';
import { AppShell } from './AppShell';
import { LoadingScreen } from '@/components/feedback';

export function ProtectedRoute({
  adminOnly = false,
  hrAllowed = false,
  moduleId,
  permission,
}: {
  adminOnly?: boolean;
  hrAllowed?: boolean;
  moduleId?: string;
  permission?: string;
}) {
  const { token, user, logout, setAuth, updateUser } = useAuthStore();
  const [loading, setLoading] = useState(Boolean(token && !user));

  const refreshMe = useCallback(
    async (isInitial = false) => {
      if (!token) return;
      try {
        const data = await api.get<User>('/auth/me');
        if (isInitial) {
          setAuth(token, data);
        } else {
          updateUser(data);
        }
      } catch {
        if (isInitial) logout();
      } finally {
        if (isInitial) setLoading(false);
      }
    },
    [token, setAuth, updateUser, logout]
  );

  useEffect(() => {
    if (!token || user) return;
    void refreshMe(true);
  }, [token, user, refreshMe]);

  // Refresh role & permissions automatically when user returns to the tab.
  useEffect(() => {
    if (!token || !user) return;
    const onFocus = () => {
      void refreshMe(false);
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [token, user, refreshMe]);

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  if (loading || !user) {
    return <LoadingScreen message="Loading codeVstudio workspace..." />;
  }

  if (user.status === 'suspended' || user.status === 'deactivated') {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="max-w-md w-full cv-glass-strong rounded-3xl p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-cv-danger-light text-cv-danger flex items-center justify-center mx-auto">
            <AlertCircle size={24} />
          </div>
          <h1 className="text-xl font-editorial font-semibold text-cv-text-primary">
            Account {user.status === 'deactivated' ? 'Deactivated' : 'Suspended'}
          </h1>
          <p className="text-sm text-cv-text-secondary">
            Your codeVstudio account is currently {user.status}. Please contact your administrator.
          </p>
          <button
            type="button"
            onClick={logout}
            className="px-4 py-2 bg-cv-btn-primary text-white rounded-xl text-sm font-medium cursor-pointer"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  const denied =
    (adminOnly && !isAdminOrSuperAdmin(user) && !hasPermission(user, 'admin.view')) ||
    (hrAllowed && !isHrOrSuperAdmin(user) && !canAccessModule(user, 'hr-dashboard')) ||
    (moduleId ? !canAccessModule(user, moduleId) : false) ||
    (permission ? !hasPermission(user, permission) : false);

  if (denied) {
    return (
      <AppShell>
        <div className="min-h-[60vh] flex items-center justify-center p-4">
          <div className="max-w-md w-full cv-glass-strong rounded-3xl p-8 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-cv-warning-light text-cv-warning flex items-center justify-center mx-auto">
              <ShieldOff size={24} />
            </div>
            <h1 className="text-xl font-editorial font-semibold text-cv-text-primary">
              Access Restricted
            </h1>
            <p className="text-sm text-cv-text-secondary">
              You do not have permission to view this module. Contact your administrator if you need access.
            </p>
            <Link
              to="/"
              className="inline-flex items-center justify-center px-4 py-2 rounded-xl bg-cv-btn-primary text-white text-sm font-medium hover:bg-cv-primary-hover transition-colors"
            >
              Back to Pulse
            </Link>
          </div>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <Outlet />
    </AppShell>
  );
}
