import { useEffect, useMemo, useState } from 'react';
import { RotateCcw, ShieldCheck, Save } from 'lucide-react';
import { api } from '@/lib/api';
import { isSuperAdmin, getRoleDisplayLabel } from '@/lib/permissions';
import { useAuthStore } from '@/store/auth';
import type { User } from '@/types/crm';
import { Avatar, Badge, Button, Drawer, useToastStore } from '@/components/ui';
import { ConfirmDialog } from '@/components/feedback';
import { PermissionConfigurator, type CatalogModule } from './PermissionConfigurator';

interface UserPermissionsPayload {
  role_id: number;
  role_slug: string;
  role_name: string;
  role_permissions: string[];
  explicit_modules: Record<string, boolean>;
  explicit_overrides: Record<string, string>;
  effective_modules: string[];
  effective_permissions: string[];
  permissions_version: number;
}

export function UserAccessDrawer({
  open,
  onClose,
  onSaved,
  user,
  catalog,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  user: User | null;
  catalog: CatalogModule[];
}) {
  const currentUser = useAuthStore((s) => s.user);
  const superAdmin = isSuperAdmin(currentUser);
  const pushToast = useToastStore((s) => s.push);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [baseRolePerms, setBaseRolePerms] = useState<Set<string>>(new Set());
  const [roleName, setRoleName] = useState('');
  const [moduleAccess, setModuleAccess] = useState<Record<string, boolean>>({});
  const [selectedPerms, setSelectedPerms] = useState<Set<string>>(new Set());

  const allowedToGrant = useMemo(() => {
    if (superAdmin) return null;
    return new Set(currentUser?.effective_permissions || []);
  }, [superAdmin, currentUser]);

  useEffect(() => {
    if (!open || !user) return;
    let active = true;
    setLoading(true);
    api
      .get<UserPermissionsPayload>(`/admin/rbac/users/${user.id}/permissions`)
      .then((res) => {
        if (!active) return;
        setRoleName(res.role_name || getRoleDisplayLabel(user));
        const rp = new Set(res.role_permissions);
        setBaseRolePerms(rp);
        const eff = res.effective_permissions.includes('*')
          ? new Set(catalog.flatMap((m) => m.actions.map((a) => a.key)))
          : new Set(res.effective_permissions);
        setSelectedPerms(eff);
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
      .catch((err) => {
        if (!active) return;
        pushToast({
          title: err instanceof Error ? err.message : 'Could not load access settings',
          variant: 'error',
        });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, user, catalog, pushToast]);

  const diff = useMemo(() => {
    const overrides: Record<string, 'allow' | 'deny'> = {};
    let allowCount = 0;
    let denyCount = 0;
    for (const mod of catalog) {
      for (const act of mod.actions) {
        const hasNow = selectedPerms.has(act.key) && moduleAccess[mod.key] !== false;
        const hadInRole = baseRolePerms.has(act.key);
        if (hasNow && !hadInRole) {
          overrides[act.key] = 'allow';
          allowCount += 1;
        } else if (!hasNow && hadInRole) {
          overrides[act.key] = 'deny';
          denyCount += 1;
        }
      }
    }
    return { overrides, allowCount, denyCount, total: allowCount + denyCount };
  }, [catalog, moduleAccess, selectedPerms, baseRolePerms]);

  const handleResetToDefaults = () => {
    const nextPerms = new Set(baseRolePerms);
    const nextMods: Record<string, boolean> = {};
    for (const m of catalog) {
      nextMods[m.key] = m.actions.some((a) => nextPerms.has(a.key));
    }
    setModuleAccess(nextMods);
    setSelectedPerms(nextPerms);
    pushToast({ title: `Reset to ${roleName || 'role'} defaults (click Save to apply)`, variant: 'info' });
  };

  const performSave = async () => {
    if (!user) return;
    setSaving(true);
    try {
      await api.put(`/admin/rbac/users/${user.id}/permissions`, {
        module_access: moduleAccess,
        permission_overrides: diff.overrides,
      });
      pushToast({
        title: `Updated dynamic access for ${user.name}`,
        variant: 'success',
      });
      setConfirmOpen(false);
      onSaved();
      onClose();
    } catch (err) {
      pushToast({
        title: err instanceof Error ? err.message : 'Failed to save access changes',
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const isLocked = Boolean(
    user && (user.role === 'super_admin' || currentUser?.id === user.id)
  );

  return (
    <>
      <Drawer
        open={open}
        onClose={onClose}
        width="xl"
        title={user ? `Manage Access — ${user.name}` : 'Manage Access'}
        subtitle="Toggle which modules appear in this user's sidebar and what features they can access."
        headerActions={
          !isLocked && (
            <Button
              size="sm"
              variant="ghost"
              icon={<RotateCcw size={13} />}
              onClick={handleResetToDefaults}
            >
              Reset Defaults
            </Button>
          )
        }
      >
        {user && (
          <div className="space-y-5 pb-20">
            {/* User Header Summary */}
            <div className="p-4 rounded-2xl bg-cv-surface-subtle border border-cv-border flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <Avatar name={user.name} size="md" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-cv-text-primary truncate">{user.name}</p>
                  <p className="text-xs text-cv-text-muted truncate">{user.email}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Badge variant="primary">{roleName || getRoleDisplayLabel(user)}</Badge>
                {diff.total > 0 ? (
                  <Badge variant="warning">Custom ({diff.total})</Badge>
                ) : (
                  <Badge variant="neutral">Role Default</Badge>
                )}
              </div>
            </div>

            {isLocked && (
              <div className="p-3 rounded-xl bg-cv-warning-light text-cv-warning text-xs font-medium flex items-center gap-2">
                <ShieldCheck size={15} />
                <span>
                  {currentUser?.id === user.id
                    ? 'You cannot modify your own permissions.'
                    : 'Super Admin accounts have unrestricted system access and cannot be restricted.'}
                </span>
              </div>
            )}

            {loading ? (
              <div className="space-y-3">
                <div className="h-12 cv-skeleton rounded-xl" />
                <div className="h-20 cv-skeleton rounded-xl" />
                <div className="h-20 cv-skeleton rounded-xl" />
                <div className="h-20 cv-skeleton rounded-xl" />
              </div>
            ) : (
              <PermissionConfigurator
                catalog={catalog}
                moduleAccess={moduleAccess}
                selectedPermissions={selectedPerms}
                onChange={(nextMods, nextPerms) => {
                  setModuleAccess(nextMods);
                  setSelectedPerms(nextPerms);
                }}
                allowedToGrant={allowedToGrant}
                readOnly={isLocked}
              />
            )}

            {/* Sticky Save Bar */}
            {!isLocked && (
              <div className="sticky bottom-0 -mx-6 -mb-6 px-6 py-4 bg-cv-surface-solid border-t border-cv-border flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs">
                  {diff.allowCount > 0 && <Badge variant="success">+{diff.allowCount} allowed</Badge>}
                  {diff.denyCount > 0 && <Badge variant="danger">−{diff.denyCount} denied</Badge>}
                  {diff.total === 0 && (
                    <span className="text-cv-text-muted">Matches base role defaults</span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={onClose}>
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    loading={saving}
                    icon={<Save size={14} />}
                    onClick={() => {
                      if (diff.total > 0) setConfirmOpen(true);
                      else void performSave();
                    }}
                  >
                    Save Access
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </Drawer>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => void performSave()}
        loading={saving}
        title="Confirm Access Changes"
        description={`Apply ${diff.allowCount} additional grant(s) and ${diff.denyCount} restriction(s) for ${user?.name ?? 'this user'}? Changes are enforced immediately by the backend API.`}
        confirmText="Apply Access"
      />
    </>
  );
}
