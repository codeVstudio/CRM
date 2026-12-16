export type UserRole = 'admin' | 'sales' | 'pm' | 'developer' | 'finance' | 'client';

export interface PermissionMatrix {
  modules: string[];
  canWrite: string[];
  hiddenFields: Record<string, string[]>;
}

export const ROLE_PERMISSIONS: Record<UserRole, PermissionMatrix> = {
  admin: {
    modules: ['*'],
    canWrite: ['*'],
    hiddenFields: {},
  },
  sales: {
    modules: [
      'home', 'leads', 'companies', 'contacts', 'deals', 'activities',
      'tasks', 'client-thread', 'briefs', 'proposals', 'contracts',
      'messages', 'files', 'calendar', 'emails', 'notifications',
      'analytics', 'search', 'ai-assist',
    ],
    canWrite: ['leads', 'companies', 'contacts', 'deals', 'activities', 'tasks', 'briefs', 'proposals', 'messages', 'emails'],
    hiddenFields: { finance: ['cost', 'margin'] },
  },
  pm: {
    modules: [
      'home', 'companies', 'contacts', 'activities', 'tasks', 'client-thread',
      'briefs', 'proposals', 'projects', 'contracts', 'retention',
      'messages', 'files', 'calendar', 'notifications', 'analytics', 'team',
      'search', 'ai-assist',
    ],
    canWrite: ['projects', 'tasks', 'activities', 'briefs', 'messages', 'files', 'retention'],
    hiddenFields: { finance: ['tax_id', 'bank_account'] },
  },
  developer: {
    modules: [
      'home', 'projects', 'tasks', 'activities', 'messages', 'files',
      'calendar', 'notifications', 'team', 'search',
    ],
    canWrite: ['tasks', 'projects', 'activities', 'messages', 'files'],
    hiddenFields: { deals: ['value'], finance: ['*'] },
  },
  finance: {
    modules: [
      'home', 'companies', 'proposals', 'contracts', 'finance',
      'retention', 'projects', 'client-thread', 'messages', 'files',
      'notifications', 'analytics', 'search',
    ],
    canWrite: ['finance', 'contracts', 'retention', 'proposals'],
    hiddenFields: {},
  },
  client: {
    modules: [
      'client-portal', 'projects', 'files', 'messages', 'finance',
      'briefs', 'proposals', 'notifications',
    ],
    canWrite: ['briefs', 'proposals', 'messages', 'projects'],
    hiddenFields: { projects: ['internal_cost', 'margin'], finance: ['expenses'] },
  },
};

export function resolveRole(user: { is_admin?: boolean; role?: string } | null): UserRole {
  if (!user) return 'client';
  if (user.is_admin) return 'admin';
  const r = (user.role || 'client').toLowerCase() as UserRole;
  return r in ROLE_PERMISSIONS ? r : 'client';
}

export function canAccessModule(
  user: { is_admin?: boolean; role?: string; modules?: string[] } | null,
  moduleId: string
): boolean {
  if (!user) return false;
  const role = resolveRole(user);
  if (role === 'admin') return true;
  const matrix = ROLE_PERMISSIONS[role];
  return matrix.modules.includes('*') || matrix.modules.includes(moduleId);
}

export function canWriteModule(
  user: { is_admin?: boolean; role?: string } | null,
  moduleId: string
): boolean {
  if (!user) return false;
  const role = resolveRole(user);
  if (role === 'admin') return true;
  const matrix = ROLE_PERMISSIONS[role];
  return matrix.canWrite.includes('*') || matrix.canWrite.includes(moduleId);
}

export function isFieldVisible(
  user: { is_admin?: boolean; role?: string } | null,
  entity: string,
  field: string
): boolean {
  if (!user) return false;
  const role = resolveRole(user);
  if (role === 'admin') return true;
  const hidden = ROLE_PERMISSIONS[role].hiddenFields[entity] || [];
  return !hidden.includes('*') && !hidden.includes(field);
}
