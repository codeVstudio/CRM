import { useEffect, useState, useCallback, useMemo } from 'react';
import { Key, Download, Database, Plus, UserPlus, Settings2, Trash2, Copy } from 'lucide-react';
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
import { Button, Input, Select, Tabs, Badge, useToastStore } from '@/components/ui';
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

export function AdminSecurityPage({ initialTab = 'users' }: { initialTab?: 'users' | 'audit' | 'keys' }) {
  const currentUser = useAuthStore((s) => s.user);
  const superAdmin = isSuperAdmin(currentUser);
  const adminOrAbove = isAdminOrSuperAdmin(currentUser);
  const pushToast = useToastStore((s) => s.push);

  const [tab, setTab] = useState<string>(initialTab);
  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);
  const [users, setUsers] = useState<User[]>([]);
  const [roles, setRoles] = useState<RoleDefinition[]>([]);
  const [catalog, setCatalog] = useState<CatalogModule[]>([]);
  const [logs, setLogs] = useState<AuditLogRow[]>([]);
  const [keys, setKeys] = useState<ApiKeyRow[]>([]);
  const [newKeyName, setNewKeyName] = useState('');
  const [createdSecret, setCreatedSecret] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  // Create / Edit User & Permissions modal
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const uRes = await api.get<User[]>('/users');
      setUsers(uRes);
      if (adminOrAbove) {
        const [rRes, cRes] = await Promise.all([
          api.get<RoleDefinition[]>('/admin/rbac/roles'),
          api.get<{ modules: CatalogModule[] }>('/admin/rbac/catalog'),
        ]);
        setRoles(rRes);
        setCatalog(cRes.modules);
      }
      if (superAdmin) {
        const [lRes, kRes] = await Promise.all([
          api.get<AuditLogRow[]>('/admin/audit-logs'),
          api.get<ApiKeyRow[]>('/admin/api-keys'),
        ]);
        setLogs(lRes);
        setKeys(kRes);
      } else {
        setLogs([]);
        setKeys([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Access denied');
    } finally {
      setLoading(false);
    }
  }, [superAdmin, adminOrAbove]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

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
            Edit & Permissions
          </Button>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={adminOrAbove ? 'User Management & Access Control' : 'HR User Management'}
        subtitle={
          adminOrAbove
            ? 'Add users, assign roles, and configure module visibility and feature permissions in one place.'
            : 'Create and manage employee and intern accounts.'
        }
        actions={
          <>
            <Button
              size="sm"
              variant="outline"
              icon={<UserPlus size={14} />}
              onClick={() => {
                setEditingUser(null);
                setUserModalOpen(true);
              }}
            >
              Add User
            </Button>
            {superAdmin && (
              <>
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
              </>
            )}
          </>
        }
      />

      <Tabs
        activeTab={tab}
        onChange={setTab}
        tabs={[
          { id: 'users', label: 'Users & Permissions', badge: users.length },
          ...(superAdmin
            ? [
                { id: 'audit', label: 'Audit Logs', badge: logs.length },
                { id: 'keys', label: 'API Keys', badge: keys.length },
              ]
            : []),
        ]}
      />

      {error ? (
        <ErrorState description={error} onRetry={() => void loadData()} />
      ) : tab === 'users' ? (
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
      ) : tab === 'audit' && superAdmin ? (
        <DataTable
          data={logs}
          keyField={(l) => l.id}
          loading={loading}
          columns={[
            { key: 'action', header: 'Action', render: (l) => <Badge variant="primary">{l.action}</Badge> },
            { key: 'entity', header: 'Entity', render: (l) => <span className="font-mono text-xs">{l.entity_type} #{l.entity_id ?? '—'}</span> },
            { key: 'actor', header: 'Actor', render: (l) => <span className="font-mono text-xs">User #{l.actor_id}</span> },
            { key: 'when', header: 'Timestamp', render: (l) => <span className="text-xs text-cv-text-muted">{formatRelativeTime(l.created_at)}</span> },
          ]}
        />
      ) : (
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
              <Input label="New API Key Name" value={newKeyName} onChange={(e) => setNewKeyName(e.target.value)} placeholder="Zapier / Webhook Integration" />
            </div>
            <Button type="submit" size="sm" icon={<Plus size={14} />}>Generate Key</Button>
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
            columns={[
              { key: 'name', header: 'Key Name', render: (k) => <span className="inline-flex items-center gap-2 font-semibold"><Key size={13} />{k.name}</span> },
              { key: 'prefix', header: 'Prefix', render: (k) => <span className="font-mono text-xs">{k.key_prefix}...</span> },
              { key: 'active', header: 'Status', render: (k) => <Badge variant={k.is_active ? 'success' : 'danger'}>{k.is_active ? 'Active' : 'Revoked'}</Badge> },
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
