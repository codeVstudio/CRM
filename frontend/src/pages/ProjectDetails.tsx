import { useCallback, useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Calendar,
  Plus,
  FileCheck,
  ListTodo,
  GitBranch,
  Lock,
} from 'lucide-react';
import { useAuthStore } from '../store/auth';
import { resolveRole } from '../lib/permissions';
import { formatCurrency } from '../lib/formatters';
import { api } from '../lib/api';
import { StatusBadge, Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';

interface ProjectTaskItem {
  id: number;
  title: string;
  description?: string | null;
  status: string;
  priority?: string;
  due_date?: string | null;
  assigned_user_id?: number | null;
  assignee_name?: string | null;
}

interface ProjectMilestoneItem {
  id: number;
  name: string;
  status?: string;
  display_order?: number;
  due_date?: string | null;
  approved_by_client?: boolean;
}

interface ProjectDeliverableItem {
  id: number;
  title: string;
  status?: string;
  submitted_at?: string | null;
}

interface ProjectDetailResponse {
  id: number;
  company_id: number;
  company_name?: string | null;
  name: string;
  title: string;
  description?: string | null;
  status: string;
  priority?: string;
  health?: string;
  budget: number | null;
  actual_cost: number | null;
  hourly_rate: number | null;
  billed_amount: number | null;
  profit: number | null;
  logged_hours: number;
  currency: string;
  github_repo?: string | null;
  start_date?: string | null;
  due_date?: string | null;
  created_at: string;
  tasks: ProjectTaskItem[];
  milestones: ProjectMilestoneItem[];
  deliverables: ProjectDeliverableItem[];
}

export function ProjectDetails() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const role = resolveRole(user);
  const isReadOnlyUser = role === 'user';
  const canManage = role === 'super_admin' || role === 'admin' || role === 'hr';

  const [project, setProject] = useState<ProjectDetailResponse | null>(null);
  const [tasks, setTasks] = useState<ProjectTaskItem[]>([]);
  const [milestones, setMilestones] = useState<ProjectMilestoneItem[]>([]);
  const [deliverables, setDeliverables] = useState<ProjectDeliverableItem[]>([]);

  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'tasks' | 'milestones' | 'deliverables'>('tasks');

  // Modal states (HR / Admin / Super Admin only)
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskStatus, setTaskStatus] = useState('todo');

  const [msModalOpen, setMsModalOpen] = useState(false);
  const [msName, setMsName] = useState('');

  const [delivModalOpen, setDelivModalOpen] = useState(false);
  const [delivTitle, setDelivTitle] = useState('');

  const fetchData = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const detail = await api.get<ProjectDetailResponse>(`/projects-v2/${id}`);
      setProject(detail);
      setTasks(Array.isArray(detail.tasks) ? detail.tasks : []);
      setMilestones(Array.isArray(detail.milestones) ? detail.milestones : []);
      setDeliverables(Array.isArray(detail.deliverables) ? detail.deliverables : []);
    } catch {
      setProject(null);
      setTasks([]);
      setMilestones([]);
      setDeliverables([]);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const createTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim() || !canManage) return;
    await api.post('/tasks', { title: taskTitle, status: taskStatus, project_id: Number(id) });
    setTaskTitle('');
    setTaskModalOpen(false);
    await fetchData();
  };

  const updateTaskStatus = async (taskId: number, newStatus: string) => {
    if (isReadOnlyUser) return;
    await api.patch(`/tasks/${taskId}`, { status: newStatus });
    await fetchData();
  };

  const createMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!msName.trim() || !canManage) return;
    await api.post('/milestones', { name: msName, project_id: Number(id) });
    setMsName('');
    setMsModalOpen(false);
    await fetchData();
  };

  const createDeliverable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!delivTitle.trim() || !canManage) return;
    await api.post('/deliverables', { title: delivTitle, project_id: Number(id) });
    setDelivTitle('');
    setDelivModalOpen(false);
    await fetchData();
  };

  if (loading) {
    return <div className="p-12 text-center text-sm text-cv-text-muted">Loading project details...</div>;
  }

  if (!project) {
    return (
      <EmptyState
        title="Project not found"
        description="The requested project does not exist or you lack access permission."
        actionText="Back to Projects"
        onAction={() => navigate('/projects')}
      />
    );
  }

  return (
    <div className="space-y-6 pb-10">
      {/* Back button & Breadcrumb */}
      <button
        onClick={() => navigate('/projects')}
        className="inline-flex items-center gap-2 text-xs font-semibold text-cv-text-muted hover:text-cv-text-primary transition-colors cursor-pointer"
      >
        <ArrowLeft size={14} />
        <span>Back to Projects</span>
      </button>

      {/* Project Overview Card */}
      <div className="cv-card rounded-2xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-3 mb-1">
              <h1 className="text-2xl cv-heading text-cv-text-primary">
                {project.name}
              </h1>
              <StatusBadge status={project.status} />
              <Badge variant="warning">{project.priority?.toUpperCase() || 'MEDIUM'}</Badge>
              {isReadOnlyUser && (
                <Badge variant="neutral">
                  <span className="inline-flex items-center gap-1">
                    <Lock size={11} />
                    Read-only
                  </span>
                </Badge>
              )}
            </div>
            {project.company_name && (
              <p className="text-xs text-cv-text-muted mt-1">{project.company_name}</p>
            )}
            {project.description && (
              <p className="text-sm text-cv-text-secondary mt-2 max-w-3xl leading-relaxed">
                {project.description}
              </p>
            )}
            {project.github_repo && (
              <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cv-primary-light border border-cv-primary-border text-xs font-mono text-cv-primary">
                <GitBranch size={13} />
                <span>{project.github_repo}</span>
              </div>
            )}
          </div>

          <div className="flex flex-col sm:items-end gap-1.5 text-xs text-cv-text-muted shrink-0">
            <div className="flex items-center gap-1.5">
              <Calendar size={14} />
              <span>Created {new Date(project.created_at).toLocaleDateString()}</span>
            </div>
            <div className="flex items-center gap-1.5 font-mono">
              <Clock size={14} />
              <span>{project.logged_hours} hrs logged</span>
            </div>
          </div>
        </div>

        {/* Financial Summary (hidden completely for user role) */}
        {!isReadOnlyUser && project.budget !== null && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-5 pt-4 border-t border-cv-border/60">
            <div className="rounded-xl bg-cv-surface-subtle border border-cv-border p-3.5">
              <p className="text-[11px] uppercase tracking-wider text-cv-text-muted">Budget</p>
              <p className="text-lg font-mono font-semibold text-cv-text-primary mt-0.5">
                {formatCurrency(project.budget, project.currency)}
              </p>
            </div>
            <div className="rounded-xl bg-cv-surface-subtle border border-cv-border p-3.5">
              <p className="text-[11px] uppercase tracking-wider text-cv-text-muted">Actual / Billed</p>
              <p className="text-lg font-mono font-semibold text-cv-text-primary mt-0.5">
                {formatCurrency(project.actual_cost ?? 0, project.currency)}
              </p>
            </div>
            <div className="rounded-xl bg-cv-surface-subtle border border-cv-border p-3.5">
              <p className="text-[11px] uppercase tracking-wider text-cv-text-muted">Margin</p>
              <p className="text-lg font-mono font-semibold text-cv-text-primary mt-0.5">
                {formatCurrency(project.profit ?? 0, project.currency)}
              </p>
            </div>
          </div>
        )}

        {/* Tab Navigation */}
        <div className="flex items-center gap-2 mt-6 pt-4 border-t border-cv-border-subtle overflow-x-auto">
          <button
            onClick={() => setActiveTab('tasks')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              activeTab === 'tasks'
                ? 'bg-cv-btn-primary text-white shadow-2xs'
                : 'text-cv-text-secondary hover:bg-cv-surface-subtle hover:text-cv-text-primary'
            }`}
          >
            <ListTodo size={14} />
            <span>Tasks ({tasks.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('milestones')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              activeTab === 'milestones'
                ? 'bg-cv-btn-primary text-white shadow-2xs'
                : 'text-cv-text-secondary hover:bg-cv-surface-subtle hover:text-cv-text-primary'
            }`}
          >
            <Clock size={14} />
            <span>Milestones ({milestones.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('deliverables')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              activeTab === 'deliverables'
                ? 'bg-cv-btn-primary text-white shadow-2xs'
                : 'text-cv-text-secondary hover:bg-cv-surface-subtle hover:text-cv-text-primary'
            }`}
          >
            <FileCheck size={14} />
            <span>Deliverables ({deliverables.length})</span>
          </button>
        </div>
      </div>

      {/* Tab Content */}
      {activeTab === 'tasks' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-cv-text-primary">Project Tasks</h3>
            {canManage && (
              <button
                onClick={() => setTaskModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-cv-btn-primary hover:bg-cv-btn-primary-hover text-white rounded-xl text-xs font-semibold shadow-xs transition-colors cursor-pointer"
              >
                <Plus size={14} />
                <span>New Task</span>
              </button>
            )}
          </div>

          <div className="cv-card rounded-2xl overflow-hidden">
            {tasks.length === 0 ? (
              <EmptyState
                title="No tasks assigned"
                description="No tasks have been created for this project yet."
                actionText={canManage ? 'Create First Task' : undefined}
                onAction={canManage ? () => setTaskModalOpen(true) : undefined}
              />
            ) : (
              <div className="divide-y divide-cv-border-subtle">
                {tasks.map((task) => (
                  <div key={task.id} className="p-4 flex items-center justify-between gap-4 hover:bg-cv-surface-subtle transition-colors">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`w-5 h-5 rounded-full flex items-center justify-center border shrink-0 ${
                        task.status === 'done'
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'border-cv-border'
                      }`}>
                        {task.status === 'done' && <CheckCircle2 size={13} />}
                      </div>
                      <div className="min-w-0">
                        <span className={`block text-sm font-medium truncate ${task.status === 'done' ? 'line-through text-cv-text-muted' : 'text-cv-text-primary'}`}>
                          {task.title}
                        </span>
                        {task.assignee_name && (
                          <span className="text-[11px] text-cv-text-muted">Assigned to {task.assignee_name}</span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      {isReadOnlyUser ? (
                        <StatusBadge status={task.status} />
                      ) : (
                        <select
                          value={task.status}
                          onChange={(e) => void updateTaskStatus(task.id, e.target.value)}
                          className="text-xs bg-cv-surface-subtle border border-cv-border rounded-lg px-2.5 py-1 text-cv-text-secondary font-medium outline-none focus:ring-1 focus:ring-cv-primary"
                        >
                          <option value="todo">To Do</option>
                          <option value="in_progress">In Progress</option>
                          <option value="done">Done</option>
                        </select>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'milestones' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-cv-text-primary">Project Milestones</h3>
            {canManage && (
              <button
                onClick={() => setMsModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-cv-btn-primary hover:bg-cv-btn-primary-hover text-white rounded-xl text-xs font-semibold shadow-xs transition-colors cursor-pointer"
              >
                <Plus size={14} />
                <span>New Milestone</span>
              </button>
            )}
          </div>

          <div className="cv-card rounded-2xl overflow-hidden">
            {milestones.length === 0 ? (
              <EmptyState
                title="No milestones set"
                description="Milestones help track phase completion across project timelines."
                actionText={canManage ? 'Add Milestone' : undefined}
                onAction={canManage ? () => setMsModalOpen(true) : undefined}
              />
            ) : (
              <div className="divide-y divide-cv-border-subtle">
                {milestones.map((ms) => (
                  <div key={ms.id} className="p-4 flex items-center justify-between hover:bg-cv-surface-subtle transition-colors">
                    <span className="text-sm font-medium text-cv-text-primary">{ms.name}</span>
                    <StatusBadge status={ms.status || 'pending'} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'deliverables' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-cv-text-primary">Deliverables</h3>
            {canManage && (
              <button
                onClick={() => setDelivModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-cv-btn-primary hover:bg-cv-btn-primary-hover text-white rounded-xl text-xs font-semibold shadow-xs transition-colors cursor-pointer"
              >
                <Plus size={14} />
                <span>Submit Deliverable</span>
              </button>
            )}
          </div>

          <div className="cv-card rounded-2xl overflow-hidden">
            {deliverables.length === 0 ? (
              <EmptyState
                title="No deliverables submitted"
                description="Submit design specs, codebase repositories, or assets for client approval."
                actionText={canManage ? 'Submit Deliverable' : undefined}
                onAction={canManage ? () => setDelivModalOpen(true) : undefined}
              />
            ) : (
              <div className="divide-y divide-cv-border-subtle">
                {deliverables.map((deliv) => (
                  <div key={deliv.id} className="p-4 flex items-center justify-between hover:bg-cv-surface-subtle transition-colors">
                    <span className="text-sm font-medium text-cv-text-primary">{deliv.title}</span>
                    <StatusBadge status={deliv.status || 'submitted'} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Task Modal (HR / Admin / Super Admin only) */}
      {canManage && (
        <>
          <Modal
            isOpen={taskModalOpen}
            onClose={() => setTaskModalOpen(false)}
            title="Add New Project Task"
            footer={
              <button
                onClick={(e) => void createTask(e)}
                className="px-4 py-2 bg-cv-btn-primary hover:bg-cv-btn-primary-hover text-white rounded-xl text-xs font-semibold shadow-xs cursor-pointer"
              >
                Create Task
              </button>
            }
          >
            <form onSubmit={(e) => void createTask(e)} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-cv-text-secondary uppercase tracking-wider mb-1.5">
                  Task Title
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Implement Responsive Navigation"
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-cv-surface-subtle border border-cv-border rounded-xl text-sm outline-none focus:ring-2 focus:ring-cv-primary/20 focus:border-cv-primary"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-cv-text-secondary uppercase tracking-wider mb-1.5">
                  Initial Status
                </label>
                <select
                  value={taskStatus}
                  onChange={(e) => setTaskStatus(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-cv-surface-subtle border border-cv-border rounded-xl text-sm outline-none"
                >
                  <option value="todo">To Do</option>
                  <option value="in_progress">In Progress</option>
                  <option value="done">Done</option>
                </select>
              </div>
            </form>
          </Modal>

          <Modal
            isOpen={msModalOpen}
            onClose={() => setMsModalOpen(false)}
            title="Add Project Milestone"
            footer={
              <button
                onClick={(e) => void createMilestone(e)}
                className="px-4 py-2 bg-cv-btn-primary hover:bg-cv-btn-primary-hover text-white rounded-xl text-xs font-semibold shadow-xs cursor-pointer"
              >
                Add Milestone
              </button>
            }
          >
            <form onSubmit={(e) => void createMilestone(e)} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-cv-text-secondary uppercase tracking-wider mb-1.5">
                  Milestone Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Phase 1 - Architecture & Design Approval"
                  value={msName}
                  onChange={(e) => setMsName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-cv-surface-subtle border border-cv-border rounded-xl text-sm outline-none focus:ring-2 focus:ring-cv-primary/20 focus:border-cv-primary"
                />
              </div>
            </form>
          </Modal>

          <Modal
            isOpen={delivModalOpen}
            onClose={() => setDelivModalOpen(false)}
            title="Submit Deliverable"
            footer={
              <button
                onClick={(e) => void createDeliverable(e)}
                className="px-4 py-2 bg-cv-btn-primary hover:bg-cv-btn-primary-hover text-white rounded-xl text-xs font-semibold shadow-xs cursor-pointer"
              >
                Submit Deliverable
              </button>
            }
          >
            <form onSubmit={(e) => void createDeliverable(e)} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-cv-text-secondary uppercase tracking-wider mb-1.5">
                  Deliverable Title / Summary
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Design Tokens & Figma High-Fidelity Specs v1.0"
                  value={delivTitle}
                  onChange={(e) => setDelivTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-cv-surface-subtle border border-cv-border rounded-xl text-sm outline-none focus:ring-2 focus:ring-cv-primary/20 focus:border-cv-primary"
                />
              </div>
            </form>
          </Modal>
        </>
      )}
    </div>
  );
}
