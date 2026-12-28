import { useEffect, useState, useCallback } from 'react';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/formatters';
import { PageHeader } from '@/components/layout';
import { DataTable, type DataTableColumn } from '@/components/data';
import { Avatar, Badge, Progress } from '@/components/ui';
import { ErrorState } from '@/components/feedback';

interface TeamMemberCap {
  id: number;
  name: string;
  email: string;
  role: string;
  capacity_hours: number;
  logged_hours: number;
  utilization_pct: number;
  hourly_rate: number;
}

export function TeamCapacityPage() {
  const [members, setMembers] = useState<TeamMemberCap[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<TeamMemberCap[]>('/team-v2/capacity');
      setMembers(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load team capacity');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const columns: DataTableColumn<TeamMemberCap>[] = [
    {
      key: 'name',
      header: 'Member',
      render: (m) => (
        <div className="flex items-center gap-3">
          <Avatar name={m.name} size="sm" />
          <div>
            <p className="font-semibold">{m.name}</p>
            <p className="text-xs text-cv-text-muted">{m.email}</p>
          </div>
        </div>
      ),
    },
    { key: 'role', header: 'Role', render: (m) => <Badge variant="primary">{m.role.toUpperCase()}</Badge> },
    {
      key: 'util',
      header: 'Utilization',
      render: (m) => (
        <div className="min-w-[160px] space-y-1">
          <div className="flex justify-between text-[11px] font-mono">
            <span>{m.logged_hours}h logged</span>
            <span className="text-cv-text-muted">{m.capacity_hours}h cap</span>
          </div>
          <Progress value={m.utilization_pct} />
        </div>
      ),
    },
    {
      key: 'rate',
      header: 'Billable Rate',
      align: 'right',
      render: (m) => <span className="font-mono text-xs">{formatCurrency(m.hourly_rate, 'INR')}/hr</span>,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Team & Capacity" subtitle="Agency squad roles, weekly hour capacity, logged timesheets, and utilization." />
      {error ? (
        <ErrorState description={error} onRetry={() => void loadData()} />
      ) : (
        <DataTable data={members} columns={columns} keyField={(m) => m.id} loading={loading} />
      )}
    </div>
  );
}
