import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Copy, CheckCircle2, GitBranch } from 'lucide-react';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/formatters';
import type { Company, Proposal } from '@/types/crm';
import { PageHeader } from '@/components/layout';
import { DataTable, type DataTableColumn } from '@/components/data';
import { Button, Input, Select, Textarea, Modal, StatusBadge, Badge, useToastStore } from '@/components/ui';
import { ErrorState } from '@/components/feedback';

export function ProposalsPage() {
  const navigate = useNavigate();
  const pushToast = useToastStore((s) => s.push);
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const [form, setForm] = useState({
    company_id: '',
    title: '',
    content: 'Full-stack product engineering & UI/UX design system.',
    itemDesc: 'Product Engineering & Design Sprint',
    itemPrice: '450000',
    m1Title: 'Design System & Prototype',
    m1Amount: '200000',
    m2Title: 'Production Launch',
    m2Amount: '250000',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [pRes, cRes] = await Promise.all([
        api.get<Proposal[]>('/proposals-v2'),
        api.get<Company[]>('/crm/companies'),
      ]);
      setProposals(pRes);
      setCompanies(cRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load proposals');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleAccept = async (prop: Proposal) => {
    const signer = window.prompt('Client E-Signature Full Name:', 'Rohan Kapoor');
    if (!signer) return;
    const res = await api.post<{ project_id: number }>(`/proposals-v2/${prop.id}/accept`, {
      signed_by: signer,
    });
    pushToast({
      title: `Proposal e-signed! Auto-created Project #${res.project_id}`,
      variant: 'success',
    });
    void loadData();
    navigate(`/projects/${res.project_id}`);
  };

  const columns: DataTableColumn<Proposal>[] = [
    {
      key: 'title',
      header: 'Proposal',
      sortable: true,
      sortValue: (p) => p.title,
      render: (p) => (
        <div>
          <p className="font-semibold text-cv-text-primary">{p.title}</p>
          <p className="text-xs text-cv-text-muted">Version v{p.version || 1}</p>
        </div>
      ),
    },
    {
      key: 'total',
      header: 'Total (INR)',
      align: 'right',
      render: (p) => <span className="font-mono font-semibold">{formatCurrency(p.total_amount || 0, p.currency)}</span>,
    },
    { key: 'status', header: 'Status', render: (p) => <StatusBadge status={p.status} /> },
    {
      key: 'signed',
      header: 'E-Sign',
      render: (p) => (p.signed_by ? <Badge variant="success">Signed by {p.signed_by}</Badge> : 'Pending'),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (p) => (
        <div className="inline-flex items-center gap-1">
          {p.share_token && (
            <Button
              size="sm"
              variant="ghost"
              icon={<Copy size={13} />}
              onClick={() => {
                void navigator.clipboard.writeText(`${window.location.origin}/public/proposal/${p.share_token}`);
                pushToast({ title: 'Proposal link copied', variant: 'success' });
              }}
            >
              Link
            </Button>
          )}
          <Button
            size="sm"
            variant="ghost"
            icon={<GitBranch size={13} />}
            onClick={async () => {
              await api.post(`/proposals-v2/${p.id}/new-version`);
              pushToast({ title: 'Created new proposal version', variant: 'info' });
              void loadData();
            }}
          >
            v+1
          </Button>
          {p.status !== 'accepted' && (
            <Button size="sm" icon={<CheckCircle2 size={13} />} onClick={() => void handleAccept(p)}>
              Accept & Create Project
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Proposals & Quotes"
        subtitle="Line items, milestone breakdowns, versioning, share links, and e-sign auto-project creation."
        actions={
          <Button size="sm" icon={<Plus size={14} />} onClick={() => setCreateOpen(true)}>
            Create Proposal
          </Button>
        }
      />

      {error ? (
        <ErrorState description={error} onRetry={() => void loadData()} />
      ) : (
        <DataTable data={proposals} columns={columns} keyField={(p) => p.id} loading={loading} />
      )}

      <Modal isOpen={createOpen} onClose={() => setCreateOpen(false)} title="New Proposal">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const cid = Number(form.company_id) || companies[0]?.id || 1;
            const price = Number(form.itemPrice) || 450000;
            await api.post('/proposals-v2', {
              company_id: cid,
              title: form.title,
              content: form.content,
              currency: 'INR',
              line_items: [{ description: form.itemDesc, qty: 1, unit_price: price, total: price }],
              milestones: [
                { title: form.m1Title, amount: Number(form.m1Amount) || 200000 },
                { title: form.m2Title, amount: Number(form.m2Amount) || 250000 },
              ],
            });
            setCreateOpen(false);
            pushToast({ title: 'Proposal created & share link ready', variant: 'success' });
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
          <Input label="Proposal Title" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <Textarea label="Executive Summary" value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input label="Line Item" value={form.itemDesc} onChange={(e) => setForm({ ...form, itemDesc: e.target.value })} />
            <Input label="Amount (INR)" type="number" value={form.itemPrice} onChange={(e) => setForm({ ...form, itemPrice: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit">Create Proposal</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
