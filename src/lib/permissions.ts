import type { UserRole } from '@/types/crm';

export type { UserRole };

export const PROTECTED_SUPER_ADMIN_EMAILS = new Set([
  'mohamedaffan.ms@codevstudio.in',
  'mirzakareembaig.f@codevstudio.in',
]);

export interface PermissionMatrix {
  modules: string[];
  canWrite: string[];
  hiddenFields: Record<string, string[]>;
}

export const ROLE_PERMISSIONS: Record<UserRole, PermissionMatrix> = {
  super_admin: {
    modules: ['*'],
    canWrite: ['*'],
    hiddenFields: {},
  },
  hr: {
    modules: [
      'home', 'daily-logs', 'tasks', 'activities', 'calendar',
      'messages', 'files', 'notifications', 'search',
      'hr-dashboard', 'hr-recruitment', 'hr-employees', 'hr-interns',
      'hr-onboarding', 'hr-attendance', 'hr-leave', 'hr-performance',
      'hr-progress', 'hr-reports',
    ],
    canWrite: [
      'daily-logs', 'tasks', 'activities', 'messages', 'files', 'hr_users',
      'hr-dashboard', 'hr-recruitment', 'hr-employees', 'hr-interns',
      'hr-onboarding', 'hr-attendance', 'hr-leave', 'hr-performance',
      'hr-progress', 'hr-reports',
    ],
    hiddenFields: {
      deals: ['value'],
      finance: ['*'],
      projects: ['internal_cost', 'margin'],
    },
  },
  user: {
    modules: [
      'home', 'daily-logs', 'projects', 'tasks', 'activities', 'calendar',
      'messages', 'files', 'notifications', 'search',
    ],
    canWrite: ['daily-logs', 'tasks', 'activities', 'messages', 'files'],
    hiddenFields: {
      deals: ['value'],
      finance: ['*'],
      projects: ['internal_cost', 'margin'],
      team: ['hourly_rate'],
    },
  },
};

export function isProtectedSuperAdmin(user: { email?: string } | null): boolean {
  if (!user?.email) return false;
  return PROTECTED_SUPER_ADMIN_EMAILS.has(user.email.trim().toLowerCase());
}

export function resolveRole(user: { email?: string; is_admin?: boolean; role?: string } | null): UserRole {
  if (!user) return 'user';
  if (isProtectedSuperAdmin(user) || user.is_admin) return 'super_admin';
  const r = (user.role || 'user').toLowerCase();
  if (r === 'super_admin' || r === 'admin') return 'super_admin';
  if (r === 'hr') return 'hr';
  return 'user';
}

export function isSuperAdmin(user: { email?: string; is_admin?: boolean; role?: string } | null): boolean {
  return resolveRole(user) === 'super_admin';
}

export function isHrOrSuperAdmin(user: { email?: string; is_admin?: boolean; role?: string } | null): boolean {
  const role = resolveRole(user);
  return role === 'super_admin' || role === 'hr';
}

export function canAccessModule(
  user: { email?: string; is_admin?: boolean; role?: string; modules?: string[] } | null,
  moduleId: string
): boolean {
  if (!user) return false;
  const role = resolveRole(user);
  if (role === 'super_admin') return true;
  const matrix = ROLE_PERMISSIONS[role];
  return matrix.modules.includes('*') || matrix.modules.includes(moduleId);
}

export function canWriteModule(
  user: { email?: string; is_admin?: boolean; role?: string } | null,
  moduleId: string
): boolean {
  if (!user) return false;
  const role = resolveRole(user);
  if (role === 'super_admin') return true;
  const matrix = ROLE_PERMISSIONS[role];
  return matrix.canWrite.includes('*') || matrix.canWrite.includes(moduleId);
}

export function isFieldVisible(
  user: { email?: string; is_admin?: boolean; role?: string } | null,
  entity: string,
  field: string
): boolean {
  if (!user) return false;
  const role = resolveRole(user);
  if (role === 'super_admin') return true;
  const hidden = ROLE_PERMISSIONS[role].hiddenFields[entity] || [];
  return !hidden.includes('*') && !hidden.includes(field);
}
