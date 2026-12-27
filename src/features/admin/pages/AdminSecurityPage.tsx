import { useEffect, useState, useCallback } from 'react';
import { Key, Download, Database, Plus, UserPlus, Trash2, Copy } from 'lucide-react';
import { api } from '@/lib/api';
import { formatRelativeTime } from '@/lib/formatters';
import { isSuperAdmin, isProtectedSuperAdmin, resolveRole } from '@/lib/permissions';
import { useAuthStore } from '@/store/auth';
import type { User, UserRole } from '@/types/crm';
import { PageHeader } from '@/components/layout';
import { DataTable, type DataTableColumn } from '@/components/data';
import { Button, Input, Select, Tabs, Badge, Modal, useToastStore } from '@/components/ui';
import { ErrorState } from '@/components/feedback';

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

export function AdminSecurityPage() {
  const currentUser = useAuthStore((s) => s.user);
  const superAdmin = isSuperAdmin(currentUser);
  const pushToast = useToastStore((s) => s.push);
  const [tab, setTab] = useState('users');
  const [users, setUsers] = useState<User[]>([]);
  const [logs, setLogs] = useState<AuditLogRow[]>([]);
  const [keys, setKeys] = useState<ApiKeyRow[]>([]);
  const [newKeyName, setNewKeyName] = useState('');
  const [createdSecret, setCreatedSecret] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('user');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const uRes = await api.get<User[]>('/users');
      setUsers(uRes);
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
  }, [superAdmin]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const roleOptions = superAdmin
    ? [
        { label: 'Super Admin', value: 'super_admin' },
        { label: 'HR', value: 'hr' },
        { label: 'User', value: 'user' },
      ]
    : [{ label: 'User', value: 'user' }];

  const userCols: DataTableColumn<User>[] = [
    {
      key: 'name',
      header: 'User',
      render: (u) => (
        <div>
          <p className="font-semibold">{u.name}</p>
          <p className="text-xs text-cv-text-muted">{u.email}</p>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'RBAC Role',
      render: (u) => {
        const role = resolveRole(u);
        const locked = !superAdmin || isProtectedSuperAdmin(u) || currentUser?.id === u.id;
        if (locked) {
          return (
            <Badge variant={role === 'super_admin' ? 'primary' : role === 'hr' ? 'warning' : 'neutral'}>
              {role === 'super_admin' ? 'Super Admin' : role === 'hr' ? 'HR' : 'User'}
            </Badge>
          );
        }
        return (
          <Select
            value={role}
            onChange={async (e) => {
              const nextRole = e.target.value as UserRole;
              try {
                await api.patch(`/admin/users/${u.id}/role`, { role: nextRole });
                pushToast({ title: `Updated ${u.name} to ${nextRole}`, variant: 'success' });
                void loadData();
              } catch (err) {
                pushToast({
                  title: err instanceof Error ? err.message : 'Role update failed',
                  variant: 'error',
                });
              }
            }}
            options={roleOptions}
          />
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      render: (u) => (
        <Badge variant={u.status === 'active' ? 'success' : 'warning'}>{u.status}</Badge>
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
  ];

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      await api.post('/users/', {
        name: newName,
        email: newEmail,
        password: newPassword,
        role: superAdmin ? newRole : 'user',
        status: 'active',
      });
      pushToast({ title: `Created user ${newEmail}`, variant: 'success' });
      setCreateOpen(false);
      setNewName('');
      setNewEmail('');
      setNewPassword('');
      setNewRole('user');
      void loadData();
    } catch (err) {
      pushToast({
        title: err instanceof Error ? err.message : 'Could not create user',
        variant: 'error',
      });
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={superAdmin ? 'Admin, RBAC & Security' : 'HR User Management'}
        subtitle={
          superAdmin
            ? 'Three-level RBAC (Super Admin, HR, User), audit logs, API keys, data export, and workspace backups.'
            : 'Create and manage intern and employee accounts.'
        }
        actions={
          <>
            <Button
              size="sm"
              variant="outline"
              icon={<UserPlus size={14} />}
              onClick={() => setCreateOpen(true)}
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
        tabs={
          superAdmin
            ? [
                { id: 'users', label: 'Users & Roles', badge: users.length },
                { id: 'audit', label: 'Audit Logs', badge: logs.length },
                { id: 'keys', label: 'API Keys', badge: keys.length },
              ]
            : [{ id: 'users', label: 'Users', badge: users.length }]
        }
      />

      {error ? (
        <ErrorState description={error} onRetry={() => void loadData()} />
      ) : tab === 'users' || !superAdmin ? (
        <DataTable data={users} columns={userCols} keyField={(u) => u.id} loading={loading} />
      ) : tab === 'audit' ? (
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

      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add User Account"
        description={
          superAdmin
            ? 'Create a Super Admin, HR, or User account.'
            : 'Create an intern or employee User account.'
        }
      >
        <form onSubmit={handleCreateUser} className="space-y-4">
          <Input
            label="Full Name"
            required
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Employee or Intern Name"
          />
          <Input
            label="Email"
            type="email"
            required
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            placeholder="name@codevstudio.in"
          />
          <Input
            label="Password"
            type="password"
            required
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="••••••••"
          />
          {superAdmin && (
            <Select
              label="Role"
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as UserRole)}
              options={roleOptions}
            />
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={creating}>
              Create User
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
