import { useEffect, useState, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  GitCommitHorizontal,
  CheckCircle2,
  AlertTriangle,
  Send,
  RefreshCw,
  ExternalLink,
  CalendarDays,
  UserCheck,
  Lock,
  Clock,
  GitBranch,
  Briefcase,
  ArrowRight,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth';
import { isHrOrSuperAdmin } from '@/lib/permissions';
import { PageHeader } from '@/components/layout';
import {
  Button,
  Select,
  Textarea,
  Badge,
  Card,
  CardHeader,
  CardContent,
  EmptyState,
  Skeleton,
  Avatar,
  useToastStore,
} from '@/components/ui';
import { ErrorState } from '@/components/feedback';

interface GitHubCommitItem {
  repo: string;
  sha: string;
  message: string;
  url: string;
  timestamp: string;
}

interface StandupTaskOption {
  id: number;
  title: string;
  raw_title?: string;
  is_subtask?: boolean;
  parent_task_id?: number | null;
  parent_title?: string | null;
  status: string;
  priority: string;
  project_id?: number | null;
  project_name?: string | null;
}

interface StandupContextResponse {
  today_date_ist?: string;
  github_username?: string | null;
  github_repo?: string | null;
  assigned_project?: string | null;
  assigned_project_id?: number | null;
  tasks: StandupTaskOption[];
}

interface GitHubCheckResponse {
  verified: boolean;
  count: number;
  repo: string;
  github_username: string;
  date: string;
  commits: GitHubCommitItem[];
}

interface DailyWorkLogRow {
  id: number;
  user_id: number;
  user_name: string;
  user_email: string;
  display_role?: string;
  github_username?: string | null;
  github_repo?: string | null;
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

interface TimeSlot {
  value: string; // e.g. "09:00 AM"
  minutes: number;
}

const TIME_SLOTS: TimeSlot[] = Array.from({ length: 36 }, (_, idx) => {
  const totalMinutes = 6 * 60 + idx * 30; // 06:00 AM to 11:30 PM
  const h24 = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  const label = `${String(h12).padStart(2, '0')}:${String(mins).padStart(2, '0')} ${suffix}`;
  return { value: label, minutes: totalMinutes };
});

function getSlotMinutes(label: string): number | null {
  const match = TIME_SLOTS.find((s) => s.value === label);
  return match ? match.minutes : null;
}

function getTodayISTISO(): string {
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

function formatDisplayDateIST(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00+05:30`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

export function DailyStandupPage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const canViewTeam = isHrOrSuperAdmin(user);
  const pushToast = useToastStore((s) => s.push);

  const [context, setContext] = useState<StandupContextResponse | null>(null);
  const [contextLoading, setContextLoading] = useState(true);
  const [logs, setLogs] = useState<DailyWorkLogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Step 1 — Locked Repo, Date (IST), GitHub Username & Commit Verification
  const [checkingGithub, setCheckingGithub] = useState(false);
  const [githubResult, setGithubResult] = useState<GitHubCheckResponse | null>(null);

  // Step 2 — Task & Time Range (unlocked after commit verification)
  const [selectedTaskId, setSelectedTaskId] = useState('');
  const [startTime, setStartTime] = useState('09:00 AM');
  const [endTime, setEndTime] = useState('06:00 PM');
  const [summaryToday, setSummaryToday] = useState('');
  const [blockers, setBlockers] = useState('');
  const [planTomorrow, setPlanTomorrow] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Team filter state (for HR / Co-Founders)
  const [dateFilter, setDateFilter] = useState('');

  const assignedRepo = context?.github_repo || '';
  const assignedProject = context?.assigned_project || '';
  const assignedUsername = context?.github_username || '';
  const todayDateIST = context?.today_date_ist || getTodayISTISO();
  const isVerified = Boolean(githubResult?.verified);
  const canVerify = Boolean(assignedRepo && assignedUsername);

  const durationHours = useMemo(() => {
    const startMins = getSlotMinutes(startTime);
    const endMins = getSlotMinutes(endTime);
    if (startMins === null || endMins === null || endMins <= startMins) return 0;
    return Number(((endMins - startMins) / 60).toFixed(1));
  }, [startTime, endTime]);

  const loadContext = useCallback(async () => {
    setContextLoading(true);
    try {
      const res = await api.get<StandupContextResponse>('/daily-logs/my-context');
      setContext(res);
      if (res.tasks.length > 0) {
        setSelectedTaskId((prev) =>
          prev && res.tasks.some((t) => String(t.id) === prev) ? prev : String(res.tasks[0].id)
        );
      }
    } catch {
      setContext({ tasks: [] });
    } finally {
      setContextLoading(false);
    }
  }, []);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = dateFilter ? `?date=${encodeURIComponent(dateFilter)}` : '';
      const res = await api.get<DailyWorkLogRow[]>(`/daily-logs${qs}`);
      setLogs(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load daily standup logs');
    } finally {
      setLoading(false);
    }
  }, [dateFilter]);

  useEffect(() => {
    void loadContext();
    void loadLogs();
  }, [loadContext, loadLogs]);

  const handleVerifyGithub = async () => {
    if (!assignedRepo || !assignedUsername) {
      pushToast({
        title: 'Both GitHub Repository and Username must be assigned by HR / Co-Founder before verifying.',
        variant: 'error',
      });
      return;
    }
    setCheckingGithub(true);
    try {
      const params = new URLSearchParams({
        repo: assignedRepo,
        date: todayDateIST,
        github_username: assignedUsername,
      });
      const res = await api.get<GitHubCheckResponse>(`/daily-logs/github-check?${params.toString()}`);
      setGithubResult(res);
      if (res.verified) {
        pushToast({
          title: `Verified ${res.count} commit${res.count === 1 ? '' : 's'} in ${res.repo}. Step 2 unlocked!`,
          variant: 'success',
        });
      } else {
        pushToast({
          title: `No commits by @${res.github_username} in ${res.repo} on ${res.date}`,
          variant: 'info',
        });
      }
    } catch (err) {
      pushToast({
        title: err instanceof Error ? err.message : 'Could not verify GitHub commits',
        variant: 'error',
      });
    } finally {
      setCheckingGithub(false);
    }
  };

  const isFormComplete = Boolean(
    selectedTaskId &&
      durationHours > 0 &&
      summaryToday.trim().length > 0 &&
      blockers.trim().length > 0 &&
      planTomorrow.trim().length > 0
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isVerified) {
      pushToast({ title: 'Verify your GitHub commits first to unlock submission.', variant: 'error' });
      return;
    }
    if (!selectedTaskId) {
      pushToast({ title: 'Please select the task you worked on.', variant: 'error' });
      return;
    }
    if (durationHours <= 0) {
      pushToast({ title: 'End time must be strictly after start time.', variant: 'error' });
      return;
    }
    if (!summaryToday.trim()) {
      pushToast({ title: 'Please fill in what you completed today.', variant: 'error' });
      return;
    }
    if (!blockers.trim()) {
      pushToast({ title: "Blockers is required (enter 'None' if there are no blockers).", variant: 'error' });
      return;
    }
    if (!planTomorrow.trim()) {
      pushToast({ title: 'Please fill in your plan for tomorrow.', variant: 'error' });
      return;
    }

    setSubmitting(true);
    try {
      await api.post<DailyWorkLogRow>('/daily-logs', {
        summary_today: summaryToday.trim(),
        blockers: blockers.trim(),
        plan_tomorrow: planTomorrow.trim(),
        github_commits: githubResult?.commits || [],
        task_id: Number(selectedTaskId),
        start_time: startTime,
        end_time: endTime,
        duration_hours: durationHours,
      });
      setSummaryToday('');
      setBlockers('');
      setPlanTomorrow('');
      setGithubResult(null);
      pushToast({
        title: 'Daily Standup submitted & synced to Activity Log!',
        variant: 'success',
      });
      await loadLogs();
    } catch (err) {
      pushToast({
        title: err instanceof Error ? err.message : 'Failed to submit daily standup',
        variant: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const taskOptions = useMemo(
    () => [
      { value: '', label: 'Select a task...' },
      ...(context?.tasks || []).map((t) => ({
        value: String(t.id),
        label: t.project_name ? `${t.title} — ${t.project_name}` : t.title,
      })),
    ],
    [context?.tasks]
  );

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Daily Standup"
        subtitle={
          canViewTeam
            ? 'Team-wide standup check-ins with verified GitHub commits, work hours, and Activity Log sync.'
            : 'Verify today’s commits on your assigned repository, log your task & time range, and auto-sync to Activity Log.'
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canViewTeam && (
              <>
                <input
                  type="date"
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value)}
                  aria-label="Filter by date"
                  className="px-3 py-1.5 text-xs rounded-xl border border-cv-border bg-cv-surface-subtle text-cv-text-primary focus:outline-none focus:border-cv-primary"
                />
                {dateFilter && (
                  <Button variant="ghost" size="sm" onClick={() => setDateFilter('')}>
                    Clear
                  </Button>
                )}
              </>
            )}
            <Button
              variant="outline"
              size="sm"
              icon={<ArrowRight size={14} />}
              onClick={() => navigate('/activity-logs')}
            >
              Activity Logs
            </Button>
            <Button
              variant="outline"
              size="sm"
              icon={<RefreshCw size={14} />}
              onClick={() => {
                void loadContext();
                void loadLogs();
              }}
            >
              Refresh
            </Button>
          </div>
        }
      />

      {/* Step 1 — Locked Repository & Commit Verification */}
      <Card>
        <CardHeader
          title="Step 1 — Verify Today's GitHub Commits"
          subtitle="Commits are verified strictly against your admin-assigned repository."
          icon={<GitCommitHorizontal size={18} className="text-cv-primary" />}
          action={
            <Badge variant={isVerified ? 'success' : 'neutral'}>
              {isVerified ? `Verified (${githubResult?.count ?? 0})` : 'Step 1 of 3'}
            </Badge>
          }
        />
        <CardContent className="space-y-4">
          {contextLoading ? (
            <Skeleton className="h-14 w-full" />
          ) : (
            <>
              {/* Read-only assigned Project & Repository badges */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-2xl border border-cv-border bg-cv-surface-subtle flex items-center gap-3">
                  <Briefcase size={16} className="text-cv-primary shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[10px] uppercase tracking-wider text-cv-text-muted">Assigned Project</p>
                    <p className="text-sm font-semibold text-cv-text-primary truncate">
                      {assignedProject || 'Not assigned yet'}
                    </p>
                  </div>
                </div>
                <div className="p-3.5 rounded-2xl border border-cv-border bg-cv-surface-subtle flex items-center gap-3">
                  <GitBranch size={16} className="text-cv-primary shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[10px] uppercase tracking-wider text-cv-text-muted">Assigned GitHub Repository</p>
                    <p className="text-sm font-mono font-semibold text-cv-primary truncate">
                      {assignedRepo || 'Pending assignment by HR / Co-Founder'}
                    </p>
                  </div>
                </div>
              </div>

              {(!assignedRepo || !assignedUsername) && (
                <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-cv-warning-light/60 border border-cv-warning/30 text-xs text-cv-text-primary">
                  <AlertTriangle size={16} className="text-cv-warning shrink-0 mt-0.5" />
                  <span>
                    {!assignedRepo && !assignedUsername
                      ? 'Pending GitHub repository and username assignment by HR / Co-Founder.'
                      : !assignedRepo
                        ? 'Pending GitHub repository assignment by HR / Co-Founder.'
                        : 'Pending GitHub username assignment by HR / Co-Founder.'}{' '}
                    Ask a Co-Founder or HR to update your profile under <strong>Projects</strong> or <strong>HR → Interns/Employees</strong>.
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                <div className="p-3.5 rounded-2xl border border-cv-border bg-cv-surface-subtle flex items-center gap-3">
                  <CalendarDays size={16} className="text-cv-primary shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[10px] uppercase tracking-wider text-cv-text-muted flex items-center gap-1">
                      <Lock size={10} />
                      Date (IST · Locked)
                    </p>
                    <p className="text-sm font-semibold text-cv-text-primary font-mono">
                      {formatDisplayDateIST(todayDateIST)}
                    </p>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl border border-cv-border bg-cv-surface-subtle flex items-center gap-3">
                  <UserCheck size={16} className="text-cv-primary shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[10px] uppercase tracking-wider text-cv-text-muted flex items-center gap-1">
                      <Lock size={10} />
                      GitHub Username (Locked)
                    </p>
                    <p className="text-sm font-semibold text-cv-text-primary font-mono truncate">
                      {assignedUsername ? `@${assignedUsername}` : 'Pending assignment'}
                    </p>
                  </div>
                </div>

                <Button
                  type="button"
                  loading={checkingGithub}
                  disabled={!canVerify}
                  icon={<GitCommitHorizontal size={15} />}
                  onClick={() => void handleVerifyGithub()}
                >
                  Verify Today&apos;s GitHub Commits
                </Button>
              </div>
            </>
          )}

          {githubResult && (
            <div className="p-4 rounded-2xl border border-cv-border bg-cv-surface-subtle space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-medium text-cv-text-primary">
                  {githubResult.verified ? (
                    <>
                      <CheckCircle2 size={16} className="text-cv-success" />
                      <span>
                        Commits verified in <span className="font-mono">{githubResult.repo}</span> for @{githubResult.github_username}
                      </span>
                    </>
                  ) : (
                    <>
                      <AlertTriangle size={16} className="text-cv-warning" />
                      <span>
                        No commits found in <span className="font-mono">{githubResult.repo}</span> for @{githubResult.github_username} on {githubResult.date}
                      </span>
                    </>
                  )}
                </div>
                <Badge variant={githubResult.verified ? 'success' : 'warning'}>
                  {githubResult.verified ? `Verified (${githubResult.count})` : 'No Commits Found'}
                </Badge>
              </div>

              {githubResult.commits.length > 0 && (
                <div className="divide-y divide-cv-border rounded-xl border border-cv-border bg-cv-surface overflow-hidden">
                  {githubResult.commits.map((c) => (
                    <div key={c.sha} className="px-3.5 py-2.5 flex items-start justify-between gap-3 text-xs">
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-mono px-1.5 py-0.5 rounded bg-cv-primary-light text-cv-primary font-semibold">
                            {c.sha}
                          </span>
                          <span className="font-mono text-cv-text-muted truncate">{c.repo}</span>
                        </div>
                        <p className="text-cv-text-primary truncate">{c.message}</p>
                      </div>
                      <a
                        href={c.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-cv-primary hover:underline inline-flex items-center gap-1 shrink-0"
                      >
                        View
                        <ExternalLink size={11} />
                      </a>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Step 2 & Step 3 — Task, Time Range & Submit (Unlocked after commit verification) */}
      <Card>
        <CardHeader
          title="Step 2 & 3 — Task, Work Time Range & Activity Log Sync"
          subtitle="Submitting automatically creates a linked record inside Activity Logs (/activity-logs)."
          icon={isVerified ? <Clock size={18} className="text-cv-primary" /> : <Lock size={18} className="text-cv-text-muted" />}
          action={
            <Badge variant={isVerified ? 'success' : 'neutral'}>
              {isVerified ? 'Unlocked' : 'Locked until verified'}
            </Badge>
          }
        />
        <CardContent>
          {!isVerified ? (
            <div className="flex items-center gap-3 p-4 rounded-2xl border border-dashed border-cv-border bg-cv-surface-subtle text-sm text-cv-text-secondary">
              <Lock size={16} className="text-cv-text-muted shrink-0" />
              <span>
                Verify today&apos;s commits in <strong>Step 1</strong> to unlock task selection, work time range pickers, and Activity Log submission.
              </span>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-end">
                <Select
                  label="Task Worked On *"
                  required
                  value={selectedTaskId}
                  onChange={(e) => setSelectedTaskId(e.target.value)}
                  options={taskOptions}
                />
                <Select
                  label="Start Time (IST) *"
                  required
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  options={TIME_SLOTS.map((s) => ({ value: s.value, label: s.value }))}
                />
                <Select
                  label="End Time (IST) *"
                  required
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  options={TIME_SLOTS.map((s) => ({ value: s.value, label: s.value }))}
                />
              </div>

              <div className="flex items-center justify-between px-4 py-2.5 rounded-xl bg-cv-primary-light border border-cv-primary-border text-xs">
                <span className="text-cv-text-secondary inline-flex items-center gap-1.5">
                  <Clock size={14} className="text-cv-primary" />
                  Selected Window: <strong className="text-cv-text-primary">{startTime} – {endTime}</strong>
                </span>
                <span className={`font-mono font-semibold ${durationHours > 0 ? 'text-cv-primary' : 'text-cv-danger'}`}>
                  {durationHours > 0 ? `${durationHours.toFixed(1)} hrs total` : 'End time must be after start time'}
                </span>
              </div>

              <Textarea
                label="What did you complete today? *"
                required
                rows={3}
                value={summaryToday}
                onChange={(e) => setSummaryToday(e.target.value)}
                placeholder="Summarize the tasks, PRs, or features you worked on today..."
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Textarea
                    label="Blockers *"
                    required
                    rows={2}
                    value={blockers}
                    onChange={(e) => setBlockers(e.target.value)}
                    placeholder="Any issues, questions, or dependencies blocking progress?"
                  />
                  <p className="text-[11px] text-cv-text-muted mt-1">
                    Enter &apos;None&apos; if there are no blockers
                  </p>
                </div>
                <Textarea
                  label="Plan for Tomorrow *"
                  required
                  rows={2}
                  value={planTomorrow}
                  onChange={(e) => setPlanTomorrow(e.target.value)}
                  placeholder="What will you focus on next?"
                />
              </div>

              <div className="flex justify-end">
                <Button
                  type="submit"
                  loading={submitting}
                  disabled={!isFormComplete}
                  icon={<Send size={14} />}
                >
                  Submit &amp; Sync to Activity Log
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>

      {/* Team Feed (HR / Co-Founder) or Personal Submission History (User) */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-editorial font-semibold text-cv-text-primary inline-flex items-center gap-2">
            <UserCheck size={18} className="text-cv-primary" />
            {canViewTeam ? 'Team Daily Standup Feed' : 'My Submission History'}
          </h2>
          <Badge variant="neutral">{logs.length} log{logs.length === 1 ? '' : 's'}</Badge>
        </div>

        {error ? (
          <ErrorState description={error} onRetry={() => void loadLogs()} />
        ) : loading ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div key={idx} className="cv-card p-5 space-y-3">
                <Skeleton className="h-4 w-48" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-3 w-2/3" />
              </div>
            ))}
          </div>
        ) : logs.length === 0 ? (
          <div className="cv-card p-8">
            <EmptyState
              icon={<CalendarDays size={24} />}
              title="No daily logs yet"
              description={
                canViewTeam
                  ? 'Submitted intern and employee daily standups will appear here with verified GitHub badges and work hours.'
                  : 'Complete Steps 1–3 above to submit your first verified standup.'
              }
            />
          </div>
        ) : (
          <div className="space-y-4">
            {logs.map((log) => (
              <div key={log.id} className="cv-card p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={log.user_name} size="sm" />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-cv-text-primary">{log.user_name}</p>
                        {log.display_role && (
                          <span className="text-[10px] uppercase tracking-wider font-mono text-cv-primary">
                            {log.display_role}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-cv-text-muted font-mono">
                        {log.log_date}
                        {log.github_repo ? ` · ${log.github_repo}` : ''}
                        {log.github_username ? ` · @${log.github_username}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {log.start_time && log.end_time && (
                      <Badge variant="neutral">
                        {log.start_time} – {log.end_time}
                        {typeof log.duration_hours === 'number' ? ` (${log.duration_hours.toFixed(1)}h)` : ''}
                      </Badge>
                    )}
                    <Badge variant={log.is_commit_verified ? 'success' : 'warning'}>
                      {log.is_commit_verified
                        ? `Commit Verified (${log.github_commits_count})`
                        : 'No Commits Found'}
                    </Badge>
                  </div>
                </div>

                {log.task_title && (
                  <p className="text-xs font-medium text-cv-primary inline-flex items-center gap-1.5">
                    <Briefcase size={12} />
                    Task: {log.task_title}
                  </p>
                )}

                <div className="space-y-2 text-sm">
                  <p className="text-cv-text-primary whitespace-pre-wrap">{log.summary_today}</p>
                  {log.blockers && (
                    <p className="text-xs text-cv-warning bg-cv-warning-light/60 px-3 py-2 rounded-xl">
                      <span className="font-semibold">Blockers:</span> {log.blockers}
                    </p>
                  )}
                  {log.plan_tomorrow && (
                    <p className="text-xs text-cv-text-secondary">
                      <span className="font-semibold text-cv-text-primary">Next:</span> {log.plan_tomorrow}
                    </p>
                  )}
                </div>

                {log.github_commits_json && log.github_commits_json.length > 0 && (
                  <div className="pt-2 border-t border-cv-border flex flex-wrap gap-2">
                    {log.github_commits_json.slice(0, 6).map((c) => (
                      <a
                        key={c.sha}
                        href={c.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] border border-cv-border bg-cv-surface-subtle hover:border-cv-primary transition-colors max-w-full"
                      >
                        <span className="font-mono text-cv-primary font-semibold">{c.sha}</span>
                        <span className="text-cv-text-muted truncate max-w-[180px]">{c.message}</span>
                      </a>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
