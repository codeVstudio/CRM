import { useEffect, useState, useCallback } from 'react';
import {
  GitCommitHorizontal,
  CheckCircle2,
  AlertTriangle,
  Send,
  RefreshCw,
  ExternalLink,
  CalendarDays,
  UserCheck,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth';
import { isHrOrSuperAdmin } from '@/lib/permissions';
import { PageHeader } from '@/components/layout';
import {
  Button,
  Input,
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

interface GitHubRepoItem {
  full_name: string;
  private: boolean;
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
  log_date: string;
  summary_today: string;
  blockers?: string | null;
  plan_tomorrow?: string | null;
  github_commits_count: number;
  github_commits_json: GitHubCommitItem[];
  is_commit_verified: boolean;
  created_at: string;
}

function getTodayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

const CUSTOM_REPO_VALUE = '__custom__';

export function DailyStandupPage() {
  const user = useAuthStore((s) => s.user);
  const canViewTeam = isHrOrSuperAdmin(user);
  const pushToast = useToastStore((s) => s.push);

  const [logs, setLogs] = useState<DailyWorkLogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Submission form state
  const [logDate, setLogDate] = useState(getTodayISO());
  const [selectedRepoOption, setSelectedRepoOption] = useState(CUSTOM_REPO_VALUE);
  const [customRepo, setCustomRepo] = useState('');
  const [availableRepos, setAvailableRepos] = useState<GitHubRepoItem[]>([]);
  const githubRepo = selectedRepoOption === CUSTOM_REPO_VALUE ? customRepo : selectedRepoOption;
  const [githubUsername, setGithubUsername] = useState('');
  const [summaryToday, setSummaryToday] = useState('');
  const [blockers, setBlockers] = useState('');
  const [planTomorrow, setPlanTomorrow] = useState('');
  const [checkingGithub, setCheckingGithub] = useState(false);
  const [githubResult, setGithubResult] = useState<GitHubCheckResponse | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Team filter state (for HR / Co-Founders)
  const [dateFilter, setDateFilter] = useState('');

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = dateFilter ? `?date=${encodeURIComponent(dateFilter)}` : '';
      const res = await api.get<DailyWorkLogRow[]>(`/daily-logs${qs}`);
      setLogs(res);
      if (!githubUsername && user) {
        const own = res.find((r) => r.user_id === user.id && r.github_username);
        if (own?.github_username) setGithubUsername(own.github_username);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load daily standup logs');
    } finally {
      setLoading(false);
    }
  }, [dateFilter, githubUsername, user]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  useEffect(() => {
    api
      .get<GitHubRepoItem[]>('/daily-logs/github-repos')
      .then((repos) => {
        const publicRepos = Array.isArray(repos)
          ? repos.filter((r) => r.private === false)
          : [];
        setAvailableRepos(publicRepos);
        if (publicRepos.length > 0) {
          setSelectedRepoOption((prev) =>
            publicRepos.some((r) => r.full_name === prev)
              ? prev
              : publicRepos[0].full_name
          );
        } else {
          setSelectedRepoOption(CUSTOM_REPO_VALUE);
        }
      })
      .catch(() => {
        setAvailableRepos([]);
        setSelectedRepoOption(CUSTOM_REPO_VALUE);
      });
  }, []);

  const handleVerifyGithub = async () => {
    const repoClean = githubRepo.trim();
    if (!repoClean) {
      pushToast({
        title: 'Enter or select a repository (owner/repo) first',
        variant: 'error',
      });
      return;
    }
    setCheckingGithub(true);
    try {
      const params = new URLSearchParams({
        repo: repoClean,
        date: logDate,
      });
      if (githubUsername.trim()) {
        params.set('github_username', githubUsername.trim().replace(/^@/, ''));
      }
      const res = await api.get<GitHubCheckResponse>(`/daily-logs/github-check?${params.toString()}`);
      setGithubResult(res);
      if (availableRepos.some((r) => r.full_name === res.repo)) {
        setSelectedRepoOption(res.repo);
      } else {
        setSelectedRepoOption(CUSTOM_REPO_VALUE);
        setCustomRepo(res.repo);
      }
      setGithubUsername(res.github_username);
      if (res.verified) {
        pushToast({
          title: `Verified ${res.count} commit${res.count === 1 ? '' : 's'} in ${res.repo}`,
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!summaryToday.trim()) return;
    setSubmitting(true);
    try {
      const verifiedMatch = githubResult?.date === logDate && githubResult?.repo === githubRepo.trim();
      await api.post<DailyWorkLogRow>('/daily-logs', {
        log_date: logDate,
        summary_today: summaryToday.trim(),
        blockers: blockers.trim() || null,
        plan_tomorrow: planTomorrow.trim() || null,
        github_repo: githubRepo.trim() || null,
        github_username: githubUsername.trim().replace(/^@/, '') || null,
        github_commits: verifiedMatch ? githubResult.commits : [],
      });
      setSummaryToday('');
      setBlockers('');
      setPlanTomorrow('');
      setGithubResult(null);
      pushToast({ title: 'Daily standup submitted', variant: 'success' });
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

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Daily Standup"
        subtitle={
          canViewTeam
            ? 'Team-wide daily work logs with GitHub commit verification badges.'
            : 'Submit your daily progress and verify your GitHub commits pushed today.'
        }
        actions={
          canViewTeam ? (
            <div className="flex items-center gap-2">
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
              <Button variant="outline" size="sm" icon={<RefreshCw size={14} />} onClick={() => void loadLogs()}>
                Refresh
              </Button>
            </div>
          ) : (
            <Button variant="outline" size="sm" icon={<RefreshCw size={14} />} onClick={() => void loadLogs()}>
              Refresh
            </Button>
          )
        }
      />

      {/* Check-in form (shown prominently for interns & employees; also available to staff if desired) */}
      <Card>
        <CardHeader
          title="Today's Check-In"
          subtitle="Verify your GitHub commits before submitting your daily update."
          icon={<GitCommitHorizontal size={18} className="text-cv-primary" />}
        />
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
              <Input
                label="Date (IST)"
                type="date"
                required
                value={logDate}
                onChange={(e) => {
                  setLogDate(e.target.value);
                  setGithubResult(null);
                }}
              />
              <Select
                label="Repository"
                value={selectedRepoOption}
                onChange={(e) => {
                  setSelectedRepoOption(e.target.value);
                  setGithubResult(null);
                }}
                options={[
                  ...availableRepos.map((r) => ({
                    value: r.full_name,
                    label: r.full_name,
                  })),
                  { value: CUSTOM_REPO_VALUE, label: 'Custom (enter owner/repo)...' },
                ]}
              />
              {selectedRepoOption === CUSTOM_REPO_VALUE && (
                <Input
                  label="Custom Repository (owner/repo)"
                  placeholder="owner/repo"
                  value={customRepo}
                  onChange={(e) => {
                    setCustomRepo(e.target.value);
                    setGithubResult(null);
                  }}
                />
              )}
              <Input
                label="GitHub Username"
                placeholder="e.g. octocat"
                value={githubUsername}
                onChange={(e) => setGithubUsername(e.target.value)}
              />
              <Button
                type="button"
                variant="outline"
                loading={checkingGithub}
                disabled={!githubRepo.trim()}
                icon={<GitCommitHorizontal size={15} />}
                onClick={() => void handleVerifyGithub()}
              >
                Verify Today&apos;s GitHub Commits
              </Button>
            </div>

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

            <Textarea
              label="What did you complete today?"
              required
              rows={3}
              value={summaryToday}
              onChange={(e) => setSummaryToday(e.target.value)}
              placeholder="Summarize the tasks, PRs, or features you worked on today..."
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Textarea
                label="Blockers (optional)"
                rows={2}
                value={blockers}
                onChange={(e) => setBlockers(e.target.value)}
                placeholder="Any issues, questions, or dependencies blocking progress?"
              />
              <Textarea
                label="Plan for Tomorrow (optional)"
                rows={2}
                value={planTomorrow}
                onChange={(e) => setPlanTomorrow(e.target.value)}
                placeholder="What will you focus on next?"
              />
            </div>

            <div className="flex justify-end">
              <Button type="submit" loading={submitting} icon={<Send size={14} />}>
                Submit Daily Standup
              </Button>
            </div>
          </form>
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
                  ? 'Submitted intern and employee daily standups will appear here with GitHub verification badges.'
                  : 'Submit your first daily standup above to start tracking your progress.'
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
                  <Badge variant={log.is_commit_verified ? 'success' : 'warning'}>
                    {log.is_commit_verified
                      ? `Commit Verified (${log.github_commits_count})`
                      : 'No Commits Found'}
                  </Badge>
                </div>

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
