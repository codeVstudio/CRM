import { useCallback, useEffect, useState } from 'react';
import { Plus, Check, X, Eye, Pencil } from 'lucide-react';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/layout';
import { DataTable, type DataTableColumn } from '@/components/data';
import { Avatar, Badge, Button, Input, Modal, Select, Textarea, useToastStore } from '@/components/ui';
import { ErrorState } from '@/components/feedback';

export type HrSection =
  | 'recruitment'
  | 'employees'
  | 'interns'
  | 'onboarding'
  | 'attendance'
  | 'leave'
  | 'performance'
  | 'progress'
  | 'reports';

interface CandidateRow {
  id: number;
  name: string;
  email: string;
  position: string;
  stage: string;
  feedback?: string | null;
}

interface ProfileRow {
  id: number;
  user_id?: number | null;
  person_type: string;
  full_name: string;
  email: string;
  phone?: string | null;
  department?: string | null;
  designation?: string | null;
  status: string;
  mentor_name?: string | null;
  assigned_project?: string | null;
  github_username?: string | null;
  github_repo?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  notes?: string | null;
  progress_pct?: number;
  progress_status?: string;
}

interface ProfileDetailsResponse {
  profile: ProfileRow;
  summary: {
    avg_progress_pct: number;
    attendance_count: number;
    leave_count: number;
    evaluation_count: number;
    onboarding_completed: number;
    onboarding_total: number;
  };
  onboarding: Array<{ id: number; title: string; status: string; document_submitted: boolean; due_date?: string | null }>;
  attendance: Array<{ id: number; attendance_date: string; status: string; check_in?: string | null; check_out?: string | null }>;
  leaves: Array<{ id: number; leave_type: string; start_date: string; end_date: string; days: number; status: string }>;
  evaluations: Array<{ id: number; period: string; rating: number; feedback?: string | null; status: string }>;
  progress: Array<{ id: number; milestone_title: string; task_completion_pct: number; mentor_feedback?: string | null; status: string }>;
}

interface OnboardingRow {
  id: number;
  profile_id: number;
  profile_name: string;
  title: string;
  task_type: string;
  status: string;
  document_submitted: boolean;
  due_date?: string | null;
}

interface AttendanceRow {
  id: number;
  profile_id: number;
  profile_name: string;
  attendance_date: string;
  status: string;
  check_in?: string | null;
  check_out?: string | null;
}

interface LeaveRow {
  id: number;
  profile_id: number;
  profile_name: string;
  leave_type: string;
  start_date: string;
  end_date: string;
  days: number;
  reason?: string | null;
  status: string;
}

interface EvalRow {
  id: number;
  profile_id: number;
  profile_name: string;
  evaluation_type: string;
  period: string;
  rating: number;
  feedback?: string | null;
  status: string;
}

interface ProgressRow {
  id: number;
  profile_id: number;
  profile_name: string;
  milestone_title: string;
  task_completion_pct: number;
  mentor_feedback?: string | null;
  status: string;
  review_date?: string | null;
}

const SECTION_META: Record<HrSection, { title: string; subtitle: string; addLabel?: string }> = {
  recruitment: { title: 'Recruitment & Candidates', subtitle: 'Track applicants, stages, interviews, and feedback.', addLabel: 'Add Candidate' },
  employees: { title: 'Employee Management', subtitle: 'Employee directory, profiles, status, and optional login account creation.', addLabel: 'Add Employee' },
  interns: { title: 'Intern Management', subtitle: 'Intern profiles, mentors, duration, progress, and linked login accounts.', addLabel: 'Add Intern' },
  onboarding: { title: 'Task Management', subtitle: 'Assign tasks to interns and employees and track their completion status.', addLabel: 'Add Task' },
  attendance: { title: 'Attendance', subtitle: 'Record and review daily attendance for employees and interns.', addLabel: 'Record Attendance' },
  leave: { title: 'Leave Management', subtitle: 'Review, approve, or reject leave requests.', addLabel: 'Add Leave Request' },
  performance: { title: 'Performance & Evaluations', subtitle: 'Manage employee and intern performance evaluations.', addLabel: 'Add Evaluation' },
  progress: { title: 'Internship Progress & Reports', subtitle: 'Track internship milestones, completion %, and mentor feedback.', addLabel: 'Add Milestone' },
  reports: { title: 'HR Reports', subtitle: 'Real-time HR summaries generated directly from database records.' },
};

export function HrSectionPage({ section, embedded = false }: { section: HrSection; embedded?: boolean }) {
  const pushToast = useToastStore((s) => s.push);
  const [rows, setRows] = useState<Array<Record<string, unknown>>>([]);
  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [reportData, setReportData] = useState<Record<string, unknown> | null>(null);
  const [reportType, setReportType] = useState('employees');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProfile, setEditingProfile] = useState<ProfileRow | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [details, setDetails] = useState<ProfileDetailsResponse | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (section === 'recruitment') {
        setRows(await api.get('/hr/candidates'));
      } else if (section === 'employees' || section === 'interns') {
        const params = new URLSearchParams({
          person_type: section === 'employees' ? 'employee' : 'intern',
        });
        if (searchQuery.trim()) params.set('search', searchQuery.trim());
        if (statusFilter) params.set('status', statusFilter);
        setRows(await api.get(`/hr/profiles?${params.toString()}`));
      } else if (section === 'onboarding') {
        const [items, profs] = await Promise.all([api.get<Array<Record<string, unknown>>>('/hr/onboarding'), api.get<ProfileRow[]>('/hr/profiles')]);
        setRows(items);
        setProfiles(profs);
      } else if (section === 'attendance') {
        const [items, profs] = await Promise.all([api.get<Array<Record<string, unknown>>>('/hr/attendance'), api.get<ProfileRow[]>('/hr/profiles')]);
        setRows(items);
        setProfiles(profs);
      } else if (section === 'leave') {
        const [items, profs] = await Promise.all([api.get<Array<Record<string, unknown>>>('/hr/leaves'), api.get<ProfileRow[]>('/hr/profiles')]);
        setRows(items);
        setProfiles(profs);
      } else if (section === 'performance') {
        const [items, profs] = await Promise.all([api.get<Array<Record<string, unknown>>>('/hr/evaluations'), api.get<ProfileRow[]>('/hr/profiles')]);
        setRows(items);
        setProfiles(profs);
      } else if (section === 'progress') {
        const [items, profs] = await Promise.all([api.get<Array<Record<string, unknown>>>('/hr/internship-progress'), api.get<ProfileRow[]>('/hr/profiles?person_type=intern')]);
        setRows(items);
        setProfiles(profs);
      } else if (section === 'reports') {
        setReportData(await api.get<Record<string, unknown>>(`/hr/reports/${reportType}`));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load HR data');
    } finally {
      setLoading(false);
    }
  }, [section, reportType, searchQuery, statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const setField = (key: string, val: string) => setForm((f) => ({ ...f, [key]: val }));

  const openProfileDetails = async (profileId: number) => {
    setDetailsOpen(true);
    setDetailsLoading(true);
    setDetails(null);
    try {
      const res = await api.get<ProfileDetailsResponse>(`/hr/profiles/${profileId}/details`);
      setDetails(res);
    } catch (err) {
      pushToast({ title: err instanceof Error ? err.message : 'Could not load details', variant: 'error' });
    } finally {
      setDetailsLoading(false);
    }
  };

  const openEditProfile = (p: ProfileRow) => {
    setEditingProfile(p);
    setForm({
      full_name: p.full_name,
      email: p.email,
      phone: p.phone || '',
      department: p.department || '',
      designation: p.designation || '',
      mentor_name: p.mentor_name || '',
      assigned_project: p.assigned_project || '',
      github_username: p.github_username || '',
      github_repo: p.github_repo || '',
      start_date: p.start_date || '',
      end_date: p.end_date || '',
      status: p.status || 'active',
      notes: p.notes || '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (section === 'recruitment') {
        await api.post('/hr/candidates', {
          name: form.name || '',
          email: form.email || '',
          phone: form.phone || undefined,
          position: form.position || '',
          stage: form.stage || 'applied',
          feedback: form.feedback || undefined,
        });
      } else if ((section === 'employees' || section === 'interns') && editingProfile) {
        await api.patch(`/hr/profiles/${editingProfile.id}`, {
          full_name: form.full_name || editingProfile.full_name,
          phone: form.phone || null,
          department: form.department || null,
          designation: form.designation || null,
          mentor_name: form.mentor_name || null,
          assigned_project: form.assigned_project || null,
          github_username: form.github_username || null,
          github_repo: form.github_repo || null,
          start_date: form.start_date || null,
          end_date: form.end_date || null,
          status: form.status || editingProfile.status,
          notes: form.notes || null,
        });
      } else if (section === 'employees' || section === 'interns') {
        await api.post('/hr/profiles', {
          person_type: section === 'employees' ? 'employee' : 'intern',
          full_name: form.full_name || '',
          email: form.email || '',
          phone: form.phone || undefined,
          department: form.department || undefined,
          designation: form.designation || undefined,
          mentor_name: form.mentor_name || undefined,
          assigned_project: form.assigned_project || undefined,
          github_username: form.github_username || undefined,
          github_repo: form.github_repo || undefined,
          start_date: form.start_date || undefined,
          end_date: form.end_date || undefined,
          status: form.status || 'active',
          create_user_account: Boolean(form.password),
          password: form.password || undefined,
        });
      } else if (section === 'onboarding') {
        await api.post('/hr/onboarding', {
          profile_id: Number(form.profile_id || profiles[0]?.id || 0),
          title: form.title || '',
          task_type: form.task_type || 'task',
          due_date: form.due_date || undefined,
        });
      } else if (section === 'attendance') {
        await api.post('/hr/attendance', {
          profile_id: Number(form.profile_id || profiles[0]?.id || 0),
          attendance_date: form.attendance_date || new Date().toISOString().slice(0, 10),
          status: form.status || 'present',
          check_in: form.check_in || undefined,
          check_out: form.check_out || undefined,
        });
      } else if (section === 'leave') {
        await api.post('/hr/leaves', {
          profile_id: Number(form.profile_id || profiles[0]?.id || 0),
          leave_type: form.leave_type || 'casual',
          start_date: form.start_date || '',
          end_date: form.end_date || '',
          days: Number(form.days || 1),
          reason: form.reason || undefined,
        });
      } else if (section === 'performance') {
        await api.post('/hr/evaluations', {
          profile_id: Number(form.profile_id || profiles[0]?.id || 0),
          evaluation_type: form.evaluation_type || 'employee',
          period: form.period || 'Q4 2026',
          rating: Number(form.rating || 4),
          feedback: form.feedback || undefined,
          status: 'completed',
        });
      } else if (section === 'progress') {
        await api.post('/hr/internship-progress', {
          profile_id: Number(form.profile_id || profiles[0]?.id || 0),
          milestone_title: form.milestone_title || '',
          task_completion_pct: Number(form.task_completion_pct || 0),
          mentor_feedback: form.mentor_feedback || undefined,
          review_date: form.review_date || undefined,
        });
      }
      pushToast({ title: editingProfile ? 'Profile updated' : 'Saved successfully', variant: 'success' });
      setForm({});
      setEditingProfile(null);
      setModalOpen(false);
      void load();
    } catch (err) {
      pushToast({ title: err instanceof Error ? err.message : 'Save failed', variant: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  const meta = SECTION_META[section];

  const renderContent = () => {
    if (error) return <ErrorState description={error} onRetry={() => void load()} />;

    if (section === 'reports') {
      return (
        <div className="space-y-4">
          <div className="max-w-xs">
            <Select
              label="Report Type"
              value={reportType}
              onChange={(e) => setReportType(e.target.value)}
              options={[
                { label: 'Employees Report', value: 'employees' },
                { label: 'Interns Report', value: 'interns' },
                { label: 'Attendance Report', value: 'attendance' },
                { label: 'Leave Report', value: 'leaves' },
                { label: 'Recruitment Report', value: 'recruitment' },
                { label: 'Performance Report', value: 'performance' },
              ]}
            />
          </div>
          <pre className="cv-card p-4 text-xs font-mono overflow-x-auto text-cv-text-primary">
            {loading ? 'Loading report...' : JSON.stringify(reportData, null, 2)}
          </pre>
        </div>
      );
    }

    if (section === 'recruitment') {
      const cols: DataTableColumn<CandidateRow>[] = [
        { key: 'name', header: 'Candidate', render: (c) => <div><p className="font-semibold">{c.name}</p><p className="text-xs text-cv-text-muted">{c.email}</p></div> },
        { key: 'position', header: 'Position', render: (c) => c.position },
        {
          key: 'stage',
          header: 'Stage',
          render: (c) => (
            <Select
              value={c.stage}
              onChange={async (e) => {
                await api.patch(`/hr/candidates/${c.id}`, { stage: e.target.value });
                pushToast({ title: 'Candidate stage updated', variant: 'success' });
                void load();
              }}
              options={[
                { label: 'Applied', value: 'applied' },
                { label: 'Screening', value: 'screening' },
                { label: 'Interview', value: 'interview' },
                { label: 'Offered', value: 'offered' },
                { label: 'Hired', value: 'hired' },
                { label: 'Rejected', value: 'rejected' },
              ]}
            />
          ),
        },
        { key: 'feedback', header: 'Feedback', render: (c) => <span className="text-xs text-cv-text-muted">{c.feedback || '—'}</span> },
      ];
      return <DataTable data={rows as unknown as CandidateRow[]} columns={cols} keyField={(r) => r.id} loading={loading} />;
    }

    if (section === 'employees' || section === 'interns') {
      const cols: DataTableColumn<ProfileRow>[] = [
        {
          key: 'full_name',
          header: section === 'interns' ? 'Intern' : 'Employee',
          render: (p) => (
            <div className="flex items-center gap-2.5">
              <Avatar name={p.full_name} size="sm" />
              <div>
                <p className="font-semibold">{p.full_name}</p>
                <p className="text-xs text-cv-text-muted">{p.email}{p.phone ? ` · ${p.phone}` : ''}</p>
              </div>
            </div>
          ),
        },
        { key: 'department', header: 'Department', render: (p) => p.department || '—' },
        ...(section === 'interns'
          ? [
              { key: 'mentor_name', header: 'Mentor', render: (p: ProfileRow) => p.mentor_name || '—' },
              { key: 'duration', header: 'Duration', render: (p: ProfileRow) => `${p.start_date || '—'} → ${p.end_date || '—'}` },
              {
                key: 'progress',
                header: 'Progress',
                render: (p: ProfileRow) => (
                  <Badge variant={p.progress_status === 'completed' ? 'success' : p.progress_status === 'in_progress' ? 'primary' : 'neutral'}>
                    {p.progress_pct ?? 0}%
                  </Badge>
                ),
              },
            ]
          : [{ key: 'designation', header: 'Designation', render: (p: ProfileRow) => p.designation || '—' }]),
        { key: 'status', header: 'Status', render: (p) => <Badge variant={p.status === 'active' ? 'success' : 'warning'}>{p.status}</Badge> },
        {
          key: 'actions',
          header: 'Actions',
          render: (p) => (
            <div className="flex items-center gap-1.5">
              <Button size="sm" variant="outline" icon={<Eye size={12} />} onClick={() => void openProfileDetails(p.id)}>
                View
              </Button>
              <Button size="sm" variant="outline" icon={<Pencil size={12} />} onClick={() => openEditProfile(p)}>
                Edit
              </Button>
            </div>
          ),
        },
      ];
      return (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3 items-end">
            <div className="flex-1 min-w-[220px]">
              <Input
                label="Search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`Search ${section} by name, email, department...`}
              />
            </div>
            <div className="w-44">
              <Select
                label="Status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                options={[
                  { label: 'All Statuses', value: '' },
                  { label: 'Active', value: 'active' },
                  { label: 'Onboarding', value: 'onboarding' },
                  { label: 'Completed', value: 'completed' },
                  { label: 'Inactive', value: 'inactive' },
                ]}
              />
            </div>
          </div>
          <DataTable data={rows as unknown as ProfileRow[]} columns={cols} keyField={(r) => r.id} loading={loading} />
        </div>
      );
    }

    if (section === 'onboarding') {
      const cols: DataTableColumn<OnboardingRow>[] = [
        { key: 'profile_name', header: 'Person', render: (o) => o.profile_name },
        { key: 'title', header: 'Task', render: (o) => o.title },
        { key: 'document_submitted', header: 'Document', render: (o) => <Badge variant={o.document_submitted ? 'success' : 'neutral'}>{o.document_submitted ? 'Submitted' : 'Pending'}</Badge> },
        {
          key: 'status',
          header: 'Status',
          render: (o) => (
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                await api.patch(`/hr/onboarding/${o.id}`, {
                  status: o.status === 'completed' ? 'pending' : 'completed',
                  document_submitted: o.status !== 'completed',
                });
                void load();
              }}
            >
              {o.status === 'completed' ? 'Completed' : 'Mark Complete'}
            </Button>
          ),
        },
      ];
      return <DataTable data={rows as unknown as OnboardingRow[]} columns={cols} keyField={(r) => r.id} loading={loading} />;
    }

    if (section === 'attendance') {
      const cols: DataTableColumn<AttendanceRow>[] = [
        { key: 'profile_name', header: 'Person', render: (a) => a.profile_name },
        { key: 'attendance_date', header: 'Date', render: (a) => a.attendance_date },
        { key: 'status', header: 'Status', render: (a) => <Badge variant={a.status === 'present' ? 'success' : a.status === 'late' ? 'warning' : 'danger'}>{a.status}</Badge> },
        { key: 'times', header: 'Check In / Out', render: (a) => `${a.check_in || '—'} / ${a.check_out || '—'}` },
      ];
      return <DataTable data={rows as unknown as AttendanceRow[]} columns={cols} keyField={(r) => r.id} loading={loading} />;
    }

    if (section === 'leave') {
      const cols: DataTableColumn<LeaveRow>[] = [
        { key: 'profile_name', header: 'Person', render: (l) => l.profile_name },
        { key: 'leave_type', header: 'Type', render: (l) => l.leave_type },
        { key: 'dates', header: 'Dates', render: (l) => `${l.start_date} → ${l.end_date} (${l.days}d)` },
        { key: 'status', header: 'Status', render: (l) => <Badge variant={l.status === 'approved' ? 'success' : l.status === 'rejected' ? 'danger' : 'warning'}>{l.status}</Badge> },
        {
          key: 'actions',
          header: 'Action',
          render: (l) =>
            l.status === 'pending' ? (
              <div className="flex gap-1.5">
                <Button size="sm" variant="outline" icon={<Check size={12} />} onClick={async () => { await api.patch(`/hr/leaves/${l.id}/review`, { status: 'approved' }); void load(); }}>Approve</Button>
                <Button size="sm" variant="outline" icon={<X size={12} />} onClick={async () => { await api.patch(`/hr/leaves/${l.id}/review`, { status: 'rejected' }); void load(); }}>Reject</Button>
              </div>
            ) : (
              <span className="text-xs text-cv-text-muted">Reviewed</span>
            ),
        },
      ];
      return <DataTable data={rows as unknown as LeaveRow[]} columns={cols} keyField={(r) => r.id} loading={loading} />;
    }

    if (section === 'performance') {
      const cols: DataTableColumn<EvalRow>[] = [
        { key: 'profile_name', header: 'Person', render: (ev) => ev.profile_name },
        { key: 'evaluation_type', header: 'Type', render: (ev) => ev.evaluation_type },
        { key: 'period', header: 'Period', render: (ev) => ev.period },
        { key: 'rating', header: 'Rating', render: (ev) => `${ev.rating} / 5` },
        { key: 'feedback', header: 'Feedback', render: (ev) => ev.feedback || '—' },
      ];
      return <DataTable data={rows as unknown as EvalRow[]} columns={cols} keyField={(r) => r.id} loading={loading} />;
    }

    const cols: DataTableColumn<ProgressRow>[] = [
      { key: 'profile_name', header: 'Intern', render: (p) => p.profile_name },
      { key: 'milestone_title', header: 'Milestone', render: (p) => p.milestone_title },
      { key: 'task_completion_pct', header: 'Completion', render: (p) => `${p.task_completion_pct}%` },
      { key: 'mentor_feedback', header: 'Mentor Feedback', render: (p) => p.mentor_feedback || '—' },
      { key: 'status', header: 'Status', render: (p) => <Badge variant={p.status === 'completed' ? 'success' : 'primary'}>{p.status}</Badge> },
    ];
    return <DataTable data={rows as unknown as ProgressRow[]} columns={cols} keyField={(r) => r.id} loading={loading} />;
  };

  const profileOptions = profiles.map((p) => ({ label: `${p.full_name} (${p.person_type})`, value: String(p.id) }));

  return (
    <div className="space-y-6">
      {embedded ? (
        meta.addLabel && (
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-cv-text-muted">{meta.subtitle}</p>
            <Button
              size="sm"
              icon={<Plus size={14} />}
              onClick={() => {
                setEditingProfile(null);
                setForm({});
                setModalOpen(true);
              }}
            >
              {meta.addLabel}
            </Button>
          </div>
        )
      ) : (
        <PageHeader
          title={meta.title}
          subtitle={meta.subtitle}
          actions={
            meta.addLabel ? (
              <Button
                size="sm"
                icon={<Plus size={14} />}
                onClick={() => {
                  setEditingProfile(null);
                  setForm({});
                  setModalOpen(true);
                }}
              >
                {meta.addLabel}
              </Button>
            ) : undefined
          }
        />
      )}

      {renderContent()}

      {meta.addLabel && (
        <Modal
          isOpen={modalOpen}
          onClose={() => {
            setModalOpen(false);
            setEditingProfile(null);
          }}
          title={editingProfile ? `Edit ${editingProfile.full_name}` : meta.addLabel}
        >
          <form onSubmit={handleSubmit} className="space-y-3">
            {section === 'recruitment' && (
              <>
                <Input label="Name" required value={form.name || ''} onChange={(e) => setField('name', e.target.value)} />
                <Input label="Email" type="email" required value={form.email || ''} onChange={(e) => setField('email', e.target.value)} />
                <Input label="Position" required value={form.position || ''} onChange={(e) => setField('position', e.target.value)} />
                <Textarea label="Feedback / Notes" value={form.feedback || ''} onChange={(e) => setField('feedback', e.target.value)} />
              </>
            )}

            {(section === 'employees' || section === 'interns') && (
              <>
                <Input label="Full Name" required value={form.full_name || ''} onChange={(e) => setField('full_name', e.target.value)} />
                {!editingProfile && (
                  <Input label="Email" type="email" required value={form.email || ''} onChange={(e) => setField('email', e.target.value)} />
                )}
                <Input label="Phone Number" value={form.phone || ''} onChange={(e) => setField('phone', e.target.value)} />
                <Input label="Department" value={form.department || ''} onChange={(e) => setField('department', e.target.value)} />
                {section === 'interns' && (
                  <>
                    <Input label="Assigned Mentor" value={form.mentor_name || ''} onChange={(e) => setField('mentor_name', e.target.value)} />
                    <div className="grid grid-cols-2 gap-3">
                      <Input type="date" label="Start Date" value={form.start_date || ''} onChange={(e) => setField('start_date', e.target.value)} />
                      <Input type="date" label="End Date" value={form.end_date || ''} onChange={(e) => setField('end_date', e.target.value)} />
                    </div>
                  </>
                )}
                <Input label="Designation" value={form.designation || ''} onChange={(e) => setField('designation', e.target.value)} />
                <Input label="Assigned Project" placeholder="e.g. Quran Bytes" value={form.assigned_project || ''} onChange={(e) => setField('assigned_project', e.target.value)} />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Input label="GitHub Username" placeholder="e.g. octocat" value={form.github_username || ''} onChange={(e) => setField('github_username', e.target.value)} />
                  <Input label="GitHub Repository (owner/repo)" placeholder="codeVstudio/quran_bytes" value={form.github_repo || ''} onChange={(e) => setField('github_repo', e.target.value)} />
                </div>
                <Select
                  label="Status"
                  value={form.status || 'active'}
                  onChange={(e) => setField('status', e.target.value)}
                  options={[
                    { label: 'Active', value: 'active' },
                    { label: 'Onboarding', value: 'onboarding' },
                    { label: 'Completed', value: 'completed' },
                    { label: 'Inactive', value: 'inactive' },
                  ]}
                />
                {!editingProfile && (
                  <Input label="Login Password (optional — creates linked User account)" type="password" value={form.password || ''} onChange={(e) => setField('password', e.target.value)} />
                )}
              </>
            )}

            {['onboarding', 'attendance', 'leave', 'performance', 'progress'].includes(section) && (
              <Select
                label={section === 'progress' ? 'Intern' : 'Employee / Intern'}
                required
                value={form.profile_id || (profileOptions[0]?.value ?? '')}
                onChange={(e) => setField('profile_id', e.target.value)}
                options={profileOptions}
              />
            )}

            {section === 'onboarding' && (
              <>
                <Input label="Task Title" required value={form.title || ''} onChange={(e) => setField('title', e.target.value)} />
                <Input type="date" label="Due Date" value={form.due_date || ''} onChange={(e) => setField('due_date', e.target.value)} />
              </>
            )}

            {section === 'attendance' && (
              <>
                <Input type="date" label="Date" value={form.attendance_date || new Date().toISOString().slice(0, 10)} onChange={(e) => setField('attendance_date', e.target.value)} />
                <Select
                  label="Status"
                  value={form.status || 'present'}
                  onChange={(e) => setField('status', e.target.value)}
                  options={[
                    { label: 'Present', value: 'present' },
                    { label: 'Late', value: 'late' },
                    { label: 'Absent', value: 'absent' },
                    { label: 'Half Day', value: 'half_day' },
                    { label: 'Leave', value: 'leave' },
                  ]}
                />
                <Input label="Check In" placeholder="09:30" value={form.check_in || ''} onChange={(e) => setField('check_in', e.target.value)} />
              </>
            )}

            {section === 'leave' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Input type="date" label="Start Date" required value={form.start_date || ''} onChange={(e) => setField('start_date', e.target.value)} />
                  <Input type="date" label="End Date" required value={form.end_date || ''} onChange={(e) => setField('end_date', e.target.value)} />
                </div>
                <Input label="Days" type="number" value={form.days || '1'} onChange={(e) => setField('days', e.target.value)} />
                <Textarea label="Reason" value={form.reason || ''} onChange={(e) => setField('reason', e.target.value)} />
              </>
            )}

            {section === 'performance' && (
              <>
                <Input label="Period" required placeholder="Q4 2026" value={form.period || ''} onChange={(e) => setField('period', e.target.value)} />
                <Input label="Rating (1-5)" type="number" min={1} max={5} value={form.rating || '4'} onChange={(e) => setField('rating', e.target.value)} />
                <Textarea label="Feedback" value={form.feedback || ''} onChange={(e) => setField('feedback', e.target.value)} />
              </>
            )}

            {section === 'progress' && (
              <>
                <Input label="Milestone Title" required value={form.milestone_title || ''} onChange={(e) => setField('milestone_title', e.target.value)} />
                <Input label="Completion %" type="number" min={0} max={100} value={form.task_completion_pct || '50'} onChange={(e) => setField('task_completion_pct', e.target.value)} />
                <Textarea label="Mentor Feedback" value={form.mentor_feedback || ''} onChange={(e) => setField('mentor_feedback', e.target.value)} />
              </>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
              <Button type="submit" loading={submitting}>Save</Button>
            </div>
          </form>
        </Modal>
      )}

      <Modal
        isOpen={detailsOpen}
        onClose={() => setDetailsOpen(false)}
        title={details?.profile.full_name || 'Profile Details'}
        maxWidth="2xl"
      >
        {detailsLoading || !details ? (
          <p className="text-sm text-cv-text-muted py-6 text-center">Loading profile details...</p>
        ) : (
          <div className="space-y-4 text-sm">
            <div className="flex items-center gap-3 pb-3 border-b border-cv-border">
              <Avatar name={details.profile.full_name} size="lg" />
              <div>
                <p className="font-semibold text-cv-text-primary">{details.profile.full_name}</p>
                <p className="text-xs text-cv-text-muted">{details.profile.email}{details.profile.phone ? ` · ${details.profile.phone}` : ''}</p>
                <div className="flex gap-2 mt-1">
                  <Badge variant="primary">{details.profile.person_type}</Badge>
                  <Badge variant={details.profile.status === 'active' ? 'success' : 'warning'}>{details.profile.status}</Badge>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div><span className="text-cv-text-muted">Department: </span>{details.profile.department || '—'}</div>
              <div><span className="text-cv-text-muted">Mentor: </span>{details.profile.mentor_name || '—'}</div>
              <div><span className="text-cv-text-muted">GitHub Repo: </span><span className="font-mono">{details.profile.github_repo || '—'}</span></div>
              <div><span className="text-cv-text-muted">GitHub Handle: </span><span className="font-mono">{details.profile.github_username ? `@${details.profile.github_username}` : '—'}</span></div>
              <div><span className="text-cv-text-muted">Start Date: </span>{details.profile.start_date || '—'}</div>
              <div><span className="text-cv-text-muted">End Date: </span>{details.profile.end_date || '—'}</div>
              <div><span className="text-cv-text-muted">Avg Progress: </span>{details.summary.avg_progress_pct}%</div>
              <div><span className="text-cv-text-muted">Onboarding: </span>{details.summary.onboarding_completed}/{details.summary.onboarding_total}</div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs pt-2 border-t border-cv-border">
              <div className="p-2.5 rounded-xl bg-cv-surface border border-cv-border">
                <p className="text-cv-text-muted">Attendance</p>
                <p className="font-semibold text-cv-text-primary">{details.summary.attendance_count} records</p>
              </div>
              <div className="p-2.5 rounded-xl bg-cv-surface border border-cv-border">
                <p className="text-cv-text-muted">Leaves</p>
                <p className="font-semibold text-cv-text-primary">{details.summary.leave_count} requests</p>
              </div>
              <div className="p-2.5 rounded-xl bg-cv-surface border border-cv-border">
                <p className="text-cv-text-muted">Evaluations</p>
                <p className="font-semibold text-cv-text-primary">{details.summary.evaluation_count} reviews</p>
              </div>
              <div className="p-2.5 rounded-xl bg-cv-surface border border-cv-border">
                <p className="text-cv-text-muted">Milestones</p>
                <p className="font-semibold text-cv-text-primary">{details.progress.length} tracked</p>
              </div>
            </div>

            {details.progress.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-cv-border">
                <p className="text-xs font-semibold text-cv-text-primary">Internship Progress</p>
                {details.progress.map((pr) => (
                  <div key={pr.id} className="flex justify-between items-center text-xs p-2 rounded-lg bg-cv-surface">
                    <span>{pr.milestone_title}</span>
                    <Badge variant={pr.status === 'completed' ? 'success' : 'primary'}>{pr.task_completion_pct}%</Badge>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
