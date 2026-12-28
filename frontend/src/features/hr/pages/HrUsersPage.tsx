import { useEffect, useState, useCallback, useMemo } from 'react';
import {
  UserPlus,
  Users as UsersIcon,
  ShieldCheck,
  SlidersHorizontal,
  Pencil,
  UserCheck,
  Lock,
  RotateCcw,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth';
import {
  isSuperAdmin,
  isAdminOrSuperAdmin,
  isProtectedSuperAdmin,
  getRoleDisplayLabel,
} from '@/lib/permissions';
import type { User } from '@/types/crm';
import { PageHeader } from '@/components/layout';
import { DataTable, type DataTableColumn } from '@/components/data';
import {
  Avatar,
  Badge,
  Button,
  Input,
  Progress,
  Select,
  StatCard,
} from '@/components/ui';
import { ErrorState } from '@/components/feedback';
import {
  UserAccessDrawer,
  UserPermissionsModal,
  type RoleDefinition,
  type CatalogModule,
} from '@/features/admin';

type QuickFilter = 'all' | 'active' | 'two_factor' | 'hr' | 'staff';

export function HrUsersPage() {
  const currentUser = useAuthStore((s) => s.user);
  const superAdmin = isSuperAdmin(currentUser);
  const adminOrAbove = isAdminOrSuperAdmin(currentUser);

  const [users, setUsers] = useState<User[]>([]);
  const [roles, setRoles] = useState<RoleDefinition[]>([]);
  const [catalog, setCatalog] = useState<CatalogModule[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [quickFilter, setQuickFilter] = useState<QuickFilter>('all');

  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [accessDrawerUser, setAccessDrawerUser] = useState<User | null>(null);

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
      } else {
        setRoles([
          {
            id: 0,
            slug: 'employee',
            name: 'Employee',
            is_system: true,
            is_active: true,
            hierarchy_level: 20,
            permissions: [],
          },
          {
            id: 0,
            slug: 'intern',
            name: 'Intern',
            is_system: true,
            is_active: true,
            hierarchy_level: 10,
            permissions: [],
          },
          {
            id: 0,
            slug: 'developer',
            name: 'Developer',
            is_system: true,
            is_active: true,
            hierarchy_level: 25,
            permissions: [],
          },
        ]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load users');
    } finally {
      setLoading(false);
    }
  }, [adminOrAbove]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const stats = useMemo(() => {
    const active = users.filter((u) => u.status === 'active').length;
    const twoFactor = users.filter((u) => Boolean(u.two_factor_enabled)).length;
    const hrCount = users.filter((u) => (u.role || '').toLowerCase().startsWith('hr')).length;
    return { total: users.length, active, twoFactor, hrCount };
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (quickFilter === 'active' && u.status !== 'active') return false;
      if (quickFilter === 'two_factor' && !u.two_factor_enabled) return false;
      if (quickFilter === 'hr' && !(u.role || '').toLowerCase().startsWith('hr')) return false;
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (statusFilter !== 'all' && u.status !== statusFilter) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        getRoleDisplayLabel(u).toLowerCase().includes(q) ||
        (u.role_name || '').toLowerCase().includes(q) ||
        (u.designation || '').toLowerCase().includes(q) ||
        (u.department || '').toLowerCase().includes(q)
      );
    });
  }, [users, searchQuery, roleFilter, statusFilter, quickFilter]);

  const hasFilters =
    searchQuery.trim() !== '' ||
    roleFilter !== 'all' ||
    statusFilter !== 'all' ||
    quickFilter !== 'all';

  const totalCatalogModules = catalog.length || 37;

  const columns: DataTableColumn<User>[] = [
    {
      key: 'name',
      header: 'User',
      sortable: true,
      sortValue: (u) => u.name.toLowerCase(),
      render: (u) => (
        <div className="flex items-center gap-3 min-w-[200px]">
          <Avatar name={u.name} size="sm" />
          <div className="min-w-0">
            <p className="font-semibold text-cv-text-primary truncate">{u.name}</p>
            <p className="text-xs text-cv-text-muted truncate">{u.email}</p>
            {(u.designation || u.department) && (
              <p className="text-[11px] text-cv-text-muted truncate">
                {[u.designation, u.department].filter(Boolean).join(' · ')}
              </p>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      sortable: true,
      sortValue: (u) => (u.role_name || u.role || '').toLowerCase(),
      render: (u) => {
        const label = u.role_name || getRoleDisplayLabel(u);
        const variant =
          u.role === 'super_admin'
            ? 'primary'
            : u.role === 'admin'
              ? 'purple'
              : (u.role || '').startsWith('hr')
                ? 'warning'
                : 'neutral';
        return <Badge variant={variant}>{label}</Badge>;
      },
    },
    {
      key: 'modules',
      header: 'Module Access',
      render: (u) => {
        const isAll = Boolean(u.effective_permissions?.includes('*'));
        const count = isAll ? totalCatalogModules : u.effective_modules?.length ?? 0;
        const pct = Math.min(100, Math.round((count / totalCatalogModules) * 100));
        return (
          <div className="min-w-[130px] space-y-1">
            <div className="flex justify-between text-[11px] font-mono">
              <span className="text-cv-text-primary font-medium">
                {isAll ? 'All modules' : `${count} modules`}
              </span>
              <span className="text-cv-text-muted">{pct}%</span>
            </div>
            <Progress value={pct} />
          </div>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      render: (u) => (
        <Badge
          variant={
            u.status === 'active'
              ? 'success'
              : u.status === 'registered'
                ? 'primary'
                : u.status === 'suspended'
                  ? 'danger'
                  : 'warning'
          }
        >
          {u.status}
        </Badge>
      ),
    },
    {
      key: 'security',
      header: '2FA',
      render: (u) => (
        <Badge variant={u.two_factor_enabled ? 'success' : 'neutral'}>
          {u.two_factor_enabled ? 'On' : 'Off'}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Access',
      align: 'right',
      render: (u) => {
        const locked =
          !adminOrAbove ||
          isProtectedSuperAdmin(u) ||
          currentUser?.id === u.id ||
          (!superAdmin && u.role === 'super_admin');
        if (locked) {
          return (
            <span className="inline-flex items-center gap-1 text-[11px] font-mono text-cv-text-muted">
              <Lock size={12} />
              {currentUser?.id === u.id ? 'You' : 'Protected'}
            </span>
          );
        }
        return (
          <div className="inline-flex items-center gap-1.5 justify-end">
            <Button
              size="sm"
              variant="outline"
              icon={<SlidersHorizontal size={13} />}
              onClick={(e) => {
                e.stopPropagation();
                setAccessDrawerUser(u);
              }}
            >
              Manage Access
            </Button>
            <Button
              size="sm"
              variant="ghost"
              title="Edit user details"
              icon={<Pencil size={13} />}
              onClick={(e) => {
                e.stopPropagation();
                setEditingUser(u);
                setUserModalOpen(true);
              }}
            />
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Users"
        subtitle="Create users with automatic role-based module access and customize exact modules and features per user."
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

      {/* Interactive KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Users"
          value={stats.total}
          icon={<UsersIcon size={18} />}
          loading={loading}
          onClick={() => setQuickFilter('all')}
          className={quickFilter === 'all' ? 'border-cv-primary-border ring-1 ring-cv-primary/20' : ''}
        />
        <StatCard
          label="Active Users"
          value={stats.active}
          icon={<UserCheck size={18} />}
          loading={loading}
          onClick={() => setQuickFilter('active')}
          className={quickFilter === 'active' ? 'border-cv-primary-border ring-1 ring-cv-primary/20' : ''}
        />
        <StatCard
          label="HR Team"
          value={stats.hrCount}
          icon={<SlidersHorizontal size={18} />}
          loading={loading}
          onClick={() => setQuickFilter('hr')}
          className={quickFilter === 'hr' ? 'border-cv-primary-border ring-1 ring-cv-primary/20' : ''}
        />
        <StatCard
          label="2FA Protected"
          value={stats.twoFactor}
          icon={<ShieldCheck size={18} />}
          loading={loading}
          onClick={() => setQuickFilter('two_factor')}
          className={quickFilter === 'two_factor' ? 'border-cv-primary-border ring-1 ring-cv-primary/20' : ''}
        />
      </div>

      {/* Search & Filter Toolbar */}
      <div className="cv-card p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-center">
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
        <div className="flex items-center justify-end gap-2">
          <span className="text-xs text-cv-text-muted font-mono">
            {filteredUsers.length} of {users.length}
          </span>
          {hasFilters && (
            <Button
              size="sm"
              variant="ghost"
              icon={<RotateCcw size={13} />}
              onClick={() => {
                setSearchQuery('');
                setRoleFilter('all');
                setStatusFilter('all');
                setQuickFilter('all');
              }}
            >
              Reset
            </Button>
          )}
        </div>
      </div>

      {error ? (
        <ErrorState description={error} onRetry={() => void loadData()} />
      ) : (
        <DataTable
          data={filteredUsers}
          columns={columns}
          keyField={(u) => u.id}
          loading={loading}
          emptyTitle="No matching users"
          emptyDescription="Add a user or clear your filters to see all team members."
        />
      )}

      {/* Create / Edit User Modal (role selects default modules automatically) */}
      <UserPermissionsModal
        open={userModalOpen}
        onClose={() => setUserModalOpen(false)}
        onSaved={() => void loadData()}
        editingUser={editingUser}
        roles={roles}
        catalog={catalog}
      />

      {/* Dedicated Right-Side Dynamic Access Drawer */}
      <UserAccessDrawer
        open={Boolean(accessDrawerUser)}
        onClose={() => setAccessDrawerUser(null)}
        onSaved={() => void loadData()}
        user={accessDrawerUser}
        catalog={catalog}
      />
    </div>
  );
}
