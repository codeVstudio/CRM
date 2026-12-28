import { describe, it, expect } from 'vitest';
import {
  canAccessModule,
  canWriteModule,
  getRoleDisplayLabel,
  hasPermission,
  isFieldVisible,
  isSuperAdmin,
  isAdminOrSuperAdmin,
  isHrOrSuperAdmin,
  isProtectedSuperAdmin,
} from '@/lib/permissions';
import { useThemeStore } from '@/store/theme';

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

  it('displays actual dynamic backend role names and enforces feature-level permissions', () => {
    const dev = {
      email: 'dev@codevstudio.in',
      is_admin: false,
      role: 'developer',
      role_name: 'Senior Developer',
      effective_modules: ['home', 'projects', 'tasks'],
      effective_permissions: ['home.view', 'projects.view', 'tasks.view', 'tasks.create'],
    };
    const admin = {
      email: 'ops@codevstudio.in',
      is_admin: false,
      role: 'admin',
      role_name: 'Admin',
      effective_modules: ['home', 'admin', 'companies'],
      effective_permissions: ['home.view', 'admin.view', 'companies.view', 'companies.create'],
    };

    expect(getRoleDisplayLabel(dev)).toBe('Senior Developer');
    expect(getRoleDisplayLabel(admin)).toBe('Admin');
    expect(
      getRoleDisplayLabel({
        email: 'mohamedaffan.ms@codevstudio.in',
        role: 'super_admin',
        role_name: 'Super Admin',
        designation: 'Co-Founder',
      })
    ).toBe('Co-Founder');
    expect(
      getRoleDisplayLabel({ role: 'user', role_name: 'User', designation: 'Intern' })
    ).toBe('Intern');
    expect(
      getRoleDisplayLabel({ role: 'employee', role_name: 'Employee', designation: null })
    ).toBe('Employee');
    expect(getRoleDisplayLabel({ role: 'hr_executive' })).toBe('Hr Executive');
    expect(getRoleDisplayLabel(null)).toBe('Member');

    expect(isSuperAdmin(admin)).toBe(false);
    expect(isAdminOrSuperAdmin(admin)).toBe(true);

    expect(hasPermission(dev, 'projects.view')).toBe(true);
    expect(hasPermission(dev, 'projects.delete')).toBe(false);
    expect(canAccessModule(dev, 'finance')).toBe(false);
    expect(canAccessModule(dev, 'hr-employees')).toBe(false);
    expect(canWriteModule(dev, 'projects')).toBe(false);
    expect(canWriteModule(dev, 'tasks')).toBe(true);
  });

  it('persists dark and light theme selection in localStorage and document root', () => {
    useThemeStore.getState().setTheme('dark');
    expect(localStorage.getItem('codevstudio-theme')).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(document.documentElement.dataset.theme).toBe('dark');

    useThemeStore.getState().toggleTheme();
    expect(localStorage.getItem('codevstudio-theme')).toBe('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(document.documentElement.dataset.theme).toBe('light');
  });
});
