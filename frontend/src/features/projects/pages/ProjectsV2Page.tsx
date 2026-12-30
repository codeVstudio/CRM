import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Clock, ExternalLink, Plus, Pencil, GitBranch } from 'lucide-react';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/formatters';
import { useAuthStore } from '@/store/auth';
import { isFieldVisible, resolveRole } from '@/lib/permissions';
import { useUiStore } from '@/store/ui';
import { PageHeader } from '@/components/layout';
import { DataTable, type DataTableColumn } from '@/components/data';
import { Button, Input, Modal, Progress, StatusBadge, Badge, useToastStore } from '@/components/ui';
import { ErrorState } from '@/components/feedback';

interface ProjectV2 {
  id: number;
  company_id: number;
  company_name?: string;
  title: string;
  status: string;
  health: string;
  budget: number | null;
  actual_cost: number | null;
  logged_hours: number;
  currency: string;
  github_repo?: string | null;
}

export function ProjectsV2Page() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const role = resolveRole(user);
  const isSuperAdmin = role === 'super_admin';
  const showBudget = isSuperAdmin && isFieldVisible(user, 'projects', 'internal_cost');
  const canManage = isSuperAdmin;
  const pushToast = useToastStore((s) => s.push);
  const addRecentItem = useUiStore((s) => s.addRecentItem);

  const [projects, setProjects] = useState<ProjectV2[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [timeTarget, setTimeTarget] = useState<ProjectV2 | null>(null);
  const [editTarget, setEditTarget] = useState<ProjectV2 | null>(null);
  const [repoDraft, setRepoDraft] = useState('');
  const [hours, setHours] = useState('4');
  const [notes, setNotes] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<ProjectV2[]>('/projects-v2');
      setProjects(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load projects');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const columns: DataTableColumn<ProjectV2>[] = [
    {
      key: 'title',
      header: 'Project',
      sortable: true,
      sortValue: (p) => p.title,
      render: (p) => (
        <div>
          <p className="font-semibold text-cv-text-primary">{p.title}</p>
          <p className="text-xs text-cv-text-muted">{p.company_name || 'Client'}</p>
          {p.github_repo && (
            <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-mono text-cv-primary">
              <GitBranch size={11} />
              {p.github_repo}
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'health',
      header: 'Health',
      render: (p) => (
        <Badge variant={p.health === 'on_track' ? 'success' : p.health === 'at_risk' ? 'warning' : 'danger'}>
          {p.health.replace('_', ' ')}
        </Badge>
      ),
    },
    ...(showBudget
      ? [
          {
            key: 'budget',
            header: 'Budget vs Actual',
            render: (p: ProjectV2) => (
              <div className="min-w-[160px] space-y-1">
                <div className="flex justify-between text-[11px] font-mono">
                  <span>{formatCurrency(p.actual_cost ?? 0, p.currency)}</span>
                  <span className="text-cv-text-muted">/ {formatCurrency(p.budget ?? 0, p.currency)}</span>
                </div>
                <Progress value={p.actual_cost ?? 0} max={p.budget || 1} />
              </div>
            ),
          },
        ]
      : []),
    {
      key: 'hours',
      header: 'Logged',
      align: 'right',
      render: (p) => <span className="font-mono text-xs">{p.logged_hours} hrs</span>,
    },
    { key: 'status', header: 'Status', render: (p) => <StatusBadge status={p.status} /> },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (p) => (
        <div className="inline-flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          {canManage && (
            <>
              <Button
                size="sm"
                variant="ghost"
                icon={<Pencil size={13} />}
                onClick={() => {
                  setEditTarget(p);
                  setRepoDraft(p.github_repo || '');
                }}
              >
                Repo
              </Button>
              <Button size="sm" variant="outline" icon={<Clock size={13} />} onClick={() => setTimeTarget(p)}>
                Log Time
              </Button>
            </>
          )}
          <Button
            size="sm"
            variant="ghost"
            aria-label={`View ${p.title}`}
            icon={<ExternalLink size={13} />}
            onClick={() => navigate(`/projects/${p.id}`)}
          />
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={canManage ? 'Projects & Delivery' : role === 'hr' ? 'Projects' : 'My Projects'}
        subtitle={
          canManage
            ? 'Milestones, time tracking, budget vs. actual cost, health monitoring, and deliverables.'
            : role === 'hr'
              ? 'Read-only directory of active company projects, linked repositories, health, and logged hours.'
              : 'Projects assigned to you, linked repositories, milestones, and logged hours.'
        }
        actions={
          canManage ? (
            <Button size="sm" icon={<Plus size={14} />} onClick={() => navigate('/proposals')}>
              New from Proposal
            </Button>
          ) : undefined
        }
      />

      {error ? (
        <ErrorState description={error} onRetry={() => void loadData()} />
      ) : (
        <DataTable
          data={projects}
          columns={columns}
          keyField={(p) => p.id}
          loading={loading}
          onRowClick={(p) => {
            addRecentItem({ id: String(p.id), label: p.title, path: `/projects/${p.id}`, kind: 'project' });
            navigate(`/projects/${p.id}`);
          }}
        />
      )}

      {canManage && (
        <>
          <Modal isOpen={Boolean(timeTarget)} onClose={() => setTimeTarget(null)} title={`Log Time — ${timeTarget?.title}`}>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!timeTarget) return;
                await api.post(`/projects-v2/${timeTarget.id}/time`, {
                  hours: Number(hours) || 1,
                  billable: true,
                  notes,
                });
                setTimeTarget(null);
                setNotes('');
                pushToast({ title: 'Time entry logged & project cost updated', variant: 'success' });
                void loadData();
              }}
              className="space-y-4"
            >
              <Input label="Hours" type="number" step="0.5" required value={hours} onChange={(e) => setHours(e.target.value)} />
              <Input label="Work Notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Implemented feature..." />
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="ghost" onClick={() => setTimeTarget(null)}>Cancel</Button>
                <Button type="submit">Log Time</Button>
              </div>
            </form>
          </Modal>

          <Modal isOpen={Boolean(editTarget)} onClose={() => setEditTarget(null)} title={`Assign GitHub Repository — ${editTarget?.title}`}>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!editTarget) return;
                try {
                  await api.patch(`/projects-v2/${editTarget.id}`, {
                    github_repo: repoDraft.trim() || null,
                  });
                  setEditTarget(null);
                  pushToast({ title: 'Project GitHub repository updated', variant: 'success' });
                  void loadData();
                } catch (err) {
                  pushToast({ title: err instanceof Error ? err.message : 'Failed to update repository', variant: 'error' });
                }
              }}
              className="space-y-4"
            >
              <Input
                label="GitHub Repository (owner/repo)"
                value={repoDraft}
                onChange={(e) => setRepoDraft(e.target.value)}
                placeholder="codeVstudio/quran_bytes"
              />
              <p className="text-xs text-cv-text-muted">
                Interns and employees assigned to this project will verify their Daily Standup commits against this repository.
              </p>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="ghost" onClick={() => setEditTarget(null)}>Cancel</Button>
                <Button type="submit">Save Repository</Button>
              </div>
            </form>
          </Modal>
        </>
      )}
    </div>
  );
}
