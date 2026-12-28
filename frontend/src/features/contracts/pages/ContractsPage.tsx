import { useEffect, useState, useCallback } from 'react';
import { Plus, CheckCircle2 } from 'lucide-react';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/formatters';
import type { Company } from '@/types/crm';
import { PageHeader } from '@/components/layout';
import { DataTable, type DataTableColumn } from '@/components/data';
import { Button, Input, Select, Textarea, Modal, StatusBadge, useToastStore } from '@/components/ui';
import { ErrorState } from '@/components/feedback';

interface ContractRow {
  id: number;
  title: string;
  content?: string;
  status: string;
  version?: number;
  renewal_date?: string;
  signed_by?: string;
  company_id: number;
}

export function ContractsPage() {
  const pushToast = useToastStore((s) => s.push);
  const [contracts, setContracts] = useState<ContractRow[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const [form, setForm] = useState({ company_id: '', title: '', content: 'Master Services Agreement & IP Assignment.' });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [cRes, compRes] = await Promise.all([
        api.get<ContractRow[]>('/contracts'),
        api.get<Company[]>('/crm/companies'),
      ]);
      setContracts(cRes);
      setCompanies(compRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load contracts');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const columns: DataTableColumn<ContractRow>[] = [
    {
      key: 'title',
      header: 'Contract',
      render: (c) => (
        <div>
          <p className="font-semibold">{c.title}</p>
          <p className="text-xs text-cv-text-muted">Version v{c.version || 1}</p>
        </div>
      ),
    },
    { key: 'renewal', header: 'Renewal Date', render: (c) => <span className="font-mono text-xs">{formatDate(c.renewal_date)}</span> },
    { key: 'status', header: 'Status', render: (c) => <StatusBadge status={c.status} /> },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (c) =>
        c.status !== 'signed' ? (
          <Button
            size="sm"
            icon={<CheckCircle2 size={13} />}
            onClick={async () => {
              await api.patch(`/contracts/${c.id}`, { status: 'signed' });
              pushToast({ title: 'Contract marked signed', variant: 'success' });
              void loadData();
            }}
          >
            Mark Signed
          </Button>
        ) : (
          <span className="text-xs text-cv-success font-medium">Executed</span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Contracts"
        subtitle="Master service agreements, versions, e-sign status, and renewal tracking."
        actions={<Button size="sm" icon={<Plus size={14} />} onClick={() => setCreateOpen(true)}>New Contract</Button>}
      />

      {error ? (
        <ErrorState description={error} onRetry={() => void loadData()} />
      ) : (
        <DataTable data={contracts} columns={columns} keyField={(c) => c.id} loading={loading} />
      )}

      <Modal isOpen={createOpen} onClose={() => setCreateOpen(false)} title="Create Contract">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await api.post('/contracts', {
              company_id: Number(form.company_id) || companies[0]?.id || 1,
              title: form.title,
              content: form.content,
            });
            setCreateOpen(false);
            pushToast({ title: 'Contract created', variant: 'success' });
            void loadData();
          }}
          className="space-y-4"
        >
          <Select
            label="Client Company"
            value={form.company_id}
            onChange={(e) => setForm({ ...form, company_id: e.target.value })}
            options={[{ label: 'Select client...', value: '' }, ...companies.map((c) => ({ label: c.name, value: c.id }))]}
          />
          <Input label="Contract Title" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <Textarea label="Terms" value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit">Create</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
