import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FolderGit2,
  GitBranch,
  MessageSquare,
  Plus,
  RefreshCw,
  UserCheck,
  Users,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth';
import { cn } from '@/lib/utils';
import { PageHeader } from '@/components/layout';
import { Avatar, Badge, Button, Input, Modal, Skeleton, StatCard, useToastStore } from '@/components/ui';
import { EmptyState, ErrorState } from '@/components/feedback';

interface SquadMember {
  id: number;
  user_id?: number | null;
  name: string;
  email: string;
  display_role: string;
  person_type: string;
  designation?: string | null;
  assigned_project?: string | null;
  mentor_name?: string | null;
  github_username?: string | null;
}

interface TeamGroup {
  team_name: string;
  is_unassigned: boolean;
  member_count: number;
  assigned_projects: string[];
  mentors: string[];
  members: SquadMember[];
}

interface OurTeamsResponse {
  summary: {
    total_teams: number;
    total_members: number;
    interns: number;
    employees: number;
  };
  teams: TeamGroup[];
}

interface ProfileOption {
  id: number;
  full_name: string;
  person_type: string;
  team_name?: string | null;
}

function dmPath(myId: number | undefined, otherUserId: number): string {
  if (!myId) return '/messages';
  const lo = Math.min(myId, otherUserId);
  const hi = Math.max(myId, otherUserId);
  return `/messages?thread=dm:${lo}:${hi}`;
}

export function OurTeamPage() {
  const navigate = useNavigate();
  const currentUser = useAuthStore((s) => s.user);
  const pushToast = useToastStore((s) => s.push);

  const [data, setData] = useState<OurTeamsResponse | null>(null);
  const [profiles, setProfiles] = useState<ProfileOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [assignOpen, setAssignOpen] = useState(false);
  const [teamNameDraft, setTeamNameDraft] = useState('');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [teamsRes, profRes] = await Promise.all([
        api.get<OurTeamsResponse>('/hr/our-teams'),
        api.get<ProfileOption[]>('/hr/profiles').catch(() => [] as ProfileOption[]),
      ]);
      setData(teamsRes);
      setProfiles(Array.isArray(profRes) ? profRes : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load company teams');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openAssignModal = (presetTeam = '') => {
    setTeamNameDraft(presetTeam);
    const key = presetTeam.trim().toLowerCase();
    setSelectedIds(
      key
        ? profiles.filter((p) => (p.team_name || '').trim().toLowerCase() === key).map((p) => p.id)
        : []
    );
    setAssignOpen(true);
  };

  const handleSaveTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = teamNameDraft.trim();
    if (!cleaned) return;
    setSaving(true);
    try {
      await api.post('/hr/teams/assign', { team_name: cleaned, profile_ids: selectedIds });
      pushToast({ title: `Saved squad "${cleaned}"`, variant: 'success' });
      setAssignOpen(false);
      await load();
    } catch (err) {
      pushToast({ title: err instanceof Error ? err.message : 'Failed to assign team', variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Our Team"
        subtitle="Executive overview of every active squad, assigned projects, mentors, and team members."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" icon={<RefreshCw size={14} />} onClick={() => void load()}>
              Refresh
            </Button>
            <Button size="sm" icon={<Plus size={14} />} onClick={() => openAssignModal()}>
              Create / Assign Team
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Teams" value={data?.summary.total_teams ?? 0} loading={loading} />
        <StatCard label="Active Squad Members" value={data?.summary.total_members ?? 0} loading={loading} />
        <StatCard label="Interns" value={data?.summary.interns ?? 0} loading={loading} />
        <StatCard label="Full-Time Employees" value={data?.summary.employees ?? 0} loading={loading} />
      </div>

      {error ? (
        <ErrorState description={error} onRetry={() => void load()} />
      ) : loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="cv-card rounded-2xl p-6 space-y-4">
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-24 w-full" />
            </div>
          ))}
        </div>
      ) : !data || data.teams.length === 0 ? (
        <div className="cv-card rounded-2xl p-10">
          <EmptyState
            icon={<Users size={26} />}
            title="No active squad members yet"
            description="Create a team and assign interns or employees from People Management."
            actionText="Create / Assign Team"
            onAction={() => openAssignModal()}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {data.teams.map((team) => (
            <section key={team.team_name} className="cv-card rounded-2xl p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-cv-border/60">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-semibold text-cv-text-primary">{team.team_name}</h2>
                    <Badge variant={team.is_unassigned ? 'neutral' : 'primary'}>
                      {team.member_count} {team.member_count === 1 ? 'member' : 'members'}
                    </Badge>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-cv-text-muted">
                    {team.assigned_projects.length > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <FolderGit2 size={12} className="text-cv-primary" />
                        {team.assigned_projects.join(', ')}
                      </span>
                    )}
                    {team.mentors.length > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <UserCheck size={12} className="text-cv-primary" />
                        {team.mentors.join(', ')}
                      </span>
                    )}
                  </div>
                </div>

                {!team.is_unassigned && (
                  <Button size="sm" variant="outline" onClick={() => openAssignModal(team.team_name)}>
                    Edit Squad
                  </Button>
                )}
              </div>

              <div className="divide-y divide-cv-border/60">
                {team.members.map((m) => (
                  <div key={m.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar name={m.name} size="sm" />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="text-xs font-semibold text-cv-text-primary truncate">{m.name}</p>
                          <Badge variant={m.person_type === 'intern' ? 'warning' : 'primary'}>
                            {m.display_role}
                          </Badge>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-cv-text-muted mt-0.5">
                          {m.designation && <span>{m.designation}</span>}
                          {m.assigned_project && <span className="truncate">{m.assigned_project}</span>}
                          {m.github_username && (
                            <span className="inline-flex items-center gap-1 font-mono text-cv-primary">
                              <GitBranch size={10} />@{m.github_username.replace(/^@/, '')}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {m.user_id && m.user_id !== currentUser?.id && (
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Message ${m.name}`}
                        icon={<MessageSquare size={14} />}
                        onClick={() => navigate(dmPath(currentUser?.id, m.user_id!))}
                      />
                    )}
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      <Modal
        isOpen={assignOpen}
        onClose={() => setAssignOpen(false)}
        title="Create / Assign Team"
        description="Choose a team name and select the interns and employees who belong to this squad."
      >
        <form onSubmit={handleSaveTeam} className="space-y-4">
          <Input
            label="Team Name *"
            required
            placeholder="e.g. Quran Bytes Squad"
            value={teamNameDraft}
            onChange={(e) => setTeamNameDraft(e.target.value)}
          />
          <div className="max-h-64 overflow-y-auto divide-y divide-cv-border/60 rounded-xl border border-cv-border bg-cv-surface-subtle">
            {profiles.map((p) => {
              const checked = selectedIds.includes(p.id);
              return (
                <label
                  key={p.id}
                  className={cn(
                    'flex items-center justify-between gap-3 px-3.5 py-2.5 cursor-pointer hover:bg-cv-surface-hover',
                    checked && 'bg-cv-primary-light/40'
                  )}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setSelectedIds((prev) =>
                          checked ? prev.filter((id) => id !== p.id) : [...prev, p.id]
                        )
                      }
                      className="rounded border-cv-border accent-cv-primary"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-cv-text-primary truncate">{p.full_name}</p>
                      <p className="text-[11px] text-cv-text-muted truncate">
                        {p.team_name ? `Currently in ${p.team_name}` : 'Unassigned'}
                      </p>
                    </div>
                  </div>
                  <Badge variant={p.person_type === 'intern' ? 'warning' : 'primary'}>
                    {p.person_type === 'intern' ? 'Intern' : 'Employee'}
                  </Badge>
                </label>
              );
            })}
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-cv-border">
            <Button type="button" variant="ghost" onClick={() => setAssignOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>Save Team</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
