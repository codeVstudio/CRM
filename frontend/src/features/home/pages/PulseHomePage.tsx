import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Sparkles,
  AlertTriangle,
  Clock,
  Receipt,
  UserPlus,
  ArrowRight,
  GitBranch,
  CheckCircle2,
  Users,
  CalendarDays,
  Bell,
  Award,
  FolderKanban,
  GraduationCap,
  Briefcase,
  ClipboardCheck,
  UserCheck,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth';
import { ComposerBar } from '@/components/ai';
import {
  StatCard,
  Drawer,
  DealHealthRing,
  Button,
  Skeleton,
  Badge,
  Card,
  CardHeader,
  CardContent,
  Progress,
  EmptyState,
  useToastStore,
} from '@/components/ui';
import { ErrorState } from '@/components/feedback';
import { cn } from '@/lib/utils';

type FeedCategory =
  | 'followup'
  | 'overdue'
  | 'at_risk'
  | 'invoice'
  | 'new_lead'
  | 'leave'
  | 'recruitment'
  | 'onboarding';

interface PulseFeedItem {
  id: string;
  category: FeedCategory;
  title: string;
  client: string;
  client_id: number;
  meta: string;
  health_score?: number;
  next_best_action: string;
  action_label: string;
  target_path: string;
}

interface PulseNotification {
  id: number;
  title: string;
  body: string;
  is_read: boolean;
  created_at: string | null;
}

interface SuperAdminPulseResponse {
  role: 'super_admin';
  greeting_name: string;
  items: PulseFeedItem[];
  summary: {
    open_deals: number;
    open_tasks: number;
    pending_invoices: number;
    new_leads: number;
    total_employees: number;
    total_interns: number;
    active_projects: number;
    pending_candidates: number;
    pending_leaves: number;
    today_present: number;
    revenue_collected: number;
    total_capacity_hours: number;
  };
}

interface HrPulseResponse {
  role: 'hr';
  greeting_name: string;
  items: PulseFeedItem[];
  summary: {
    total_employees: number;
    total_interns: number;
    active_people: number;
    pending_candidates: number;
    upcoming_interviews: number;
    today_present: number;
    today_absent: number;
    today_late: number;
    pending_leaves: number;
    pending_onboarding: number;
    pending_evaluations: number;
    avg_internship_progress_pct: number;
  };
  notifications: PulseNotification[];
}

interface UserPulseResponse {
  role: 'user';
  person_type: 'intern' | 'employee' | null;
  greeting_name: string;
  profile: {
    name: string;
    email: string;
    role: 'user';
    person_type: 'intern' | 'employee' | null;
    department: string | null;
    designation: string | null;
    mentor_name: string | null;
    start_date: string | null;
    end_date: string | null;
    assigned_project: string | null;
  };
  summary: {
    assigned_tasks: number;
    pending_tasks: number;
    completed_tasks: number;
    my_projects: number;
    today_attendance: string;
    pending_leaves: number;
    avg_internship_progress_pct: number;
  };
  tasks: Array<{
    id: number;
    title: string;
    status: string;
    priority: string;
    due_date: string | null;
  }>;
  projects: Array<{
    id: number;
    name: string;
    status: string;
    health: string | null;
  }>;
  attendance: Array<{
    id: number;
    attendance_date: string;
    status: string;
    check_in: string | null;
    check_out: string | null;
  }>;
  leaves: Array<{
    id: number;
    leave_type: string;
    start_date: string;
    end_date: string;
    days: number;
    status: string;
  }>;
  internship_progress: Array<{
    id: number;
    milestone_title: string;
    task_completion_pct: number;
    mentor_feedback: string | null;
    status: string;
    review_date: string | null;
  }>;
  evaluations: Array<{
    id: number;
    period: string;
    rating: number;
    feedback: string | null;
    status: string;
  }>;
  schedule: Array<{
    id: number;
    title: string;
    event_type: string;
    start_at: string | null;
  }>;
  notifications: PulseNotification[];
}

type PulseResponse = SuperAdminPulseResponse | HrPulseResponse | UserPulseResponse;

const catConfig: Record<FeedCategory, { label: string; icon: React.ReactNode; pill: string }> = {
  at_risk: {
    label: 'Deal at Risk',
    icon: <AlertTriangle size={13} />,
    pill: 'bg-cv-danger-light text-cv-danger border-cv-danger/25',
  },
  overdue: {
    label: 'Task Due',
    icon: <Clock size={13} />,
    pill: 'bg-cv-warning-light text-cv-warning border-cv-warning/25',
  },
  invoice: {
    label: 'Invoice Due',
    icon: <Receipt size={13} />,
    pill: 'bg-cv-warning-light text-cv-warning border-cv-warning/25',
  },
  followup: {
    label: 'Follow-up',
    icon: <Clock size={13} />,
    pill: 'bg-cv-primary-light text-cv-primary border-cv-primary-border',
  },
  new_lead: {
    label: 'New Lead',
    icon: <UserPlus size={13} />,
    pill: 'bg-cv-success-light text-cv-success border-cv-success/25',
  },
  leave: {
    label: 'Leave Request',
    icon: <CalendarDays size={13} />,
    pill: 'bg-cv-warning-light text-cv-warning border-cv-warning/25',
  },
  recruitment: {
    label: 'Recruitment',
    icon: <Users size={13} />,
    pill: 'bg-cv-primary-light text-cv-primary border-cv-primary-border',
  },
  onboarding: {
    label: 'Task Management',
    icon: <ClipboardCheck size={13} />,
    pill: 'bg-cv-success-light text-cv-success border-cv-success/25',
  },
};

function formatDate(value: string | null | undefined): string {
  if (!value) return '—';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
}

function formatINR(value: number): string {
  return `₹${Number(value || 0).toLocaleString('en-IN')}`;
}

export function PulseHomePage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const pushToast = useToastStore((s) => s.push);

  const [data, setData] = useState<PulseResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<PulseFeedItem | null>(null);
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);

  const loadPulse = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<PulseResponse>('/home/pulse');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load Pulse');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPulse();
  }, [loadPulse]);

  if (error) {
    return (
      <div className="py-10">
        <ErrorState description={error} onRetry={() => void loadPulse()} />
      </div>
    );
  }

  if (loading && !data) {
    return (
      <div className="space-y-6 pb-8 pt-4">
        <div className="text-center space-y-3">
          <Skeleton className="h-6 w-36 mx-auto rounded-full" />
          <Skeleton className="h-10 w-72 mx-auto" />
          <Skeleton className="h-4 w-96 max-w-full mx-auto" />
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div key={idx} className="cv-card p-5 space-y-3">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-7 w-14" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  const firstName = data?.greeting_name || user?.name?.split(' ')[0] || 'Studio';

  // ============================================================================
  // 1. SUPER ADMIN PULSE
  // ============================================================================
  if (data?.role === 'super_admin') {
    const items = data.items.filter((i) => !dismissedIds.includes(i.id));
    const s = data.summary;
    return (
      <div className="space-y-8 pb-8">
        <section className="pt-4 pb-2 text-center space-y-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full cv-glass text-xs font-medium text-cv-primary">
              <Sparkles size={13} />
              <span>Super Admin Pulse</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-editorial font-semibold text-cv-text-primary">
              Good to see you, {firstName}.
            </h1>
            <p className="text-sm text-cv-text-secondary max-w-lg mx-auto">
              Company-wide overview — pipeline, revenue, projects, team capacity, and HR operations in one quiet workspace.
            </p>
          </div>
          <ComposerBar />
        </section>

        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label="Open Deals" value={s.open_deals} loading={loading} onClick={() => navigate('/deals')} />
          <StatCard label="Open Tasks" value={s.open_tasks} loading={loading} onClick={() => navigate('/tasks')} />
          <StatCard label="Invoices Due" value={s.pending_invoices} loading={loading} onClick={() => navigate('/finance')} />
          <StatCard label="New Leads" value={s.new_leads} loading={loading} onClick={() => navigate('/leads')} />
          <StatCard label="Employees" value={s.total_employees} loading={loading} onClick={() => navigate('/hr/employees')} />
          <StatCard label="Interns" value={s.total_interns} loading={loading} onClick={() => navigate('/hr/interns')} />
          <StatCard label="Active Projects" value={s.active_projects} loading={loading} onClick={() => navigate('/projects')} />
          <StatCard label="Revenue Collected" value={formatINR(s.revenue_collected)} loading={loading} onClick={() => navigate('/finance')} />
          <StatCard label="Pending Leaves" value={s.pending_leaves} loading={loading} onClick={() => navigate('/hr/leave')} />
          <StatCard label="Open Candidates" value={s.pending_candidates} loading={loading} onClick={() => navigate('/hr/recruitment')} />
          <StatCard label="Present Today" value={s.today_present} loading={loading} onClick={() => navigate('/hr/attendance')} />
          <StatCard label="Team Capacity (hrs/wk)" value={s.total_capacity_hours} loading={loading} onClick={() => navigate('/team')} />
        </section>

        <FocusFeedSection
          title="Today's Focus Feed"
          subtitle="Click any item to inspect & act without losing your place."
          items={items}
          loading={loading}
          onSelect={setSelected}
          onNavigate={navigate}
          headerAction={
            <Button
              variant="outline"
              size="sm"
              icon={<GitBranch size={14} />}
              onClick={() => navigate('/clients/1/thread')}
            >
              Open Client Thread
            </Button>
          }
          emptyDescription="No overdue tasks, stalled deals, or due invoices."
        />

        <FeedDrawer
          selected={selected}
          onClose={() => setSelected(null)}
          onNavigate={navigate}
          onDismiss={(id) => {
            setDismissedIds((prev) => [...prev, id]);
            setSelected(null);
            pushToast({ title: 'Marked complete', variant: 'success' });
          }}
        />
      </div>
    );
  }

  // ============================================================================
  // 2. HR OPERATIONS PULSE (NO finance/sales/admin data)
  // ============================================================================
  if (data?.role === 'hr') {
    const items = data.items.filter((i) => !dismissedIds.includes(i.id));
    const s = data.summary;
    return (
      <div className="space-y-8 pb-8">
        <section className="pt-4 pb-2 text-center space-y-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full cv-glass text-xs font-medium text-cv-primary">
              <Users size={13} />
              <span>HR Operations Pulse</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-editorial font-semibold text-cv-text-primary">
              Welcome back, {firstName}.
            </h1>
            <p className="text-sm text-cv-text-secondary max-w-2xl mx-auto">
              People operations at a glance — recruitment pipeline, today&apos;s attendance, leave approvals, onboarding, and intern progress.
            </p>
          </div>
          <ComposerBar />
        </section>

        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label="Total Employees" value={s.total_employees} onClick={() => navigate('/hr/employees')} />
          <StatCard label="Total Interns" value={s.total_interns} onClick={() => navigate('/hr/interns')} />
          <StatCard label="Active People" value={s.active_people} onClick={() => navigate('/hr/employees')} />
          <StatCard label="Pending Candidates" value={s.pending_candidates} onClick={() => navigate('/hr/recruitment')} />
          <StatCard label="Upcoming Interviews" value={s.upcoming_interviews} onClick={() => navigate('/hr/recruitment')} />
          <StatCard label="Present Today" value={s.today_present} onClick={() => navigate('/hr/attendance')} />
          <StatCard label="Absent / Late Today" value={`${s.today_absent} / ${s.today_late}`} onClick={() => navigate('/hr/attendance')} />
          <StatCard label="Pending Leaves" value={s.pending_leaves} onClick={() => navigate('/hr/leave')} />
          <StatCard label="Pending Tasks" value={s.pending_onboarding} onClick={() => navigate('/hr/task-management')} />
          <StatCard label="Draft Evaluations" value={s.pending_evaluations} onClick={() => navigate('/hr/performance')} />
          <StatCard label="Avg Intern Progress" value={`${s.avg_internship_progress_pct}%`} onClick={() => navigate('/hr/progress')} />
        </section>

        <FocusFeedSection
          title="HR Action Feed"
          subtitle="Pending leave requests, active candidates, and onboarding items needing attention."
          items={items}
          loading={loading}
          onSelect={setSelected}
          onNavigate={navigate}
          headerAction={
            <Button variant="outline" size="sm" onClick={() => navigate('/hr')}>
              Open HR Dashboard
            </Button>
          }
          emptyDescription="No pending leave requests, candidates, or onboarding tasks."
        />

        <Card>
          <CardHeader
            title="HR Notifications"
            icon={<Bell size={16} className="text-cv-primary" />}
            action={<Badge variant="neutral">{data.notifications.length}</Badge>}
          />
          <CardContent>
            {data.notifications.length === 0 ? (
              <EmptyState
                icon={<Bell size={22} />}
                title="No notifications"
                description="You are caught up on HR alerts and reminders."
              />
            ) : (
              <div className="divide-y divide-cv-border">
                {data.notifications.map((n) => (
                  <div key={n.id} className="py-3 flex items-start justify-between gap-3">
                    <div className="space-y-0.5 min-w-0">
                      <p className="text-sm font-medium text-cv-text-primary">{n.title}</p>
                      <p className="text-xs text-cv-text-secondary">{n.body}</p>
                    </div>
                    <span className="text-[11px] text-cv-text-muted shrink-0">
                      {formatDate(n.created_at)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <FeedDrawer
          selected={selected}
          onClose={() => setSelected(null)}
          onNavigate={navigate}
          onDismiss={(id) => {
            setDismissedIds((prev) => [...prev, id]);
            setSelected(null);
            pushToast({ title: 'Marked complete', variant: 'success' });
          }}
        />
      </div>
    );
  }

  // ============================================================================
  // 3. PERSONAL USER PULSE (Intern / Employee) — Calm editorial glass aesthetic
  // ============================================================================
  if (data?.role === 'user') {
    const isIntern = data.person_type === 'intern';
    const p = data.profile;
    const s = data.summary;

    const personalFeedItems: PulseFeedItem[] = [
      ...data.tasks
        .filter((t) => t.status !== 'done')
        .slice(0, 4)
        .map((t) => ({
          id: `user-task-${t.id}`,
          category: 'overdue' as const,
          title: t.title,
          client: `Priority: ${t.priority.charAt(0).toUpperCase() + t.priority.slice(1)}`,
          client_id: t.id,
          meta: `Due ${formatDate(t.due_date)} · ${t.status.replace(/_/g, ' ')}`,
          health_score: t.priority === 'high' ? 40 : t.priority === 'medium' ? 70 : 90,
          next_best_action: 'Open your task list to update status or complete it.',
          action_label: 'Open Tasks',
          target_path: '/tasks',
        })),
      ...(isIntern
        ? data.internship_progress
            .filter((m) => m.status !== 'completed')
            .slice(0, 2)
            .map((m) => ({
              id: `user-prog-${m.id}`,
              category: 'onboarding' as const,
              title: m.milestone_title,
              client: p.mentor_name ? `Mentor: ${p.mentor_name}` : 'Internship Milestone',
              client_id: m.id,
              meta: `${m.task_completion_pct}% complete · Review ${formatDate(m.review_date)}`,
              health_score: m.task_completion_pct,
              next_best_action: m.mentor_feedback || 'Keep updating your milestone progress with your mentor.',
              action_label: 'My Profile',
              target_path: '/profile',
            }))
        : []),
      ...data.leaves
        .filter((lv) => lv.status === 'pending')
        .slice(0, 2)
        .map((lv) => ({
          id: `user-leave-${lv.id}`,
          category: 'leave' as const,
          title: `${lv.leave_type.charAt(0).toUpperCase() + lv.leave_type.slice(1)} leave (${lv.days}d)`,
          client: 'Awaiting HR Review',
          client_id: lv.id,
          meta: `${lv.start_date} → ${lv.end_date}`,
          next_best_action: 'Your request is pending approval from HR.',
          action_label: 'My Profile',
          target_path: '/profile',
        })),
      ...data.schedule.slice(0, 2).map((ev) => ({
        id: `user-event-${ev.id}`,
        category: 'followup' as const,
        title: ev.title,
        client: ev.event_type.replace(/_/g, ' '),
        client_id: ev.id,
        meta: formatDate(ev.start_at),
        next_best_action: 'Check your calendar for meeting details and timing.',
        action_label: 'Open Calendar',
        target_path: '/calendar',
      })),
    ].filter((i) => !dismissedIds.includes(i.id));

    return (
      <div className="space-y-8 pb-8">
        {/* Centered editorial hero matching Super Admin Pulse */}
        <section className="pt-4 pb-2 text-center space-y-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full cv-glass text-xs font-medium text-cv-primary">
              <Sparkles size={13} />
              <span>{isIntern ? 'Intern Pulse' : p.person_type === 'employee' ? 'Employee Pulse' : 'codeVstudio Pulse'}</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-editorial font-semibold text-cv-text-primary">
              Good to see you, {firstName}.
            </h1>
            <p className="text-sm text-cv-text-secondary max-w-lg mx-auto">
              {isIntern
                ? 'Your personal focus feed — assigned tasks, internship milestones, attendance, and upcoming schedule in one quiet workspace.'
                : 'Your personal focus feed — tasks, projects, attendance, and upcoming schedule in one quiet workspace.'}
            </p>
          </div>
          <ComposerBar />
        </section>

        {/* Single clean row of 4 KPI StatCards */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label="Pending Tasks" value={s.pending_tasks} onClick={() => navigate('/tasks')} />
          <StatCard label="Completed Tasks" value={s.completed_tasks} onClick={() => navigate('/tasks')} />
          {isIntern ? (
            <StatCard label="Internship Progress" value={`${s.avg_internship_progress_pct}%`} onClick={() => navigate('/profile')} />
          ) : (
            <StatCard label="My Projects" value={s.my_projects} />
          )}
          <StatCard
            label="Today's Attendance"
            value={s.today_attendance.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
          />
        </section>

        {/* Today's Focus Feed (exact 2-col glass card layout + Drawer) */}
        <FocusFeedSection
          title="Today's Focus Feed"
          subtitle="Click any item to inspect & act without losing your place."
          items={personalFeedItems}
          loading={loading}
          onSelect={setSelected}
          onNavigate={navigate}
          headerAction={
            <Button
              variant="outline"
              size="sm"
              icon={<UserCheck size={14} />}
              onClick={() => navigate('/profile')}
            >
              Open My Profile
            </Button>
          }
          emptyDescription="No pending tasks, milestones, or upcoming events right now."
        />

        {/* Internship Progress Overview (Intern only) */}
        {isIntern && (
          <Card>
            <CardHeader
              title="My Internship Progress"
              subtitle={[
                p.department,
                p.mentor_name ? `Mentor: ${p.mentor_name}` : null,
                p.assigned_project ? `Project: ${p.assigned_project}` : null,
              ]
                .filter(Boolean)
                .join(' · ')}
              icon={<GraduationCap size={18} className="text-cv-primary" />}
              action={<Badge variant="primary">{s.avg_internship_progress_pct}% Avg</Badge>}
            />
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-cv-surface-hover border border-cv-border">
                  <p className="text-cv-text-muted">Start Date</p>
                  <p className="font-semibold text-cv-text-primary mt-0.5">{p.start_date || '—'}</p>
                </div>
                <div className="p-3 rounded-xl bg-cv-surface-hover border border-cv-border">
                  <p className="text-cv-text-muted">End Date</p>
                  <p className="font-semibold text-cv-text-primary mt-0.5">{p.end_date || '—'}</p>
                </div>
                <div className="p-3 rounded-xl bg-cv-surface-hover border border-cv-border">
                  <p className="text-cv-text-muted">Mentor</p>
                  <p className="font-semibold text-cv-text-primary mt-0.5">{p.mentor_name || 'Unassigned'}</p>
                </div>
                <div className="p-3 rounded-xl bg-cv-surface-hover border border-cv-border">
                  <p className="text-cv-text-muted">Assigned Project</p>
                  <p className="font-semibold text-cv-text-primary mt-0.5">{p.assigned_project || '—'}</p>
                </div>
              </div>

              {data.internship_progress.length === 0 ? (
                <EmptyState
                  icon={<GraduationCap size={22} />}
                  title="No milestones yet"
                  description="Your mentor has not added internship milestones yet."
                />
              ) : (
                <div className="space-y-3">
                  {data.internship_progress.map((m) => (
                    <div key={m.id} className="p-3 rounded-xl border border-cv-border space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-medium text-cv-text-primary">{m.milestone_title}</p>
                        <Badge variant={m.status === 'completed' ? 'success' : 'neutral'}>
                          {m.status.replace(/_/g, ' ')}
                        </Badge>
                      </div>
                      <Progress value={m.task_completion_pct} />
                      <div className="flex items-center justify-between text-xs text-cv-text-muted">
                        <span>{m.task_completion_pct}% complete</span>
                        <span>Review: {formatDate(m.review_date)}</span>
                      </div>
                      {m.mentor_feedback && (
                        <p className="text-xs text-cv-text-secondary bg-cv-surface-hover p-2 rounded-lg">
                          {m.mentor_feedback}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* My Tasks */}
          <Card>
            <CardHeader
              title="My Tasks"
              icon={<Briefcase size={16} className="text-cv-primary" />}
              action={
                <Button variant="ghost" size="sm" onClick={() => navigate('/tasks')}>
                  View All
                </Button>
              }
            />
            <CardContent>
              {data.tasks.length === 0 ? (
                <EmptyState icon={<CheckCircle2 size={22} />} title="No assigned tasks" description="Tasks assigned to you will appear here." />
              ) : (
                <div className="divide-y divide-cv-border">
                  {data.tasks.map((t) => (
                    <div key={t.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-cv-text-primary truncate">{t.title}</p>
                        <p className="text-xs text-cv-text-muted">Due: {formatDate(t.due_date)}</p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <Badge variant={t.priority === 'high' ? 'danger' : 'neutral'}>{t.priority}</Badge>
                        <Badge variant={t.status === 'done' ? 'success' : 'warning'}>{t.status}</Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* My Projects */}
          <Card>
            <CardHeader
              title="My Projects"
              icon={<FolderKanban size={16} className="text-cv-primary" />}
            />
            <CardContent>
              {data.projects.length === 0 ? (
                <EmptyState icon={<FolderKanban size={22} />} title="No assigned projects" description="Projects linked to your workspace will appear here." />
              ) : (
                <div className="divide-y divide-cv-border">
                  {data.projects.map((proj) => (
                    <div key={proj.id} className="py-2.5 flex items-center justify-between gap-3">
                      <p className="text-sm font-medium text-cv-text-primary truncate">{proj.name}</p>
                      <Badge variant={proj.status === 'active' ? 'success' : 'neutral'}>{proj.status}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* My Attendance */}
          <Card>
            <CardHeader
              title="My Attendance"
              icon={<UserCheck size={16} className="text-cv-primary" />}
            />
            <CardContent>
              {data.attendance.length === 0 ? (
                <EmptyState icon={<UserCheck size={22} />} title="No attendance records" description="Your daily attendance history will appear here." />
              ) : (
                <div className="divide-y divide-cv-border">
                  {data.attendance.map((a) => (
                    <div key={a.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                      <span className="font-mono text-cv-text-primary">{a.attendance_date}</span>
                      <span className="text-xs text-cv-text-muted">
                        {a.check_in || '—'} / {a.check_out || '—'}
                      </span>
                      <Badge variant={a.status === 'present' ? 'success' : a.status === 'absent' ? 'danger' : 'warning'}>
                        {a.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* My Leave */}
          <Card>
            <CardHeader
              title="My Leave"
              icon={<CalendarDays size={16} className="text-cv-primary" />}
            />
            <CardContent>
              {data.leaves.length === 0 ? (
                <EmptyState icon={<CalendarDays size={22} />} title="No leave requests" description="Your leave history and approvals will appear here." />
              ) : (
                <div className="divide-y divide-cv-border">
                  {data.leaves.map((lv) => (
                    <div key={lv.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-cv-text-primary capitalize">{lv.leave_type} ({lv.days}d)</p>
                        <p className="text-xs text-cv-text-muted">{lv.start_date} → {lv.end_date}</p>
                      </div>
                      <Badge variant={lv.status === 'approved' ? 'success' : lv.status === 'rejected' ? 'danger' : 'warning'}>
                        {lv.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* My Performance */}
          <Card>
            <CardHeader
              title="My Performance"
              icon={<Award size={16} className="text-cv-primary" />}
            />
            <CardContent>
              {data.evaluations.length === 0 ? (
                <EmptyState icon={<Award size={22} />} title="No evaluations yet" description="Evaluations and feedback shared with you will appear here." />
              ) : (
                <div className="space-y-3">
                  {data.evaluations.map((ev) => (
                    <div key={ev.id} className="p-3 rounded-xl border border-cv-border space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-cv-text-primary">{ev.period}</span>
                        <Badge variant="primary">{ev.rating}/5</Badge>
                      </div>
                      {ev.feedback && <p className="text-xs text-cv-text-secondary">{ev.feedback}</p>}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* My Schedule & Notifications */}
          <Card>
            <CardHeader
              title="Schedule & Notifications"
              icon={<Bell size={16} className="text-cv-primary" />}
            />
            <CardContent className="space-y-4">
              {data.schedule.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-cv-text-muted">Upcoming</p>
                  {data.schedule.map((ev) => (
                    <div key={ev.id} className="flex items-center justify-between text-sm py-1.5 border-b border-cv-border last:border-0">
                      <span className="text-cv-text-primary truncate">{ev.title}</span>
                      <span className="text-xs text-cv-text-muted shrink-0">{formatDate(ev.start_at)}</span>
                    </div>
                  ))}
                </div>
              )}
              {data.notifications.length === 0 && data.schedule.length === 0 ? (
                <EmptyState icon={<Bell size={22} />} title="All clear" description="No upcoming events or new notifications." />
              ) : (
                data.notifications.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-cv-text-muted">Notifications</p>
                    {data.notifications.map((n) => (
                      <div key={n.id} className="py-1.5 border-b border-cv-border last:border-0">
                        <p className="text-sm font-medium text-cv-text-primary">{n.title}</p>
                        <p className="text-xs text-cv-text-secondary">{n.body}</p>
                      </div>
                    ))}
                  </div>
                )
              )}
            </CardContent>
          </Card>
        </div>

        <FeedDrawer
          selected={selected}
          onClose={() => setSelected(null)}
          onNavigate={navigate}
          onDismiss={(id) => {
            setDismissedIds((prev) => [...prev, id]);
            setSelected(null);
            pushToast({ title: 'Marked complete', variant: 'success' });
          }}
        />
      </div>
    );
  }

  return null;
}

function FocusFeedSection({
  title,
  subtitle,
  items,
  loading,
  onSelect,
  onNavigate,
  headerAction,
  emptyDescription,
}: {
  title: string;
  subtitle: string;
  items: PulseFeedItem[];
  loading: boolean;
  onSelect: (item: PulseFeedItem) => void;
  onNavigate: (path: string) => void;
  headerAction?: React.ReactNode;
  emptyDescription: string;
}) {
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-editorial font-semibold text-cv-text-primary">{title}</h2>
          <p className="text-xs text-cv-text-muted">{subtitle}</p>
        </div>
        {headerAction}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="cv-card p-5 space-y-3">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="cv-card p-10 text-center space-y-2">
          <CheckCircle2 size={28} className="mx-auto text-cv-success" />
          <p className="text-sm font-semibold text-cv-text-primary">All caught up for today</p>
          <p className="text-xs text-cv-text-muted">{emptyDescription}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {items.map((item) => {
            const cfg = catConfig[item.category];
            return (
              <div
                key={item.id}
                onClick={() => onSelect(item)}
                className="cv-card p-5 cursor-pointer flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1.5 min-w-0">
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium border',
                        cfg.pill
                      )}
                    >
                      {cfg.icon}
                      {cfg.label}
                    </span>
                    <h3 className="text-sm font-semibold text-cv-text-primary truncate pt-0.5">
                      {item.title}
                    </h3>
                    <p className="text-xs text-cv-text-muted">
                      {item.client} · <span className="font-mono">{item.meta}</span>
                    </p>
                  </div>
                  {typeof item.health_score === 'number' && (
                    <DealHealthRing score={item.health_score} size={40} />
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-cv-border">
                  <p className="text-xs text-cv-text-secondary truncate">
                    <span className="font-semibold text-cv-primary">Next:</span>{' '}
                    {item.next_best_action}
                  </p>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onNavigate(item.target_path);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-medium text-cv-primary hover:underline shrink-0 cursor-pointer"
                  >
                    {item.action_label}
                    <ArrowRight size={12} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

function FeedDrawer({
  selected,
  onClose,
  onNavigate,
  onDismiss,
}: {
  selected: PulseFeedItem | null;
  onClose: () => void;
  onNavigate: (path: string) => void;
  onDismiss: (id: string) => void;
}) {
  return (
    <Drawer
      open={Boolean(selected)}
      onClose={onClose}
      title={selected?.title}
      subtitle={selected?.client}
    >
      {selected && (
        <div className="space-y-5">
          <div className="p-4 rounded-2xl bg-cv-primary-light border border-cv-primary-border">
            <p className="text-xs font-semibold uppercase tracking-wider text-cv-primary mb-1">
              Next Best Action
            </p>
            <p className="text-sm text-cv-text-primary">{selected.next_best_action}</p>
          </div>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between py-2 border-b border-cv-border">
              <span className="text-cv-text-muted">Details</span>
              <span className="font-mono text-cv-text-primary">{selected.meta}</span>
            </div>
            {typeof selected.health_score === 'number' && (
              <div className="flex justify-between items-center py-2 border-b border-cv-border">
                <span className="text-cv-text-muted">Health Score</span>
                <DealHealthRing score={selected.health_score} showLabel />
              </div>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button className="flex-1" onClick={() => onNavigate(selected.target_path)}>
              {selected.action_label}
            </Button>
            <Button variant="outline" onClick={() => onDismiss(selected.id)}>
              Done
            </Button>
          </div>
        </div>
      )}
    </Drawer>
  );
}
