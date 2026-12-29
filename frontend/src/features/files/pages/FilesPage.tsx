import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  FileArchive,
  FileCode,
  FileImage,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { api, apiUrl } from '@/lib/api';
import { useAuthStore } from '@/store/auth';
import { isHrOrSuperAdmin } from '@/lib/permissions';
import { cn } from '@/lib/utils';
import { PageHeader } from '@/components/layout';
import {
  Badge,
  Button,
  DataTable,
  Input,
  Modal,
  Select,
  StatCard,
  useToastStore,
  type BadgeVariant,
  type DataTableColumn,
} from '@/components/ui';
import { ConfirmDialog, EmptyState, ErrorState } from '@/components/feedback';

interface WorkspaceFileItem {
  id: number;
  filename: string;
  file_url: string;
  size_bytes: number | null;
  file_size: number | null;
  file_type: string | null;
  mime_type: string | null;
  folder: string | null;
  folder_path: string | null;
  storage_provider: string;
  project_id: number | null;
  project_name: string | null;
  company_id: number | null;
  uploaded_by_id: number;
  uploader_name: string | null;
  uploader_role: string | null;
  created_at: string;
}

interface ProjectOption {
  id: number;
  title: string;
}

const MAX_CLIENT_UPLOAD_BYTES = 100 * 1024 * 1024;

function formatBytes(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined || Number.isNaN(bytes) || bytes < 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function getFileExt(name: string): string {
  const parts = name.split('.');
  return parts.length > 1 ? (parts.pop() || '').toLowerCase() : '';
}

function getFileCategory(name: string, mime: string | null): {
  label: string;
  variant: BadgeVariant;
  icon: React.ReactNode;
} {
  const ext = getFileExt(name);
  const m = (mime || '').toLowerCase();

  if (['zip', 'rar', '7z', 'tar', 'gz', 'tgz'].includes(ext) || m.includes('zip') || m.includes('compressed')) {
    return {
      label: ext ? ext.toUpperCase() : 'ZIP',
      variant: 'warning',
      icon: <FileArchive size={18} className="text-amber-400" />,
    };
  }
  if (['jpg', 'jpeg', 'png', 'svg', 'webp', 'gif', 'bmp'].includes(ext) || m.startsWith('image/')) {
    return {
      label: ext ? ext.toUpperCase() : 'IMG',
      variant: 'success',
      icon: <FileImage size={18} className="text-emerald-400" />,
    };
  }
  if (['ts', 'tsx', 'js', 'jsx', 'py', 'json', 'html', 'css', 'sql', 'md', 'yml', 'yaml'].includes(ext)) {
    return {
      label: ext.toUpperCase(),
      variant: 'primary',
      icon: <FileCode size={18} className="text-violet-400" />,
    };
  }
  if (['csv', 'xls', 'xlsx', 'ods'].includes(ext) || m.includes('spreadsheet')) {
    return {
      label: ext ? ext.toUpperCase() : 'SHEET',
      variant: 'success',
      icon: <FileSpreadsheet size={18} className="text-teal-400" />,
    };
  }
  if (ext === 'pdf' || m === 'application/pdf') {
    return {
      label: 'PDF',
      variant: 'danger',
      icon: <FileText size={18} className="text-rose-400" />,
    };
  }
  return {
    label: ext ? ext.toUpperCase().slice(0, 6) : 'FILE',
    variant: 'neutral',
    icon: <FileText size={18} className="text-sky-400" />,
  };
}

function roleBadgeVariant(role: string | null): BadgeVariant {
  const r = (role || '').toLowerCase();
  if (r.includes('co-founder') || r.includes('admin')) return 'primary';
  if (r === 'hr') return 'success';
  return 'warning';
}

export function FilesPage() {
  const user = useAuthStore((s) => s.user);
  const token = useAuthStore((s) => s.token);
  const pushToast = useToastStore((s) => s.push);
  const canManageAll = isHrOrSuperAdmin(user);

  const [files, setFiles] = useState<WorkspaceFileItem[]>([]);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [projectFilter, setProjectFilter] = useState('');
  const [folderFilter, setFolderFilter] = useState('');

  const [uploadOpen, setUploadOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadProjectId, setUploadProjectId] = useState('');
  const [uploadFolder, setUploadFolder] = useState('General');
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);
  const [deletingFile, setDeletingFile] = useState<WorkspaceFileItem | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [fileRes, projRes] = await Promise.all([
        api.get<WorkspaceFileItem[]>('/files'),
        api.get<ProjectOption[]>('/projects-v2').catch(() => [] as ProjectOption[]),
      ]);
      setFiles(Array.isArray(fileRes) ? fileRes : []);
      setProjects(Array.isArray(projRes) ? projRes : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load workspace files');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const folderOptions = useMemo(() => {
    const set = new Set<string>();
    for (const f of files) {
      if (f.folder) set.add(f.folder);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [files]);

  const filteredFiles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return files.filter((f) => {
      if (projectFilter === 'shared' && f.project_id !== null) return false;
      if (projectFilter && projectFilter !== 'shared' && String(f.project_id) !== projectFilter) {
        return false;
      }
      if (folderFilter && (f.folder || 'General').toLowerCase() !== folderFilter.toLowerCase()) {
        return false;
      }
      if (!q) return true;
      return (
        f.filename.toLowerCase().includes(q) ||
        (f.uploader_name || '').toLowerCase().includes(q) ||
        (f.project_name || '').toLowerCase().includes(q) ||
        (f.folder || '').toLowerCase().includes(q)
      );
    });
  }, [files, search, projectFilter, folderFilter]);

  const stats = useMemo(() => {
    const totalBytes = files.reduce((acc, f) => acc + (f.file_size ?? f.size_bytes ?? 0), 0);
    const projectIds = new Set(files.map((f) => f.project_id).filter((id): id is number => id !== null));
    return {
      count: files.length,
      totalBytes,
      folders: folderOptions.length,
      projectsCount: projectIds.size,
    };
  }, [files, folderOptions.length]);

  const handlePickFile = (file: File | null) => {
    if (!file) return;
    if (file.size === 0) {
      pushToast({ title: 'Cannot upload an empty file', variant: 'error' });
      return;
    }
    if (file.size > MAX_CLIENT_UPLOAD_BYTES) {
      pushToast({ title: 'File exceeds the 100 MB limit', variant: 'error' });
      return;
    }
    setSelectedFile(file);
  };

  const resetUploadModal = () => {
    setSelectedFile(null);
    setUploadProjectId('');
    setUploadFolder('General');
    setDragging(false);
    setUploadOpen(false);
    if (inputRef.current) inputRef.current.value = '';
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile || uploading) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      if (uploadProjectId) formData.append('project_id', uploadProjectId);
      if (uploadFolder.trim()) formData.append('folder', uploadFolder.trim());
      await api.post<WorkspaceFileItem>('/files/upload', formData);
      pushToast({ title: `Uploaded "${selectedFile.name}"`, variant: 'success' });
      resetUploadModal();
      await loadData();
    } catch (err) {
      pushToast({
        title: err instanceof Error ? err.message : 'Failed to upload file',
        variant: 'error',
      });
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = async (f: WorkspaceFileItem) => {
    if (f.storage_provider !== 'nextcloud' && f.file_url?.startsWith('http')) {
      window.open(f.file_url, '_blank', 'noopener,noreferrer');
      return;
    }
    setDownloadingId(f.id);
    try {
      const authToken = token || localStorage.getItem('token');
      const res = await fetch(apiUrl(`/files/${f.id}/download`), {
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : undefined,
      });
      if (!res.ok) {
        let detail = `Download failed (${res.status})`;
        try {
          const data = (await res.json()) as { detail?: string };
          if (data.detail) detail = data.detail;
        } catch {
          // ignore non-json body
        }
        throw new Error(detail);
      }
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = objUrl;
      anchor.download = f.filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objUrl);
    } catch (err) {
      pushToast({
        title: err instanceof Error ? err.message : 'Failed to download file',
        variant: 'error',
      });
    } finally {
      setDownloadingId(null);
    }
  };

  const columns: DataTableColumn<WorkspaceFileItem>[] = [
    {
      key: 'filename',
      header: 'File',
      render: (f) => {
        const cat = getFileCategory(f.filename, f.mime_type || f.file_type);
        return (
          <div className="flex items-center gap-3 min-w-[200px]">
            <div className="w-9 h-9 rounded-xl bg-cv-surface-subtle border border-cv-border flex items-center justify-center shrink-0">
              {cat.icon}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-cv-text-primary truncate max-w-[280px]" title={f.filename}>
                {f.filename}
              </p>
              <p className="text-[11px] text-cv-text-muted truncate">
                {f.folder || 'General'}
              </p>
            </div>
          </div>
        );
      },
    },
    {
      key: 'type',
      header: 'Type',
      render: (f) => {
        const cat = getFileCategory(f.filename, f.mime_type || f.file_type);
        return <Badge variant={cat.variant}>{cat.label}</Badge>;
      },
    },
    {
      key: 'size',
      header: 'Size',
      render: (f) => (
        <span className="text-xs font-mono text-cv-text-secondary whitespace-nowrap">
          {formatBytes(f.file_size ?? f.size_bytes)}
        </span>
      ),
    },
    {
      key: 'uploader',
      header: 'Uploader',
      render: (f) => (
        <div className="flex items-center gap-2 whitespace-nowrap">
          <span className="text-xs text-cv-text-primary font-medium">
            {f.uploader_name || 'Team Member'}
          </span>
          {f.uploader_role && (
            <Badge variant={roleBadgeVariant(f.uploader_role)}>{f.uploader_role}</Badge>
          )}
        </div>
      ),
    },
    {
      key: 'project',
      header: 'Project',
      render: (f) =>
        f.project_name ? (
          <Badge variant="primary">{f.project_name}</Badge>
        ) : (
          <span className="text-[11px] text-cv-text-muted">Shared Workspace</span>
        ),
    },
    {
      key: 'created_at',
      header: 'Uploaded',
      render: (f) => (
        <span className="text-xs font-mono text-cv-text-muted whitespace-nowrap">
          {f.created_at
            ? new Date(f.created_at).toLocaleDateString('en-IN', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              })
            : '—'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (f) => {
        const canDelete = canManageAll || f.uploaded_by_id === user?.id;
        return (
          <div className="inline-flex items-center justify-end gap-1.5">
            <Button
              size="sm"
              variant="outline"
              loading={downloadingId === f.id}
              icon={<Download size={13} />}
              onClick={() => void handleDownload(f)}
            >
              Download
            </Button>
            {canDelete && (
              <Button
                size="sm"
                variant="ghost"
                aria-label={`Delete ${f.filename}`}
                icon={<Trash2 size={14} />}
                className="text-cv-danger hover:bg-cv-danger-light"
                onClick={() => setDeletingFile(f)}
              />
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Files & Deliverables"
        subtitle="Upload, browse, and download project assets and team deliverables stored securely on Nextcloud."
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              icon={<RefreshCw size={14} />}
              onClick={() => void loadData()}
            >
              Refresh
            </Button>
            <Button size="sm" icon={<Upload size={14} />} onClick={() => setUploadOpen(true)}>
              Upload File
            </Button>
          </div>
        }
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Files" value={stats.count} loading={loading} />
        <StatCard label="Storage Used" value={formatBytes(stats.totalBytes)} loading={loading} />
        <StatCard label="Folders" value={stats.folders} loading={loading} />
        <StatCard label="Projects Covered" value={stats.projectsCount} loading={loading} />
      </div>

      {/* Filters */}
      <div className="cv-card p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
        <div className="relative">
          <Search
            size={14}
            className="pointer-events-none absolute left-3 bottom-[11px] text-cv-text-muted z-10"
          />
          <Input
            label="Search"
            placeholder="Search filename, uploader, project..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select
          label="Project"
          value={projectFilter}
          onChange={(e) => setProjectFilter(e.target.value)}
          options={[
            { label: 'All Files', value: '' },
            { label: 'Shared Workspace', value: 'shared' },
            ...projects.map((p) => ({ label: p.title, value: String(p.id) })),
          ]}
        />
        <Select
          label="Folder"
          value={folderFilter}
          onChange={(e) => setFolderFilter(e.target.value)}
          options={[
            { label: 'All Folders', value: '' },
            ...folderOptions.map((folder) => ({ label: folder, value: folder })),
          ]}
        />
      </div>

      {/* File Browser */}
      {error ? (
        <ErrorState description={error} onRetry={() => void loadData()} />
      ) : !loading && filteredFiles.length === 0 ? (
        <div className="cv-card p-10">
          <EmptyState
            icon={<FolderOpen size={26} />}
            title={files.length === 0 ? 'No files uploaded yet' : 'No matching files'}
            description={
              files.length === 0
                ? 'Upload source code archives (.zip), PDFs, design assets, or project deliverables to Nextcloud.'
                : 'Try clearing your search or project filters.'
            }
            actionText={files.length === 0 ? 'Upload First File' : undefined}
            onAction={files.length === 0 ? () => setUploadOpen(true) : undefined}
          />
        </div>
      ) : (
        <DataTable
          data={filteredFiles}
          columns={columns}
          keyField={(f) => String(f.id)}
          loading={loading}
        />
      )}

      {/* Upload File Modal */}
      <Modal
        isOpen={uploadOpen}
        onClose={() => {
          if (!uploading) resetUploadModal();
        }}
        title="Upload File to Nextcloud"
        description="Files are stored securely inside the CRM_Files directory on Nextcloud."
      >
        <form onSubmit={handleUploadSubmit} className="space-y-4">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              const dropped = e.dataTransfer.files?.[0] || null;
              handlePickFile(dropped);
            }}
            onClick={() => inputRef.current?.click()}
            className={cn(
              'flex flex-col items-center justify-center gap-2 p-7 rounded-2xl border-2 border-dashed transition-colors cursor-pointer text-center',
              dragging
                ? 'border-cv-primary bg-cv-primary-light/40'
                : 'border-cv-border bg-cv-surface-subtle hover:border-cv-primary/70'
            )}
          >
            <input
              ref={inputRef}
              type="file"
              className="hidden"
              onChange={(e) => handlePickFile(e.target.files?.[0] || null)}
            />
            {selectedFile ? (
              <div className="flex items-center gap-3 w-full max-w-sm bg-cv-surface border border-cv-border rounded-xl px-3.5 py-2.5">
                <div className="shrink-0">
                  {getFileCategory(selectedFile.name, selectedFile.type).icon}
                </div>
                <div className="min-w-0 flex-1 text-left">
                  <p className="text-xs font-semibold text-cv-text-primary truncate">
                    {selectedFile.name}
                  </p>
                  <p className="text-[11px] font-mono text-cv-text-muted">
                    {formatBytes(selectedFile.size)}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Remove selected file"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedFile(null);
                    if (inputRef.current) inputRef.current.value = '';
                  }}
                  className="p-1 rounded-lg text-cv-text-muted hover:text-cv-danger hover:bg-cv-danger-light transition-colors cursor-pointer"
                >
                  <X size={14} />
                </button>
              </div>
            ) : (
              <>
                <div className="w-11 h-11 rounded-2xl bg-cv-primary-light text-cv-primary flex items-center justify-center">
                  <Upload size={20} />
                </div>
                <p className="text-sm font-medium text-cv-text-primary">
                  Drag & drop a file here, or click to browse
                </p>
                <p className="text-xs text-cv-text-muted">
                  Supports .zip, .pdf, images, documents, spreadsheets & code (max 100 MB)
                </p>
              </>
            )}
          </div>

          <Select
            label="Project (optional)"
            value={uploadProjectId}
            onChange={(e) => setUploadProjectId(e.target.value)}
            options={[
              { label: 'Shared Workspace (no project)', value: '' },
              ...projects.map((p) => ({ label: p.title, value: String(p.id) })),
            ]}
          />

          <Input
            label="Folder (optional)"
            placeholder="General, Deliverables, Source Code..."
            value={uploadFolder}
            onChange={(e) => setUploadFolder(e.target.value)}
          />

          <div className="flex justify-end gap-2 pt-2 border-t border-cv-border">
            <Button
              type="button"
              variant="ghost"
              disabled={uploading}
              onClick={resetUploadModal}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={!selectedFile} loading={uploading} icon={<Upload size={14} />}>
              Upload to Nextcloud
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deletingFile)}
        title="Delete file?"
        description={
          deletingFile
            ? `This will permanently delete "${deletingFile.filename}" from Nextcloud storage and the CRM.`
            : ''
        }
        confirmText="Delete"
        danger
        onClose={() => setDeletingFile(null)}
        onConfirm={async () => {
          if (!deletingFile) return;
          try {
            await api.delete(`/files/${deletingFile.id}`);
            pushToast({ title: `Deleted "${deletingFile.filename}"`, variant: 'info' });
            setDeletingFile(null);
            await loadData();
          } catch (err) {
            pushToast({
              title: err instanceof Error ? err.message : 'Failed to delete file',
              variant: 'error',
            });
          }
        }}
      />
    </div>
  );
}
