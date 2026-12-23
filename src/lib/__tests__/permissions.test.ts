import { describe, it, expect } from 'vitest';
import {
  canAccessModule,
  canWriteModule,
  isFieldVisible,
  isSuperAdmin,
  isHrOrSuperAdmin,
  isProtectedSuperAdmin,
} from '@/lib/permissions';

describe('Three-level RBAC permissions matrix', () => {
  it('grants super_admin full access including HR and Admin', () => {
    const affan = { email: 'mohamedaffan.ms@codevstudio.in', is_admin: true, role: 'super_admin' };
    const mirza = { email: 'mirzakareembaig.f@codevstudio.in', is_admin: true, role: 'super_admin' };
    expect(isProtectedSuperAdmin(affan)).toBe(true);
    expect(isProtectedSuperAdmin(mirza)).toBe(true);
    expect(isSuperAdmin(affan)).toBe(true);
    expect(canAccessModule(affan, 'admin')).toBe(true);
    expect(canAccessModule(affan, 'team')).toBe(true);
    expect(canAccessModule(affan, 'hr-dashboard')).toBe(true);
    expect(canAccessModule(affan, 'finance')).toBe(true);
    expect(canWriteModule(affan, 'admin')).toBe(true);
    expect(isFieldVisible(affan, 'deals', 'value')).toBe(true);
  });

  it('scopes hr to dedicated HR workspace and hides entire Admin section', () => {
    const hr = { email: 'hr@codevstudio.in', is_admin: false, role: 'hr' };
    expect(isSuperAdmin(hr)).toBe(false);
    expect(isHrOrSuperAdmin(hr)).toBe(true);
    expect(canAccessModule(hr, 'hr-dashboard')).toBe(true);
    expect(canAccessModule(hr, 'hr-recruitment')).toBe(true);
    expect(canAccessModule(hr, 'hr-employees')).toBe(true);
    expect(canAccessModule(hr, 'hr-interns')).toBe(true);
    expect(canAccessModule(hr, 'hr-onboarding')).toBe(true);
    expect(canAccessModule(hr, 'hr-attendance')).toBe(true);
    expect(canAccessModule(hr, 'hr-leave')).toBe(true);
    expect(canAccessModule(hr, 'hr-performance')).toBe(true);
    expect(canAccessModule(hr, 'hr-progress')).toBe(true);
    expect(canAccessModule(hr, 'hr-reports')).toBe(true);
    // Admin sidebar section MUST be hidden from HR
    expect(canAccessModule(hr, 'admin')).toBe(false);
    expect(canAccessModule(hr, 'team')).toBe(false);
    expect(canAccessModule(hr, 'settings')).toBe(false);
    expect(canAccessModule(hr, 'users')).toBe(false);
    expect(canAccessModule(hr, 'finance')).toBe(false);
    expect(canAccessModule(hr, 'leads')).toBe(false);
    expect(isFieldVisible(hr, 'deals', 'value')).toBe(false);
  });

  it('restricts user from both HR workspace and Admin section', () => {
    const user = { email: 'int1001@codevstudio.in', is_admin: false, role: 'user' };
    expect(isSuperAdmin(user)).toBe(false);
    expect(isHrOrSuperAdmin(user)).toBe(false);
    expect(canAccessModule(user, 'projects')).toBe(true);
    expect(canAccessModule(user, 'hr-dashboard')).toBe(false);
    expect(canAccessModule(user, 'hr-employees')).toBe(false);
    expect(canAccessModule(user, 'admin')).toBe(false);
    expect(canAccessModule(user, 'team')).toBe(false);
    expect(canAccessModule(user, 'users')).toBe(false);
    expect(canAccessModule(user, 'finance')).toBe(false);
    expect(canWriteModule(user, 'tasks')).toBe(true);
    expect(isFieldVisible(user, 'projects', 'margin')).toBe(false);
    expect(isFieldVisible(user, 'team', 'hourly_rate')).toBe(false);
  });
});
