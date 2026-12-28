import { useEffect, useState, useCallback } from 'react';
import { Plus, Copy, ExternalLink } from 'lucide-react';
import { api } from '@/lib/api';
import type { Company } from '@/types/crm';
import { PageHeader } from '@/components/layout';
import { DataTable, type DataTableColumn } from '@/components/data';
import { Button, Input, Select, Textarea, Modal, StatusBadge, useToastStore } from '@/components/ui';
import { ErrorState } from '@/components/feedback';

interface BriefRow {
  id: number;
  title: string;
  goals?: string;
  overview?: string;
  tech_stack?: string;
  budget?: string;
  deadline?: string;
  status: string;
  share_token?: string;
}

export function BriefsPage() {
  const pushToast = useToastStore((s) => s.push);
  const [briefs, setBriefs] = useState<BriefRow[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const [form, setForm] = useState({
    company_id: '',
    title: '',
    goals: '',
    scope: '',
    tech_stack: 'React, TypeScript, FastAPI, PostgreSQL',
    budget: '₹5,00,000',
    deadline: '8 weeks',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [bRes, cRes] = await Promise.all([
        api.get<BriefRow[]>('/briefs-v2'),
        api.get<Company[]>('/crm/companies'),
      ]);
      setBriefs(bRes);
      setCompanies(cRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load briefs');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const columns: DataTableColumn<BriefRow>[] = [
    {
      key: 'title',
      header: 'Brief',
      sortable: true,
      sortValue: (b) => b.title,
      render: (b) => (
        <div>
          <p className="font-semibold text-cv-text-primary">{b.title}</p>
          <p className="text-xs text-cv-text-muted truncate max-w-md">{b.tech_stack || b.goals || '—'}</p>
        </div>
      ),
    },
    {
      key: 'budget',
      header: 'Budget / Deadline',
      render: (b) => (
        <div className="text-xs font-mono">
          <p>{b.budget || '—'}</p>
          <p className="text-cv-text-muted">{b.deadline || '—'}</p>
        </div>
      ),
    },
    { key: 'status', header: 'Status', render: (b) => <StatusBadge status={b.status} /> },
    {
      key: 'share',
      header: 'Client Intake Link',
      align: 'right',
      render: (b) =>
        b.share_token ? (
          <div className="inline-flex items-center gap-1">
            <Button
              size="sm"
              variant="ghost"
              icon={<Copy size={13} />}
              onClick={() => {
                void navigator.clipboard.writeText(`${window.location.origin}/public/brief/${b.share_token}`);
                pushToast({ title: 'Shareable intake link copied', variant: 'success' });
              }}
            >
              Copy Link
            </Button>
            <Button
              size="sm"
              variant="ghost"
              icon={<ExternalLink size={13} />}
              onClick={() => window.open(`/public/brief/${b.share_token}`, '_blank')}
            />
          </div>
        ) : (
          '—'
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Project Briefs"
        subtitle="Structured client intake (goals, scope, tech stack, budget, deadline) with shareable public links."
        actions={
          <Button size="sm" icon={<Plus size={14} />} onClick={() => setCreateOpen(true)}>
            New Brief
          </Button>
        }
      />

      {error ? (
        <ErrorState description={error} onRetry={() => void loadData()} />
      ) : (
        <DataTable data={briefs} columns={columns} keyField={(b) => b.id} loading={loading} />
      )}

      <Modal isOpen={createOpen} onClose={() => setCreateOpen(false)} title="Create Project Brief">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await api.post('/briefs-v2', {
              ...form,
              company_id: form.company_id ? Number(form.company_id) : undefined,
            });
            setCreateOpen(false);
            pushToast({ title: 'Project brief created with share link', variant: 'success' });
            void loadData();
          }}
          className="space-y-4"
        >
          <Select
            label="Client Company"
            value={form.company_id}
            onChange={(e) => setForm({ ...form, company_id: e.target.value })}
            options={[
              { label: 'Select client...', value: '' },
              ...companies.map((c) => ({ label: c.name, value: c.id })),
            ]}
          />
          <Input label="Brief Title" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <Textarea label="Goals" value={form.goals} onChange={(e) => setForm({ ...form, goals: e.target.value })} />
          <Textarea label="Scope" value={form.scope} onChange={(e) => setForm({ ...form, scope: e.target.value })} />
          <Input label="Tech Stack" value={form.tech_stack} onChange={(e) => setForm({ ...form, tech_stack: e.target.value })} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input label="Budget (INR)" value={form.budget} onChange={(e) => setForm({ ...form, budget: e.target.value })} />
            <Input type="date" label="Target Deadline" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit">Create Brief</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
