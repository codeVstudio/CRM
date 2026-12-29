import { useEffect, useState, useCallback } from 'react';
import { Plus, Mail, Phone, Calendar, StickyNote } from 'lucide-react';
import { api } from '@/lib/api';
import { formatRelativeTime } from '@/lib/formatters';
import { useAuthStore } from '@/store/auth';
import { isHrOrSuperAdmin } from '@/lib/permissions';
import type { Activity, Company } from '@/types/crm';
import { PageHeader } from '@/components/layout';
import { Timeline, type TimelineItem } from '@/components/data';
import { Button, Input, Select, Textarea, Modal, useToastStore } from '@/components/ui';
import { ErrorState } from '@/components/feedback';

const icons: Record<string, React.ReactNode> = {
  email: <Mail size={14} />,
  call: <Phone size={14} />,
  meeting: <Calendar size={14} />,
  note: <StickyNote size={14} />,
};

export function ActivitiesPage() {
  const user = useAuthStore((s) => s.user);
  const canPickCompany = isHrOrSuperAdmin(user);
  const pushToast = useToastStore((s) => s.push);
  const [items, setItems] = useState<Activity[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    company_id: '',
    activity_type: 'note',
    subject: '',
    body: '',
    mentionsText: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [acts, comps] = await Promise.all([
        api.get<Activity[]>('/activities'),
        canPickCompany ? api.get<Company[]>('/crm/companies').catch(() => []) : Promise.resolve([]),
      ]);
      setItems(acts);
      setCompanies(comps);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load activities');
    } finally {
      setLoading(false);
    }
  }, [canPickCompany]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const timelineItems: TimelineItem[] = items.map((a) => ({
    id: String(a.id),
    type: a.activity_type === 'system' ? 'note' : a.activity_type,
    title: a.subject,
    description: a.body || undefined,
    timestamp: formatRelativeTime(a.occurred_at),
    actor: a.actor_name || 'Team',
    meta: a.mentions?.length ? `@${a.mentions.join(' @')}` : undefined,
    icon: icons[a.activity_type] || <StickyNote size={14} />,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Activity Log"
        subtitle="Unified standup check-ins, time ranges, verified commits, calls, meetings, and notes."
        actions={
          <Button size="sm" icon={<Plus size={14} />} onClick={() => setModalOpen(true)}>
            Log Activity
          </Button>
        }
      />

      {error ? (
        <ErrorState description={error} onRetry={() => void loadData()} />
      ) : loading ? (
        <div className="cv-card p-8 text-sm text-cv-text-muted">Loading activities...</div>
      ) : (
        <Timeline items={timelineItems} emptyMessage="No activities logged yet." />
      )}

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Log Activity">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const cid = Number(form.company_id) || companies[0]?.id || 1;
            await api.post('/activities', {
              entity_type: 'company',
              entity_id: cid,
              company_id: cid,
              activity_type: form.activity_type,
              subject: form.subject,
              body: form.body,
              mentions: form.mentionsText
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean),
            });
            setModalOpen(false);
            setForm({ company_id: '', activity_type: 'note', subject: '', body: '', mentionsText: '' });
            pushToast({ title: 'Activity logged', variant: 'success' });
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
          <Select
            label="Type"
            value={form.activity_type}
            onChange={(e) => setForm({ ...form, activity_type: e.target.value })}
            options={[
              { label: 'Note', value: 'note' },
              { label: 'Call', value: 'call' },
              { label: 'Email', value: 'email' },
              { label: 'Meeting', value: 'meeting' },
            ]}
          />
          <Input label="Subject" required value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} />
          <Textarea label="Notes" value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
          <Input
            label="@Mentions (comma-separated)"
            placeholder="aarav, priya"
            value={form.mentionsText}
            onChange={(e) => setForm({ ...form, mentionsText: e.target.value })}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">Save Activity</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
