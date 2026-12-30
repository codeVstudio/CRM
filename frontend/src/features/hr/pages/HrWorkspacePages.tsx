import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  FolderOpen,
  GitBranch,
  GraduationCap,
  LogOut,
  Plus,
  Printer,
  RefreshCw,
  Trash2,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { api, apiUrl } from '@/lib/api';
import { useAuthStore } from '@/store/auth';
import { cn } from '@/lib/utils';
import { PageHeader } from '@/components/layout';
import { DataTable, type DataTableColumn } from '@/components/data';
import {
  Avatar,
  Badge,
  Button,
  Input,
  Modal,
  Progress,
  Select,
  StatCard,
  Switch,
  Textarea,
  useToastStore,
  type BadgeVariant,
} from '@/components/ui';
import { ConfirmDialog, EmptyState, ErrorState } from '@/components/feedback';

interface HrProfileRow {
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
  team_name?: string | null;
  github_username?: string | null;
  github_repo?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  progress_pct?: number;
}

// =============================================================================
// 1. People Management (/hr/people)
// =============================================================================
export function HrPeoplePage() {
  const pushToast = useToastStore((s) => s.push);
  const [profiles, setProfiles] = useState<HrProfileRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterType, setFilterType] = useState<'all' | 'intern' | 'employee'>('all');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<HrProfileRow | null>(null);
  const [saving, setSaving] = useState(false);
  const [teamModalOpen, setTeamModalOpen] = useState(false);
  const [teamNameDraft, setTeamNameDraft] = useState('');
  const [teamMemberIds, setTeamMemberIds] = useState<number[]>([]);
  const [savingTeam, setSavingTeam] = useState(false);

  const [form, setForm] = useState({
    person_type: 'intern',
    full_name: '',
    email: '',
    phone: '',
    department: '',
    designation: '',
    mentor_name: '',
    assigned_project: '',
    team_name: '',
    github_username: '',
    github_repo: '',
    start_date: '',
    end_date: '',
    create_user_account: true,
    password: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<HrProfileRow[]>('/hr/profiles');
      setProfiles(Array.isArray(res) ? res : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load people directory');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return profiles.filter((p) => {
      if (filterType !== 'all' && p.person_type !== filterType) return false;
      if (!q) return true;
      return (
        p.full_name.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q) ||
        (p.department || '').toLowerCase().includes(q) ||
        (p.team_name || '').toLowerCase().includes(q) ||
        (p.assigned_project || '').toLowerCase().includes(q) ||
        (p.github_username || '').toLowerCase().includes(q)
      );
    });
  }, [profiles, filterType, search]);

  const existingTeams = useMemo(() => {
    const set = new Set<string>();
    for (const p of profiles) {
      const t = (p.team_name || '').trim();
      if (t) set.add(t);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [profiles]);

  const selectTeamToEdit = (name: string) => {
    setTeamNameDraft(name);
    const key = name.trim().toLowerCase();
    if (!key) {
      setTeamMemberIds([]);
      return;
    }
    setTeamMemberIds(
      profiles.filter((p) => (p.team_name || '').trim().toLowerCase() === key).map((p) => p.id)
    );
  };

  const openManageTeams = () => {
    const initial = existingTeams[0] || '';
    selectTeamToEdit(initial);
    setTeamModalOpen(true);
  };

  const handleSaveTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = teamNameDraft.trim();
    if (!cleaned) {
      pushToast({ title: 'Enter a team name', variant: 'error' });
      return;
    }
    setSavingTeam(true);
    try {
      const res = await api.post<{ team_name: string; assigned_count: number; removed_count: number }>(
        '/hr/teams/assign',
        { team_name: cleaned, profile_ids: teamMemberIds }
      );
      pushToast({
        title: `Saved "${res.team_name}" (${res.assigned_count} assigned)`,
        variant: 'success',
      });
      setTeamModalOpen(false);
      await load();
    } catch (err) {
      pushToast({ title: err instanceof Error ? err.message : 'Failed to save team', variant: 'error' });
    } finally {
      setSavingTeam(false);
    }
  };

  const openCreate = () => {
    setEditing(null);
    setForm({
      person_type: 'intern',
      full_name: '',
      email: '',
      phone: '',
      department: '',
      designation: '',
      mentor_name: '',
      assigned_project: '',
      team_name: '',
      github_username: '',
      github_repo: '',
      start_date: '',
      end_date: '',
      create_user_account: true,
      password: '',
    });
    setModalOpen(true);
  };

  const openEdit = (p: HrProfileRow) => {
    setEditing(p);
    setForm({
      person_type: p.person_type,
      full_name: p.full_name,
      email: p.email,
      phone: p.phone || '',
      department: p.department || '',
      designation: p.designation || '',
      mentor_name: p.mentor_name || '',
      assigned_project: p.assigned_project || '',
      team_name: p.team_name || '',
      github_username: p.github_username || '',
      github_repo: p.github_repo || '',
      start_date: p.start_date || '',
      end_date: p.end_date || '',
      create_user_account: false,
      password: '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await api.patch(`/hr/profiles/${editing.id}`, {
          full_name: form.full_name.trim(),
          phone: form.phone.trim() || null,
          department: form.department.trim() || null,
          designation: form.designation.trim() || null,
          mentor_name: form.mentor_name.trim() || null,
          assigned_project: form.assigned_project.trim() || null,
          team_name: form.team_name.trim() || null,
          github_username: form.github_username.trim() || null,
          github_repo: form.github_repo.trim() || null,
          start_date: form.start_date || null,
          end_date: form.end_date || null,
        });
        pushToast({ title: 'Profile updated', variant: 'success' });
      } else {
        await api.post('/hr/profiles', {
          person_type: form.person_type,
          full_name: form.full_name.trim(),
          email: form.email.trim(),
          phone: form.phone.trim() || null,
          department: form.department.trim() || null,
          designation: form.designation.trim() || null,
          mentor_name: form.mentor_name.trim() || null,
          assigned_project: form.assigned_project.trim() || null,
          team_name: form.team_name.trim() || null,
          github_username: form.github_username.trim() || null,
          github_repo: form.github_repo.trim() || null,
          start_date: form.start_date || null,
          end_date: form.end_date || null,
          create_user_account: form.create_user_account,
          password: form.create_user_account ? form.password : undefined,
        });
        pushToast({ title: 'Member added to directory', variant: 'success' });
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      pushToast({ title: err instanceof Error ? err.message : 'Save failed', variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const columns: DataTableColumn<HrProfileRow>[] = [
    {
      key: 'name',
      header: 'Person',
      render: (p) => (
        <div className="flex items-center gap-3 min-w-[200px]">
          <Avatar name={p.full_name} size="sm" />
          <div className="min-w-0">
            <p className="text-xs font-semibold text-cv-text-primary truncate">{p.full_name}</p>
            <p className="text-[11px] text-cv-text-muted truncate">{p.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'type',
      header: 'Type',
      render: (p) => (
        <Badge variant={p.person_type === 'intern' ? 'warning' : 'primary'}>
          {p.person_type === 'intern' ? 'Intern' : 'Employee'}
        </Badge>
      ),
    },
    {
      key: 'role',
      header: 'Department / Project',
      render: (p) => (
        <div className="text-xs">
          <p className="text-cv-text-primary">{p.department || '—'}</p>
          <p className="text-[11px] text-cv-text-muted">{p.assigned_project || 'Unassigned'}</p>
        </div>
      ),
    },
    {
      key: 'team',
      header: 'Team',
      render: (p) =>
        p.team_name ? (
          <Badge variant="primary">{p.team_name}</Badge>
        ) : (
          <span className="text-xs text-cv-text-muted">Unassigned</span>
        ),
    },
    {
      key: 'mentor',
      header: 'Mentor',
      render: (p) => <span className="text-xs text-cv-text-secondary">{p.mentor_name || '—'}</span>,
    },
    {
      key: 'github',
      header: 'GitHub',
      render: (p) =>
        p.github_username || p.github_repo ? (
          <div className="text-[11px] font-mono space-y-0.5">
            {p.github_username && <p className="text-cv-text-primary">@{p.github_username}</p>}
            {p.github_repo && (
              <p className="text-cv-primary inline-flex items-center gap-1">
                <GitBranch size={11} />
                {p.github_repo}
              </p>
            )}
          </div>
        ) : (
          <span className="text-xs text-cv-text-muted">—</span>
        ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (p) => (
        <Badge variant={p.status === 'active' ? 'success' : 'neutral'}>{p.status}</Badge>
      ),
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (p) => (
        <Button size="sm" variant="outline" onClick={() => openEdit(p)}>
          Edit
        </Button>
      ),
    },
  ];

  const internCount = profiles.filter((p) => p.person_type === 'intern').length;
  const empCount = profiles.filter((p) => p.person_type === 'employee').length;

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="People Management"
        subtitle="Unified directory of Interns & Full-Time Employees with project, mentor, and GitHub assignments."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" icon={<RefreshCw size={14} />} onClick={() => void load()}>
              Refresh
            </Button>
            <Button variant="outline" size="sm" icon={<Users size={14} />} onClick={openManageTeams}>
              Manage Teams
            </Button>
            <Button size="sm" icon={<UserPlus size={14} />} onClick={openCreate}>
              Add Person
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <StatCard label="Total People" value={profiles.length} loading={loading} />
        <StatCard label="Interns" value={internCount} loading={loading} />
        <StatCard label="Full-Time Employees" value={empCount} loading={loading} />
      </div>

      <div className="cv-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="w-full sm:max-w-xs">
          <Input
            placeholder="Search name, email, project, GitHub..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-1.5">
          {(['all', 'intern', 'employee'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setFilterType(t)}
              className={cn(
                'px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-colors',
                filterType === t
                  ? 'bg-cv-btn-primary text-white'
                  : 'bg-cv-surface-subtle text-cv-text-secondary border border-cv-border hover:bg-cv-surface-hover'
              )}
            >
              {t === 'all' ? 'All People' : t === 'intern' ? 'Interns' : 'Employees'}
            </button>
          ))}
        </div>
      </div>

      {error ? (
        <ErrorState description={error} onRetry={() => void load()} />
      ) : !loading && filtered.length === 0 ? (
        <div className="cv-card p-10">
          <EmptyState
            icon={<Users size={26} />}
            title="No people found"
            description="Add an intern or employee profile to get started."
            actionText="Add Person"
            onAction={openCreate}
          />
        </div>
      ) : (
        <DataTable data={filtered} columns={columns} keyField={(r) => String(r.id)} loading={loading} />
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.full_name}` : 'Add Intern or Employee'}
        maxWidth="xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {!editing && (
              <Select
                label="Person Type"
                value={form.person_type}
                onChange={(e) => setForm({ ...form, person_type: e.target.value })}
                options={[
                  { label: 'Intern', value: 'intern' },
                  { label: 'Full-Time Employee', value: 'employee' },
                ]}
              />
            )}
            <Input
              label="Full Name"
              required
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
            />
            {!editing && (
              <Input
                label="Email Address"
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            )}
            <Input
              label="Phone Number"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
            <Input
              label="Department"
              value={form.department}
              onChange={(e) => setForm({ ...form, department: e.target.value })}
            />
            <Input
              label="Designation"
              value={form.designation}
              onChange={(e) => setForm({ ...form, designation: e.target.value })}
            />
            <Input
              label="Assigned Mentor"
              value={form.mentor_name}
              onChange={(e) => setForm({ ...form, mentor_name: e.target.value })}
            />
            <Input
              label="Assigned Project"
              value={form.assigned_project}
              onChange={(e) => setForm({ ...form, assigned_project: e.target.value })}
            />
            <Input
              label="Team Name"
              placeholder="e.g. Quran Bytes Squad"
              value={form.team_name}
              onChange={(e) => setForm({ ...form, team_name: e.target.value })}
            />
            <Input
              label="GitHub Username"
              placeholder="e.g. octocat"
              value={form.github_username}
              onChange={(e) => setForm({ ...form, github_username: e.target.value })}
            />
            <Input
              label="GitHub Repository (owner/repo)"
              placeholder="e.g. codeVstudio/quran_bytes"
              value={form.github_repo}
              onChange={(e) => setForm({ ...form, github_repo: e.target.value })}
            />
            <Input
              label="Start Date"
              type="date"
              value={form.start_date}
              onChange={(e) => setForm({ ...form, start_date: e.target.value })}
            />
            <Input
              label="End Date"
              type="date"
              value={form.end_date}
              onChange={(e) => setForm({ ...form, end_date: e.target.value })}
            />
          </div>

          {!editing && (
            <div className="p-4 rounded-xl border border-cv-border bg-cv-surface-subtle space-y-3">
              <Switch
                label="Create CRM login account (role: user)"
                checked={form.create_user_account}
                onChange={(v) => setForm({ ...form, create_user_account: v })}
              />
              {form.create_user_account && (
                <Input
                  label="Initial Password"
                  type="password"
                  required
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="Minimum 8 characters"
                />
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-cv-border">
            <Button type="button" variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? 'Save Changes' : 'Add Person'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={teamModalOpen}
        onClose={() => setTeamModalOpen(false)}
        title="Manage Teams"
        description="Create a squad or edit an existing team. Only checked members appear together on My Team (/my-team)."
        maxWidth="lg"
      >
        <form onSubmit={handleSaveTeam} className="space-y-4">
          {existingTeams.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-cv-text-secondary">Existing Teams</p>
              <div className="flex flex-wrap gap-1.5">
                {existingTeams.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => selectTeamToEdit(t)}
                    className={cn(
                      'px-2.5 py-1 rounded-full text-xs font-medium border transition-colors cursor-pointer',
                      teamNameDraft.trim().toLowerCase() === t.toLowerCase()
                        ? 'bg-cv-btn-primary text-white border-transparent'
                        : 'bg-cv-surface-subtle text-cv-text-secondary border-cv-border hover:bg-cv-surface-hover'
                    )}
                  >
                    {t}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setTeamNameDraft('');
                    setTeamMemberIds([]);
                  }}
                  className="px-2.5 py-1 rounded-full text-xs font-medium border border-dashed border-cv-border text-cv-primary hover:border-cv-primary cursor-pointer"
                >
                  + New Team
                </button>
              </div>
            </div>
          )}

          <Input
            label="Team Name *"
            required
            placeholder="e.g. Quran Bytes Squad, Core Web Team"
            value={teamNameDraft}
            onChange={(e) => setTeamNameDraft(e.target.value)}
          />

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-cv-text-secondary">
                Select Interns &amp; Employees
              </p>
              <span className="text-[11px] font-mono text-cv-text-muted">
                {teamMemberIds.length} selected
              </span>
            </div>
            <div className="max-h-64 overflow-y-auto divide-y divide-cv-border/60 rounded-xl border border-cv-border bg-cv-surface-subtle">
              {profiles.length === 0 ? (
                <p className="p-4 text-xs text-cv-text-muted text-center">No profiles available yet.</p>
              ) : (
                profiles.map((p) => {
                  const checked = teamMemberIds.includes(p.id);
                  return (
                    <label
                      key={p.id}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 hover:bg-cv-surface-hover cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setTeamMemberIds((prev) =>
                              checked ? prev.filter((id) => id !== p.id) : [...prev, p.id]
                            )
                          }
                          className="rounded border-cv-border accent-cv-primary shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-cv-text-primary truncate">
                            {p.full_name}
                          </p>
                          <p className="text-[11px] text-cv-text-muted truncate">
                            {p.person_type === 'intern' ? 'Intern' : 'Employee'}
                            {p.team_name ? ` · Currently in ${p.team_name}` : ' · Unassigned'}
                          </p>
                        </div>
                      </div>
                      <Badge variant={p.person_type === 'intern' ? 'warning' : 'primary'}>
                        {p.person_type === 'intern' ? 'Intern' : 'Employee'}
                      </Badge>
                    </label>
                  );
                })
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-cv-border">
            <Button type="button" variant="ghost" onClick={() => setTeamModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={savingTeam}>
              Save Team
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

// =============================================================================
// 2. Recruitment & Hiring (/hr/recruitment) with 1-Click Convert
// =============================================================================
interface CandidateItem {
  id: number;
  name: string;
  email: string;
  phone?: string | null;
  position: string;
  stage: string;
  feedback?: string | null;
}

export function HrRecruitmentPage() {
  const pushToast = useToastStore((s) => s.push);
  const [candidates, setCandidates] = useState<CandidateItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [convertTarget, setConvertTarget] = useState<CandidateItem | null>(null);
  const [saving, setSaving] = useState(false);

  const [newCand, setNewCand] = useState({ name: '', email: '', phone: '', position: '', feedback: '' });
  const [convertForm, setConvertForm] = useState({
    person_type: 'intern',
    department: '',
    mentor_name: '',
    assigned_project: '',
    github_username: '',
    password: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<CandidateItem[]>('/hr/candidates');
      setCandidates(Array.isArray(res) ? res : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load candidates');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/hr/candidates', {
        name: newCand.name.trim(),
        email: newCand.email.trim(),
        phone: newCand.phone.trim() || null,
        position: newCand.position.trim(),
        feedback: newCand.feedback.trim() || null,
      });
      pushToast({ title: 'Candidate added', variant: 'success' });
      setNewCand({ name: '', email: '', phone: '', position: '', feedback: '' });
      setAddOpen(false);
      await load();
    } catch (err) {
      pushToast({ title: err instanceof Error ? err.message : 'Failed to add candidate', variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const updateStage = async (id: number, stage: string) => {
    try {
      await api.patch(`/hr/candidates/${id}`, { stage });
      pushToast({ title: `Stage updated to ${stage}`, variant: 'success' });
      await load();
    } catch (err) {
      pushToast({ title: err instanceof Error ? err.message : 'Update failed', variant: 'error' });
    }
  };

  const handleConvert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!convertTarget) return;
    setSaving(true);
    try {
      await api.post(`/hr/candidates/${convertTarget.id}/convert`, {
        person_type: convertForm.person_type,
        department: convertForm.department.trim() || null,
        mentor_name: convertForm.mentor_name.trim() || null,
        assigned_project: convertForm.assigned_project.trim() || null,
        github_username: convertForm.github_username.trim() || null,
        create_user_account: true,
        password: convertForm.password,
      });
      pushToast({
        title: `Converted ${convertTarget.name} to ${convertForm.person_type} & seeded onboarding checklist!`,
        variant: 'success',
      });
      setConvertTarget(null);
      setConvertForm({
        person_type: 'intern',
        department: '',
        mentor_name: '',
        assigned_project: '',
        github_username: '',
        password: '',
      });
      await load();
    } catch (err) {
      pushToast({ title: err instanceof Error ? err.message : 'Conversion failed', variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const columns: DataTableColumn<CandidateItem>[] = [
    {
      key: 'name',
      header: 'Candidate',
      render: (c) => (
        <div>
          <p className="text-xs font-semibold text-cv-text-primary">{c.name}</p>
          <p className="text-[11px] text-cv-text-muted">{c.email}</p>
        </div>
      ),
    },
    { key: 'position', header: 'Role / Opening', render: (c) => <span className="text-xs">{c.position}</span> },
    {
      key: 'stage',
      header: 'Pipeline Stage',
      render: (c) => (
        <select
          value={c.stage}
          onChange={(e) => void updateStage(c.id, e.target.value)}
          className="text-xs rounded-lg border border-cv-border bg-cv-surface-subtle px-2 py-1 text-cv-text-primary"
        >
          {['applied', 'screening', 'interview', 'offer', 'hired', 'rejected'].map((s) => (
            <option key={s} value={s}>
              {s.charAt(0).toUpperCase() + s.slice(1)}
            </option>
          ))}
        </select>
      ),
    },
    {
      key: 'feedback',
      header: 'Notes',
      render: (c) => <span className="text-xs text-cv-text-muted line-clamp-2 max-w-[220px]">{c.feedback || '—'}</span>,
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (c) =>
        c.stage !== 'rejected' ? (
          <Button
            size="sm"
            variant={c.stage === 'hired' ? 'primary' : 'outline'}
            icon={<GraduationCap size={13} />}
            onClick={() => setConvertTarget(c)}
          >
            Convert
          </Button>
        ) : (
          <Badge variant="neutral">Closed</Badge>
        ),
    },
  ];

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Recruitment & Hiring"
        subtitle="Track openings, interview pipeline stages, and convert hired candidates in one click."
        actions={
          <Button size="sm" icon={<Plus size={14} />} onClick={() => setAddOpen(true)}>
            Add Candidate
          </Button>
        }
      />

      {error ? (
        <ErrorState description={error} onRetry={() => void load()} />
      ) : !loading && candidates.length === 0 ? (
        <div className="cv-card p-10">
          <EmptyState
            icon={<UserPlus size={26} />}
            title="No candidates in pipeline"
            description="Add an applicant to start tracking interviews and onboarding conversions."
            actionText="Add Candidate"
            onAction={() => setAddOpen(true)}
          />
        </div>
      ) : (
        <DataTable data={candidates} columns={columns} keyField={(c) => String(c.id)} loading={loading} />
      )}

      <Modal isOpen={addOpen} onClose={() => setAddOpen(false)} title="Add Candidate">
        <form onSubmit={handleAdd} className="space-y-4">
          <Input label="Full Name" required value={newCand.name} onChange={(e) => setNewCand({ ...newCand, name: e.target.value })} />
          <Input label="Email" type="email" required value={newCand.email} onChange={(e) => setNewCand({ ...newCand, email: e.target.value })} />
          <Input label="Phone" value={newCand.phone} onChange={(e) => setNewCand({ ...newCand, phone: e.target.value })} />
          <Input label="Position / Opening" required value={newCand.position} onChange={(e) => setNewCand({ ...newCand, position: e.target.value })} />
          <Textarea label="Interview Feedback / Notes" rows={3} value={newCand.feedback} onChange={(e) => setNewCand({ ...newCand, feedback: e.target.value })} />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>Save Candidate</Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(convertTarget)}
        onClose={() => setConvertTarget(null)}
        title={convertTarget ? `Convert ${convertTarget.name}` : 'Convert Candidate'}
        description="Creates an HR profile, CRM login account (role: user), and starter onboarding checklist."
      >
        <form onSubmit={handleConvert} className="space-y-4">
          <Select
            label="Convert As"
            value={convertForm.person_type}
            onChange={(e) => setConvertForm({ ...convertForm, person_type: e.target.value })}
            options={[
              { label: 'Intern', value: 'intern' },
              { label: 'Full-Time Employee', value: 'employee' },
            ]}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input label="Department" value={convertForm.department} onChange={(e) => setConvertForm({ ...convertForm, department: e.target.value })} />
            <Input label="Assigned Mentor" value={convertForm.mentor_name} onChange={(e) => setConvertForm({ ...convertForm, mentor_name: e.target.value })} />
            <Input label="Assigned Project" value={convertForm.assigned_project} onChange={(e) => setConvertForm({ ...convertForm, assigned_project: e.target.value })} />
            <Input label="GitHub Username" value={convertForm.github_username} onChange={(e) => setConvertForm({ ...convertForm, github_username: e.target.value })} />
          </div>
          <Input
            label="Initial Login Password"
            type="password"
            required
            value={convertForm.password}
            onChange={(e) => setConvertForm({ ...convertForm, password: e.target.value })}
            placeholder="Minimum 8 characters"
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setConvertTarget(null)}>Cancel</Button>
            <Button type="submit" loading={saving}>Convert &amp; Onboard</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

// =============================================================================
// 3. Leave & Holidays (/hr/leave)
// =============================================================================
interface LeaveRowItem {
  id: number;
  profile_name: string;
  leave_type: string;
  start_date: string;
  end_date: string;
  days: number;
  reason?: string | null;
  status: string;
}

interface HolidayRowItem {
  id: number;
  name: string;
  holiday_date: string;
  holiday_type: string;
  description?: string | null;
}

export function HrLeaveHolidaysPage() {
  const pushToast = useToastStore((s) => s.push);
  const [tab, setTab] = useState<'leaves' | 'holidays'>('leaves');
  const [leaves, setLeaves] = useState<LeaveRowItem[]>([]);
  const [holidays, setHolidays] = useState<HolidayRowItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [holidayModalOpen, setHolidayModalOpen] = useState(false);
  const [holidayForm, setHolidayForm] = useState({ name: '', holiday_date: '', holiday_type: 'company', description: '' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [lvRes, hRes] = await Promise.all([
        api.get<LeaveRowItem[]>('/hr/leaves'),
        api.get<HolidayRowItem[]>('/hr/holidays'),
      ]);
      setLeaves(Array.isArray(lvRes) ? lvRes : []);
      setHolidays(Array.isArray(hRes) ? hRes : []);
    } catch (err) {
      pushToast({ title: err instanceof Error ? err.message : 'Failed to load leave data', variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [pushToast]);

  useEffect(() => {
    void load();
  }, [load]);

  const reviewLeave = async (id: number, status: 'approved' | 'rejected') => {
    try {
      await api.patch(`/hr/leaves/${id}/review`, { status });
      pushToast({ title: `Leave request ${status}`, variant: 'success' });
      await load();
    } catch (err) {
      pushToast({ title: err instanceof Error ? err.message : 'Failed to update leave', variant: 'error' });
    }
  };

  const addHoliday = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/hr/holidays', holidayForm);
      pushToast({ title: 'Holiday added to calendar', variant: 'success' });
      setHolidayForm({ name: '', holiday_date: '', holiday_type: 'company', description: '' });
      setHolidayModalOpen(false);
      await load();
    } catch (err) {
      pushToast({ title: err instanceof Error ? err.message : 'Failed to add holiday', variant: 'error' });
    }
  };

  const deleteHoliday = async (id: number) => {
    try {
      await api.delete(`/hr/holidays/${id}`);
      pushToast({ title: 'Holiday removed', variant: 'info' });
      await load();
    } catch (err) {
      pushToast({ title: err instanceof Error ? err.message : 'Delete failed', variant: 'error' });
    }
  };

  const leaveColumns: DataTableColumn<LeaveRowItem>[] = [
    { key: 'name', header: 'Team Member', render: (l) => <span className="text-xs font-semibold text-cv-text-primary">{l.profile_name}</span> },
    { key: 'type', header: 'Type', render: (l) => <Badge variant="neutral">{l.leave_type}</Badge> },
    { key: 'dates', header: 'Dates', render: (l) => <span className="text-xs font-mono">{l.start_date} – {l.end_date} ({l.days}d)</span> },
    { key: 'reason', header: 'Reason', render: (l) => <span className="text-xs text-cv-text-muted">{l.reason || '—'}</span> },
    {
      key: 'status',
      header: 'Status',
      render: (l) => (
        <Badge variant={l.status === 'approved' ? 'success' : l.status === 'rejected' ? 'danger' : 'warning'}>
          {l.status}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (l) =>
        l.status === 'pending' ? (
          <div className="inline-flex gap-1.5">
            <Button size="sm" variant="outline" onClick={() => void reviewLeave(l.id, 'approved')}>Approve</Button>
            <Button size="sm" variant="ghost" className="text-cv-danger" onClick={() => void reviewLeave(l.id, 'rejected')}>Reject</Button>
          </div>
        ) : (
          <span className="text-xs text-cv-text-muted">—</span>
        ),
    },
  ];

  const holidayColumns: DataTableColumn<HolidayRowItem>[] = [
    { key: 'date', header: 'Date', render: (h) => <span className="text-xs font-mono font-semibold text-cv-primary">{h.holiday_date}</span> },
    { key: 'name', header: 'Holiday', render: (h) => <span className="text-xs font-semibold text-cv-text-primary">{h.name}</span> },
    { key: 'type', header: 'Type', render: (h) => <Badge variant="neutral">{h.holiday_type}</Badge> },
    { key: 'desc', header: 'Notes', render: (h) => <span className="text-xs text-cv-text-muted">{h.description || '—'}</span> },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (h) => (
        <Button size="sm" variant="ghost" icon={<Trash2 size={13} />} className="text-cv-danger" onClick={() => void deleteHoliday(h.id)} />
      ),
    },
  ];

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Leave & Holidays"
        subtitle="Review team leave requests and manage the official company holiday calendar."
        actions={
          tab === 'holidays' ? (
            <Button size="sm" icon={<Plus size={14} />} onClick={() => setHolidayModalOpen(true)}>
              Add Holiday
            </Button>
          ) : undefined
        }
      />

      <div className="flex items-center gap-2">
        <Button size="sm" variant={tab === 'leaves' ? 'primary' : 'outline'} onClick={() => setTab('leaves')}>
          Leave Requests ({leaves.length})
        </Button>
        <Button size="sm" variant={tab === 'holidays' ? 'primary' : 'outline'} icon={<CalendarDays size={13} />} onClick={() => setTab('holidays')}>
          Company Holidays ({holidays.length})
        </Button>
      </div>

      {tab === 'leaves' ? (
        <DataTable data={leaves} columns={leaveColumns} keyField={(l) => String(l.id)} loading={loading} />
      ) : (
        <DataTable data={holidays} columns={holidayColumns} keyField={(h) => String(h.id)} loading={loading} />
      )}

      <Modal isOpen={holidayModalOpen} onClose={() => setHolidayModalOpen(false)} title="Add Official Holiday">
        <form onSubmit={addHoliday} className="space-y-4">
          <Input label="Holiday Name" required value={holidayForm.name} onChange={(e) => setHolidayForm({ ...holidayForm, name: e.target.value })} />
          <Input label="Date" type="date" required value={holidayForm.holiday_date} onChange={(e) => setHolidayForm({ ...holidayForm, holiday_date: e.target.value })} />
          <Select
            label="Type"
            value={holidayForm.holiday_type}
            onChange={(e) => setHolidayForm({ ...holidayForm, holiday_type: e.target.value })}
            options={[
              { label: 'Company Holiday', value: 'company' },
              { label: 'National Holiday', value: 'national' },
              { label: 'Optional Holiday', value: 'optional' },
            ]}
          />
          <Textarea label="Description" rows={2} value={holidayForm.description} onChange={(e) => setHolidayForm({ ...holidayForm, description: e.target.value })} />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setHolidayModalOpen(false)}>Cancel</Button>
            <Button type="submit">Add Holiday</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

// =============================================================================
// 4. Learning & Development (/hr/learning)
// =============================================================================
interface LearningResourceRow {
  id: number;
  title: string;
  category: string;
  url?: string | null;
  description?: string | null;
  audience: string;
  is_published: boolean;
}

export function HrLearningPage() {
  const pushToast = useToastStore((s) => s.push);
  const [items, setItems] = useState<LearningResourceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    category: 'onboarding',
    url: '',
    description: '',
    audience: 'all',
    is_published: true,
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<LearningResourceRow[]>('/hr/learning-resources');
      setItems(Array.isArray(res) ? res : []);
    } catch (err) {
      pushToast({ title: err instanceof Error ? err.message : 'Failed to load resources', variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [pushToast]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/hr/learning-resources', form);
      pushToast({ title: 'Learning resource saved', variant: 'success' });
      setForm({ title: '', category: 'onboarding', url: '', description: '', audience: 'all', is_published: true });
      setModalOpen(false);
      await load();
    } catch (err) {
      pushToast({ title: err instanceof Error ? err.message : 'Failed to save resource', variant: 'error' });
    }
  };

  const togglePublish = async (item: LearningResourceRow) => {
    try {
      await api.patch(`/hr/learning-resources/${item.id}`, { is_published: !item.is_published });
      await load();
    } catch (err) {
      pushToast({ title: err instanceof Error ? err.message : 'Update failed', variant: 'error' });
    }
  };

  const remove = async (id: number) => {
    try {
      await api.delete(`/hr/learning-resources/${id}`);
      pushToast({ title: 'Resource deleted', variant: 'info' });
      await load();
    } catch (err) {
      pushToast({ title: err instanceof Error ? err.message : 'Delete failed', variant: 'error' });
    }
  };

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Learning & Development"
        subtitle="Manage onboarding guides, coding standards, and learning links visible to interns and employees."
        actions={
          <Button size="sm" icon={<Plus size={14} />} onClick={() => setModalOpen(true)}>
            Add Resource
          </Button>
        }
      />

      {!loading && items.length === 0 ? (
        <div className="cv-card p-10">
          <EmptyState
            icon={<BookOpen size={26} />}
            title="No custom resources yet"
            description="Publish onboarding handbooks, engineering standards, or training links for your team."
            actionText="Add Resource"
            onAction={() => setModalOpen(true)}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {items.map((item) => (
            <div key={item.id} className="cv-card rounded-2xl p-5 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <Badge variant="primary">{item.category}</Badge>
                <Badge variant={item.is_published ? 'success' : 'neutral'}>
                  {item.is_published ? 'Published' : 'Draft'}
                </Badge>
              </div>
              <div className="flex-1 space-y-1">
                <h3 className="text-sm font-semibold text-cv-text-primary">{item.title}</h3>
                {item.description && <p className="text-xs text-cv-text-secondary">{item.description}</p>}
                <p className="text-[11px] text-cv-text-muted pt-1">Audience: {item.audience}</p>
              </div>
              {item.url && (
                <a
                  href={item.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-cv-primary hover:underline"
                >
                  Open Resource
                  <ExternalLink size={12} />
                </a>
              )}
              <div className="flex items-center justify-between pt-3 border-t border-cv-border/60">
                <Switch
                  label="Published"
                  checked={item.is_published}
                  onChange={() => void togglePublish(item)}
                />
                <Button size="sm" variant="ghost" icon={<Trash2 size={13} />} className="text-cv-danger" onClick={() => void remove(item.id)} />
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Add Learning Resource">
        <form onSubmit={handleAdd} className="space-y-4">
          <Input label="Title" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Category"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              options={[
                { label: 'Onboarding', value: 'onboarding' },
                { label: 'Coding Standards', value: 'coding' },
                { label: 'Git Workflow', value: 'git' },
                { label: 'HR Policy', value: 'policy' },
                { label: 'Tools', value: 'tool' },
              ]}
            />
            <Select
              label="Audience"
              value={form.audience}
              onChange={(e) => setForm({ ...form, audience: e.target.value })}
              options={[
                { label: 'Everyone', value: 'all' },
                { label: 'Interns Only', value: 'intern' },
                { label: 'Employees Only', value: 'employee' },
              ]}
            />
          </div>
          <Input label="URL (optional)" type="url" placeholder="https://..." value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} />
          <Textarea label="Description / Summary" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <Switch label="Publish immediately" checked={form.is_published} onChange={(v) => setForm({ ...form, is_published: v })} />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">Save Resource</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

// =============================================================================
// 5. Employee Documents (/hr/documents) — Backed by Nextcloud WebDAV /files
// =============================================================================
interface HrFileItem {
  id: number;
  filename: string;
  folder?: string | null;
  file_size?: number | null;
  uploader_name?: string | null;
  created_at: string;
}

export function HrDocumentsPage() {
  const token = useAuthStore((s) => s.token);
  const pushToast = useToastStore((s) => s.push);
  const [files, setFiles] = useState<HrFileItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [docFolder, setDocFolder] = useState('HR Documents/Offer Letters');
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState<HrFileItem | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<HrFileItem[]>('/files');
      setFiles(Array.isArray(res) ? res : []);
    } catch (err) {
      pushToast({ title: err instanceof Error ? err.message : 'Failed to load documents', variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [pushToast]);

  useEffect(() => {
    void load();
  }, [load]);

  const hrFiles = useMemo(
    () =>
      files.filter((f) =>
        (f.folder || '').toLowerCase().includes('hr') ||
        ['offer', 'nda', 'id', 'certificate', 'letter'].some((k) => f.filename.toLowerCase().includes(k))
      ),
    [files]
  );

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', selectedFile);
      fd.append('folder', docFolder);
      await api.post('/files/upload', fd);
      pushToast({ title: `Uploaded "${selectedFile.name}" to Nextcloud`, variant: 'success' });
      setSelectedFile(null);
      setUploadOpen(false);
      await load();
    } catch (err) {
      pushToast({ title: err instanceof Error ? err.message : 'Upload failed', variant: 'error' });
    } finally {
      setUploading(false);
    }
  };

  const downloadFile = async (f: HrFileItem) => {
    try {
      const res = await fetch(apiUrl(`/files/${f.id}/download`), {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (!res.ok) throw new Error(`Download failed (${res.status})`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = f.filename;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      pushToast({ title: err instanceof Error ? err.message : 'Download failed', variant: 'error' });
    }
  };

  const columns: DataTableColumn<HrFileItem>[] = [
    {
      key: 'name',
      header: 'Document',
      render: (f) => (
        <div className="flex items-center gap-2.5">
          <FileText size={16} className="text-cv-primary shrink-0" />
          <div>
            <p className="text-xs font-semibold text-cv-text-primary">{f.filename}</p>
            <p className="text-[11px] text-cv-text-muted">{f.folder || 'HR Documents'}</p>
          </div>
        </div>
      ),
    },
    { key: 'uploader', header: 'Uploaded By', render: (f) => <span className="text-xs">{f.uploader_name || '—'}</span> },
    {
      key: 'date',
      header: 'Date',
      render: (f) => <span className="text-xs font-mono text-cv-text-muted">{new Date(f.created_at).toLocaleDateString('en-IN')}</span>,
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (f) => (
        <div className="inline-flex gap-1.5">
          <Button size="sm" variant="outline" icon={<Download size={13} />} onClick={() => void downloadFile(f)}>
            Download
          </Button>
          <Button size="sm" variant="ghost" icon={<Trash2 size={13} />} className="text-cv-danger" onClick={() => setDeleting(f)} />
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Employee Documents"
        subtitle="Offer letters, ID proofs, NDAs, and internship certificates stored securely on Nextcloud WebDAV."
        actions={
          <Button size="sm" icon={<Upload size={14} />} onClick={() => setUploadOpen(true)}>
            Upload Document
          </Button>
        }
      />

      {!loading && hrFiles.length === 0 ? (
        <div className="cv-card p-10">
          <EmptyState
            icon={<FolderOpen size={26} />}
            title="No HR documents uploaded yet"
            description="Upload offer letters, signed NDAs, ID proofs, or certificates directly into Nextcloud CRM_Files/HR Documents."
            actionText="Upload Document"
            onAction={() => setUploadOpen(true)}
          />
        </div>
      ) : (
        <DataTable data={hrFiles} columns={columns} keyField={(f) => String(f.id)} loading={loading} />
      )}

      <Modal isOpen={uploadOpen} onClose={() => setUploadOpen(false)} title="Upload HR Document">
        <form onSubmit={handleUpload} className="space-y-4">
          <Select
            label="Document Category"
            value={docFolder}
            onChange={(e) => setDocFolder(e.target.value)}
            options={[
              { label: 'Offer Letters', value: 'HR Documents/Offer Letters' },
              { label: 'ID Proofs', value: 'HR Documents/ID Proofs' },
              { label: 'NDAs & Agreements', value: 'HR Documents/NDAs' },
              { label: 'Internship Certificates', value: 'HR Documents/Certificates' },
            ]}
          />
          <div
            onClick={() => inputRef.current?.click()}
            className="p-6 border-2 border-dashed border-cv-border rounded-2xl bg-cv-surface-subtle hover:border-cv-primary text-center cursor-pointer"
          >
            <input ref={inputRef} type="file" className="hidden" onChange={(e) => setSelectedFile(e.target.files?.[0] || null)} />
            {selectedFile ? (
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-cv-text-primary">
                <span>{selectedFile.name}</span>
                <button type="button" onClick={(e) => { e.stopPropagation(); setSelectedFile(null); }}>
                  <X size={13} className="text-cv-danger" />
                </button>
              </div>
            ) : (
              <p className="text-xs text-cv-text-muted">Click to choose PDF, image, or document file</p>
            )}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setUploadOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={!selectedFile} loading={uploading}>Upload</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete HR document?"
        description={deleting ? `Remove "${deleting.filename}" from Nextcloud and the CRM?` : ''}
        confirmText="Delete"
        danger
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          try {
            await api.delete(`/files/${deleting.id}`);
            pushToast({ title: 'Document deleted', variant: 'info' });
            setDeleting(null);
            await load();
          } catch (err) {
            pushToast({ title: err instanceof Error ? err.message : 'Delete failed', variant: 'error' });
          }
        }}
      />
    </div>
  );
}

// =============================================================================
// 6. Exit & Offboarding (/hr/offboarding)
// =============================================================================
interface OffboardingChecklistItem {
  key: string;
  label: string;
  done: boolean;
}

interface OffboardingRow {
  id: number;
  profile_id: number;
  profile_name: string;
  person_type: string;
  department?: string | null;
  designation?: string | null;
  assigned_project?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  exit_date?: string | null;
  reason?: string | null;
  checklist_json: OffboardingChecklistItem[];
  access_revoked: boolean;
  final_evaluation_signed: boolean;
  certificate_issued: boolean;
  certificate_issued_at?: string | null;
  status: string;
}

export function HrOffboardingPage() {
  const pushToast = useToastStore((s) => s.push);
  const [records, setRecords] = useState<OffboardingRow[]>([]);
  const [profiles, setProfiles] = useState<HrProfileRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [certTarget, setCertTarget] = useState<OffboardingRow | null>(null);
  const [form, setForm] = useState({ profile_id: '', exit_date: '', reason: '', notes: '' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [offRes, profRes] = await Promise.all([
        api.get<OffboardingRow[]>('/hr/offboarding'),
        api.get<HrProfileRow[]>('/hr/profiles'),
      ]);
      setRecords(Array.isArray(offRes) ? offRes : []);
      setProfiles(Array.isArray(profRes) ? profRes : []);
    } catch (err) {
      pushToast({ title: err instanceof Error ? err.message : 'Failed to load offboarding records', variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [pushToast]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/hr/offboarding', {
        profile_id: Number(form.profile_id),
        exit_date: form.exit_date || null,
        reason: form.reason || null,
        notes: form.notes || null,
      });
      pushToast({ title: 'Offboarding checklist initiated', variant: 'success' });
      setForm({ profile_id: '', exit_date: '', reason: '', notes: '' });
      setCreateOpen(false);
      await load();
    } catch (err) {
      pushToast({ title: err instanceof Error ? err.message : 'Failed to create record', variant: 'error' });
    }
  };

  const toggleField = async (rec: OffboardingRow, field: 'access_revoked' | 'final_evaluation_signed') => {
    try {
      await api.patch(`/hr/offboarding/${rec.id}`, { [field]: !rec[field] });
      await load();
    } catch (err) {
      pushToast({ title: err instanceof Error ? err.message : 'Update failed', variant: 'error' });
    }
  };

  const toggleChecklist = async (rec: OffboardingRow, key: string) => {
    const nextList = rec.checklist_json.map((it) => (it.key === key ? { ...it, done: !it.done } : it));
    try {
      await api.patch(`/hr/offboarding/${rec.id}`, { checklist_json: nextList });
      await load();
    } catch (err) {
      pushToast({ title: err instanceof Error ? err.message : 'Update failed', variant: 'error' });
    }
  };

  const issueCertificate = async (rec: OffboardingRow) => {
    try {
      await api.post(`/hr/offboarding/${rec.id}/issue-certificate`);
      pushToast({ title: 'Completion Certificate issued!', variant: 'success' });
      await load();
      setCertTarget({ ...rec, certificate_issued: true });
    } catch (err) {
      pushToast({ title: err instanceof Error ? err.message : 'Failed to issue certificate', variant: 'error' });
    }
  };

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Exit & Offboarding"
        subtitle="Manage handover checklists, access revocation, final evaluation sign-off, and completion certificates."
        actions={
          <Button size="sm" icon={<Plus size={14} />} onClick={() => setCreateOpen(true)}>
            Initiate Offboarding
          </Button>
        }
      />

      {!loading && records.length === 0 ? (
        <div className="cv-card p-10">
          <EmptyState
            icon={<LogOut size={26} />}
            title="No offboarding records"
            description="Initiate offboarding for completing interns or departing employees."
            actionText="Initiate Offboarding"
            onAction={() => setCreateOpen(true)}
          />
        </div>
      ) : (
        <div className="space-y-4">
          {records.map((rec) => (
            <div key={rec.id} className="cv-card rounded-2xl p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-semibold text-cv-text-primary">{rec.profile_name}</h3>
                    <Badge variant={rec.person_type === 'intern' ? 'warning' : 'primary'}>{rec.person_type}</Badge>
                    <Badge variant={rec.status === 'completed' ? 'success' : 'neutral'}>{rec.status}</Badge>
                  </div>
                  <p className="text-xs text-cv-text-muted mt-0.5">
                    Exit Date: {rec.exit_date || 'TBD'} · {rec.reason || 'Completion'}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant={rec.certificate_issued ? 'outline' : 'primary'}
                  icon={<Award size={14} />}
                  onClick={() =>
                    rec.certificate_issued ? setCertTarget(rec) : void issueCertificate(rec)
                  }
                >
                  {rec.certificate_issued ? 'View Certificate' : 'Issue Certificate'}
                </Button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {rec.checklist_json.map((it) => (
                  <button
                    key={it.key}
                    type="button"
                    onClick={() => void toggleChecklist(rec, it.key)}
                    className="flex items-center gap-2.5 p-2.5 rounded-xl border border-cv-border bg-cv-surface-subtle hover:border-cv-primary/50 text-left text-xs cursor-pointer"
                  >
                    <CheckCircle2
                      size={15}
                      className={it.done ? 'text-emerald-500 shrink-0' : 'text-cv-text-muted shrink-0'}
                    />
                    <span className={it.done ? 'line-through text-cv-text-muted' : 'text-cv-text-primary'}>
                      {it.label}
                    </span>
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-6 pt-3 border-t border-cv-border/60">
                <Switch
                  label="Access Revoked"
                  checked={rec.access_revoked}
                  onChange={() => void toggleField(rec, 'access_revoked')}
                />
                <Switch
                  label="Final Evaluation Signed"
                  checked={rec.final_evaluation_signed}
                  onChange={() => void toggleField(rec, 'final_evaluation_signed')}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal isOpen={createOpen} onClose={() => setCreateOpen(false)} title="Initiate Offboarding">
        <form onSubmit={handleCreate} className="space-y-4">
          <Select
            label="Member"
            required
            value={form.profile_id}
            onChange={(e) => setForm({ ...form, profile_id: e.target.value })}
            options={[
              { label: 'Select team member...', value: '' },
              ...profiles.map((p) => ({ label: `${p.full_name} (${p.person_type})`, value: String(p.id) })),
            ]}
          />
          <Input label="Exit Date" type="date" value={form.exit_date} onChange={(e) => setForm({ ...form, exit_date: e.target.value })} />
          <Input label="Reason" placeholder="Internship completion, resignation..." value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
          <Textarea label="Notes" rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit">Create Checklist</Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(certTarget)}
        onClose={() => setCertTarget(null)}
        title="Completion Certificate Preview"
        maxWidth="2xl"
      >
        {certTarget && (
          <div className="space-y-4">
            <div className="p-8 rounded-2xl border-2 border-cv-primary/40 bg-cv-surface-subtle text-center space-y-4">
              <p className="text-xs uppercase tracking-[0.25em] text-cv-primary font-semibold">
                codeVstudio
              </p>
              <h2 className="text-2xl font-editorial font-semibold text-cv-text-primary">
                Certificate of {certTarget.person_type === 'intern' ? 'Internship Completion' : 'Service'}
              </h2>
              <p className="text-sm text-cv-text-secondary">This certifies that</p>
              <p className="text-2xl font-bold text-cv-text-primary">{certTarget.profile_name}</p>
              <p className="text-sm text-cv-text-secondary max-w-md mx-auto">
                successfully completed their {certTarget.person_type === 'intern' ? 'internship' : 'tenure'}
                {certTarget.designation ? ` as ${certTarget.designation}` : ''}
                {certTarget.assigned_project ? ` contributing to ${certTarget.assigned_project}` : ''}
                {certTarget.start_date ? ` from ${certTarget.start_date}` : ''}
                {certTarget.end_date || certTarget.exit_date ? ` to ${certTarget.end_date || certTarget.exit_date}` : ''}.
              </p>
              <p className="text-xs text-cv-text-muted pt-4 font-mono">
                Issued by codeVstudio · {new Date().toLocaleDateString('en-IN')}
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" icon={<Printer size={14} />} onClick={() => window.print()}>
                Print / Save PDF
              </Button>
              <Button onClick={() => setCertTarget(null)}>Done</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

// =============================================================================
// 7. HR Reports & Analytics (/hr/reports)
// =============================================================================
interface BreakdownItem {
  label: string;
  count: number;
}

interface HrReportsSummary {
  headcount: {
    total: number;
    employees: number;
    interns: number;
    active: number;
    inactive: number;
    by_department: BreakdownItem[];
  };
  attendance: {
    total_records: number;
    present_count: number;
    attendance_rate_pct: number;
  };
  leaves: {
    total: number;
    by_status: BreakdownItem[];
    by_type: BreakdownItem[];
  };
  recruitment: {
    total_candidates: number;
    by_stage: BreakdownItem[];
  };
  standups: {
    total_logs: number;
    verified_logs: number;
    verification_rate_pct: number;
    total_hours: number;
  };
}

function barVariant(index: number): BadgeVariant {
  const vars: BadgeVariant[] = ['primary', 'success', 'warning', 'neutral'];
  return vars[index % vars.length];
}

export function HrReportsPage() {
  const token = useAuthStore((s) => s.token);
  const pushToast = useToastStore((s) => s.push);
  const [summary, setSummary] = useState<HrReportsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<HrReportsSummary>('/hr/reports/summary');
      setSummary(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load HR reports');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const exportAttendance = async () => {
    try {
      const res = await fetch(apiUrl('/hr/attendance/export-csv'), {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (!res.ok) throw new Error('Export failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'codevstudio-attendance.csv';
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      pushToast({ title: err instanceof Error ? err.message : 'CSV export failed', variant: 'error' });
    }
  };

  if (error) return <ErrorState description={error} onRetry={() => void load()} />;

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="HR Reports & Analytics"
        subtitle="Real-time headcount breakdown, attendance rate, leave trends, and Daily Standup consistency."
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" icon={<Download size={14} />} onClick={() => void exportAttendance()}>
              Export Attendance CSV
            </Button>
            <Button variant="outline" size="sm" icon={<RefreshCw size={14} />} onClick={() => void load()}>
              Refresh
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Headcount" value={summary?.headcount.total ?? 0} loading={loading} />
        <StatCard label="Attendance Rate" value={`${summary?.attendance.attendance_rate_pct ?? 0}%`} loading={loading} />
        <StatCard label="Standup Verification" value={`${summary?.standups.verification_rate_pct ?? 0}%`} loading={loading} />
        <StatCard label="Standup Hours" value={`${summary?.standups.total_hours ?? 0}h`} loading={loading} />
      </div>

      {summary && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="cv-card rounded-2xl p-6 space-y-4">
            <h3 className="text-base font-semibold text-cv-text-primary">Headcount by Department</h3>
            <div className="space-y-3">
              {summary.headcount.by_department.length === 0 ? (
                <p className="text-xs text-cv-text-muted">No profiles yet.</p>
              ) : (
                summary.headcount.by_department.map((item) => (
                  <div key={item.label} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-cv-text-secondary">{item.label}</span>
                      <span className="font-mono font-semibold text-cv-text-primary">{item.count}</span>
                    </div>
                    <Progress value={item.count} max={Math.max(summary.headcount.total, 1)} />
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="cv-card rounded-2xl p-6 space-y-4">
            <h3 className="text-base font-semibold text-cv-text-primary">Recruitment Funnel</h3>
            <div className="space-y-3">
              {summary.recruitment.by_stage.length === 0 ? (
                <p className="text-xs text-cv-text-muted">No candidates in pipeline.</p>
              ) : (
                summary.recruitment.by_stage.map((item, idx) => (
                  <div key={item.label} className="flex items-center justify-between text-xs py-1.5 border-b border-cv-border/60 last:border-0">
                    <Badge variant={barVariant(idx)}>{item.label}</Badge>
                    <span className="font-mono font-semibold text-cv-text-primary">{item.count}</span>
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="cv-card rounded-2xl p-6 space-y-4">
            <h3 className="text-base font-semibold text-cv-text-primary">Leave Trends</h3>
            <div className="space-y-3">
              {summary.leaves.by_type.length === 0 ? (
                <p className="text-xs text-cv-text-muted">No leave requests logged.</p>
              ) : (
                summary.leaves.by_type.map((item) => (
                  <div key={item.label} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="capitalize text-cv-text-secondary">{item.label}</span>
                      <span className="font-mono font-semibold text-cv-text-primary">{item.count}</span>
                    </div>
                    <Progress value={item.count} max={Math.max(summary.leaves.total, 1)} />
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="cv-card rounded-2xl p-6 space-y-4">
            <h3 className="text-base font-semibold text-cv-text-primary">Standup Consistency</h3>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between py-2 border-b border-cv-border/60">
                <span className="text-cv-text-muted">Total Daily Standups</span>
                <span className="font-mono font-semibold text-cv-text-primary">{summary.standups.total_logs}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-cv-border/60">
                <span className="text-cv-text-muted">Commit-Verified Standups</span>
                <span className="font-mono font-semibold text-emerald-500">{summary.standups.verified_logs}</span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-cv-text-muted">Active / Inactive Staff</span>
                <span className="font-mono font-semibold text-cv-text-primary">
                  {summary.headcount.active} / {summary.headcount.inactive}
                </span>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
