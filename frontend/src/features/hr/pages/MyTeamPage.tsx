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
  team_name?: string | null;
  department?: string | null;
  designation?: string | null;
  assigned_project?: string | null;
  mentor_name?: string | null;
  github_username?: string | null;
}

interface MyTeamResponse {
  my_team_name?: string | null;
  my_mentor_name?: string | null;
  my_mentor_id?: number | null;
  my_assigned_project?: string | null;
  members: TeamMemberItem[];
}

function roleBadgeVariant(displayRole: string): BadgeVariant {
  return displayRole.toLowerCase() === 'intern' ? 'warning' : 'neutral';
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

  const loadTeam = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<MyTeamResponse>('/hr/my-team');
      setData({
        my_team_name: res?.my_team_name ?? null,
        my_mentor_name: res?.my_mentor_name ?? null,
        my_mentor_id: res?.my_mentor_id ?? null,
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

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return data.members;
    return data.members.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.display_role.toLowerCase().includes(q) ||
        (m.team_name || '').toLowerCase().includes(q) ||
        (m.assigned_project || '').toLowerCase().includes(q) ||
        (m.department || '').toLowerCase().includes(q) ||
        (m.designation || '').toLowerCase().includes(q) ||
        (m.github_username || '').toLowerCase().includes(q)
    );
  }, [data.members, search]);

  const hasAssignedTeam = Boolean(data.my_team_name && data.my_team_name.trim());

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="My Team"
        subtitle="Your assigned project & team squad members at codeVstudio."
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

      {/* Top Highlight Banner (Assigned Team & Reporting Mentor) */}
      {(hasAssignedTeam || data.my_mentor_name) && (
        <section className="cv-card rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 border border-cv-primary-border/60">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 flex-1 min-w-0">
            {hasAssignedTeam && (
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-cv-primary-light text-cv-primary flex items-center justify-center shrink-0">
                  <FolderGit2 size={18} />
                </span>
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-cv-text-muted">
                    Assigned Team
                  </p>
                  <p className="text-sm font-semibold text-cv-text-primary truncate">
                    {data.my_team_name}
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
                navigate(data.my_mentor_id ? dmPath(currentUser?.id, data.my_mentor_id) : '/messages')
              }
            >
              Message Mentor
            </Button>
          )}
        </section>
      )}

      {/* Search Bar */}
      <div className="cv-card rounded-2xl p-4">
        <div className="relative w-full sm:max-w-sm">
          <Search
            size={15}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-cv-text-muted"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search teammate, role, project, or department..."
            className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-cv-border bg-cv-surface-subtle text-xs text-cv-text-primary placeholder:text-cv-text-muted focus:outline-none focus:border-cv-primary"
          />
        </div>
      </div>

      {/* Squad Member Cards */}
      {error ? (
        <ErrorState description={error} onRetry={() => void loadTeam()} />
      ) : loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {Array.from({ length: 3 }).map((_, idx) => (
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
      ) : !hasAssignedTeam || data.members.length === 0 ? (
        <div className="cv-card rounded-2xl p-10">
          <EmptyState
            icon={<Users size={26} />}
            title="No team assigned yet"
            description="No team assigned yet — HR will assign you to a project team soon."
          />
        </div>
      ) : filteredMembers.length === 0 ? (
        <div className="cv-card rounded-2xl p-10">
          <EmptyState
            icon={<Users size={26} />}
            title="No matching teammates"
            description="Try adjusting your search query."
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredMembers.map((m) => {
            const isSelf = m.id === currentUser?.id;
            const deptOrDesig = [m.designation, m.department].filter(Boolean).join(' · ');

            return (
              <div
                key={m.id}
                className={cn('cv-card rounded-2xl p-5 flex flex-col gap-4 transition-colors')}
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
                      {m.team_name || m.assigned_project || 'General Workspace'}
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
