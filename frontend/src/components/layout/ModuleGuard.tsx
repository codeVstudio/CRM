import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ShieldOff } from 'lucide-react';
import { useAuthStore } from '@/store/auth';
import { canAccessModule, hasPermission } from '@/lib/permissions';

export function ModuleGuard({
  moduleId,
  permission,
  children,
}: {
  moduleId: string;
  permission?: string;
  children: ReactNode;
}) {
  const user = useAuthStore((s) => s.user);
  const allowed =
    Boolean(user) &&
    canAccessModule(user, moduleId) &&
    (permission ? hasPermission(user, permission) : true);

  if (!allowed) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center p-4">
        <div className="max-w-md w-full cv-glass-strong rounded-3xl p-8 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-cv-warning-light text-cv-warning flex items-center justify-center mx-auto">
            <ShieldOff size={24} />
          </div>
          <h1 className="text-xl font-editorial font-semibold text-cv-text-primary">
            Access Restricted
          </h1>
          <p className="text-sm text-cv-text-secondary">
            You do not have permission to access this module. Contact your administrator if you need access.
          </p>
          <Link
            to="/"
            className="inline-flex items-center justify-center px-4 py-2 rounded-xl bg-cv-btn-primary text-white text-sm font-medium hover:bg-cv-primary-hover transition-colors"
          >
            Back to Pulse
          </Link>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
