import { describe, it, expect } from 'vitest';
import { canAccessModule, canWriteModule, isFieldVisible } from '@/lib/permissions';

describe('RBAC permissions matrix', () => {
  it('grants admin full access', () => {
    const admin = { is_admin: true, role: 'admin' };
    expect(canAccessModule(admin, 'finance')).toBe(true);
    expect(canWriteModule(admin, 'admin')).toBe(true);
    expect(isFieldVisible(admin, 'deals', 'value')).toBe(true);
  });

  it('restricts developer from finance writes and deal values', () => {
    const dev = { is_admin: false, role: 'developer' };
    expect(canAccessModule(dev, 'projects')).toBe(true);
    expect(canAccessModule(dev, 'finance')).toBe(false);
    expect(canWriteModule(dev, 'tasks')).toBe(true);
    expect(isFieldVisible(dev, 'deals', 'value')).toBe(false);
  });

  it('routes client to portal and hides internal margin', () => {
    const client = { is_admin: false, role: 'client' };
    expect(canAccessModule(client, 'client-portal')).toBe(true);
    expect(canAccessModule(client, 'leads')).toBe(false);
    expect(isFieldVisible(client, 'projects', 'margin')).toBe(false);
  });
});
