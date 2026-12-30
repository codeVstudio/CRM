import type { User, UserRole } from '@/types/crm';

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

// Fallback matrix used only if an older payload omits server-computed effective access.
export const ROLE_PERMISSIONS: Record<'super_admin' | 'admin' | 'hr' | 'user', PermissionMatrix> = {
  super_admin: {
    modules: ['*'],
    canWrite: ['*'],
    hiddenFields: {},
  },
  admin: {
    modules: ['*'],
    canWrite: ['*'],
    hiddenFields: {},
  },
  hr: {
    modules: [
      'home', 'my-team', 'daily-logs', 'projects', 'tasks', 'activities', 'calendar',
      'messages', 'files', 'notifications', 'search', 'profile', 'settings',
      'hr-dashboard', 'hr-people', 'hr-recruitment', 'hr-employees', 'hr-interns',
      'hr-onboarding', 'hr-attendance', 'hr-leave', 'hr-performance',
      'hr-internships', 'hr-progress', 'hr-learning', 'hr-documents',
      'hr-offboarding', 'hr-reports',
    ],
    canWrite: [
      'daily-logs', 'projects', 'tasks', 'activities', 'messages', 'files', 'hr_users',
      'hr-dashboard', 'hr-people', 'hr-recruitment', 'hr-employees', 'hr-interns',
      'hr-onboarding', 'hr-attendance', 'hr-leave', 'hr-performance',
      'hr-internships', 'hr-progress', 'hr-learning', 'hr-documents',
      'hr-offboarding', 'hr-reports',
    ],
    hiddenFields: {
      deals: ['value'],
      finance: ['*'],
      projects: ['internal_cost', 'margin'],
    },
  },
  user: {
    modules: [
      'home', 'my-team', 'daily-logs', 'projects', 'tasks', 'activities', 'calendar',
      'messages', 'files', 'notifications', 'search',
      'my-attendance', 'my-leave', 'my-progress', 'my-performance', 'resources', 'settings',
    ],
    canWrite: [
      'daily-logs', 'tasks', 'activities', 'messages', 'files',
      'my-attendance', 'my-leave', 'my-progress',
    ],
    hiddenFields: {
      deals: ['value'],
      finance: ['*'],
      projects: ['internal_cost', 'margin'],
      team: ['hourly_rate'],
    },
  },
};

export const HR_WORKSPACE_MODULES = new Set([
  'home',
  'my-team',
  'daily-logs',
  'calendar',
  'notifications',
  'hr-dashboard',
  'hr-people',
  'hr-recruitment',
  'hr-employees',
  'hr-interns',
  'hr-onboarding',
  'hr-attendance',
  'hr-leave',
  'hr-performance',
  'hr-internships',
  'hr-progress',
  'hr-learning',
  'hr-documents',
  'hr-offboarding',
  'hr-reports',
  'activities',
  'projects',
  'tasks',
  'messages',
  'files',
  'profile',
  'settings',
]);

export const SELF_SERVICE_USER_MODULES = new Set([
  'home',
  'my-team',
  'notifications',
  'calendar',
  'daily-logs',
  'tasks',
  'projects',
  'activities',
  'messages',
  'files',
  'my-attendance',
  'my-leave',
  'my-progress',
  'my-performance',
  'resources',
  'profile',
  'settings',
]);

type UserLike = Partial<Pick<
  User,
  'email' | 'is_admin' | 'role' | 'role_name' | 'display_role' | 'person_type' | 'designation' | 'modules' | 'effective_modules' | 'effective_permissions'
>> | null;

export function isInternUser(user: UserLike): boolean {
  if (!user) return false;
  if ((user.person_type || '').toLowerCase() === 'intern') return true;
  if ((user.display_role || '').trim().toLowerCase() === 'intern') return true;
  if ((user.designation || '').trim().toLowerCase() === 'intern') return true;
  return false;
}

const HR_ROLE_SLUGS = new Set(['hr', 'hr_manager', 'hr_executive']);

export function isProtectedSuperAdmin(user: UserLike): boolean {
  if (!user?.email) return false;
  return PROTECTED_SUPER_ADMIN_EMAILS.has(user.email.trim().toLowerCase());
}

export function resolveRole(user: UserLike): 'super_admin' | 'admin' | 'hr' | 'user' {
  if (!user) return 'user';
  if (isProtectedSuperAdmin(user)) return 'super_admin';
  const r = (user.role || '').trim().toLowerCase();
  if (user.is_admin && r !== 'admin') return 'super_admin';
  if (r === 'super_admin') return 'super_admin';
  if (r === 'admin') return 'admin';
  if (HR_ROLE_SLUGS.has(r)) return 'hr';
  return 'user';
}

/**
 * Display the authenticated user's actual backend role/title below their name:
 *   1. User designation (e.g. "Co-Founder", "Intern", "Employee", "Senior Developer")
 *   2. Assigned DB role name (e.g. "Intern", "Employee", "HR Manager", "Admin", "Super Admin")
 *   3. Formatted role slug fallback
 * Never hardcodes roles or user titles in the frontend.
 */
export function getRoleDisplayLabel(user: UserLike): string {
  if (!user) return 'Member';
  if (user.designation && user.designation.trim().length > 0) {
    return user.designation.trim();
  }
  if (user.display_role && user.display_role.trim().length > 0) {
    return user.display_role.trim();
  }
  if (user.role_name && user.role_name.trim().length > 0) {
    return user.role_name.trim();
  }
  const raw = (user.role || '').trim();
  if (!raw) return 'Member';
  return raw
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function isSuperAdmin(user: UserLike): boolean {
  return resolveRole(user) === 'super_admin';
}

export function isAdminOrSuperAdmin(user: UserLike): boolean {
  const r = resolveRole(user);
  return r === 'super_admin' || r === 'admin';
}

export function isHrOrSuperAdmin(user: UserLike): boolean {
  const r = resolveRole(user);
  return r === 'super_admin' || r === 'admin' || r === 'hr';
}

export function hasPermission(user: UserLike, permissionKey: string): boolean {
  if (!user) return false;
  if (isSuperAdmin(user)) return true;
  if (Array.isArray(user.effective_permissions)) {
    return (
      user.effective_permissions.includes('*') ||
      user.effective_permissions.includes(permissionKey)
    );
  }
  const [mod, action] = permissionKey.split('.');
  if (action === 'view') return canAccessModule(user, mod);
  return canWriteModule(user, mod);
}

export function canAccessModule(user: UserLike, moduleId: string): boolean {
  if (!user) return false;
  if (moduleId === 'my-team') return true;
  if (isSuperAdmin(user)) return true;
  const role = resolveRole(user);
  if (role === 'hr' && HR_WORKSPACE_MODULES.has(moduleId)) {
    return true;
  }
  // Standard self-service workspace items are always available to user accounts
  if (role === 'user' && SELF_SERVICE_USER_MODULES.has(moduleId)) {
    if (moduleId === 'my-progress' && !isInternUser(user)) return false;
    return true;
  }
  if (Array.isArray(user.effective_modules) && user.effective_modules.length > 0) {
    return user.effective_modules.includes('*') || user.effective_modules.includes(moduleId);
  }
  if (Array.isArray(user.effective_permissions) && user.effective_permissions.length > 0) {
    return (
      user.effective_permissions.includes('*') ||
      user.effective_permissions.some((p) => p.startsWith(`${moduleId}.`))
    );
  }
  const matrix = ROLE_PERMISSIONS[role];
  return matrix.modules.includes('*') || matrix.modules.includes(moduleId);
}

export function canWriteModule(user: UserLike, moduleId: string): boolean {
  if (!user) return false;
  if (isSuperAdmin(user)) return true;
  if (Array.isArray(user.effective_permissions) && user.effective_permissions.length > 0) {
    if (user.effective_permissions.includes('*')) return true;
    return ['create', 'edit', 'delete'].some((act) =>
      user.effective_permissions!.includes(`${moduleId}.${act}`)
    );
  }
  const role = resolveRole(user);
  const matrix = ROLE_PERMISSIONS[role];
  return matrix.canWrite.includes('*') || matrix.canWrite.includes(moduleId);
}

export function isFieldVisible(user: UserLike, entity: string, field: string): boolean {
  if (!user) return false;
  if (isSuperAdmin(user)) return true;
  if (Array.isArray(user.effective_permissions)) {
    if (user.effective_permissions.includes('*')) return true;
    if (user.effective_permissions.includes(`${entity}.view_sensitive`)) return true;
  }
  const role = resolveRole(user);
  const hidden = ROLE_PERMISSIONS[role].hiddenFields[entity] || [];
  return !hidden.includes('*') && !hidden.includes(field);
}
