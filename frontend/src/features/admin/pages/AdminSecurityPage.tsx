import { useEffect, useState, useCallback, useMemo } from 'react';
import {
  Key,
  Download,
  Database,
  Plus,
  UserPlus,
  Settings2,
  Trash2,
  Copy,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { api } from '@/lib/api';
import { formatRelativeTime } from '@/lib/formatters';
import {
  isSuperAdmin,
  isAdminOrSuperAdmin,
  isProtectedSuperAdmin,
  getRoleDisplayLabel,
} from '@/lib/permissions';
import { useAuthStore } from '@/store/auth';
import type { User } from '@/types/crm';
import { PageHeader } from '@/components/layout';
import { DataTable, type DataTableColumn } from '@/components/data';
import { Button, Input, Select, Badge, StatCard, useToastStore } from '@/components/ui';
import { ErrorState } from '@/components/feedback';
import {
  UserPermissionsModal,
  type RoleDefinition,
} from '../components/UserPermissionsModal';
import type { CatalogModule } from '../components/PermissionConfigurator';

interface ApiKeyRow {
  id: number;
  name: string;
  key_prefix: string;
  is_active: boolean;
  created_at: string;
}

interface AuditLogRow {
  id: number;
  action: string;
  entity_type: string;
  entity_id?: number;
  actor_id: number;
  created_at: string;
}

export type AdminPageMode = 'users' | 'rbac' | 'audit' | 'security';

export function AdminSecurityPage({
  mode = 'users',
  initialTab,
}: {
  mode?: AdminPageMode;
  initialTab?: 'users' | 'audit' | 'keys';
}) {
  const effectiveMode: AdminPageMode =
    initialTab === 'audit'
      ? 'audit'
      : initialTab === 'keys'
        ? 'security'
        : mode;

  const currentUser = useAuthStore((s) => s.user);
  const superAdmin = isSuperAdmin(currentUser);
  const adminOrAbove = isAdminOrSuperAdmin(currentUser);
  const pushToast = useToastStore((s) => s.push);

  const [users, setUsers] = useState<User[]>([]);
  const [roles, setRoles] = useState<RoleDefinition[]>([]);
  const [catalog, setCatalog] = useState<CatalogModule[]>([]);
  const [logs, setLogs] = useState<AuditLogRow[]>([]);
  const [keys, setKeys] = useState<ApiKeyRow[]>([]);
  const [newKeyName, setNewKeyName] = useState('');
  const [createdSecret, setCreatedSecret] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // User filters
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  // Audit log filters
  const [auditSearch, setAuditSearch] = useState('');
  const [auditActionFilter, setAuditActionFilter] = useState('all');
  const [auditEntityFilter, setAuditEntityFilter] = useState('all');

  // Create / Edit User & Permissions modal
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const uRes = await api.get<User[]>('/users');
      setUsers(uRes);
      if (adminOrAbove && (effectiveMode === 'users' || effectiveMode === 'rbac')) {
        const [rRes, cRes] = await Promise.all([
          api.get<RoleDefinition[]>('/admin/rbac/roles'),
          api.get<{ modules: CatalogModule[] }>('/admin/rbac/catalog'),
        ]);
        setRoles(rRes);
        setCatalog(cRes.modules);
      }
      if (superAdmin && effectiveMode === 'audit') {
        const lRes = await api.get<AuditLogRow[]>('/admin/audit-logs');
        setLogs(lRes);
      }
      if (superAdmin && effectiveMode === 'security') {
        const kRes = await api.get<ApiKeyRow[]>('/admin/api-keys');
        setKeys(kRes);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Access denied');
    } finally {
      setLoading(false);
    }
  }, [superAdmin, adminOrAbove, effectiveMode]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const userNameMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const u of users) map.set(u.id, u.name);
    return map;
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (statusFilter !== 'all' && u.status !== statusFilter) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.designation || '').toLowerCase().includes(q) ||
        (u.department || '').toLowerCase().includes(q) ||
        getRoleDisplayLabel(u).toLowerCase().includes(q)
      );
    });
  }, [users, searchQuery, roleFilter, statusFilter]);

  const auditActions = useMemo(
    () => Array.from(new Set(logs.map((l) => l.action).filter(Boolean))).sort(),
    [logs]
  );

  const auditEntities = useMemo(
    () => Array.from(new Set(logs.map((l) => l.entity_type).filter(Boolean))).sort(),
    [logs]
  );

  const filteredLogs = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    return logs.filter((l) => {
      if (auditActionFilter !== 'all' && l.action !== auditActionFilter) return false;
      if (auditEntityFilter !== 'all' && l.entity_type !== auditEntityFilter) return false;
      if (!q) return true;
      const actorName = userNameMap.get(l.actor_id) || `User #${l.actor_id}`;
      return (
        l.action.toLowerCase().includes(q) ||
        l.entity_type.toLowerCase().includes(q) ||
        actorName.toLowerCase().includes(q) ||
        String(l.entity_id ?? '').includes(q)
      );
    });
  }, [logs, auditSearch, auditActionFilter, auditEntityFilter, userNameMap]);

  const twoFactorStats = useMemo(() => {
    const active = users.filter((u) => u.status === 'active');
    const enabled = active.filter((u) => u.two_factor_enabled).length;
    return {
      activeCount: active.length,
      enabledCount: enabled,
      pendingCount: Math.max(active.length - enabled, 0),
    };
  }, [users]);

  const userCols: DataTableColumn<User>[] = [
    {
      key: 'name',
      header: 'User',
      render: (u) => (
        <div>
          <p className="font-semibold text-cv-text-primary">{u.name}</p>
          <p className="text-xs text-cv-text-muted">{u.email}</p>
          {(u.designation || u.department) && (
            <p className="text-[11px] text-cv-text-muted mt-0.5">
              {[u.designation, u.department].filter(Boolean).join(' • ')}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Assigned Role',
      render: (u) => (
        <Badge
          variant={
            u.role === 'super_admin'
              ? 'primary'
              : u.role === 'admin'
                ? 'purple'
                : u.role.startsWith('hr')
                  ? 'warning'
                  : 'neutral'
          }
        >
          {getRoleDisplayLabel(u)}
        </Badge>
      ),
    },
    {
      key: 'access',
      header: 'Modules',
      render: (u) => (
        <span className="font-mono text-xs text-cv-text-secondary">
          {u.effective_permissions?.includes('*')
            ? 'All (*)'
            : `${u.effective_modules?.length ?? 0} modules`}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (u) => (
        <Badge variant={u.status === 'active' ? 'success' : u.status === 'registered' ? 'primary' : 'warning'}>
          {u.status}
        </Badge>
      ),
    },
    {
      key: '2fa',
      header: 'Authenticator',
      render: (u) => (
        <Badge variant={u.two_factor_enabled ? 'success' : 'neutral'}>
          {u.two_factor_enabled ? '2FA On' : 'Off'}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: '',
      render: (u) => {
        const locked =
          !adminOrAbove ||
          isProtectedSuperAdmin(u) ||
          currentUser?.id === u.id ||
          (!superAdmin && u.role === 'super_admin');
        if (locked) {
          return <span className="text-[11px] text-cv-text-muted font-mono">Protected</span>;
        }
        return (
          <Button
            size="sm"
            variant="ghost"
            icon={<Settings2 size={13} />}
            onClick={() => {
              setEditingUser(u);
              setUserModalOpen(true);
            }}
          >
            Edit &amp; Permissions
          </Button>
        );
      },
    },
  ];

  // Standalone Audit Logs View (/admin/audit-logs)
  if (effectiveMode === 'audit') {
    return (
      <div className="space-y-6 pb-10">
        <PageHeader
          title="Audit Logs"
          subtitle="Immutable security, role-change, and system audit trail across codeVstudio CRM."
          actions={
            <Button variant="outline" size="sm" icon={<RefreshCw size={14} />} onClick={() => void loadData()}>
              Refresh
            </Button>
          }
        />

        {error ? (
          <ErrorState description={error} onRetry={() => void loadData()} />
        ) : (
          <div className="space-y-4">
            <div className="cv-card p-3.5 grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Input
                placeholder="Search action, entity, or actor..."
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
              />
              <Select
                value={auditActionFilter}
                onChange={(e) => setAuditActionFilter(e.target.value)}
                options={[
                  { label: 'All Actions', value: 'all' },
                  ...auditActions.map((a) => ({ label: a, value: a })),
                ]}
              />
              <Select
                value={auditEntityFilter}
                onChange={(e) => setAuditEntityFilter(e.target.value)}
                options={[
                  { label: 'All Entities', value: 'all' },
                  ...auditEntities.map((et) => ({ label: et, value: et })),
                ]}
              />
            </div>

            <DataTable
              data={filteredLogs}
              keyField={(l) => l.id}
              loading={loading}
              columns={[
                { key: 'action', header: 'Action', render: (l) => <Badge variant="primary">{l.action}</Badge> },
                {
                  key: 'entity',
                  header: 'Entity',
                  render: (l) => (
                    <span className="font-mono text-xs text-cv-text-primary">
                      {l.entity_type} #{l.entity_id ?? '—'}
                    </span>
                  ),
                },
                {
                  key: 'actor',
                  header: 'Actor',
                  render: (l) => (
                    <span className="text-xs text-cv-text-secondary">
                      {userNameMap.get(l.actor_id) || `User #${l.actor_id}`}
                    </span>
                  ),
                },
                {
                  key: 'when',
                  header: 'Timestamp',
                  render: (l) => (
                    <span className="text-xs font-mono text-cv-text-muted">
                      {formatRelativeTime(l.created_at)}
                    </span>
                  ),
                },
              ]}
            />
          </div>
        )}
      </div>
    );
  }

  // Standalone Admin & Security View (/admin/security)
  if (effectiveMode === 'security') {
    return (
      <div className="space-y-6 pb-10">
        <PageHeader
          title="Admin & Security"
          subtitle="API keys management, 2FA enforcement overview, workspace export, and database backup."
          actions={
            superAdmin ? (
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  icon={<Download size={14} />}
                  onClick={async () => {
                    const data = await api.get<Record<string, unknown>>('/admin/export');
                    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = 'codevstudio-export.json';
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                >
                  Export JSON
                </Button>
                <Button
                  size="sm"
                  icon={<Database size={14} />}
                  onClick={async () => {
                    const res = await api.post<{ message: string }>('/admin/backup');
                    pushToast({ title: res.message, variant: 'success' });
                  }}
                >
                  Run Backup
                </Button>
              </div>
            ) : undefined
          }
        />

        {error ? (
          <ErrorState description={error} onRetry={() => void loadData()} />
        ) : (
          <div className="space-y-6">
            {/* 2FA Enforcement Status Overview */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <StatCard
                label="Active Accounts"
                value={twoFactorStats.activeCount}
                loading={loading}
              />
              <StatCard
                label="2FA Enabled"
                value={twoFactorStats.enabledCount}
                icon={<ShieldCheck size={16} />}
                loading={loading}
              />
              <StatCard
                label="Pending 2FA Setup"
                value={twoFactorStats.pendingCount}
                loading={loading}
              />
            </div>

            {/* API Keys Management */}
            <div className="space-y-4">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!newKeyName.trim()) return;
                  const res = await api.post<{ secret: string }>('/admin/api-keys', { name: newKeyName });
                  setCreatedSecret(res.secret);
                  setNewKeyName('');
                  pushToast({ title: 'API key generated', variant: 'success' });
                  void loadData();
                }}
                className="cv-card p-4 flex flex-wrap gap-3 items-end"
              >
                <div className="flex-1 min-w-[200px]">
                  <Input
                    label="New API Key Name"
                    value={newKeyName}
                    onChange={(e) => setNewKeyName(e.target.value)}
                    placeholder="Zapier / Webhook Integration"
                  />
                </div>
                <Button type="submit" size="sm" icon={<Plus size={14} />}>
                  Generate Key
                </Button>
              </form>

              {createdSecret && (
                <div className="p-3.5 rounded-xl bg-cv-primary-light border border-cv-primary-border text-xs font-mono flex flex-wrap items-center justify-between gap-3">
                  <span className="break-all">
                    Copy secret now (shown once): <strong>{createdSecret}</strong>
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    icon={<Copy size={13} />}
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(createdSecret);
                        pushToast({ title: 'API key secret copied', variant: 'success' });
                      } catch {
                        pushToast({ title: 'Failed to copy secret', variant: 'error' });
                      }
                    }}
                  >
                    Copy
                  </Button>
                </div>
              )}

              <DataTable
                data={keys}
                keyField={(k) => k.id}
                loading={loading}
                columns={[
                  {
                    key: 'name',
                    header: 'Key Name',
                    render: (k) => (
                      <span className="inline-flex items-center gap-2 font-semibold">
                        <Key size={13} />
                        {k.name}
                      </span>
                    ),
                  },
                  { key: 'prefix', header: 'Prefix', render: (k) => <span className="font-mono text-xs">{k.key_prefix}...</span> },
                  {
                    key: 'active',
                    header: 'Status',
                    render: (k) => (
                      <Badge variant={k.is_active ? 'success' : 'danger'}>
                        {k.is_active ? 'Active' : 'Revoked'}
                      </Badge>
                    ),
                  },
                  {
                    key: 'actions',
                    header: 'Actions',
                    render: (k) =>
                      k.is_active ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          icon={<Trash2 size={13} />}
                          className="text-cv-danger hover:bg-cv-danger-light"
                          onClick={async () => {
                            if (!window.confirm(`Revoke API key "${k.name}"? Any integration using it will immediately stop working.`)) {
                              return;
                            }
                            try {
                              await api.delete(`/admin/api-keys/${k.id}`);
                              pushToast({ title: 'API key revoked', variant: 'success' });
                              await loadData();
                            } catch (err) {
                              pushToast({
                                title: err instanceof Error ? err.message : 'Failed to revoke API key',
                                variant: 'error',
                              });
                            }
                          }}
                        >
                          Revoke
                        </Button>
                      ) : (
                        <span className="text-xs text-cv-text-muted">—</span>
                      ),
                  },
                ]}
              />
            </div>
          </div>
        )}
      </div>
    );
  }

  // Standalone User Accounts & RBAC View (/admin/users, /admin/rbac, /users)
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title={effectiveMode === 'rbac' ? 'Roles & Permissions' : 'User Accounts'}
        subtitle={
          effectiveMode === 'rbac'
            ? 'Configure dynamic roles, module visibility, and feature-level permissions across the CRM.'
            : 'Add users, assign roles, and manage module access.'
        }
        actions={
          <Button
            size="sm"
            icon={<UserPlus size={14} />}
            onClick={() => {
              setEditingUser(null);
              setUserModalOpen(true);
            }}
          >
            Add User
          </Button>
        }
      />

      {error ? (
        <ErrorState description={error} onRetry={() => void loadData()} />
      ) : (
        <div className="space-y-4">
          <div className="cv-card p-3.5 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              placeholder="Search name, email, role, department..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <Select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              options={[
                { label: 'All Roles', value: 'all' },
                ...roles.map((r) => ({ label: r.name, value: r.slug })),
              ]}
            />
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              options={[
                { label: 'All Statuses', value: 'all' },
                { label: 'Active', value: 'active' },
                { label: 'Registered', value: 'registered' },
                { label: 'Suspended', value: 'suspended' },
                { label: 'Deactivated', value: 'deactivated' },
              ]}
            />
          </div>
          <DataTable data={filteredUsers} columns={userCols} keyField={(u) => u.id} loading={loading} />
        </div>
      )}

      <UserPermissionsModal
        open={userModalOpen}
        onClose={() => setUserModalOpen(false)}
        onSaved={() => void loadData()}
        editingUser={editingUser}
        roles={roles}
        catalog={catalog}
      />
    </div>
  );
}
