import { useEffect, useMemo, useState } from 'react';
import { ShieldCheck, SlidersHorizontal } from 'lucide-react';
import { api } from '@/lib/api';
import { isSuperAdmin } from '@/lib/permissions';
import { useAuthStore } from '@/store/auth';
import type { User } from '@/types/crm';
import { Modal, Button, Input, Select, useToastStore } from '@/components/ui';
import { ConfirmDialog } from '@/components/feedback';
import { PermissionConfigurator, type CatalogModule } from './PermissionConfigurator';

export interface RoleDefinition {
  id: number;
  slug: string;
  name: string;
  description?: string | null;
  is_system: boolean;
  is_active: boolean;
  hierarchy_level: number;
  permissions: string[];
  user_count?: number;
}

interface UserPermissionsPayload {
  role_id: number;
  role_slug: string;
  role_name: string;
  role_permissions: string[];
  explicit_modules: Record<string, boolean>;
  explicit_overrides: Record<string, string>;
  effective_modules: string[];
  effective_permissions: string[];
}

export function UserPermissionsModal({
  open,
  onClose,
  onSaved,
  editingUser,
  roles,
  catalog,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  editingUser: User | null;
  roles: RoleDefinition[];
  catalog: CatalogModule[];
}) {
  const currentUser = useAuthStore((s) => s.user);
  const superAdmin = isSuperAdmin(currentUser);
  const pushToast = useToastStore((s) => s.push);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [designation, setDesignation] = useState('');
  const [department, setDepartment] = useState('');
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState('active');
  const [roleSlug, setRoleSlug] = useState('user');
  const [moduleAccess, setModuleAccess] = useState<Record<string, boolean>>({});
  const [selectedPerms, setSelectedPerms] = useState<Set<string>>(new Set());
  const [baseRolePerms, setBaseRolePerms] = useState<Set<string>>(new Set());
  const [customizePerms, setCustomizePerms] = useState(true);
  const [saving, setSaving] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [loadingPerms, setLoadingPerms] = useState(false);

  const allowedToGrant = useMemo(() => {
    if (superAdmin) return null;
    return new Set(currentUser?.effective_permissions || []);
  }, [superAdmin, currentUser]);

  const roleOptions = useMemo(() => {
    const filtered = superAdmin
      ? roles
      : roles.filter((r) => r.slug !== 'super_admin');
    return filtered.map((r) => ({ label: r.name, value: r.slug }));
  }, [roles, superAdmin]);

  useEffect(() => {
    if (!open) return;
    if (!editingUser) {
      setName('');
      setEmail('');
      setPhone('');
      setDesignation('');
      setDepartment('');
      setPassword('');
      setStatus('active');
      const defaultRole = roles.find((r) => r.slug === 'employee') || roles.find((r) => r.slug === 'user') || roles[0];
      const slug = defaultRole?.slug || 'user';
      setRoleSlug(slug);
      const rp = new Set(defaultRole?.permissions || []);
      setBaseRolePerms(rp);
      setSelectedPerms(rp);
      const mods: Record<string, boolean> = {};
      for (const m of catalog) {
        mods[m.key] = m.actions.some((a) => rp.has(a.key));
      }
      setModuleAccess(mods);
      setCustomizePerms(false);
      return;
    }

    setName(editingUser.name || '');
    setEmail(editingUser.email || '');
    setPhone(editingUser.phone || '');
    setDesignation(editingUser.designation || '');
    setDepartment(editingUser.department || '');
    setPassword('');
    setStatus(editingUser.status || 'active');
    setRoleSlug(editingUser.role || 'user');
    setCustomizePerms(true);

    setLoadingPerms(true);
    api
      .get<UserPermissionsPayload>(`/admin/rbac/users/${editingUser.id}/permissions`)
      .then((res) => {
        const rp = new Set(res.role_permissions);
        setBaseRolePerms(rp);
        const effPerms = res.effective_permissions.includes('*')
          ? new Set(catalog.flatMap((m) => m.actions.map((a) => a.key)))
          : new Set(res.effective_permissions);
        setSelectedPerms(effPerms);
        const mods: Record<string, boolean> = {};
        for (const m of catalog) {
          if (m.key in res.explicit_modules) {
            mods[m.key] = res.explicit_modules[m.key];
          } else {
            mods[m.key] = res.effective_modules.includes(m.key);
          }
        }
        setModuleAccess(mods);
      })
      .catch(() => {
        pushToast({ title: 'Could not load user permissions', variant: 'error' });
      })
      .finally(() => setLoadingPerms(false));
  }, [open, editingUser, roles, catalog, pushToast]);

  const handleRoleChange = (nextSlug: string) => {
    setRoleSlug(nextSlug);
    const r = roles.find((item) => item.slug === nextSlug);
    if (!r) return;
    const rp = new Set(r.permissions);
    setBaseRolePerms(rp);
    setSelectedPerms(rp);
    const mods: Record<string, boolean> = {};
    for (const m of catalog) {
      mods[m.key] = m.actions.some((a) => rp.has(a.key));
    }
    setModuleAccess(mods);
  };

  const buildOverrides = () => {
    const overrides: Record<string, 'allow' | 'deny'> = {};
    for (const mod of catalog) {
      for (const act of mod.actions) {
        const hasNow = selectedPerms.has(act.key) && moduleAccess[mod.key] !== false;
        const hadInRole = baseRolePerms.has(act.key);
        if (hasNow && !hadInRole) overrides[act.key] = 'allow';
        else if (!hasNow && hadInRole) overrides[act.key] = 'deny';
      }
    }
    return overrides;
  };

  const performSave = async () => {
    setSaving(true);
    try {
      const overrides = customizePerms ? buildOverrides() : {};
      if (!editingUser) {
        await api.post('/users/', {
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim() || null,
          designation: designation.trim() || null,
          department: department.trim() || null,
          password,
          role: roleSlug,
          status,
          module_access: customizePerms ? moduleAccess : undefined,
          permission_overrides: customizePerms ? overrides : undefined,
        });
        pushToast({ title: `Created user ${email}`, variant: 'success' });
      } else {
        await api.patch(`/users/${editingUser.id}`, {
          name: name.trim(),
          phone: phone.trim() || null,
          designation: designation.trim() || null,
          department: department.trim() || null,
          role: roleSlug,
          status,
        });
        if (customizePerms && editingUser.role !== 'super_admin' && currentUser?.id !== editingUser.id) {
          await api.put(`/admin/rbac/users/${editingUser.id}/permissions`, {
            module_access: moduleAccess,
            permission_overrides: overrides,
          });
        }
        pushToast({ title: `Updated ${name} and permissions`, variant: 'success' });
      }
      setConfirmOpen(false);
      onSaved();
      onClose();
    } catch (err) {
      pushToast({
        title: err instanceof Error ? err.message : 'Failed to save user',
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingUser && customizePerms && Object.keys(buildOverrides()).length > 0) {
      setConfirmOpen(true);
      return;
    }
    void performSave();
  };

  return (
    <>
      <Modal
        isOpen={open}
        onClose={onClose}
        title={editingUser ? `Edit User — ${editingUser.name}` : 'Create New User'}
        description="Assign role, profile details, dynamic module access, and feature-level permissions."
        maxWidth="xl"
      >
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Input
              label="Full Name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Employee Full Name"
            />
            <Input
              label="Work Email"
              type="email"
              required
              disabled={Boolean(editingUser)}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@codevstudio.in"
            />
            <Input
              label="Phone Number"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
            />
            <Input
              label="Designation"
              value={designation}
              onChange={(e) => setDesignation(e.target.value)}
              placeholder="e.g. Senior Developer, HR Manager"
            />
            <Input
              label="Department"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="e.g. Engineering, HR, Finance"
            />
            <Select
              label="Assigned Role"
              value={roleSlug}
              onChange={(e) => handleRoleChange(e.target.value)}
              options={roleOptions}
            />
            <Select
              label="Account Status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              options={[
                { label: 'Active', value: 'active' },
                { label: 'Registered', value: 'registered' },
                { label: 'Suspended', value: 'suspended' },
                { label: 'Deactivated', value: 'deactivated' },
              ]}
            />
            {!editingUser && (
              <Input
                label="Temporary Password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
              />
            )}
          </div>

          <div className="pt-3 border-t border-cv-border space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck size={16} className="text-cv-primary" />
                <span className="text-sm font-semibold text-cv-text-primary">
                  Default Modules for{' '}
                  {roles.find((r) => r.slug === roleSlug)?.name || roleSlug}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setCustomizePerms((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-medium text-cv-primary hover:underline cursor-pointer"
              >
                <SlidersHorizontal size={12} />
                {customizePerms ? 'Use role defaults only' : 'Customize access now'}
              </button>
            </div>

            {!customizePerms && catalog.length > 0 && (
              <div className="p-3.5 rounded-xl bg-cv-surface-subtle border border-cv-border space-y-2.5">
                <p className="text-xs text-cv-text-muted">
                  These modules will automatically appear in this user&apos;s workspace ({selectedPerms.size} feature permissions). You can also customize them anytime from <strong className="text-cv-text-primary">Manage Access</strong> in the users list.
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {catalog
                    .filter((m) => moduleAccess[m.key])
                    .map((m) => (
                      <span
                        key={m.key}
                        className="px-2 py-0.5 text-[11px] font-medium rounded-full bg-cv-primary-light text-cv-primary border border-cv-primary-border"
                      >
                        {m.label}
                      </span>
                    ))}
                  {catalog.filter((m) => moduleAccess[m.key]).length === 0 && (
                    <span className="text-xs text-cv-text-muted">No modules selected for this role.</span>
                  )}
                </div>
              </div>
            )}

            {loadingPerms ? (
              <div className="h-32 cv-skeleton rounded-xl" />
            ) : customizePerms && catalog.length > 0 ? (
              <PermissionConfigurator
                catalog={catalog}
                moduleAccess={moduleAccess}
                selectedPermissions={selectedPerms}
                onChange={(nextMods, nextPerms) => {
                  setModuleAccess(nextMods);
                  setSelectedPerms(nextPerms);
                }}
                allowedToGrant={allowedToGrant}
                readOnly={editingUser?.role === 'super_admin' && !superAdmin}
              />
            ) : null}
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-cv-border">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editingUser ? 'Save Changes' : 'Create User'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => void performSave()}
        loading={saving}
        title="Confirm Permission Changes"
        description={`You are applying ${Object.keys(buildOverrides()).length} custom permission override(s) for ${name}. Changes take effect immediately on the backend.`}
        confirmText="Apply Permissions"
      />
    </>
  );
}
