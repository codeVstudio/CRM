import { useEffect, useState, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, GitBranch, Users } from 'lucide-react';
import { api } from '@/lib/api';
import { useUiStore } from '@/store/ui';
import type { Company, Contact } from '@/types/crm';
import { PageHeader } from '@/components/layout';
import { DataTable, FilterBar, type DataTableColumn } from '@/components/data';
import { Button, Drawer, Input, Modal, Badge, useToastStore } from '@/components/ui';
import { TagInput } from '@/components/forms';
import { ErrorState } from '@/components/feedback';

export function CompaniesPage() {
  const navigate = useNavigate();
  const pushToast = useToastStore((s) => s.push);
  const addRecentItem = useUiStore((s) => s.addRecentItem);

  const [companies, setCompanies] = useState<Company[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [segment, setSegment] = useState('all');
  const [selected, setSelected] = useState<Company | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const [form, setForm] = useState({
    name: '',
    industry: 'SaaS',
    website: '',
    gstin: '',
    segment: 'Growth',
    tags: [] as string[],
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [comps, cts] = await Promise.all([
        api.get<Company[]>('/crm/companies'),
        api.get<Contact[]>('/crm/contacts'),
      ]);
      setCompanies(comps);
      setContacts(cts);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load companies');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return companies.filter((c) => {
      if (segment !== 'all' && c.segment !== segment) return false;
      if (!q) return true;
      return c.name.toLowerCase().includes(q) || (c.industry || '').toLowerCase().includes(q);
    });
  }, [companies, search, segment]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.post('/crm/companies', form);
    setCreateOpen(false);
    setForm({ name: '', industry: 'SaaS', website: '', gstin: '', segment: 'Growth', tags: [] });
    pushToast({ title: 'Client company created', variant: 'success' });
    void loadData();
  };

  const columns: DataTableColumn<Company>[] = [
    {
      key: 'name',
      header: 'Company',
      sortable: true,
      sortValue: (c) => c.name,
      render: (c) => (
        <div>
          <p className="font-semibold text-cv-text-primary">{c.name}</p>
          <p className="text-xs text-cv-text-muted">{c.industry || 'Software'} · {c.gstin || 'No GSTIN'}</p>
        </div>
      ),
    },
    {
      key: 'segment',
      header: 'Segment',
      render: (c) => <Badge variant="primary">{c.segment || 'General'}</Badge>,
    },
    {
      key: 'contacts',
      header: 'Contacts',
      render: (c) => {
        const count = contacts.filter((ct) => ct.company_id === c.id).length;
        return (
          <span className="inline-flex items-center gap-1 text-xs font-mono text-cv-text-secondary">
            <Users size={13} />
            {count}
          </span>
        );
      },
    },
    {
      key: 'thread',
      header: 'Thread',
      align: 'right',
      render: (c) => (
        <Button
          size="sm"
          variant="ghost"
          icon={<GitBranch size={13} />}
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/clients/${c.id}/thread`);
          }}
        >
          Open Thread
        </Button>
      ),
    },
  ];

  const companyContacts = selected ? contacts.filter((ct) => ct.company_id === selected.id) : [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Clients & Companies"
        subtitle="Manage client organizations, multi-contact stakeholders, GSTINs, and jump into unified Client Threads."
        actions={
          <Button size="sm" icon={<Plus size={14} />} onClick={() => setCreateOpen(true)}>
            Add Client
          </Button>
        }
      />

      <FilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search company name or industry..."
        filters={[
          {
            label: 'Segment',
            value: segment,
            onChange: setSegment,
            options: [
              { label: 'All Segments', value: 'all' },
              { label: 'Enterprise', value: 'Enterprise' },
              { label: 'Growth', value: 'Growth' },
              { label: 'Mid-Market', value: 'Mid-Market' },
              { label: 'Startup', value: 'Startup' },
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
          keyField={(c) => c.id}
          loading={loading}
          onRowClick={(c) => {
            setSelected(c);
            addRecentItem({ id: String(c.id), label: c.name, path: `/clients/${c.id}/thread`, kind: 'client' });
          }}
        />
      )}

      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.name}
        subtitle={`${selected?.industry || 'Software'} · ${selected?.segment || 'Client'}`}
      >
        {selected && (
          <div className="space-y-5">
            <Button className="w-full" icon={<GitBranch size={15} />} onClick={() => navigate(`/clients/${selected.id}/thread`)}>
              Open Unified Client Thread
            </Button>

            <div className="space-y-2 text-sm">
              <div className="flex justify-between py-2 border-b border-cv-border">
                <span className="text-cv-text-muted">Website</span>
                <span className="font-mono text-xs">{selected.website || '—'}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-cv-border">
                <span className="text-cv-text-muted">GSTIN</span>
                <span className="font-mono text-xs">{selected.gstin || '—'}</span>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-cv-text-muted">
                Contacts ({companyContacts.length})
              </p>
              {companyContacts.length === 0 ? (
                <p className="text-xs text-cv-text-muted">No contacts linked yet.</p>
              ) : (
                <div className="space-y-2">
                  {companyContacts.map((ct) => (
                    <div key={ct.id} className="p-3 rounded-xl bg-cv-surface-subtle border border-cv-border text-xs">
                      <p className="font-semibold text-cv-text-primary">{ct.name}</p>
                      <p className="text-cv-text-muted">{ct.title || 'Stakeholder'} · {ct.email}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Drawer>

      <Modal isOpen={createOpen} onClose={() => setCreateOpen(false)} title="Add Client Company">
        <form onSubmit={handleCreate} className="space-y-4">
          <Input label="Company Name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input label="Industry" value={form.industry} onChange={(e) => setForm({ ...form, industry: e.target.value })} />
            <Input label="Segment" value={form.segment} onChange={(e) => setForm({ ...form, segment: e.target.value })} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input label="Website" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} />
            <Input label="GSTIN" value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value })} />
          </div>
          <TagInput label="Tags" tags={form.tags} onChange={(tags) => setForm({ ...form, tags })} />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit">Create Client</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
