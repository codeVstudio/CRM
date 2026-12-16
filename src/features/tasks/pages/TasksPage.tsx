import { useEffect, useState, useCallback, useMemo } from 'react';
import { Plus, CheckCircle2, Clock } from 'lucide-react';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/formatters';
import type { TaskItem } from '@/types/crm';
import { PageHeader } from '@/components/layout';
import { DataTable, FilterBar, type DataTableColumn } from '@/components/data';
import { Button, Input, Select, Modal, StatusBadge, Badge, useToastStore } from '@/components/ui';
import { ErrorState } from '@/components/feedback';

export function TasksPage() {
  const pushToast = useToastStore((s) => s.push);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [createOpen, setCreateOpen] = useState(false);

  const [form, setForm] = useState({
    title: '',
    priority: 'high',
    due_date: '',
    recurrence: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<TaskItem[]>('/tasks-v2');
      setTasks(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load tasks');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (!q) return true;
      return t.title.toLowerCase().includes(q);
    });
  }, [tasks, search, statusFilter]);

  const toggleDone = async (task: TaskItem) => {
    const next = task.status === 'done' ? 'todo' : 'done';
    setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, status: next } : t)));
    await api.patch(`/tasks-v2/${task.id}`, { status: next });
    pushToast({ title: next === 'done' ? 'Task completed' : 'Task reopened', variant: 'success' });
  };

  const columns: DataTableColumn<TaskItem>[] = [
    {
      key: 'done',
      header: '',
      render: (t) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            void toggleDone(t);
          }}
          aria-label="Toggle task status"
          className="text-cv-text-muted hover:text-cv-success cursor-pointer"
        >
          <CheckCircle2 size={17} className={t.status === 'done' ? 'text-cv-success' : ''} />
        </button>
      ),
    },
    {
      key: 'title',
      header: 'Task',
      sortable: true,
      sortValue: (t) => t.title,
      render: (t) => (
        <div>
          <p className={t.status === 'done' ? 'line-through text-cv-text-muted' : 'font-medium text-cv-text-primary'}>
            {t.title}
          </p>
          {t.recurrence && (
            <p className="text-[11px] font-mono text-cv-primary">Repeats: {t.recurrence}</p>
          )}
        </div>
      ),
    },
    {
      key: 'priority',
      header: 'Priority',
      render: (t) => (
        <Badge variant={t.priority === 'urgent' ? 'danger' : t.priority === 'high' ? 'warning' : 'neutral'}>
          {t.priority}
        </Badge>
      ),
    },
    {
      key: 'due_date',
      header: 'Due Date',
      render: (t) => (
        <span className="inline-flex items-center gap-1 text-xs font-mono text-cv-text-secondary">
          <Clock size={12} />
          {formatDate(t.due_date)}
        </span>
      ),
    },
    {
      key: 'assignee',
      header: 'Assignee',
      render: (t) => <span className="text-xs text-cv-text-secondary">{t.assignee_name || 'Unassigned'}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (t) => <StatusBadge status={t.status} />,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tasks"
        subtitle="Personal and team deliverables, follow-up reminders, and recurring tasks."
        actions={
          <Button size="sm" icon={<Plus size={14} />} onClick={() => setCreateOpen(true)}>
            Add Task
          </Button>
        }
      />

      <FilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search tasks..."
        filters={[
          {
            label: 'Status',
            value: statusFilter,
            onChange: setStatusFilter,
            options: [
              { label: 'All Statuses', value: 'all' },
              { label: 'To Do', value: 'todo' },
              { label: 'In Progress', value: 'in_progress' },
              { label: 'Done', value: 'done' },
            ],
          },
        ]}
      />

      {error ? (
        <ErrorState description={error} onRetry={() => void loadData()} />
      ) : (
        <DataTable data={filtered} columns={columns} keyField={(t) => t.id} loading={loading} />
      )}

      <Modal isOpen={createOpen} onClose={() => setCreateOpen(false)} title="Create Task">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await api.post('/tasks-v2', {
              title: form.title,
              priority: form.priority,
              due_date: form.due_date ? new Date(form.due_date).toISOString() : null,
              recurrence: form.recurrence || null,
            });
            setCreateOpen(false);
            setForm({ title: '', priority: 'high', due_date: '', recurrence: '' });
            pushToast({ title: 'Task created', variant: 'success' });
            void loadData();
          }}
          className="space-y-4"
        >
          <Input label="Title" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="Priority"
              value={form.priority}
              onChange={(e) => setForm({ ...form, priority: e.target.value })}
              options={[
                { label: 'Low', value: 'low' },
                { label: 'Medium', value: 'medium' },
                { label: 'High', value: 'high' },
                { label: 'Urgent', value: 'urgent' },
              ]}
            />
            <Input label="Due Date" type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} />
          </div>
          <Select
            label="Recurrence"
            value={form.recurrence}
            onChange={(e) => setForm({ ...form, recurrence: e.target.value })}
            options={[
              { label: 'One-time', value: '' },
              { label: 'Weekly', value: 'weekly' },
              { label: 'Monthly', value: 'monthly' },
            ]}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit">Create Task</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
