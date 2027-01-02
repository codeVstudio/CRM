import { Fragment, useEffect, useState, useCallback, useMemo } from 'react';
import { Plus, CheckCircle2, Clock, CornerDownRight, ListChecks } from 'lucide-react';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/formatters';
import { resolveRole } from '@/lib/permissions';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/store/auth';
import type { TaskItem } from '@/types/crm';
import { PageHeader } from '@/components/layout';
import { FilterBar } from '@/components/data';
import { Button, Input, Select, Modal, Badge, Skeleton, useToastStore } from '@/components/ui';
import { EmptyState, ErrorState } from '@/components/feedback';

const STATUS_OPTIONS = [
  { label: 'To Do', value: 'todo' },
  { label: 'In Progress', value: 'in_progress' },
  { label: 'Done', value: 'done' },
];

const PRIORITY_OPTIONS = [
  { label: 'Low', value: 'low' },
  { label: 'Medium', value: 'medium' },
  { label: 'High', value: 'high' },
  { label: 'Urgent', value: 'urgent' },
];

function priorityVariant(priority: string): 'danger' | 'warning' | 'neutral' {
  if (priority === 'urgent') return 'danger';
  if (priority === 'high') return 'warning';
  return 'neutral';
}

function statusSelectClasses(status: string): string {
  if (status === 'done') {
    return 'bg-emerald-500/10 text-emerald-700 border-emerald-500/30 dark:text-emerald-300';
  }
  if (status === 'in_progress') {
    return 'bg-blue-500/10 text-blue-700 border-blue-500/30 dark:text-sky-300';
  }
  return 'bg-cv-surface-subtle text-cv-text-secondary border-cv-border';
}

interface TaskGroup {
  parent: TaskItem;
  subtasks: TaskItem[];
  totalSubtasks: number;
  doneSubtasks: number;
}

export function TasksPage() {
  const pushToast = useToastStore((s) => s.push);
  const currentUser = useAuthStore((s) => s.user);
  const canCreateTopLevel = resolveRole(currentUser) !== 'user';

  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    title: '',
    priority: 'high',
    due_date: '',
    recurrence: '',
  });

  const [subtaskParent, setSubtaskParent] = useState<TaskItem | null>(null);
  const [creatingSubtask, setCreatingSubtask] = useState(false);
  const [subtaskForm, setSubtaskForm] = useState({
    title: '',
    priority: 'medium',
    due_date: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<TaskItem[]>('/tasks-v2');
      setTasks(Array.isArray(res) ? res : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load tasks');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const { groups, orphans } = useMemo(() => {
    const q = search.trim().toLowerCase();
    const matchesFilters = (t: TaskItem): boolean => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        (t.parent_title ? t.parent_title.toLowerCase().includes(q) : false)
      );
    };

    const byId = new Map<number, TaskItem>();
    const subtasksByParent = new Map<number, TaskItem[]>();

    for (const t of tasks) {
      byId.set(t.id, t);
      if (t.parent_task_id != null) {
        const list = subtasksByParent.get(t.parent_task_id) ?? [];
        list.push(t);
        subtasksByParent.set(t.parent_task_id, list);
      }
    }

    const parentGroups: TaskGroup[] = [];
    for (const t of tasks) {
      if (t.parent_task_id != null) continue;
      const allSubs = (subtasksByParent.get(t.id) ?? t.subtasks ?? []).slice().sort((a, b) => {
        return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      });
      const parentMatches = matchesFilters(t);
      const matchingSubs = allSubs.filter(matchesFilters);

      if (parentMatches || matchingSubs.length > 0) {
        const visibleSubs =
          statusFilter === 'all' && !q
            ? allSubs
            : parentMatches && matchingSubs.length === 0
              ? allSubs
              : matchingSubs;
        parentGroups.push({
          parent: t,
          subtasks: visibleSubs,
          totalSubtasks: allSubs.length,
          doneSubtasks: allSubs.filter((s) => s.status === 'done').length,
        });
      }
    }

    const orphanRows = tasks.filter(
      (t) => t.parent_task_id != null && !byId.has(t.parent_task_id) && matchesFilters(t)
    );

    return { groups: parentGroups, orphans: orphanRows };
  }, [tasks, search, statusFilter]);

  const updateStatus = async (task: TaskItem, nextStatus: string) => {
    const prevStatus = task.status;
    if (nextStatus === prevStatus) return;

    setTasks((prev) =>
      prev.map((t) => {
        if (t.id === task.id) return { ...t, status: nextStatus };
        if (t.subtasks && t.subtasks.some((s) => s.id === task.id)) {
          return {
            ...t,
            subtasks: t.subtasks.map((s) => (s.id === task.id ? { ...s, status: nextStatus } : s)),
          };
        }
        return t;
      })
    );

    try {
      await api.patch(`/tasks-v2/${task.id}`, { status: nextStatus });
      pushToast({
        title:
          nextStatus === 'done'
            ? task.parent_task_id
              ? 'Subtask completed'
              : 'Task completed'
            : 'Status updated',
        variant: 'success',
      });
    } catch (err) {
      setTasks((prev) =>
        prev.map((t) => {
          if (t.id === task.id) return { ...t, status: prevStatus };
          if (t.subtasks && t.subtasks.some((s) => s.id === task.id)) {
            return {
              ...t,
              subtasks: t.subtasks.map((s) =>
                s.id === task.id ? { ...s, status: prevStatus } : s
              ),
            };
          }
          return t;
        })
      );
      pushToast({
        title: err instanceof Error ? err.message : 'Failed to update status',
        variant: 'error',
      });
    }
  };

  const toggleDone = (task: TaskItem) => {
    const next = task.status === 'done' ? 'todo' : 'done';
    void updateStatus(task, next);
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    setCreating(true);
    try {
      await api.post('/tasks-v2', {
        title: form.title.trim(),
        priority: form.priority,
        due_date: form.due_date ? new Date(form.due_date).toISOString() : null,
        recurrence: form.recurrence || null,
      });
      setCreateOpen(false);
      setForm({ title: '', priority: 'high', due_date: '', recurrence: '' });
      pushToast({ title: 'Task created', variant: 'success' });
      void loadData();
    } catch (err) {
      pushToast({
        title: err instanceof Error ? err.message : 'Failed to create task',
        variant: 'error',
      });
    } finally {
      setCreating(false);
    }
  };

  const handleCreateSubtask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subtaskParent || !subtaskForm.title.trim()) return;
    setCreatingSubtask(true);
    try {
      await api.post('/tasks-v2', {
        title: subtaskForm.title.trim(),
        priority: subtaskForm.priority,
        due_date: subtaskForm.due_date ? new Date(subtaskForm.due_date).toISOString() : null,
        parent_task_id: subtaskParent.id,
      });
      setSubtaskParent(null);
      setSubtaskForm({ title: '', priority: 'medium', due_date: '' });
      pushToast({ title: 'Subtask added', variant: 'success' });
      void loadData();
    } catch (err) {
      pushToast({
        title: err instanceof Error ? err.message : 'Failed to add subtask',
        variant: 'error',
      });
    } finally {
      setCreatingSubtask(false);
    }
  };

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title={canCreateTopLevel ? 'Tasks' : 'My Tasks'}
        subtitle={
          canCreateTopLevel
            ? 'Personal and team deliverables, follow-up reminders, recurring tasks, and subtasks.'
            : 'Main tasks assigned to you. Break work down with subtasks and track progress into your Daily Standup.'
        }
        actions={
          canCreateTopLevel ? (
            <Button size="sm" icon={<Plus size={14} />} onClick={() => setCreateOpen(true)}>
              Add Task
            </Button>
          ) : undefined
        }
      />

      <FilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search tasks or subtasks..."
        filters={[
          {
            label: 'Status',
            value: statusFilter,
            onChange: setStatusFilter,
            options: [{ label: 'All Statuses', value: 'all' }, ...STATUS_OPTIONS],
          },
        ]}
      />

      {error ? (
        <ErrorState description={error} onRetry={() => void loadData()} />
      ) : loading ? (
        <div className="cv-card rounded-2xl p-5 space-y-3">
          {Array.from({ length: 5 }).map((_, idx) => (
            <Skeleton key={idx} className="h-11 w-full rounded-xl" />
          ))}
        </div>
      ) : groups.length === 0 && orphans.length === 0 ? (
        <div className="cv-card rounded-2xl p-10">
          <EmptyState
            icon={<ListChecks size={26} />}
            title="No tasks found"
            description={
              canCreateTopLevel
                ? 'Create a main task or adjust your filters to see deliverables.'
                : 'No tasks are currently assigned to you matching the active filters.'
            }
          />
        </div>
      ) : (
        <div className="cv-card rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-cv-border bg-cv-surface-subtle/60 text-[11px] font-semibold uppercase tracking-wider text-cv-text-muted">
                  <th className="w-10 px-4 py-3" />
                  <th className="px-4 py-3">Task / Subtasks</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">Due Date</th>
                  <th className="px-4 py-3">Assignee</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cv-border/60">
                {groups.map(({ parent, subtasks, totalSubtasks, doneSubtasks }) => (
                  <Fragment key={parent.id}>
                    <tr className="hover:bg-cv-surface-hover/50 transition-colors">
                      <td className="px-4 py-3.5 align-middle">
                        <button
                          type="button"
                          onClick={() => toggleDone(parent)}
                          aria-label={`Toggle ${parent.title}`}
                          className="text-cv-text-muted hover:text-cv-success cursor-pointer"
                        >
                          <CheckCircle2
                            size={17}
                            className={parent.status === 'done' ? 'text-cv-success' : ''}
                          />
                        </button>
                      </td>
                      <td className="px-4 py-3.5 align-middle">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={cn(
                              'text-sm',
                              parent.status === 'done'
                                ? 'line-through text-cv-text-muted'
                                : 'font-semibold text-cv-text-primary'
                            )}
                          >
                            {parent.title}
                          </span>
                          {totalSubtasks > 0 && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono bg-cv-primary-light text-cv-primary border border-cv-primary-border/60">
                              <ListChecks size={11} />
                              {doneSubtasks}/{totalSubtasks}
                            </span>
                          )}
                        </div>
                        {parent.recurrence && (
                          <p className="text-[11px] font-mono text-cv-primary mt-0.5">
                            Repeats: {parent.recurrence}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5 align-middle">
                        <Badge variant={priorityVariant(parent.priority)}>{parent.priority}</Badge>
                      </td>
                      <td className="px-4 py-3.5 align-middle whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 text-xs font-mono text-cv-text-secondary">
                          <Clock size={12} />
                          {formatDate(parent.due_date)}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 align-middle">
                        <span className="text-xs text-cv-text-secondary">
                          {parent.assignee_name || 'Unassigned'}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 align-middle">
                        <select
                          aria-label={`Status for ${parent.title}`}
                          value={parent.status}
                          onChange={(e) => void updateStatus(parent, e.target.value)}
                          className={cn(
                            'px-2.5 py-1 rounded-full text-[11px] font-semibold border focus:outline-none focus:ring-1 focus:ring-cv-primary cursor-pointer',
                            statusSelectClasses(parent.status)
                          )}
                        >
                          {STATUS_OPTIONS.map((opt) => (
                            <option
                              key={opt.value}
                              value={opt.value}
                              className="bg-cv-surface-solid text-cv-text-primary"
                            >
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3.5 align-middle text-right whitespace-nowrap">
                        <Button
                          size="sm"
                          variant="ghost"
                          icon={<Plus size={13} />}
                          onClick={() => {
                            setSubtaskParent(parent);
                            setSubtaskForm({ title: '', priority: 'medium', due_date: '' });
                          }}
                        >
                          Add Subtask
                        </Button>
                      </td>
                    </tr>

                    {subtasks.map((sub) => (
                      <tr
                        key={sub.id}
                        className="bg-cv-surface-subtle/35 hover:bg-cv-surface-hover/40 transition-colors"
                      >
                        <td className="px-4 py-2.5 align-middle">
                          <div className="flex justify-end pr-0.5 text-cv-text-muted/70">
                            <CornerDownRight size={14} />
                          </div>
                        </td>
                        <td className="px-4 py-2.5 align-middle">
                          <div className="flex items-center gap-2.5 pl-4 border-l-2 border-cv-primary/35">
                            <button
                              type="button"
                              onClick={() => toggleDone(sub)}
                              aria-label={`Toggle ${sub.title}`}
                              className="text-cv-text-muted hover:text-cv-success cursor-pointer shrink-0"
                            >
                              <CheckCircle2
                                size={15}
                                className={sub.status === 'done' ? 'text-cv-success' : ''}
                              />
                            </button>
                            <span
                              className={cn(
                                'text-xs',
                                sub.status === 'done'
                                  ? 'line-through text-cv-text-muted'
                                  : 'font-medium text-cv-text-primary'
                              )}
                            >
                              {sub.title}
                            </span>
                            <span className="text-[10px] font-mono uppercase tracking-wide text-cv-text-muted">
                              Subtask
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-2.5 align-middle">
                          <Badge variant={priorityVariant(sub.priority)}>{sub.priority}</Badge>
                        </td>
                        <td className="px-4 py-2.5 align-middle whitespace-nowrap">
                          <span className="inline-flex items-center gap-1 text-[11px] font-mono text-cv-text-secondary">
                            <Clock size={11} />
                            {formatDate(sub.due_date)}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 align-middle">
                          <span className="text-[11px] text-cv-text-secondary">
                            {sub.assignee_name || 'Unassigned'}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 align-middle">
                          <select
                            aria-label={`Status for subtask ${sub.title}`}
                            value={sub.status}
                            onChange={(e) => void updateStatus(sub, e.target.value)}
                            className={cn(
                              'px-2.5 py-0.5 rounded-full text-[11px] font-semibold border focus:outline-none focus:ring-1 focus:ring-cv-primary cursor-pointer',
                              statusSelectClasses(sub.status)
                            )}
                          >
                            {STATUS_OPTIONS.map((opt) => (
                              <option
                                key={opt.value}
                                value={opt.value}
                                className="bg-cv-surface-solid text-cv-text-primary"
                              >
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-4 py-2.5 align-middle text-right text-[11px] text-cv-text-muted">
                          —
                        </td>
                      </tr>
                    ))}
                  </Fragment>
                ))}

                {orphans.map((sub) => (
                  <tr
                    key={sub.id}
                    className="bg-cv-surface-subtle/35 hover:bg-cv-surface-hover/40 transition-colors"
                  >
                    <td className="px-4 py-3 align-middle">
                      <button
                        type="button"
                        onClick={() => toggleDone(sub)}
                        aria-label={`Toggle ${sub.title}`}
                        className="text-cv-text-muted hover:text-cv-success cursor-pointer"
                      >
                        <CheckCircle2
                          size={16}
                          className={sub.status === 'done' ? 'text-cv-success' : ''}
                        />
                      </button>
                    </td>
                    <td className="px-4 py-3 align-middle">
                      <div className="space-y-0.5">
                        {sub.parent_title && (
                          <p className="text-[10px] font-mono text-cv-text-muted">
                            {sub.parent_title}
                          </p>
                        )}
                        <p
                          className={cn(
                            'text-xs font-medium',
                            sub.status === 'done'
                              ? 'line-through text-cv-text-muted'
                              : 'text-cv-text-primary'
                          )}
                        >
                          {sub.title}
                        </p>
                      </div>
                    </td>
                    <td className="px-4 py-3 align-middle">
                      <Badge variant={priorityVariant(sub.priority)}>{sub.priority}</Badge>
                    </td>
                    <td className="px-4 py-3 align-middle whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 text-xs font-mono text-cv-text-secondary">
                        <Clock size={12} />
                        {formatDate(sub.due_date)}
                      </span>
                    </td>
                    <td className="px-4 py-3 align-middle">
                      <span className="text-xs text-cv-text-secondary">
                        {sub.assignee_name || 'Unassigned'}
                      </span>
                    </td>
                    <td className="px-4 py-3 align-middle">
                      <select
                        aria-label={`Status for ${sub.title}`}
                        value={sub.status}
                        onChange={(e) => void updateStatus(sub, e.target.value)}
                        className={cn(
                          'px-2.5 py-1 rounded-full text-[11px] font-semibold border focus:outline-none focus:ring-1 focus:ring-cv-primary cursor-pointer',
                          statusSelectClasses(sub.status)
                        )}
                      >
                        {STATUS_OPTIONS.map((opt) => (
                          <option
                            key={opt.value}
                            value={opt.value}
                            className="bg-cv-surface-solid text-cv-text-primary"
                          >
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3 align-middle text-right text-[11px] text-cv-text-muted">
                      —
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {canCreateTopLevel && (
        <Modal isOpen={createOpen} onClose={() => setCreateOpen(false)} title="Create Task">
          <form onSubmit={(e) => void handleCreateTask(e)} className="space-y-4">
            <Input
              label="Title"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Select
                label="Priority"
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
                options={PRIORITY_OPTIONS}
              />
              <Input
                label="Due Date"
                type="date"
                value={form.due_date}
                onChange={(e) => setForm({ ...form, due_date: e.target.value })}
              />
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
              <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={creating}>
                Create Task
              </Button>
            </div>
          </form>
        </Modal>
      )}

      <Modal
        isOpen={Boolean(subtaskParent)}
        onClose={() => setSubtaskParent(null)}
        title="Add Subtask"
      >
        <form onSubmit={(e) => void handleCreateSubtask(e)} className="space-y-4">
          {subtaskParent && (
            <div className="p-3 rounded-xl bg-cv-surface-subtle border border-cv-border text-xs">
              <p className="text-[10px] uppercase tracking-wider text-cv-text-muted">Parent Task</p>
              <p className="font-semibold text-cv-text-primary mt-0.5">{subtaskParent.title}</p>
            </div>
          )}
          <Input
            label="Subtask Title"
            required
            placeholder="e.g. Build login validation helper"
            value={subtaskForm.title}
            onChange={(e) => setSubtaskForm({ ...subtaskForm, title: e.target.value })}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="Priority"
              value={subtaskForm.priority}
              onChange={(e) => setSubtaskForm({ ...subtaskForm, priority: e.target.value })}
              options={PRIORITY_OPTIONS}
            />
            <Input
              label="Due Date"
              type="date"
              value={subtaskForm.due_date}
              onChange={(e) => setSubtaskForm({ ...subtaskForm, due_date: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setSubtaskParent(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={creatingSubtask}>
              Add Subtask
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
