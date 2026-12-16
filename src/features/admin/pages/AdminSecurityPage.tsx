import { useEffect, useState, useCallback } from 'react';
import { Key, Download, Database, Plus } from 'lucide-react';
import { api } from '@/lib/api';
import { formatRelativeTime } from '@/lib/formatters';
import type { User, UserRole } from '@/types/crm';
import { PageHeader } from '@/components/layout';
import { DataTable, type DataTableColumn } from '@/components/data';
import { Button, Input, Select, Tabs, Badge, useToastStore } from '@/components/ui';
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
  const pushToast = useToastStore((s) => s.push);
  const [tab, setTab] = useState('users');
  const [users, setUsers] = useState<User[]>([]);
  const [logs, setLogs] = useState<AuditLogRow[]>([]);
  const [keys, setKeys] = useState<ApiKeyRow[]>([]);
  const [newKeyName, setNewKeyName] = useState('');
  const [createdSecret, setCreatedSecret] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [uRes, lRes, kRes] = await Promise.all([
        api.get<User[]>('/users'),
        api.get<AuditLogRow[]>('/admin/audit-logs'),
        api.get<ApiKeyRow[]>('/admin/api-keys'),
      ]);
      setUsers(uRes);
      setLogs(lRes);
      setKeys(kRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admin access required');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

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
      render: (u) => (
        <Select
          value={u.role || (u.is_admin ? 'admin' : 'client')}
          onChange={async (e) => {
            const role = e.target.value as UserRole;
            await api.patch(`/admin/users/${u.id}/role`, { role });
            pushToast({ title: `Updated ${u.name} to ${role}`, variant: 'success' });
            void loadData();
          }}
          options={[
            { label: 'Admin', value: 'admin' },
            { label: 'Sales', value: 'sales' },
            { label: 'PM', value: 'pm' },
            { label: 'Developer', value: 'developer' },
            { label: 'Finance', value: 'finance' },
            { label: 'Client', value: 'client' },
          ]}
        />
      ),
    },
    { key: 'status', header: 'Status', render: (u) => <Badge variant={u.status === 'active' ? 'success' : 'warning'}>{u.status}</Badge> },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin, RBAC & Security"
        subtitle="6-role permissions matrix, immutable audit logs, API keys, data export, and workspace backups."
        actions={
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
        }
      />

      <Tabs
        activeTab={tab}
        onChange={setTab}
        tabs={[
          { id: 'users', label: 'Users & Roles', badge: users.length },
          { id: 'audit', label: 'Audit Logs', badge: logs.length },
          { id: 'keys', label: 'API Keys', badge: keys.length },
        ]}
      />

      {error ? (
        <ErrorState description={error} onRetry={() => void loadData()} />
      ) : tab === 'users' ? (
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
            <div className="p-3.5 rounded-xl bg-cv-primary-light border border-cv-primary-border text-xs font-mono">
              Copy secret now (shown once): <strong>{createdSecret}</strong>
            </div>
          )}

          <DataTable
            data={keys}
            keyField={(k) => k.id}
            columns={[
              { key: 'name', header: 'Key Name', render: (k) => <span className="inline-flex items-center gap-2 font-semibold"><Key size={13} />{k.name}</span> },
              { key: 'prefix', header: 'Prefix', render: (k) => <span className="font-mono text-xs">{k.key_prefix}...</span> },
              { key: 'active', header: 'Status', render: (k) => <Badge variant={k.is_active ? 'success' : 'danger'}>{k.is_active ? 'Active' : 'Revoked'}</Badge> },
            ]}
          />
        </div>
      )}
    </div>
  );
}
