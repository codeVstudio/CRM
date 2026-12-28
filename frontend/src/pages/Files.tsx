import { useEffect, useState } from 'react';
import { useAuthStore } from '../store/auth';
import { CompanySelector } from '../components/ui/CompanySelector';
import { 
  FolderOpen, 
  Upload, 
  FileText, 
  FileImage, 
  FileCode, 
  Download, 
  Trash2, 
  Calendar
} from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';
import { API_BASE_URL } from '../lib/api';

export function Files() {
  const { token, user } = useAuthStore();
  const [files, setFiles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [fileUrl, setFileUrl] = useState('');
  const [filename, setFilename] = useState('');
  const [selectedCompanyId, setSelectedCompanyId] = useState<number | undefined>(user?.company_id);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);

  const activeCompanyId = user?.is_admin ? selectedCompanyId : user?.company_id;

  useEffect(() => {
    if (activeCompanyId) fetchFiles();
    else {
      setFiles([]);
      setLoading(false);
    }
  }, [activeCompanyId]);

  const fetchFiles = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/files?company_id=${activeCompanyId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setFiles(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const uploadFile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!filename.trim() || !fileUrl.trim() || !activeCompanyId) return;
    
    await fetch(`${API_BASE_URL}/files`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ filename, file_url: fileUrl, company_id: activeCompanyId })
    });
    setFilename('');
    setFileUrl('');
    setUploadModalOpen(false);
    fetchFiles();
  };

  const deleteFile = async (id: number) => {
    if (!confirm('Are you sure you want to delete this file asset?')) return;
    await fetch(`${API_BASE_URL}/files/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` }
    });
    fetchFiles();
  };

  const getFileIcon = (name: string) => {
    const ext = name.split('.').pop()?.toLowerCase();
    if (['jpg', 'jpeg', 'png', 'svg', 'webp', 'gif'].includes(ext || '')) {
      return <FileImage className="text-emerald-500" size={20} />;
    } else if (['ts', 'js', 'py', 'json', 'html', 'css'].includes(ext || '')) {
      return <FileCode className="text-purple-500" size={20} />;
    }
    return <FileText className="text-blue-500" size={20} />;
  };

  return (
    <div className="space-y-6 pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-cv-text-primary tracking-tight">Files & Deliverables</h1>
          <p className="text-sm text-cv-text-muted mt-1">
            Store, manage, and share contracts, design mockups, and deployment artifacts.
          </p>
        </div>

        {activeCompanyId && (
          <button
            onClick={() => setUploadModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-xs hover:shadow-sm transition-all"
          >
            <Upload size={14} />
            <span>Upload Asset</span>
          </button>
        )}
      </div>

      <CompanySelector selectedId={selectedCompanyId} onSelect={setSelectedCompanyId} />

      {!activeCompanyId && user?.is_admin ? (
        <EmptyState
          title="Select a client company"
          description="Select a workspace above to browse or manage their project documents."
          icon={<FolderOpen size={24} />}
        />
      ) : (
        <div className="cv-glass-strong border border-cv-border rounded-2xl overflow-hidden shadow-xs">
          {loading ? (
            <div className="p-12 text-center text-sm text-cv-text-muted">Loading files...</div>
          ) : files.length === 0 ? (
            <EmptyState
              title="No files uploaded"
              description="Upload project requirements, contracts, or media files to this workspace."
              actionText="Upload First File"
              onAction={() => setUploadModalOpen(true)}
              icon={<FolderOpen size={24} />}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-cv-border text-cv-text-muted font-semibold tracking-wider uppercase text-[10px] bg-cv-surface/60">
                    <th className="py-3 px-5">FILE NAME</th>
                    <th className="py-3 px-4">DATE UPLOADED</th>
                    <th className="py-3 px-5 text-right">ACTIONS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cv-border-subtle text-cv-text-secondary">
                  {files.map((f) => (
                    <tr key={f.id} className="hover:bg-cv-surface-hover transition-colors group">
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-cv-surface border border-cv-border flex items-center justify-center shrink-0">
                            {getFileIcon(f.filename)}
                          </div>
                          <span className="font-semibold text-cv-text-primary group-hover:text-cv-primary transition-colors">
                            {f.filename}
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-cv-text-muted">
                        <div className="flex items-center gap-1.5">
                          <Calendar size={13} className="text-cv-text-muted" />
                          <span>{new Date(f.created_at).toLocaleDateString()}</span>
                        </div>
                      </td>

                      <td className="py-3.5 px-5 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <a
                            href={f.file_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-3 py-1.5 bg-cv-surface hover:bg-cv-surface-hover border border-cv-border text-cv-text-primary rounded-lg text-xs font-semibold transition-colors"
                          >
                            <Download size={13} />
                            <span>Download</span>
                          </a>
                          <button
                            onClick={() => deleteFile(f.id)}
                            className="p-1.5 text-cv-text-muted hover:text-cv-danger hover:bg-cv-danger-light rounded-lg transition-colors"
                            title="Delete file"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Upload Modal */}
      <Modal
        isOpen={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
        title="Upload Project File Asset"
        footer={
          <button
            onClick={uploadFile}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-xs"
          >
            Upload File
          </button>
        }
      >
        <form onSubmit={uploadFile} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-cv-text-secondary uppercase tracking-wider mb-1.5">
              File Name
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Architecture-Proposal-v2.pdf"
              value={filename}
              onChange={(e) => setFilename(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-cv-surface border border-cv-border rounded-xl text-sm text-cv-text-primary placeholder:text-cv-text-muted outline-none focus:ring-2 focus:ring-cv-primary/20 focus:border-cv-primary"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-cv-text-secondary uppercase tracking-wider mb-1.5">
              File URL / Storage Link
            </label>
            <input
              type="url"
              required
              placeholder="https://storage.codevstudio.com/assets/..."
              value={fileUrl}
              onChange={(e) => setFileUrl(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-cv-surface border border-cv-border rounded-xl text-sm text-cv-text-primary placeholder:text-cv-text-muted outline-none focus:ring-2 focus:ring-cv-primary/20 focus:border-cv-primary"
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
