import { useEffect, useState, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Sparkles, GitMerge, ArrowRightCircle, Code2, Copy } from 'lucide-react';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/formatters';
import { useUiStore } from '@/store/ui';
import type { Lead } from '@/types/crm';
import { PageHeader } from '@/components/layout';
import { DataTable, FilterBar, type DataTableColumn } from '@/components/data';
import { Button, Drawer, Input, Modal, StatusBadge, Badge, useToastStore } from '@/components/ui';
import { ErrorState } from '@/components/feedback';

interface DuplicatePair {
  reason: string;
  primary: Lead;
  duplicate: Lead;
}

export function LeadsPage() {
  const navigate = useNavigate();
  const pushToast = useToastStore((s) => s.push);
  const addRecentItem = useUiStore((s) => s.addRecentItem);

  const [leads, setLeads] = useState<Lead[]>([]);
  const [duplicates, setDuplicates] = useState<DuplicatePair[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [sourceFilter, setSourceFilter] = useState('all');

  const [selected, setSelected] = useState<Lead | null>(null);
  const [aiSummary, setAiSummary] = useState<string>('');
  const [createOpen, setCreateOpen] = useState(false);
  const [embedOpen, setEmbedOpen] = useState(false);
  const [dupOpen, setDupOpen] = useState(false);

  const [form, setForm] = useState({
    business_name: '',
    contact_name: '',
    email: '',
    phone: '',
    website_url: '',
    industry: 'SaaS',
    source: 'website',
    estimated_value: '350000',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [lRes, dRes] = await Promise.all([
        api.get<Lead[]>('/leads-v2'),
        api.get<DuplicatePair[]>('/leads-v2/duplicates'),
      ]);
      setLeads(lRes);
      setDuplicates(dRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load leads');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leads.filter((l) => {
      if (sourceFilter !== 'all' && l.source !== sourceFilter) return false;
      if (!q) return true;
      return (
        l.company_name.toLowerCase().includes(q) ||
        (l.contact_name || '').toLowerCase().includes(q) ||
        (l.email || '').toLowerCase().includes(q)
      );
    });
  }, [leads, search, sourceFilter]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/leads-v2', {
        ...form,
        estimated_value: Number(form.estimated_value) || 250000,
      });
      setCreateOpen(false);
      setForm({
        business_name: '',
        contact_name: '',
        email: '',
        phone: '',
        website_url: '',
        industry: 'SaaS',
        source: 'website',
        estimated_value: '350000',
      });
      pushToast({ title: 'Lead created & scored via round-robin', variant: 'success' });
      void loadData();
    } catch (err) {
      pushToast({ title: err instanceof Error ? err.message : 'Could not create lead', variant: 'error' });
    }
  };

  const handleConvert = async (lead: Lead) => {
    try {
      const res = await api.post<{ company_id: number; deal_id: number }>(`/leads-v2/${lead.id}/convert`);
      pushToast({ title: `Converted ${lead.company_name} to Client + Deal`, variant: 'success' });
      setSelected(null);
      void loadData();
      navigate(`/clients/${res.company_id}/thread`);
    } catch (err) {
      pushToast({ title: err instanceof Error ? err.message : 'Conversion failed', variant: 'error' });
    }
  };

  const loadAiSummary = async (lead: Lead) => {
    setAiSummary('Generating lead intelligence...');
    try {
      const res = await api.post<{ summary: string }>(`/ai/lead-summary/${lead.id}`);
      setAiSummary(res.summary);
    } catch {
      setAiSummary('Unable to summarize lead right now.');
    }
  };

  const columns: DataTableColumn<Lead>[] = [
    {
      key: 'company',
      header: 'Company / Contact',
      sortable: true,
      sortValue: (r) => r.company_name,
      render: (r) => (
        <div>
          <p className="font-semibold text-cv-text-primary">{r.company_name}</p>
          <p className="text-xs text-cv-text-muted">{r.contact_name || r.email || '—'}</p>
        </div>
      ),
    },
    {
      key: 'source',
      header: 'Source / UTM',
      render: (r) => (
        <div className="space-y-0.5">
          <Badge variant="primary">{r.source || 'direct'}</Badge>
          {r.utm_source && <p className="text-[10px] font-mono text-cv-text-muted">{r.utm_source}/{r.utm_medium}</p>}
        </div>
      ),
    },
    {
      key: 'score',
      header: 'Score',
      sortable: true,
      sortValue: (r) => r.score,
      render: (r) => (
        <span className="font-mono font-semibold text-cv-primary">{r.score}/100</span>
      ),
    },
    {
      key: 'value',
      header: 'Est. Value',
      sortable: true,
      align: 'right',
      sortValue: (r) => r.estimated_value || 0,
      render: (r) => <span className="font-mono">{formatCurrency(r.estimated_value || 0, 'INR')}</span>,
    },
    {
      key: 'owner',
      header: 'Owner',
      render: (r) => <span className="text-xs text-cv-text-secondary">{r.owner_name || 'Unassigned'}</span>,
    },
    {
      key: 'status',
      header: 'Stage',
      render: (r) => <StatusBadge status={r.status} />,
    },
  ];

  const embedCode = `<iframe src="${window.location.origin}/public/lead-form" width="100%" height="540" frameborder="0"></iframe>`;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Leads"
        subtitle="Inbound + outbound capture, configurable lead scoring, deduplication, and round-robin routing."
        actions={
          <>
            {duplicates.length > 0 && (
              <Button variant="outline" size="sm" icon={<GitMerge size={14} />} onClick={() => setDupOpen(true)}>
                {duplicates.length} Duplicates
              </Button>
            )}
            <Button variant="outline" size="sm" icon={<Code2 size={14} />} onClick={() => setEmbedOpen(true)}>
              Embed Form
            </Button>
            <Button size="sm" icon={<Plus size={14} />} onClick={() => setCreateOpen(true)}>
              Add Lead
            </Button>
          </>
        }
      />

      <FilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search company, contact, or email..."
        filters={[
          {
            label: 'Source',
            value: sourceFilter,
            onChange: setSourceFilter,
            options: [
              { label: 'All Sources', value: 'all' },
              { label: 'Website', value: 'website' },
              { label: 'LinkedIn', value: 'linkedin' },
              { label: 'Referral', value: 'referral' },
              { label: 'Outbound AI', value: 'outbound_ai' },
              { label: 'Partner', value: 'partner' },
            ],
          },
        ]}
      />

      {error ? (
        <ErrorState description={error} onRetry={() => void loadData()} />
      ) : (
        <DataTable
          data={filtered}
          columns={columns}
          keyField={(r) => r.id}
          loading={loading}
          onRowClick={(lead) => {
            setSelected(lead);
            setAiSummary('');
            addRecentItem({ id: String(lead.id), label: lead.company_name, path: '/leads', kind: 'lead' });
          }}
        />
      )}

      {/* Inspector Drawer */}
      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.company_name}
        subtitle={`Score ${selected?.score ?? 0}/100 · ${selected?.source || 'direct'}`}
      >
        {selected && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                icon={<ArrowRightCircle size={14} />}
                onClick={() => void handleConvert(selected)}
                disabled={selected.status === 'converted'}
              >
                {selected.status === 'converted' ? 'Already Converted' : 'Convert to Client + Deal'}
              </Button>
              <Button
                size="sm"
                variant="outline"
                icon={<Sparkles size={14} />}
                onClick={() => void loadAiSummary(selected)}
              >
                AI Summary
              </Button>
            </div>

            {aiSummary && (
              <div className="p-3.5 rounded-2xl bg-cv-primary-light border border-cv-primary-border text-xs text-cv-text-primary leading-relaxed">
                {aiSummary}
              </div>
            )}

            <div className="space-y-2 text-sm">
              <div className="flex justify-between py-2 border-b border-cv-border">
                <span className="text-cv-text-muted">Contact</span>
                <span>{selected.contact_name || '—'}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-cv-border">
                <span className="text-cv-text-muted">Email</span>
                <span className="font-mono text-xs">{selected.email || '—'}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-cv-border">
                <span className="text-cv-text-muted">Est. Value</span>
                <span className="font-mono font-semibold">{formatCurrency(selected.estimated_value || 0, 'INR')}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-cv-border">
                <span className="text-cv-text-muted">Assigned Owner</span>
                <span>{selected.owner_name || 'Unassigned'}</span>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-cv-text-muted">
                Lead Score Breakdown
              </p>
              <div className="space-y-1.5">
                {(selected.score_breakdown || []).map((b) => (
                  <div key={b.rule} className="flex items-center justify-between text-xs p-2 rounded-xl bg-cv-surface-subtle">
                    <span className="text-cv-text-secondary">{b.rule}</span>
                    <span className={b.matched ? 'font-mono font-semibold text-cv-success' : 'font-mono text-cv-text-muted'}>
                      {b.matched ? `+${b.points}` : '0'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Drawer>

      {/* Add Lead Modal */}
      <Modal isOpen={createOpen} onClose={() => setCreateOpen(false)} title="Add New Lead">
        <form onSubmit={handleCreate} className="space-y-4">
          <Input label="Company Name" required value={form.business_name} onChange={(e) => setForm({ ...form, business_name: e.target.value })} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input label="Contact Name" value={form.contact_name} onChange={(e) => setForm({ ...form, contact_name: e.target.value })} />
            <Input label="Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input label="Website" value={form.website_url} onChange={(e) => setForm({ ...form, website_url: e.target.value })} />
            <Input label="Estimated Value (INR)" type="number" value={form.estimated_value} onChange={(e) => setForm({ ...form, estimated_value: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit">Save & Score</Button>
          </div>
        </form>
      </Modal>

      {/* Embed Snippet Modal */}
      <Modal isOpen={embedOpen} onClose={() => setEmbedOpen(false)} title="Embeddable Public Lead Form">
        <div className="space-y-4">
          <p className="text-xs text-cv-text-secondary">
            Embed this form on your marketing site. Submissions automatically capture UTM parameters, score the lead, and assign via round-robin.
          </p>
          <pre className="p-3 rounded-xl bg-cv-surface-subtle border border-cv-border text-xs font-mono overflow-x-auto">
            {embedCode}
          </pre>
          <div className="flex justify-between items-center">
            <Button variant="outline" size="sm" onClick={() => window.open('/public/lead-form', '_blank')}>
              Preview Public Form
            </Button>
            <Button
              size="sm"
              icon={<Copy size={13} />}
              onClick={() => {
                void navigator.clipboard.writeText(embedCode);
                pushToast({ title: 'Embed snippet copied', variant: 'success' });
              }}
            >
              Copy Snippet
            </Button>
          </div>
        </div>
      </Modal>

      {/* Duplicate Merge Modal */}
      <Modal isOpen={dupOpen} onClose={() => setDupOpen(false)} title="Duplicate Leads Detected">
        <div className="space-y-3">
          {duplicates.map((pair) => (
            <div key={`${pair.primary.id}-${pair.duplicate.id}`} className="p-3.5 rounded-xl border border-cv-border flex items-center justify-between gap-3">
              <div className="text-xs space-y-0.5">
                <p className="font-semibold text-cv-text-primary">
                  {pair.primary.company_name} ↔ {pair.duplicate.company_name}
                </p>
                <p className="text-cv-text-muted">Reason: {pair.reason.replace('_', ' ')}</p>
              </div>
              <Button
                size="sm"
                onClick={async () => {
                  await api.post('/leads-v2/merge', {
                    primary_id: pair.primary.id,
                    duplicate_id: pair.duplicate.id,
                  });
                  pushToast({ title: 'Merged duplicate lead', variant: 'success' });
                  void loadData();
                }}
              >
                Merge
              </Button>
            </div>
          ))}
        </div>
      </Modal>
    </div>
  );
}
