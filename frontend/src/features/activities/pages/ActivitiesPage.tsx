import { useEffect, useState, useCallback, useMemo } from 'react';
import {
  Plus,
  Download,
  Clock,
  CheckCircle2,
  GitBranch,
  Edit2,
  Trash2,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import { api, apiUrl } from '@/lib/api';
import { useAuthStore } from '@/store/auth';
import { isHrOrSuperAdmin, resolveRole } from '@/lib/permissions';
import type { Activity, Company } from '@/types/crm';
import { PageHeader } from '@/components/layout';
import { DataTable, type DataTableColumn } from '@/components/data';
import {
  Badge,
  Button,
  EmptyState,
  Input,
  Modal,
  Select,
  StatCard,
  Switch,
  Textarea,
  useToastStore,
} from '@/components/ui';
import { ConfirmDialog, ErrorState } from '@/components/feedback';

interface GitHubCommitItem {
  repo: string;
  sha: string;
  message: string;
  url: string;
  timestamp: string;
}

interface DailyWorkLogRow {
  id: number;
  user_id: number;
  user_name: string;
  display_role?: string;
  github_username?: string | null;
  github_repo?: string | null;
  project_id?: number | null;
  project_name?: string | null;
  task_id?: number | null;
  task_title?: string | null;
  start_time?: string | null;
  end_time?: string | null;
  duration_hours?: number | null;
  log_date: string;
  summary_today: string;
  blockers?: string | null;
  plan_tomorrow?: string | null;
  github_commits_count: number;
  github_commits_json: GitHubCommitItem[];
  is_commit_verified: boolean;
  created_at: string;
}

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

interface UnifiedRow {
  key: string;
  source: 'standup' | 'timesheet' | 'activity';
  date: string;
  userId: number;
  userName: string;
  displayRole?: string;
  projectId?: number | null;
  projectName?: string | null;
  githubRepo?: string | null;
  taskTitle?: string | null;
  timeRange?: string | null;
  durationHours: number;
  billable?: boolean;
  commitsVerified?: boolean;
  commitsCount?: number;
  commits?: GitHubCommitItem[];
  summary: string;
  rawTimesheet?: TimesheetEntry;
}

function getTodayIST(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year')?.value || '2026';
  const m = parts.find((p) => p.type === 'month')?.value || '01';
  const d = parts.find((p) => p.type === 'day')?.value || '01';
  return `${y}-${m}-${d}`;
}

function isWithinLastDays(isoDate: string, days: number, todayIso: string): boolean {
  const d = new Date(`${isoDate.slice(0, 10)}T00:00:00Z`);
  const t = new Date(`${todayIso}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || Number.isNaN(t.getTime())) return false;
  const diffDays = (t.getTime() - d.getTime()) / (1000 * 60 * 60 * 24);
  return diffDays >= 0 && diffDays < days;
}

export function ActivitiesPage() {
  const pushToast = useToastStore((s) => s.push);
  const currentUser = useAuthStore((s) => s.user);
  const token = useAuthStore((s) => s.token);
  const canViewAll = isHrOrSuperAdmin(currentUser);
  const canManage = resolveRole(currentUser) !== 'user';

  const [standups, setStandups] = useState<DailyWorkLogRow[]>([]);
  const [timesheets, setTimesheets] = useState<TimesheetEntry[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [tasks, setTasks] = useState<TaskOption[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [users, setUsers] = useState<UserOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [projectFilter, setProjectFilter] = useState('');
  const [userFilter, setUserFilter] = useState('');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'standup' | 'timesheet' | 'activity'>('all');

  // Create/Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'time' | 'note'>('time');
  const [editingEntry, setEditingEntry] = useState<TimesheetEntry | null>(null);
  const [deletingEntry, setDeletingEntry] = useState<TimesheetEntry | null>(null);
  const [saving, setSaving] = useState(false);

  // Time Entry form state
  const [formProjectId, setFormProjectId] = useState('');
  const [formTaskId, setFormTaskId] = useState('');
  const [formDate, setFormDate] = useState(() => getTodayIST());
  const [formHours, setFormHours] = useState('2');
  const [formBillable, setFormBillable] = useState(true);
  const [formNotes, setFormNotes] = useState('');

  // Activity note form state
  const [noteCompanyId, setNoteCompanyId] = useState('');
  const [noteType, setNoteType] = useState('note');
  const [noteSubject, setNoteSubject] = useState('');
  const [noteBody, setNoteBody] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const tsParams = new URLSearchParams();
      if (startDate) tsParams.set('start_date', startDate);
      if (endDate) tsParams.set('end_date', endDate);
      if (projectFilter) tsParams.set('project_id', projectFilter);
      if (userFilter) tsParams.set('user_id', userFilter);
      const tsQs = tsParams.toString() ? `?${tsParams.toString()}` : '';

      const [tsRes, standupRes, actRes, projRes, taskRes, compRes] = await Promise.all([
        api.get<TimesheetResponse>(`/timesheets${tsQs}`).catch(() => ({
          entries: [] as TimesheetEntry[],
          can_view_all: canViewAll,
          summary: { total_hours: 0, billable_hours: 0, non_billable_hours: 0, entry_count: 0 },
        })),
        api.get<DailyWorkLogRow[]>('/daily-logs').catch(() => [] as DailyWorkLogRow[]),
        api.get<Activity[]>('/activities').catch(() => [] as Activity[]),
        api.get<ProjectOption[]>('/projects-v2').catch(() => [] as ProjectOption[]),
        api.get<TaskOption[]>('/tasks-v2').catch(() => [] as TaskOption[]),
        canViewAll ? api.get<Company[]>('/crm/companies').catch(() => [] as Company[]) : Promise.resolve([] as Company[]),
      ]);

      setTimesheets(tsRes.entries || []);
      setStandups(standupRes);
      setActivities(actRes);
      setProjects(projRes);
      setTasks(taskRes);
      setCompanies(compRes);

      if (canViewAll) {
        api
          .get<UserOption[]>('/users')
          .then((u) => setUsers(u))
          .catch(() => setUsers([]));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load Activity Log');
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, projectFilter, userFilter, canViewAll]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Build unified rows (avoid duplicating auto-synced TimeEntry / Activity rows from Daily Standup)
  const unifiedRows: UnifiedRow[] = useMemo(() => {
    const out: UnifiedRow[] = [];

    for (const s of standups) {
      const range =
        s.start_time && s.end_time ? `${s.start_time} – ${s.end_time}` : null;
      out.push({
        key: `standup-${s.id}`,
        source: 'standup',
        date: s.log_date,
        userId: s.user_id,
        userName: s.user_name,
        displayRole: s.display_role,
        projectId: s.project_id,
        projectName: s.project_name,
        githubRepo: s.github_repo,
        taskTitle: s.task_title,
        timeRange: range,
        durationHours: Number(s.duration_hours || 0),
        billable: true,
        commitsVerified: s.is_commit_verified,
        commitsCount: s.github_commits_count,
        commits: s.github_commits_json || [],
        summary: s.summary_today,
      });
    }

    for (const t of timesheets) {
      // Skip TimeEntry auto-created by Daily Standup (already shown with commit badges above)
      if ((t.notes || '').startsWith('[Daily Standup')) continue;
      out.push({
        key: `ts-${t.id}`,
        source: 'timesheet',
        date: (t.logged_date || '').slice(0, 10),
        userId: t.user_id,
        userName: t.user_name,
        projectId: t.project_id,
        projectName: t.project_name,
        taskTitle: t.task_title,
        timeRange: null,
        durationHours: Number(t.hours || 0),
        billable: t.billable,
        summary: t.notes || 'Project time entry',
        rawTimesheet: t,
      });
    }

    for (const a of activities) {
      // Skip Activity auto-created by Daily Standup (already shown with full standup metadata above)
      if ((a.subject || '').startsWith('Daily Standup')) continue;
      out.push({
        key: `act-${a.id}`,
        source: 'activity',
        date: (a.occurred_at || '').slice(0, 10),
        userId: a.actor_id || 0,
        userName: a.actor_name || 'Team',
        timeRange: null,
        durationHours: 0,
        summary: a.body ? `${a.subject} — ${a.body}` : a.subject,
      });
    }

    return out
      .filter((r) => {
        if (sourceFilter !== 'all' && r.source !== sourceFilter) return false;
        if (startDate && r.date < startDate) return false;
        if (endDate && r.date > endDate) return false;
        if (projectFilter && String(r.projectId || '') !== projectFilter) return false;
        if (userFilter && String(r.userId) !== userFilter) return false;
        return true;
      })
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [standups, timesheets, activities, sourceFilter, startDate, endDate, projectFilter, userFilter]);

  const todayIST = getTodayIST();
  const kpis = useMemo(() => {
    let todayHrs = 0;
    let weekHrs = 0;
    let monthHrs = 0;
    let billableHrs = 0;
    let verifiedStandups = 0;

    for (const r of unifiedRows) {
      const h = Number(r.durationHours || 0);
      if (r.date === todayIST) todayHrs += h;
      if (isWithinLastDays(r.date, 7, todayIST)) weekHrs += h;
      if (isWithinLastDays(r.date, 30, todayIST)) monthHrs += h;
      if (r.billable) billableHrs += h;
      if (r.source === 'standup' && r.commitsVerified) verifiedStandups += 1;
    }

    return {
      todayHrs: todayHrs.toFixed(1),
      weekHrs: weekHrs.toFixed(1),
      monthHrs: monthHrs.toFixed(1),
      billableHrs: billableHrs.toFixed(1),
      verifiedStandups,
    };
  }, [unifiedRows, todayIST]);

  const filteredTasksForForm = useMemo(() => {
    if (!formProjectId) return tasks;
    return tasks.filter((t) => !t.project_id || String(t.project_id) === formProjectId);
  }, [tasks, formProjectId]);

  const openCreateModal = () => {
    setEditingEntry(null);
    setModalMode(projects.length > 0 ? 'time' : 'note');
    setFormProjectId(projects[0] ? String(projects[0].id) : '');
    setFormTaskId('');
    setFormDate(getTodayIST());
    setFormHours('2');
    setFormBillable(true);
    setFormNotes('');
    setNoteCompanyId(companies[0] ? String(companies[0].id) : '');
    setNoteType('note');
    setNoteSubject('');
    setNoteBody('');
    setModalOpen(true);
  };

  const openEditTimesheet = (entry: TimesheetEntry) => {
    setEditingEntry(entry);
    setModalMode('time');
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
    setSaving(true);
    try {
      if (modalMode === 'time') {
        if (!formProjectId) {
          pushToast({ title: 'Select a project first', variant: 'error' });
          return;
        }
        const payload = {
          project_id: Number(formProjectId),
          task_id: formTaskId ? Number(formTaskId) : null,
          hours: Number(formHours) || 1,
          billable: formBillable,
          notes: formNotes.trim(),
          logged_date: formDate ? new Date(`${formDate}T09:00:00Z`).toISOString() : undefined,
        };
        if (editingEntry) {
          await api.patch(`/timesheets/${editingEntry.id}`, payload);
          pushToast({ title: 'Time entry updated', variant: 'success' });
        } else {
          await api.post('/timesheets', payload);
          pushToast({ title: 'Time logged to Activity Log', variant: 'success' });
        }
      } else {
        const cid = Number(noteCompanyId) || companies[0]?.id || undefined;
        await api.post('/activities', {
          entity_type: cid ? 'company' : 'note',
          entity_id: cid || 0,
          company_id: cid || null,
          activity_type: noteType,
          subject: noteSubject.trim(),
          body: noteBody.trim() || null,
          mentions: [],
        });
        pushToast({ title: 'Activity logged', variant: 'success' });
      }
      setModalOpen(false);
      setEditingEntry(null);
      await loadData();
    } catch (err) {
      pushToast({
        title: err instanceof Error ? err.message : 'Failed to save entry',
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleExportCsv = async () => {
    const qs = new URLSearchParams();
    if (startDate) qs.set('start_date', startDate);
    if (endDate) qs.set('end_date', endDate);
    if (projectFilter) qs.set('project_id', projectFilter);
    if (userFilter) qs.set('user_id', userFilter);
    try {
      const res = await fetch(apiUrl(`/timesheets/export-csv${qs.toString() ? `?${qs.toString()}` : ''}`), {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error('Export failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'codevstudio-activity-log.csv';
      a.click();
      URL.revokeObjectURL(url);
      pushToast({ title: 'Exported Activity Log CSV', variant: 'success' });
    } catch (err) {
      pushToast({ title: err instanceof Error ? err.message : 'Could not export CSV', variant: 'error' });
    }
  };

  const columns: DataTableColumn<UnifiedRow>[] = [
    {
      key: 'date',
      header: 'Date',
      render: (r) => <span className="font-mono text-xs text-cv-text-primary whitespace-nowrap">{r.date || '—'}</span>,
    },
    ...(canViewAll
      ? [
          {
            key: 'person',
            header: 'Person',
            render: (r: UnifiedRow) => (
              <div className="min-w-[110px]">
                <p className="text-xs font-semibold text-cv-text-primary">{r.userName}</p>
                {r.displayRole && (
                  <p className="text-[10px] font-mono uppercase text-cv-text-muted">{r.displayRole}</p>
                )}
              </div>
            ),
          },
        ]
      : []),
    {
      key: 'project',
      header: 'Project & Repo',
      render: (r) => (
        <div className="min-w-[140px]">
          <p className="text-xs font-medium text-cv-text-primary">{r.projectName || '—'}</p>
          {r.githubRepo && (
            <span className="inline-flex items-center gap-1 text-[10px] font-mono text-cv-primary">
              <GitBranch size={10} />
              {r.githubRepo}
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'task',
      header: 'Task',
      render: (r) => <span className="text-xs text-cv-text-primary">{r.taskTitle || '—'}</span>,
    },
    {
      key: 'time_range',
      header: 'Time Range',
      render: (r) => (
        <span className="font-mono text-[11px] text-cv-text-secondary whitespace-nowrap">
          {r.timeRange || '—'}
        </span>
      ),
    },
    {
      key: 'duration',
      header: 'Duration',
      align: 'right',
      render: (r) => (
        <span className="font-mono text-xs font-semibold text-cv-text-primary whitespace-nowrap">
          {r.durationHours > 0 ? `${r.durationHours.toFixed(1)} hrs` : '—'}
        </span>
      ),
    },
    {
      key: 'commits',
      header: 'GitHub Commits',
      render: (r) => {
        if (r.source === 'standup') {
          return (
            <div className="space-y-1 min-w-[140px]">
              <Badge variant={r.commitsVerified ? 'success' : 'warning'}>
                {r.commitsVerified ? `Verified (${r.commitsCount ?? 0})` : 'No Commits'}
              </Badge>
              {r.commits && r.commits.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {r.commits.slice(0, 3).map((c) => (
                    <a
                      key={c.sha}
                      href={c.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-mono bg-cv-primary-light text-cv-primary hover:underline"
                    >
                      {c.sha}
                      <ExternalLink size={9} />
                    </a>
                  ))}
                </div>
              )}
            </div>
          );
        }
        if (r.source === 'timesheet') {
          return (
            <Badge variant={r.billable ? 'primary' : 'neutral'}>
              {r.billable ? 'Billable' : 'Non-billable'}
            </Badge>
          );
        }
        return <Badge variant="neutral">Note</Badge>;
      },
    },
    {
      key: 'summary',
      header: 'Work Summary / Notes',
      render: (r) => (
        <p className="text-xs text-cv-text-secondary max-w-[260px] line-clamp-2" title={r.summary}>
          {r.summary}
        </p>
      ),
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (r) =>
        canManage && r.rawTimesheet ? (
          <div className="inline-flex items-center gap-1">
            <Button
              size="sm"
              variant="ghost"
              aria-label="Edit entry"
              icon={<Edit2 size={13} />}
              onClick={() => openEditTimesheet(r.rawTimesheet!)}
            />
            <Button
              size="sm"
              variant="ghost"
              aria-label="Delete entry"
              icon={<Trash2 size={13} />}
              className="text-cv-danger hover:bg-cv-danger-light"
              onClick={() => setDeletingEntry(r.rawTimesheet!)}
            />
          </div>
        ) : (
          <span className="text-[11px] text-cv-text-muted">—</span>
        ),
    },
  ];

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Activity Logs"
        subtitle="Unified time tracking, verified Daily Standup check-ins, GitHub commits, and work logs."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canViewAll && (
              <Button
                variant="outline"
                size="sm"
                icon={<Download size={14} />}
                onClick={() => void handleExportCsv()}
              >
                Export CSV
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              icon={<RefreshCw size={14} />}
              onClick={() => void loadData()}
            >
              Refresh
            </Button>
            {canManage && (
              <Button size="sm" icon={<Plus size={14} />} onClick={openCreateModal}>
                Log Activity / Time
              </Button>
            )}
          </div>
        }
      />

      {/* Summary KPI Cards */}
      <div className={canManage ? 'grid grid-cols-2 lg:grid-cols-5 gap-4' : 'grid grid-cols-2 lg:grid-cols-4 gap-4'}>
        <StatCard label="Hours Today" value={`${kpis.todayHrs} hrs`} loading={loading} />
        <StatCard label="This Week (7d)" value={`${kpis.weekHrs} hrs`} loading={loading} />
        <StatCard label="This Month (30d)" value={`${kpis.monthHrs} hrs`} loading={loading} />
        <StatCard label="Verified Standups" value={kpis.verifiedStandups} loading={loading} />
        {canManage && (
          <StatCard label="Billable Hours" value={`${kpis.billableHrs} hrs`} loading={loading} />
        )}
      </div>

      {/* Filter Bar */}
      <div className="cv-card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
        <Input
          label="Start Date"
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
        />
        <Input
          label="End Date"
          type="date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
        />
        <Select
          label="Project"
          value={projectFilter}
          onChange={(e) => setProjectFilter(e.target.value)}
          options={[
            { label: 'All Projects', value: '' },
            ...projects.map((p) => ({ label: p.title, value: String(p.id) })),
          ]}
        />
        <Select
          label="Source"
          value={sourceFilter}
          onChange={(e) =>
            setSourceFilter(e.target.value as 'all' | 'standup' | 'timesheet' | 'activity')
          }
          options={[
            { label: 'All Entries', value: 'all' },
            { label: 'Daily Standups', value: 'standup' },
            { label: 'Manual Time', value: 'timesheet' },
            { label: 'Notes & Calls', value: 'activity' },
          ]}
        />
        {canViewAll && (
          <Select
            label="Person"
            value={userFilter}
            onChange={(e) => setUserFilter(e.target.value)}
            options={[
              { label: 'All Team Members', value: '' },
              ...users.map((u) => ({ label: u.name, value: String(u.id) })),
            ]}
          />
        )}
      </div>

      {/* Structured Time & Activity Table */}
      {error ? (
        <ErrorState description={error} onRetry={() => void loadData()} />
      ) : !loading && unifiedRows.length === 0 ? (
        <div className="cv-card p-10">
          <EmptyState
            icon={<Clock size={26} />}
            title="No activity or time entries yet"
            description={
              canManage
                ? 'Submit a Daily Standup to auto-sync hours & verified commits here, or click Log Activity / Time.'
                : 'Your Activity Log populates automatically when you submit a verified Daily Standup.'
            }
            actionText={canManage ? 'Log Activity / Time' : undefined}
            onAction={canManage ? openCreateModal : undefined}
          />
        </div>
      ) : (
        <DataTable
          data={unifiedRows}
          columns={columns}
          keyField={(r) => r.key}
          loading={loading}
        />
      )}

      {/* Log Activity / Time Modal (HR / Super Admin only) */}
      {canManage && (
      <Modal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingEntry(null);
        }}
        title={editingEntry ? 'Edit Time Entry' : 'Log Activity / Time'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {!editingEntry && (
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant={modalMode === 'time' ? 'primary' : 'outline'}
                icon={<Clock size={13} />}
                onClick={() => setModalMode('time')}
              >
                Project Time
              </Button>
              <Button
                type="button"
                size="sm"
                variant={modalMode === 'note' ? 'primary' : 'outline'}
                icon={<CheckCircle2 size={13} />}
                onClick={() => setModalMode('note')}
              >
                Activity Note
              </Button>
            </div>
          )}

          {modalMode === 'time' ? (
            <>
              <Select
                label="Project"
                required
                value={formProjectId}
                onChange={(e) => {
                  setFormProjectId(e.target.value);
                  setFormTaskId('');
                }}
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
                  { label: 'None / General', value: '' },
                  ...filteredTasksForForm.map((t) => ({ label: t.title, value: String(t.id) })),
                ]}
              />
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Date"
                  type="date"
                  required
                  value={formDate}
                  onChange={(e) => setFormDate(e.target.value)}
                />
                <Input
                  label="Hours"
                  type="number"
                  step="0.5"
                  min="0.25"
                  required
                  value={formHours}
                  onChange={(e) => setFormHours(e.target.value)}
                />
              </div>
              <Switch label="Billable hours" checked={formBillable} onChange={setFormBillable} />
              <Textarea
                label="Work Summary / Notes"
                rows={3}
                value={formNotes}
                onChange={(e) => setFormNotes(e.target.value)}
                placeholder="What did you work on?"
              />
            </>
          ) : (
            <>
              {canViewAll && companies.length > 0 && (
                <Select
                  label="Client Company (optional)"
                  value={noteCompanyId}
                  onChange={(e) => setNoteCompanyId(e.target.value)}
                  options={[
                    { label: 'Internal / None', value: '' },
                    ...companies.map((c) => ({ label: c.name, value: String(c.id) })),
                  ]}
                />
              )}
              <Select
                label="Type"
                value={noteType}
                onChange={(e) => setNoteType(e.target.value)}
                options={[
                  { label: 'Note', value: 'note' },
                  { label: 'Call', value: 'call' },
                  { label: 'Email', value: 'email' },
                  { label: 'Meeting', value: 'meeting' },
                ]}
              />
              <Input
                label="Subject"
                required
                value={noteSubject}
                onChange={(e) => setNoteSubject(e.target.value)}
                placeholder="e.g. Design review sync"
              />
              <Textarea
                label="Summary / Details"
                rows={3}
                value={noteBody}
                onChange={(e) => setNoteBody(e.target.value)}
              />
            </>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setModalOpen(false);
                setEditingEntry(null);
              }}
            >
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editingEntry ? 'Save Changes' : 'Save Entry'}
            </Button>
          </div>
        </form>
      </Modal>
      )}

      {canManage && (
      <ConfirmDialog
        open={Boolean(deletingEntry)}
        title="Delete time entry?"
        description="This will remove the time entry from Activity Log and update project hours."
        confirmText="Delete"
        danger
        onClose={() => setDeletingEntry(null)}
        onConfirm={async () => {
          if (!deletingEntry) return;
          try {
            await api.delete(`/timesheets/${deletingEntry.id}`);
            pushToast({ title: 'Time entry deleted', variant: 'info' });
            setDeletingEntry(null);
            await loadData();
          } catch (err) {
            pushToast({
              title: err instanceof Error ? err.message : 'Failed to delete entry',
              variant: 'error',
            });
          }
        }}
      />
      )}
    </div>
  );
}
