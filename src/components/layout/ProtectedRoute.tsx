import { useEffect, useState } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';
import { useAuthStore } from '@/store/auth';
import { api } from '@/lib/api';
import { canAccessModule, isSuperAdmin, isHrOrSuperAdmin } from '@/lib/permissions';
import type { User } from '@/types/crm';
import { AppShell } from './AppShell';
import { LoadingScreen } from '@/components/feedback';

export function ProtectedRoute({
  adminOnly = false,
  hrAllowed = false,
  moduleId,
}: {
  adminOnly?: boolean;
  hrAllowed?: boolean;
  moduleId?: string;
}) {
  const { token, user, logout, setAuth } = useAuthStore();
  const [loading, setLoading] = useState(Boolean(token && !user));

  useEffect(() => {
    if (!token || user) return;
    let active = true;
    api
      .get<User>('/auth/me')
      .then((data) => {
        if (!active) return;
        setAuth(token, data);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        logout();
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token, user, setAuth, logout]);

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  if (loading || !user) {
    return <LoadingScreen message="Loading codeVstudio workspace..." />;
  }

  if (adminOnly && !isSuperAdmin(user)) {
    return <Navigate to="/" replace />;
  }

  if (hrAllowed && !isHrOrSuperAdmin(user)) {
    return <Navigate to="/" replace />;
  }

  if (moduleId && !canAccessModule(user, moduleId)) {
    return <Navigate to="/" replace />;
  }

  if (user.status === 'suspended') {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="max-w-md w-full cv-glass-strong rounded-3xl p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-cv-danger-light text-cv-danger flex items-center justify-center mx-auto">
            <AlertCircle size={24} />
          </div>
          <h1 className="text-xl font-editorial font-semibold">Account Suspended</h1>
          <p className="text-sm text-cv-text-secondary">
            Your codeVstudio account has been suspended. Please contact your administrator.
          </p>
          <button
            type="button"
            onClick={logout}
            className="px-4 py-2 bg-cv-primary text-white rounded-xl text-sm font-medium cursor-pointer"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  return (
    <AppShell>
      <Outlet />
    </AppShell>
  );
}
