import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Briefcase,
  FolderGit2,
  GitBranch,
  MessageSquare,
  RefreshCw,
  Search,
  UserCheck,
  Users,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth';
import { cn } from '@/lib/utils';
import { PageHeader } from '@/components/layout';
import { Avatar, Badge, Button, Skeleton, type BadgeVariant } from '@/components/ui';
import { EmptyState, ErrorState } from '@/components/feedback';

interface TeamMemberItem {
  id: number;
  name: string;
  email: string;
  display_role: string;
  person_type?: string | null;
  department?: string | null;
  designation?: string | null;
  assigned_project?: string | null;
  mentor_name?: string | null;
  github_username?: string | null;
}

interface MyTeamResponse {
  my_mentor_name?: string | null;
  my_assigned_project?: string | null;
  members: TeamMemberItem[];
}

type RoleFilter = 'all' | 'co_founders' | 'hr' | 'employees' | 'interns';

const ROLE_FILTERS: Array<{ id: RoleFilter; label: string }> = [
  { id: 'all', label: 'All Members' },
  { id: 'co_founders', label: 'Co-Founders' },
  { id: 'hr', label: 'HR' },
  { id: 'employees', label: 'Employees' },
  { id: 'interns', label: 'Interns' },
];

function roleBadgeVariant(displayRole: string): BadgeVariant {
  const r = displayRole.toLowerCase();
  if (r.includes('co-founder') || r.includes('admin')) return 'primary';
  if (r === 'hr') return 'success';
  if (r === 'intern') return 'warning';
  return 'neutral';
}

function dmPath(myId: number | undefined, otherId: number): string {
  if (!myId) return '/messages';
  const lo = Math.min(myId, otherId);
  const hi = Math.max(myId, otherId);
  return `/messages?thread=dm:${lo}:${hi}`;
}

export function MyTeamPage() {
  const navigate = useNavigate();
  const currentUser = useAuthStore((s) => s.user);

  const [data, setData] = useState<MyTeamResponse>({ members: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');

  const loadTeam = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<MyTeamResponse>('/hr/my-team');
      setData({
        my_mentor_name: res?.my_mentor_name ?? null,
        my_assigned_project: res?.my_assigned_project ?? null,
        members: Array.isArray(res?.members) ? res.members : [],
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load team directory');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTeam();
  }, [loadTeam]);

  const myMentorMember = useMemo(() => {
    const target = (data.my_mentor_name || '').trim().toLowerCase();
    if (!target) return null;
    return (
      data.members.find(
        (m) => m.name.trim().toLowerCase() === target || m.email.trim().toLowerCase() === target
      ) || null
    );
  }, [data.members, data.my_mentor_name]);

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    const myProj = (data.my_assigned_project || '').trim().toLowerCase();
    const myMentor = (data.my_mentor_name || '').trim().toLowerCase();

    const list = data.members.filter((m) => {
      const r = m.display_role.toLowerCase();
      if (roleFilter === 'co_founders' && !r.includes('co-founder') && !r.includes('admin')) {
        return false;
      }
      if (roleFilter === 'hr' && r !== 'hr') return false;
      if (roleFilter === 'employees' && r !== 'employee') return false;
      if (roleFilter === 'interns' && r !== 'intern') return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.display_role.toLowerCase().includes(q) ||
        (m.assigned_project || '').toLowerCase().includes(q) ||
        (m.department || '').toLowerCase().includes(q) ||
        (m.designation || '').toLowerCase().includes(q) ||
        (m.github_username || '').toLowerCase().includes(q)
      );
    });

    // Bubble mentor and same-project teammates gently to the top
    return [...list].sort((a, b) => {
      const score = (m: TeamMemberItem) => {
        if (myMentor && m.name.trim().toLowerCase() === myMentor) return 0;
        if (myProj && (m.assigned_project || '').trim().toLowerCase() === myProj && m.id !== currentUser?.id) {
          return 1;
        }
        return 2;
      };
      return score(a) - score(b);
    });
  }, [data.members, data.my_assigned_project, data.my_mentor_name, roleFilter, search, currentUser?.id]);

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="My Team"
        subtitle="Connect with Co-Founders, HR, mentors, and teammates across codeVstudio."
        actions={
          <Button
            variant="outline"
            size="sm"
            icon={<RefreshCw size={14} />}
            onClick={() => void loadTeam()}
          >
            Refresh
          </Button>
        }
      />

      {/* Top Highlight Banner (when assigned project or reporting mentor is set) */}
      {(data.my_assigned_project || data.my_mentor_name) && (
        <section className="cv-card rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 border border-cv-primary-border/60">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 flex-1 min-w-0">
            {data.my_assigned_project && (
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-cv-primary-light text-cv-primary flex items-center justify-center shrink-0">
                  <FolderGit2 size={18} />
                </span>
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-cv-text-muted">
                    Assigned Project
                  </p>
                  <p className="text-sm font-semibold text-cv-text-primary truncate">
                    {data.my_assigned_project}
                  </p>
                </div>
              </div>
            )}
            {data.my_mentor_name && (
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-cv-primary-light text-cv-primary flex items-center justify-center shrink-0">
                  <UserCheck size={18} />
                </span>
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-cv-text-muted">
                    Reporting Mentor
                  </p>
                  <p className="text-sm font-semibold text-cv-text-primary truncate">
                    {data.my_mentor_name}
                  </p>
                </div>
              </div>
            )}
          </div>

          {data.my_mentor_name && (
            <Button
              size="sm"
              icon={<MessageSquare size={14} />}
              onClick={() =>
                navigate(myMentorMember ? dmPath(currentUser?.id, myMentorMember.id) : '/messages')
              }
            >
              Message Mentor
            </Button>
          )}
        </section>
      )}

      {/* Search & Role Filter Pills */}
      <div className="cv-card rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative w-full lg:max-w-sm">
          <Search
            size={15}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-cv-text-muted"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, role, project, or department..."
            className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-cv-border bg-cv-surface-subtle text-xs text-cv-text-primary placeholder:text-cv-text-muted focus:outline-none focus:border-cv-primary"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {ROLE_FILTERS.map((pill) => (
            <button
              key={pill.id}
              type="button"
              onClick={() => setRoleFilter(pill.id)}
              className={cn(
                'px-3 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer whitespace-nowrap',
                roleFilter === pill.id
                  ? 'bg-cv-btn-primary text-white'
                  : 'bg-cv-surface-subtle text-cv-text-secondary hover:bg-cv-surface-hover border border-cv-border'
              )}
            >
              {pill.label}
            </button>
          ))}
        </div>
      </div>

      {/* Team Member Cards */}
      {error ? (
        <ErrorState description={error} onRetry={() => void loadTeam()} />
      ) : loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="cv-card rounded-2xl p-5 space-y-4">
              <div className="flex items-center gap-3">
                <Skeleton className="h-10 w-10 rounded-full" />
                <div className="space-y-1.5 flex-1">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-3 w-20" />
                </div>
              </div>
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-8 w-full" />
            </div>
          ))}
        </div>
      ) : filteredMembers.length === 0 ? (
        <div className="cv-card rounded-2xl p-10">
          <EmptyState
            icon={<Users size={26} />}
            title="No matching team members"
            description="Try adjusting your search or selecting a different role filter."
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredMembers.map((m) => {
            const isSelf = m.id === currentUser?.id;
            const isMentor = Boolean(
              data.my_mentor_name &&
                m.name.trim().toLowerCase() === data.my_mentor_name.trim().toLowerCase()
            );
            const isSameProject = Boolean(
              !isSelf &&
                data.my_assigned_project &&
                m.assigned_project &&
                m.assigned_project.trim().toLowerCase() ===
                  data.my_assigned_project.trim().toLowerCase()
            );
            const deptOrDesig = [m.designation, m.department].filter(Boolean).join(' · ');

            return (
              <div
                key={m.id}
                className={cn(
                  'cv-card rounded-2xl p-5 flex flex-col gap-4 transition-colors',
                  isMentor && 'border-cv-primary/50'
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={m.name} size="md" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-cv-text-primary truncate">
                        {m.name}
                        {isSelf && (
                          <span className="ml-1.5 text-[11px] font-normal text-cv-text-muted">
                            (You)
                          </span>
                        )}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                        <Badge variant={roleBadgeVariant(m.display_role)}>{m.display_role}</Badge>
                        {isMentor && <Badge variant="primary">Mentor</Badge>}
                        {!isMentor && isSameProject && <Badge variant="success">Teammate</Badge>}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-2 text-xs text-cv-text-secondary flex-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <Briefcase size={13} className="text-cv-text-muted shrink-0" />
                    <span className="truncate">{deptOrDesig || m.display_role}</span>
                  </div>
                  <div className="flex items-center gap-2 min-w-0">
                    <FolderGit2 size={13} className="text-cv-text-muted shrink-0" />
                    <span className="truncate">
                      {m.assigned_project || 'General Workspace'}
                    </span>
                  </div>
                  {m.github_username && (
                    <div className="flex items-center gap-2 min-w-0">
                      <GitBranch size={13} className="text-cv-primary shrink-0" />
                      <span className="font-mono text-cv-text-primary truncate">
                        @{m.github_username.replace(/^@/, '')}
                      </span>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-cv-border/60">
                  {isSelf ? (
                    <Button
                      size="sm"
                      variant="outline"
                      className="w-full"
                      onClick={() => navigate('/profile')}
                    >
                      View My Profile
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      className="w-full"
                      icon={<MessageSquare size={14} />}
                      onClick={() => navigate(dmPath(currentUser?.id, m.id))}
                    >
                      Direct Message
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
