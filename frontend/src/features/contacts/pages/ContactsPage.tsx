import { useEffect, useState, useCallback, useMemo } from 'react';
import { Plus, Upload, Download, Tag, Trash2 } from 'lucide-react';
import { api, API_BASE_URL } from '@/lib/api';
import type { Contact } from '@/types/crm';
import { PageHeader } from '@/components/layout';
import { DataTable, FilterBar, BulkActionBar, type DataTableColumn } from '@/components/data';
import { Button, Drawer, Input, Modal, Badge, Chip, useToastStore } from '@/components/ui';
import { CSVImportWizard, TagInput } from '@/components/forms';
import { ErrorState } from '@/components/feedback';

export function ContactsPage() {
  const pushToast = useToastStore((s) => s.push);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [segmentFilter, setSegmentFilter] = useState('all');
  const [selectedIds, setSelectedIds] = useState<Array<string | number>>([]);
  const [activeContact, setActiveContact] = useState<Contact | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [csvOpen, setCsvOpen] = useState(false);

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    title: '',
    segment: 'Growth',
    tags: [] as string[],
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<Contact[]>('/crm/contacts');
      setContacts(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load contacts');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return contacts.filter((c) => {
      if (segmentFilter !== 'all' && c.segment !== segmentFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        (c.title || '').toLowerCase().includes(q)
      );
    });
  }, [contacts, search, segmentFilter]);

  const handleBulk = async (action: 'add_tag' | 'delete', value?: string) => {
    await api.post('/crm/contacts/bulk', {
      ids: selectedIds.map(Number),
      action,
      value,
    });
    setSelectedIds([]);
    pushToast({ title: 'Bulk update applied', variant: 'success' });
    void loadData();
  };

  const handleExportCsv = async () => {
    const token = localStorage.getItem('token');
    const res = await fetch(`${API_BASE_URL}/crm/contacts/export-csv`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'codevstudio-contacts.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportRows = async (rows: Array<Record<string, string>>) => {
    for (const r of rows) {
      if (!r.email) continue;
      await api.post('/crm/contacts', {
        name: r.name || r.email,
        email: r.email,
        phone: r.phone || '',
        title: r.title || '',
        segment: r.segment || 'Imported',
        tags: ['csv-import'],
      });
    }
    pushToast({ title: `Imported ${rows.length} contacts`, variant: 'success' });
    void loadData();
  };

  const columns: DataTableColumn<Contact>[] = [
    {
      key: 'name',
      header: 'Contact',
      sortable: true,
      sortValue: (c) => c.name,
      render: (c) => (
        <div>
          <p className="font-semibold text-cv-text-primary">{c.name}</p>
          <p className="text-xs text-cv-text-muted">{c.title || 'Stakeholder'}</p>
        </div>
      ),
    },
    {
      key: 'email',
      header: 'Email / Phone',
      render: (c) => (
        <div className="text-xs font-mono">
          <p>{c.email}</p>
          <p className="text-cv-text-muted">{c.phone || '—'}</p>
        </div>
      ),
    },
    {
      key: 'segment',
      header: 'Segment',
      render: (c) => <Badge variant="primary">{c.segment || 'General'}</Badge>,
    },
    {
      key: 'tags',
      header: 'Tags',
      render: (c) => (
        <div className="flex flex-wrap gap-1">
          {(c.tags || []).slice(0, 2).map((t) => (
            <Chip key={t} label={t} />
          ))}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Contacts"
        subtitle="Multi-contact stakeholder directory with tags, segments, saved views, bulk actions, and CSV import/export."
        actions={
          <>
            <Button variant="outline" size="sm" icon={<Upload size={14} />} onClick={() => setCsvOpen(true)}>
              Import CSV
            </Button>
            <Button variant="outline" size="sm" icon={<Download size={14} />} onClick={() => void handleExportCsv()}>
              Export CSV
            </Button>
            <Button size="sm" icon={<Plus size={14} />} onClick={() => setCreateOpen(true)}>
              Add Contact
            </Button>
          </>
        }
      />

      <FilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search name, email, or title..."
        filters={[
          {
            label: 'Segment',
            value: segmentFilter,
            onChange: setSegmentFilter,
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

      <BulkActionBar
        selectedCount={selectedIds.length}
        onClear={() => setSelectedIds([])}
        actions={
          <>
            <Button size="sm" variant="outline" icon={<Tag size={13} />} onClick={() => void handleBulk('add_tag', 'vip')}>
              Tag VIP
            </Button>
            <Button size="sm" variant="danger" icon={<Trash2 size={13} />} onClick={() => void handleBulk('delete')}>
              Delete
            </Button>
          </>
        }
      />

      {error ? (
        <ErrorState description={error} onRetry={() => void loadData()} />
      ) : (
        <DataTable
          data={filtered}
          columns={columns}
          keyField={(c) => c.id}
          loading={loading}
          selectable
          selectedKeys={selectedIds}
          onSelectionChange={setSelectedIds}
          onRowClick={setActiveContact}
        />
      )}

      <Drawer
        open={Boolean(activeContact)}
        onClose={() => setActiveContact(null)}
        title={activeContact?.name}
        subtitle={activeContact?.title || 'Contact'}
      >
        {activeContact && (
          <div className="space-y-4 text-sm">
            <div className="flex justify-between py-2 border-b border-cv-border">
              <span className="text-cv-text-muted">Email</span>
              <span className="font-mono text-xs">{activeContact.email}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-cv-border">
              <span className="text-cv-text-muted">Phone</span>
              <span className="font-mono text-xs">{activeContact.phone || '—'}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-cv-border">
              <span className="text-cv-text-muted">Segment</span>
              <span>{activeContact.segment || 'General'}</span>
            </div>
            <div className="flex flex-wrap gap-1.5 pt-2">
              {(activeContact.tags || []).map((t) => (
                <Chip key={t} label={t} />
              ))}
            </div>
          </div>
        )}
      </Drawer>

      <Modal isOpen={createOpen} onClose={() => setCreateOpen(false)} title="Add Contact">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await api.post('/crm/contacts', form);
            setCreateOpen(false);
            pushToast({ title: 'Contact added', variant: 'success' });
            void loadData();
          }}
          className="space-y-4"
        >
          <Input label="Name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <Input label="Email" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input label="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            <Input label="Role / Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </div>
          <TagInput label="Tags" tags={form.tags} onChange={(tags) => setForm({ ...form, tags })} />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit">Save Contact</Button>
          </div>
        </form>
      </Modal>

      <CSVImportWizard
        open={csvOpen}
        onClose={() => setCsvOpen(false)}
        entityName="Contacts"
        sampleHeaders={['name', 'email', 'phone', 'title', 'segment']}
        onImport={handleImportRows}
      />
    </div>
  );
}
