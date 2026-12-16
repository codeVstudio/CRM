import { useEffect, useState, useCallback } from 'react';
import { Plus, RefreshCw } from 'lucide-react';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/layout';
import { CalendarView, type CalendarEventItem } from '@/components/data';
import { Button, Input, Select, Modal, useToastStore } from '@/components/ui';
import { ErrorState } from '@/components/feedback';

interface BackendCalEvent {
  id: number;
  title: string;
  event_type: 'meeting' | 'task' | 'deadline' | 'renewal';
  start_at: string;
  external_id?: string;
}

export function CalendarPage() {
  const pushToast = useToastStore((s) => s.push);
  const [events, setEvents] = useState<BackendCalEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const [form, setForm] = useState({
    title: '',
    event_type: 'meeting',
    start_at: new Date().toISOString().slice(0, 16),
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<BackendCalEvent[]>('/calendar/events');
      setEvents(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load calendar');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const mapped: CalendarEventItem[] = events.map((e) => ({
    id: e.id,
    title: e.title,
    date: e.start_at.slice(0, 10),
    type: e.event_type,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Calendar"
        subtitle="Meetings, project deadlines, renewals, and Google Calendar integration-ready sync."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              icon={<RefreshCw size={14} />}
              onClick={async () => {
                const res = await api.post<{ synced_count: number }>('/calendar/sync-google');
                pushToast({ title: `Google Calendar stub synced ${res.synced_count} events`, variant: 'info' });
                void loadData();
              }}
            >
              Sync Google Calendar
            </Button>
            <Button size="sm" icon={<Plus size={14} />} onClick={() => setCreateOpen(true)}>
              New Event
            </Button>
          </>
        }
      />

      {error ? (
        <ErrorState description={error} onRetry={() => void loadData()} />
      ) : loading ? (
        <div className="cv-card p-10 text-sm text-cv-text-muted">Loading calendar...</div>
      ) : (
        <CalendarView events={mapped} />
      )}

      <Modal isOpen={createOpen} onClose={() => setCreateOpen(false)} title="Schedule Event">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await api.post('/calendar/events', {
              title: form.title,
              event_type: form.event_type,
              start_at: new Date(form.start_at).toISOString(),
            });
            setCreateOpen(false);
            pushToast({ title: 'Event scheduled', variant: 'success' });
            void loadData();
          }}
          className="space-y-4"
        >
          <Input label="Title" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <Select
            label="Type"
            value={form.event_type}
            onChange={(e) => setForm({ ...form, event_type: e.target.value })}
            options={[
              { label: 'Meeting', value: 'meeting' },
              { label: 'Deadline', value: 'deadline' },
              { label: 'Renewal', value: 'renewal' },
            ]}
          />
          <Input label="Date & Time" type="datetime-local" value={form.start_at} onChange={(e) => setForm({ ...form, start_at: e.target.value })} />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit">Schedule</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
