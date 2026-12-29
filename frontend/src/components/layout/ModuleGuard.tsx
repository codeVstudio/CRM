import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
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
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}
