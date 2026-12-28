import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/auth';
import { 
  ArrowLeft, 
  CheckCircle2, 
  Clock, 
  Calendar, 
  Plus, 
  FileCheck, 
  ListTodo
} from 'lucide-react';
import { StatusBadge, Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';
import { API_BASE_URL } from '../lib/api';

export function ProjectDetails() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { token, user } = useAuthStore();
  const [project, setProject] = useState<any>(null);
  const [tasks, setTasks] = useState<any[]>([]);
  const [milestones, setMilestones] = useState<any[]>([]);
  const [deliverables, setDeliverables] = useState<any[]>([]);
  
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'tasks' | 'milestones' | 'deliverables'>('tasks');

  // Modal states
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskStatus, setTaskStatus] = useState('todo');

  const [msModalOpen, setMsModalOpen] = useState(false);
  const [msName, setMsName] = useState('');

  const [delivModalOpen, setDelivModalOpen] = useState(false);
  const [delivTitle, setDelivTitle] = useState('');

  useEffect(() => {
    fetchData();
  }, [id]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const headers = { Authorization: `Bearer ${token}` };
      const [projRes, tasksRes, msRes, delivRes] = await Promise.all([
        fetch(`${API_BASE_URL}/projects/${id}`, { headers }),
        fetch(`${API_BASE_URL}/tasks?project_id=${id}`, { headers }),
        fetch(`${API_BASE_URL}/milestones?project_id=${id}`, { headers }),
        fetch(`${API_BASE_URL}/deliverables?project_id=${id}`, { headers })
      ]);
      
      if (projRes.ok) setProject(await projRes.json());
      if (tasksRes.ok) setTasks(await tasksRes.json());
      if (msRes.ok) setMilestones(await msRes.json());
      if (delivRes.ok) setDeliverables(await delivRes.json());
    } finally {
      setLoading(false);
    }
  };

  const createTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    await fetch(`${API_BASE_URL}/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ title: taskTitle, status: taskStatus, project_id: Number(id) })
    });
    setTaskTitle('');
    setTaskModalOpen(false);
    fetchData();
  };

  const updateTaskStatus = async (taskId: number, newStatus: string) => {
    await fetch(`${API_BASE_URL}/tasks/${taskId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ status: newStatus })
    });
    fetchData();
  };

  const createMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!msName.trim()) return;
    await fetch(`${API_BASE_URL}/milestones`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ name: msName, project_id: Number(id) })
    });
    setMsName('');
    setMsModalOpen(false);
    fetchData();
  };

  const createDeliverable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!delivTitle.trim()) return;
    await fetch(`${API_BASE_URL}/deliverables`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ title: delivTitle, project_id: Number(id) })
    });
    setDelivTitle('');
    setDelivModalOpen(false);
    fetchData();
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
        className="inline-flex items-center gap-2 text-xs font-semibold text-cv-text-muted hover:text-cv-text-primary transition-colors"
      >
        <ArrowLeft size={14} />
        <span>Back to Projects</span>
      </button>

      {/* Project Overview Card */}
      <div className="bg-cv-surface-solid border border-cv-border/90 rounded-2xl p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-1">
              <h1 className="text-2xl font-bold text-cv-text-primary tracking-tight">
                {project.name}
              </h1>
              <StatusBadge status={project.status} />
              <Badge variant="warning">{project.priority?.toUpperCase() || 'MEDIUM'}</Badge>
            </div>
            {project.description && (
              <p className="text-sm text-cv-text-secondary mt-2 max-w-3xl leading-relaxed">
                {project.description}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 text-xs text-cv-text-muted shrink-0">
            <Calendar size={14} />
            <span>Created {new Date(project.created_at).toLocaleDateString()}</span>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-2 mt-6 pt-4 border-t border-cv-border-subtle overflow-x-auto">
          <button
            onClick={() => setActiveTab('tasks')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
              activeTab === 'tasks' 
                ? 'bg-blue-600 text-white shadow-2xs' 
                : 'text-cv-text-secondary hover:bg-cv-surface-subtle hover:text-cv-text-primary'
            }`}
          >
            <ListTodo size={14} />
            <span>Tasks ({tasks.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('milestones')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
              activeTab === 'milestones' 
                ? 'bg-blue-600 text-white shadow-2xs' 
                : 'text-cv-text-secondary hover:bg-cv-surface-subtle hover:text-cv-text-primary'
            }`}
          >
            <Clock size={14} />
            <span>Milestones ({milestones.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('deliverables')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
              activeTab === 'deliverables' 
                ? 'bg-blue-600 text-white shadow-2xs' 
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
            {user?.is_admin && (
              <button
                onClick={() => setTaskModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-xs transition-colors"
              >
                <Plus size={14} />
                <span>New Task</span>
              </button>
            )}
          </div>

          <div className="bg-cv-surface-solid border border-cv-border/90 rounded-2xl overflow-hidden shadow-xs">
            {tasks.length === 0 ? (
              <EmptyState
                title="No tasks assigned"
                description="No tasks have been created for this project yet."
                actionText={user?.is_admin ? "Create First Task" : undefined}
                onAction={() => setTaskModalOpen(true)}
              />
            ) : (
              <div className="divide-y divide-cv-border-subtle">
                {tasks.map((task) => (
                  <div key={task.id} className="p-4 flex items-center justify-between hover:bg-cv-surface-subtle transition-colors">
                    <div className="flex items-center gap-3">
                      <div className={`w-5 h-5 rounded-full flex items-center justify-center border ${
                        task.status === 'done' 
                          ? 'bg-emerald-600 border-emerald-600 text-white' 
                          : 'border-cv-border'
                      }`}>
                        {task.status === 'done' && <CheckCircle2 size={13} />}
                      </div>
                      <span className={`text-sm font-medium ${task.status === 'done' ? 'line-through text-cv-text-muted' : 'text-cv-text-primary'}`}>
                        {task.title}
                      </span>
                    </div>

                    <div className="flex items-center gap-3">
                      <select
                        value={task.status}
                        onChange={(e) => updateTaskStatus(task.id, e.target.value)}
                        className="text-xs bg-cv-surface-subtle border border-cv-border rounded-lg px-2.5 py-1 text-cv-text-secondary font-medium outline-none focus:ring-1 focus:ring-blue-500"
                      >
                        <option value="todo">To Do</option>
                        <option value="in_progress">In Progress</option>
                        <option value="done">Done</option>
                      </select>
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
            {user?.is_admin && (
              <button
                onClick={() => setMsModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-xs transition-colors"
              >
                <Plus size={14} />
                <span>New Milestone</span>
              </button>
            )}
          </div>

          <div className="bg-cv-surface-solid border border-cv-border/90 rounded-2xl overflow-hidden shadow-xs">
            {milestones.length === 0 ? (
              <EmptyState
                title="No milestones set"
                description="Milestones help track phase completion across project timelines."
                actionText={user?.is_admin ? "Add Milestone" : undefined}
                onAction={() => setMsModalOpen(true)}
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
            <button
              onClick={() => setDelivModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-xs transition-colors"
            >
              <Plus size={14} />
              <span>Submit Deliverable</span>
            </button>
          </div>

          <div className="bg-cv-surface-solid border border-cv-border/90 rounded-2xl overflow-hidden shadow-xs">
            {deliverables.length === 0 ? (
              <EmptyState
                title="No deliverables submitted"
                description="Submit design specs, codebase repositories, or assets for client approval."
                actionText="Submit Deliverable"
                onAction={() => setDelivModalOpen(true)}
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

      {/* Task Modal */}
      <Modal
        isOpen={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
        title="Add New Project Task"
        footer={
          <button
            onClick={createTask}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-xs"
          >
            Create Task
          </button>
        }
      >
        <form onSubmit={createTask} className="space-y-4">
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
              className="w-full px-3.5 py-2.5 bg-cv-surface-subtle border border-cv-border rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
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

      {/* Milestone Modal */}
      <Modal
        isOpen={msModalOpen}
        onClose={() => setMsModalOpen(false)}
        title="Add Project Milestone"
        footer={
          <button
            onClick={createMilestone}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-xs"
          >
            Add Milestone
          </button>
        }
      >
        <form onSubmit={createMilestone} className="space-y-4">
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
              className="w-full px-3.5 py-2.5 bg-cv-surface-subtle border border-cv-border rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
          </div>
        </form>
      </Modal>

      {/* Deliverable Modal */}
      <Modal
        isOpen={delivModalOpen}
        onClose={() => setDelivModalOpen(false)}
        title="Submit Deliverable"
        footer={
          <button
            onClick={createDeliverable}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-xs"
          >
            Submit Deliverable
          </button>
        }
      >
        <form onSubmit={createDeliverable} className="space-y-4">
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
              className="w-full px-3.5 py-2.5 bg-cv-surface-subtle border border-cv-border rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
