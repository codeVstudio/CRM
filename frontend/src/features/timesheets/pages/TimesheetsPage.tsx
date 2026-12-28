import { useEffect, useState, useCallback, useMemo } from 'react';
import { Plus, Download, Clock, CheckCircle2, Trash2, Edit2 } from 'lucide-react';
import { api, apiUrl } from '@/lib/api';
import { formatDate } from '@/lib/formatters';
import { useAuthStore } from '@/store/auth';
import { PageHeader } from '@/components/layout';
import { DataTable, type DataTableColumn } from '@/components/data';
import {
  Button,
  Input,
  Select,
  Textarea,
  Switch,
  Badge,
  Modal,
  StatCard,
  useToastStore,
} from '@/components/ui';
import { ErrorState, ConfirmDialog } from '@/components/feedback';

interface TimesheetEntry {
  id: number;
  project_id: number;
  project_name: string;
  task_id?: number | null;
  task_title?: string | null;
  user_id: number;
  user_name: string;
  hours: number;
  billable: boolean;
  notes: string;
  logged_date: string;
}

interface TimesheetResponse {
  entries: TimesheetEntry[];
  can_view_all: boolean;
  summary: {
    total_hours: number;
    billable_hours: number;
    non_billable_hours: number;
    entry_count: number;
  };
}

interface ProjectOption {
  id: number;
  title: string;
}

interface TaskOption {
  id: number;
  title: string;
  project_id?: number | null;
}

interface UserOption {
  id: number;
  name: string;
}

export function TimesheetsPage() {
  const pushToast = useToastStore((s) => s.push);
  const currentUser = useAuthStore((s) => s.user);
  const token = useAuthStore((s) => s.token);

  const [data, setData] = useState<TimesheetResponse | null>(null);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [tasks, setTasks] = useState<TaskOption[]>([]);
  const [users, setUsers] = useState<UserOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [projectFilter, setProjectFilter] = useState('');
  const [userFilter, setUserFilter] = useState('');

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TimesheetEntry | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<TimesheetEntry | null>(null);

  const [formProjectId, setFormProjectId] = useState('');
  const [formTaskId, setFormTaskId] = useState('');
  const [formDate, setFormDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [formHours, setFormHours] = useState('2');
  const [formBillable, setFormBillable] = useState(true);
  const [formNotes, setFormNotes] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (startDate) qs.set('start_date', startDate);
      if (endDate) qs.set('end_date', endDate);
      if (projectFilter) qs.set('project_id', projectFilter);
      if (userFilter) qs.set('user_id', userFilter);
      const qStr = qs.toString() ? `?${qs.toString()}` : '';

      const res = await api.get<TimesheetResponse>(`/timesheets${qStr}`);
      setData(res);

      const [projRes, taskRes] = await Promise.all([
        api.get<ProjectOption[]>('/projects-v2').catch(() => [] as ProjectOption[]),
        api.get<TaskOption[]>('/tasks-v2').catch(() => [] as TaskOption[]),
      ]);
      setProjects(projRes);
      setTasks(taskRes);

      if (res.can_view_all) {
        api
          .get<UserOption[]>('/users')
          .then((u) => setUsers(u))
          .catch(() => setUsers([]));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load timesheets');
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, projectFilter, userFilter]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredTasks = useMemo(() => {
    if (!formProjectId) return tasks;
    return tasks.filter((t) => !t.project_id || String(t.project_id) === formProjectId);
  }, [tasks, formProjectId]);

  const openCreate = () => {
    setEditing(null);
    setFormProjectId(projects[0] ? String(projects[0].id) : '');
    setFormTaskId('');
    setFormDate(new Date().toISOString().slice(0, 10));
    setFormHours('2');
    setFormBillable(true);
    setFormNotes('');
    setModalOpen(true);
  };

  const openEdit = (entry: TimesheetEntry) => {
    setEditing(entry);
    setFormProjectId(String(entry.project_id));
    setFormTaskId(entry.task_id ? String(entry.task_id) : '');
    setFormDate((entry.logged_date || '').slice(0, 10));
    setFormHours(String(entry.hours));
    setFormBillable(entry.billable);
    setFormNotes(entry.notes || '');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formProjectId) {
      pushToast({ title: 'Please select a project', variant: 'error' });
      return;
    }
    setSaving(true);
    try {
      const payload = {
        project_id: Number(formProjectId),
        task_id: formTaskId ? Number(formTaskId) : null,
        hours: Number(formHours),
        billable: formBillable,
        notes: formNotes.trim() || null,
        logged_date: formDate || undefined,
      };
      if (editing) {
        await api.patch(`/timesheets/${editing.id}`, payload);
        pushToast({ title: 'Timesheet entry updated', variant: 'success' });
      } else {
        await api.post('/timesheets', payload);
        pushToast({ title: 'Time logged successfully', variant: 'success' });
      }
      setModalOpen(false);
      void loadData();
    } catch (err) {
      pushToast({
        title: err instanceof Error ? err.message : 'Failed to save time entry',
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    try {
      await api.delete(`/timesheets/${deleting.id}`);
      pushToast({ title: 'Timesheet entry deleted', variant: 'info' });
      setDeleting(null);
      void loadData();
    } catch (err) {
      pushToast({
        title: err instanceof Error ? err.message : 'Failed to delete entry',
        variant: 'error',
      });
    }
  };

  const handleExportCsv = async () => {
    const qs = new URLSearchParams();
    if (startDate) qs.set('start_date', startDate);
    if (endDate) qs.set('end_date', endDate);
    if (projectFilter) qs.set('project_id', projectFilter);
    if (userFilter) qs.set('user_id', userFilter);
    const res = await fetch(apiUrl(`/timesheets/export-csv${qs.toString() ? `?${qs.toString()}` : ''}`), {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
      pushToast({ title: 'Failed to export CSV', variant: 'error' });
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'codevstudio-timesheets.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const columns: DataTableColumn<TimesheetEntry>[] = [
    {
      key: 'date',
      header: 'Date',
      render: (r) => <span className="font-mono text-xs text-cv-text-secondary">{formatDate(r.logged_date)}</span>,
    },
    ...(data?.can_view_all
      ? [
          {
            key: 'member',
            header: 'Member',
            render: (r: TimesheetEntry) => <span className="font-medium text-cv-text-primary">{r.user_name}</span>,
          },
        ]
      : []),
    {
      key: 'project',
      header: 'Project / Task',
      render: (r) => (
        <div>
          <p className="font-semibold text-cv-text-primary">{r.project_name}</p>
          {r.task_title && <p className="text-xs text-cv-text-muted">{r.task_title}</p>}
        </div>
      ),
    },
    {
      key: 'hours',
      header: 'Hours',
      align: 'right',
      render: (r) => <span className="font-mono font-semibold text-cv-text-primary">{r.hours}h</span>,
    },
    {
      key: 'billable',
      header: 'Type',
      render: (r) => (
        <Badge variant={r.billable ? 'success' : 'neutral'}>
          {r.billable ? 'Billable' : 'Non-billable'}
        </Badge>
      ),
    },
    {
      key: 'notes',
      header: 'Notes',
      render: (r) => <span className="text-xs text-cv-text-secondary line-clamp-2">{r.notes || '—'}</span>,
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (r) => {
        const canModify = r.user_id === currentUser?.id || data?.can_view_all;
        if (!canModify) return null;
        return (
          <div className="inline-flex items-center gap-1">
            <Button size="sm" variant="ghost" icon={<Edit2 size={13} />} onClick={() => openEdit(r)} />
            <Button size="sm" variant="ghost" icon={<Trash2 size={13} className="text-cv-danger" />} onClick={() => setDeleting(r)} />
          </div>
        );
      },
    },
  ];

  const summary = data?.summary;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Timesheets"
        subtitle="Log daily hours against projects and tasks, track billable work, and export reports."
        actions={
          <>
            <Button size="sm" variant="outline" icon={<Download size={14} />} onClick={() => void handleExportCsv()}>
              Export CSV
            </Button>
            <Button size="sm" icon={<Plus size={14} />} onClick={openCreate}>
              Log Time
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Hours" value={`${summary?.total_hours ?? 0}h`} icon={<Clock size={18} />} loading={loading} />
        <StatCard label="Billable Hours" value={`${summary?.billable_hours ?? 0}h`} icon={<CheckCircle2 size={18} />} loading={loading} />
        <StatCard label="Non-Billable" value={`${summary?.non_billable_hours ?? 0}h`} loading={loading} />
        <StatCard label="Entries" value={summary?.entry_count ?? 0} loading={loading} />
      </div>

      <div className="cv-card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <Input type="date" label="From Date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        <Input type="date" label="To Date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
        <Select
          label="Project"
          value={projectFilter}
          onChange={(e) => setProjectFilter(e.target.value)}
          options={[
            { label: 'All Projects', value: '' },
            ...projects.map((p) => ({ label: p.title, value: String(p.id) })),
          ]}
        />
        {data?.can_view_all ? (
          <Select
            label="Team Member"
            value={userFilter}
            onChange={(e) => setUserFilter(e.target.value)}
            options={[
              { label: 'All Members', value: '' },
              ...users.map((u) => ({ label: u.name, value: String(u.id) })),
            ]}
          />
        ) : (
          <div className="flex items-end">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                setStartDate('');
                setEndDate('');
                setProjectFilter('');
              }}
            >
              Reset Filters
            </Button>
          </div>
        )}
      </div>

      {error ? (
        <ErrorState description={error} onRetry={() => void loadData()} />
      ) : (
        <DataTable
          data={data?.entries ?? []}
          columns={columns}
          keyField={(r) => r.id}
          loading={loading}
          emptyTitle="No timesheet entries yet"
          emptyDescription="Click 'Log Time' to record your hours against a project or task."
        />
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Timesheet Entry' : 'Log Time'}
        description="Hours logged as billable automatically update project cost and team utilization."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <Select
            label="Project"
            required
            value={formProjectId}
            onChange={(e) => setFormProjectId(e.target.value)}
            options={[
              { label: 'Select project...', value: '' },
              ...projects.map((p) => ({ label: p.title, value: String(p.id) })),
            ]}
          />
          <Select
            label="Task (optional)"
            value={formTaskId}
            onChange={(e) => setFormTaskId(e.target.value)}
            options={[
              { label: 'No specific task', value: '' },
              ...filteredTasks.map((t) => ({ label: t.title, value: String(t.id) })),
            ]}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input type="date" label="Date" required value={formDate} onChange={(e) => setFormDate(e.target.value)} />
            <Input
              label="Hours"
              type="number"
              step="0.25"
              min="0.25"
              max="24"
              required
              value={formHours}
              onChange={(e) => setFormHours(e.target.value)}
            />
          </div>
          <Switch checked={formBillable} onChange={setFormBillable} label="Billable time" />
          <Textarea
            label="Work Summary / Notes"
            value={formNotes}
            onChange={(e) => setFormNotes(e.target.value)}
            placeholder="What did you work on?"
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? 'Update Entry' : 'Log Hours'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => void handleDelete()}
        title="Delete Timesheet Entry"
        description={`Delete ${deleting?.hours ?? 0}h logged on ${deleting?.project_name ?? ''}? This adjusts project actual cost.`}
        confirmText="Delete"
        danger
      />
    </div>
  );
}
