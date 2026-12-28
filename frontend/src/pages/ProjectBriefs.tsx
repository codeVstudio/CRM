import { useEffect, useState } from 'react';
import { useAuthStore } from '../store/auth';
import { 
  FolderOpen, 
  Plus, 
  Edit3, 
  CheckCircle2, 
  XCircle, 
  FileText
} from 'lucide-react';
import { StatusBadge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';
import { API_BASE_URL } from '../lib/api';

export function ProjectBriefs() {
  const { token, user } = useAuthStore();
  const [briefs, setBriefs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingBrief, setEditingBrief] = useState<any | null>(null);
  const [adminNote, setAdminNote] = useState('');
  
  const [formData, setFormData] = useState({
    title: '', overview: '', service_type: '', industry: '', 
    target_audience: '', features: '', tech_stack: '', 
    budget: '', deadline: '', requirements: ''
  });

  useEffect(() => {
    fetchBriefs();
  }, []);

  const fetchBriefs = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/briefs/`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setBriefs(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const openNewModal = () => {
    setEditingBrief(null);
    setFormData({ title: '', overview: '', service_type: '', industry: '', target_audience: '', features: '', tech_stack: '', budget: '', deadline: '', requirements: '' });
    setIsModalOpen(true);
  };

  const openEditModal = (brief: any) => {
    setEditingBrief(brief);
    setFormData({
      title: brief.title || '', overview: brief.overview || '', service_type: brief.service_type || '', 
      industry: brief.industry || '', target_audience: brief.target_audience || '', 
      features: brief.features || '', tech_stack: brief.tech_stack || '', 
      budget: brief.budget || '', deadline: brief.deadline || '', requirements: brief.requirements || ''
    });
    setAdminNote(brief.admin_note || '');
    setIsModalOpen(true);
  };

  const saveBrief = async (submitForReview = false) => {
    const payload = {
      ...formData,
      status: submitForReview ? 'submitted' : (editingBrief ? editingBrief.status : 'draft'),
      admin_note: user?.is_admin ? adminNote : undefined
    };

    const url = editingBrief ? `${API_BASE_URL}/briefs/${editingBrief.id}` : `${API_BASE_URL}/briefs/`;
    const method = editingBrief ? 'PATCH' : 'POST';

    await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload)
    });

    setIsModalOpen(false);
    fetchBriefs();
  };

  const adminReviewBrief = async (briefId: number, status: 'approved' | 'rejected') => {
    await fetch(`${API_BASE_URL}/briefs/${briefId}/review`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ status, admin_note: adminNote || `Brief ${status}` })
    });
    setIsModalOpen(false);
    fetchBriefs();
  };

  return (
    <div className="space-y-6 pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Project Briefs</h1>
          <p className="text-sm text-slate-500 mt-1">
            Requirement specifications, architecture proposals, and scoping documentation.
          </p>
        </div>

        <button
          onClick={openNewModal}
          className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-xs hover:shadow-sm transition-all"
        >
          <Plus size={15} />
          <span>New Project Brief</span>
        </button>
      </div>

      {/* Briefs Grid */}
      {loading ? (
        <div className="p-12 text-center text-sm text-slate-400">Loading project briefs...</div>
      ) : briefs.length === 0 ? (
        <EmptyState
          title="No project briefs found"
          description="Create your first project brief to begin scoping requirements and deliverables."
          actionText="Create Project Brief"
          onAction={openNewModal}
          icon={<FolderOpen size={24} />}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {briefs.map((brief) => (
            <div
              key={brief.id}
              className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-xs hover:border-slate-300 hover:shadow-sm transition-all flex flex-col justify-between group"
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold text-xs shrink-0 shadow-2xs">
                    <FileText size={17} />
                  </div>
                  <StatusBadge status={brief.status} />
                </div>

                <h3 className="text-base font-bold text-slate-900 group-hover:text-blue-600 transition-colors leading-snug">
                  {brief.title}
                </h3>

                {brief.overview && (
                  <p className="text-xs text-slate-500 mt-1.5 line-clamp-2 leading-relaxed">
                    {brief.overview}
                  </p>
                )}

                <div className="space-y-1.5 mt-4 pt-3 border-t border-slate-100 text-xs text-slate-500">
                  {brief.service_type && (
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Service:</span>
                      <span className="font-medium text-slate-700">{brief.service_type}</span>
                    </div>
                  )}
                  {brief.budget && (
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Budget:</span>
                      <span className="font-semibold text-emerald-700">{brief.budget}</span>
                    </div>
                  )}
                  {brief.deadline && (
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Target Deadline:</span>
                      <span className="font-medium text-slate-700">{brief.deadline}</span>
                    </div>
                  )}
                </div>

                {brief.admin_note && (
                  <div className="mt-3 p-2.5 bg-slate-50 rounded-xl text-xs text-slate-600 border border-slate-200/60">
                    <span className="font-semibold text-slate-700 block mb-0.5">Admin Review:</span>
                    {brief.admin_note}
                  </div>
                )}
              </div>

              <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between">
                <span className="text-[11px] text-slate-400">
                  {new Date(brief.created_at).toLocaleDateString()}
                </span>
                <button
                  onClick={() => openEditModal(brief)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
                >
                  <Edit3 size={13} />
                  <span>{user?.is_admin ? 'Review / Edit' : 'Edit Brief'}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Brief Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingBrief ? `Edit Brief: ${editingBrief.title}` : 'Create New Project Brief'}
        maxWidth="2xl"
        footer={
          <div className="flex items-center justify-between w-full">
            <div>
              {user?.is_admin && editingBrief && editingBrief.status === 'submitted' && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => adminReviewBrief(editingBrief.id, 'approved')}
                    className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5"
                  >
                    <CheckCircle2 size={14} />
                    Approve Brief
                  </button>
                  <button
                    type="button"
                    onClick={() => adminReviewBrief(editingBrief.id, 'rejected')}
                    className="px-3.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5"
                  >
                    <XCircle size={14} />
                    Reject
                  </button>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => saveBrief(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition-colors"
              >
                Save as Draft
              </button>
              <button
                type="button"
                onClick={() => saveBrief(true)}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-xs transition-colors"
              >
                Submit for Review
              </button>
            </div>
          </div>
        }
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Project Title *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Next-Gen Enterprise Logistics Portal"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Project Overview
            </label>
            <textarea
              rows={3}
              placeholder="Describe the high-level objectives and business impact..."
              value={formData.overview}
              onChange={(e) => setFormData({ ...formData, overview: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Service Type
              </label>
              <input
                type="text"
                placeholder="e.g. Full Stack Web & Mobile App"
                value={formData.service_type}
                onChange={(e) => setFormData({ ...formData, service_type: e.target.value })}
                className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Industry
              </label>
              <input
                type="text"
                placeholder="e.g. Fintech, Healthcare, Logistics"
                value={formData.industry}
                onChange={(e) => setFormData({ ...formData, industry: e.target.value })}
                className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Estimated Budget
              </label>
              <input
                type="text"
                placeholder="e.g. $15,000 - $25,000 or ₹12L"
                value={formData.budget}
                onChange={(e) => setFormData({ ...formData, budget: e.target.value })}
                className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Target Deadline
              </label>
              <input
                type="text"
                placeholder="e.g. 6-8 weeks / Q4 2026"
                value={formData.deadline}
                onChange={(e) => setFormData({ ...formData, deadline: e.target.value })}
                className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Key Requirements & Features
            </label>
            <textarea
              rows={2}
              placeholder="List specific milestones, integration points, or technical constraints..."
              value={formData.requirements}
              onChange={(e) => setFormData({ ...formData, requirements: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none"
            />
          </div>

          {user?.is_admin && (
            <div>
              <label className="block text-xs font-semibold text-purple-700 uppercase tracking-wider mb-1.5">
                Internal Administrator Notes
              </label>
              <textarea
                rows={2}
                placeholder="Notes regarding feasibility, team assignment, or proposal review..."
                value={adminNote}
                onChange={(e) => setAdminNote(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-purple-50/50 border border-purple-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-purple-500/20"
              />
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
