import { useEffect, useState, useCallback } from 'react';
import { Plus, Send } from 'lucide-react';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/layout';
import { Button, Input, Textarea, Modal, Tabs, Badge, useToastStore } from '@/components/ui';
import { ErrorState } from '@/components/feedback';

interface TemplateRow {
  id: number;
  name: string;
  subject: string;
  body: string;
  category: string;
}

interface SequenceRow {
  id: number;
  name: string;
  steps: Array<{ day: number; template: string }>;
  sent_count: number;
  open_count: number;
  is_active: boolean;
}

export function EmailsPage() {
  const pushToast = useToastStore((s) => s.push);
  const [tab, setTab] = useState('templates');
  const [templates, setTemplates] = useState<TemplateRow[]>([]);
  const [sequences, setSequences] = useState<SequenceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const [form, setForm] = useState({ name: '', subject: '', body: 'Hi {{contact_name}}, ...' });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [tRes, sRes] = await Promise.all([
        api.get<TemplateRow[]>('/emails/templates'),
        api.get<SequenceRow[]>('/emails/sequences'),
      ]);
      setTemplates(tRes);
      setSequences(sRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load emails');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Email Templates & Sequences"
        subtitle="Merge-field templates ({{company_name}}, {{contact_name}}) and automated nurture sequences with open tracking."
        actions={<Button size="sm" icon={<Plus size={14} />} onClick={() => setCreateOpen(true)}>New Template</Button>}
      />

      <Tabs
        activeTab={tab}
        onChange={setTab}
        tabs={[
          { id: 'templates', label: 'Templates', badge: templates.length },
          { id: 'sequences', label: 'Sequences', badge: sequences.length },
        ]}
      />

      {error ? (
        <ErrorState description={error} onRetry={() => void loadData()} />
      ) : loading ? (
        <div className="cv-card p-8 text-sm text-cv-text-muted">Loading...</div>
      ) : tab === 'templates' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {templates.map((t) => (
            <div key={t.id} className="cv-card p-5 space-y-2">
              <div className="flex justify-between items-center">
                <h3 className="font-semibold text-sm">{t.name}</h3>
                <Badge variant="primary">{t.category}</Badge>
              </div>
              <p className="text-xs font-mono text-cv-text-secondary">Subject: {t.subject}</p>
              <p className="text-xs text-cv-text-muted">{t.body}</p>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {sequences.map((seq) => (
            <div key={seq.id} className="cv-card p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="font-semibold text-sm">{seq.name}</h3>
                <p className="text-xs font-mono text-cv-text-muted mt-1">
                  Sent: {seq.sent_count} · Opened: {seq.open_count} ({seq.sent_count ? Math.round((seq.open_count / seq.sent_count) * 100) : 0}%)
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                icon={<Send size={13} />}
                onClick={async () => {
                  await api.post(`/emails/sequences/${seq.id}/simulate-send`);
                  pushToast({ title: 'Sequence batch dispatched', variant: 'success' });
                  void loadData();
                }}
              >
                Dispatch Batch
              </Button>
            </div>
          ))}
        </div>
      )}

      <Modal isOpen={createOpen} onClose={() => setCreateOpen(false)} title="Create Email Template">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await api.post('/emails/templates', form);
            setCreateOpen(false);
            pushToast({ title: 'Template created', variant: 'success' });
            void loadData();
          }}
          className="space-y-4"
        >
          <Input label="Template Name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <Input label="Subject (supports {{company_name}})" required value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} />
          <Textarea label="Body" required value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit">Save</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
