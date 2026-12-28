import { useEffect, useState, useCallback } from 'react';
import { Plus } from 'lucide-react';
import { api } from '@/lib/api';
import { formatCurrency, formatDate } from '@/lib/formatters';
import type { Company } from '@/types/crm';
import { PageHeader } from '@/components/layout';
import { DataTable, type DataTableColumn } from '@/components/data';
import { Button, Input, Select, Modal, StatCard, StatusBadge, Badge, useToastStore } from '@/components/ui';
import { ErrorState } from '@/components/feedback';

interface RetentionRow {
  id: number;
  company_id: number;
  company_name: string;
  kind: string;
  title: string;
  renewal_date?: string;
  arr_value: number;
  nps_score?: number;
  feedback?: string;
  status: string;
}

export function RetentionPage() {
  const pushToast = useToastStore((s) => s.push);
  const [records, setRecords] = useState<RetentionRow[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const [form, setForm] = useState({
    company_id: '',
    kind: 'renewal',
    title: '',
    arr_value: '600000',
    nps_score: '9',
    feedback: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [rRes, cRes] = await Promise.all([
        api.get<RetentionRow[]>('/retention'),
        api.get<Company[]>('/crm/companies'),
      ]);
      setRecords(rRes);
      setCompanies(cRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load retention');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const totalArr = records.reduce((s, r) => s + (r.arr_value || 0), 0);
  const npsList = records.filter((r) => typeof r.nps_score === 'number').map((r) => r.nps_score as number);
  const avgNps = npsList.length ? (npsList.reduce((a, b) => a + b, 0) / npsList.length).toFixed(1) : '—';

  const columns: DataTableColumn<RetentionRow>[] = [
    {
      key: 'title',
      header: 'Account / Contract',
      render: (r) => (
        <div>
          <p className="font-semibold">{r.title}</p>
          <p className="text-xs text-cv-text-muted">{r.company_name}</p>
        </div>
      ),
    },
    { key: 'kind', header: 'Type', render: (r) => <Badge variant="primary">{r.kind}</Badge> },
    { key: 'arr', header: 'ARR Value', align: 'right', render: (r) => <span className="font-mono">{formatCurrency(r.arr_value, 'INR')}</span> },
    { key: 'nps', header: 'NPS', align: 'center', render: (r) => <span className="font-mono font-semibold">{r.nps_score ?? '—'}</span> },
    { key: 'renewal', header: 'Renewal', render: (r) => <span className="font-mono text-xs">{formatDate(r.renewal_date)}</span> },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Retention & NPS"
        subtitle="Maintenance contracts, renewal reminders, upsell opportunities, and client NPS feedback."
        actions={<Button size="sm" icon={<Plus size={14} />} onClick={() => setCreateOpen(true)}>Add Record</Button>}
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard label="Managed ARR" value={formatCurrency(totalArr, 'INR')} loading={loading} />
        <StatCard label="Average NPS" value={avgNps} loading={loading} />
        <StatCard label="Active Contracts" value={records.length} loading={loading} />
      </div>

      {error ? (
        <ErrorState description={error} onRetry={() => void loadData()} />
      ) : (
        <DataTable data={records} columns={columns} keyField={(r) => r.id} loading={loading} />
      )}

      <Modal isOpen={createOpen} onClose={() => setCreateOpen(false)} title="Add Retention / NPS Record">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await api.post('/retention', {
              company_id: Number(form.company_id) || companies[0]?.id || 1,
              kind: form.kind,
              title: form.title,
              arr_value: Number(form.arr_value) || 0,
              nps_score: form.nps_score ? Number(form.nps_score) : null,
              feedback: form.feedback,
            });
            setCreateOpen(false);
            pushToast({ title: 'Retention record saved', variant: 'success' });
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
          <Select
            label="Kind"
            value={form.kind}
            onChange={(e) => setForm({ ...form, kind: e.target.value })}
            options={[
              { label: 'Renewal', value: 'renewal' },
              { label: 'Maintenance', value: 'maintenance' },
              { label: 'Upsell', value: 'upsell' },
              { label: 'NPS Feedback', value: 'nps' },
            ]}
          />
          <Input label="Title" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <div className="grid grid-cols-2 gap-3">
            <Input label="ARR Value (INR)" type="number" value={form.arr_value} onChange={(e) => setForm({ ...form, arr_value: e.target.value })} />
            <Input label="NPS (0-10)" type="number" min="0" max="10" value={form.nps_score} onChange={(e) => setForm({ ...form, nps_score: e.target.value })} />
          </div>
          <Input label="Client Feedback" value={form.feedback} onChange={(e) => setForm({ ...form, feedback: e.target.value })} />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit">Save</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
