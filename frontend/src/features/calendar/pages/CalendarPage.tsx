import { useEffect, useState, useCallback } from 'react';
import { Plus, RefreshCw, Trash2, CalendarDays } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth';
import { resolveRole } from '@/lib/permissions';
import { PageHeader } from '@/components/layout';
import { CalendarView, type CalendarEventItem } from '@/components/data';
import { Badge, Button, Input, Select, Textarea, Modal, useToastStore } from '@/components/ui';
import { ErrorState } from '@/components/feedback';

interface BackendCalEvent {
  id: number;
  title: string;
  event_type: 'meeting' | 'task' | 'deadline' | 'renewal';
  start_at: string;
  notes?: string | null;
  external_id?: string | null;
}

export function CalendarPage() {
  const user = useAuthStore((s) => s.user);
  const canManage = resolveRole(user) !== 'user';
  const pushToast = useToastStore((s) => s.push);

  const [events, setEvents] = useState<BackendCalEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<BackendCalEvent | null>(null);

  const [form, setForm] = useState({
    title: '',
    event_type: 'meeting',
    start_at: new Date().toISOString().slice(0, 16),
    notes: '',
  });

  const [editForm, setEditForm] = useState({
    title: '',
    event_type: 'meeting',
    start_at: '',
    notes: '',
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

  const handleOpenEvent = (ev: CalendarEventItem) => {
    const full = events.find((e) => e.id === Number(ev.id)) || null;
    if (!full) return;
    setSelectedEvent(full);
    setEditForm({
      title: full.title,
      event_type: full.event_type,
      start_at: full.start_at.slice(0, 16),
      notes: full.notes || '',
    });
  };

  const handleDateClick = (dateStr: string) => {
    if (!canManage) return;
    setForm({
      title: '',
      event_type: 'meeting',
      start_at: `${dateStr}T09:00`,
      notes: '',
    });
    setCreateOpen(true);
  };

  return (
    <div className="h-[calc(100vh-8.5rem)] flex flex-col gap-3 overflow-hidden">
      <div className="shrink-0">
        <PageHeader
          title="Calendar"
          subtitle={
            canManage
              ? 'Meetings, project deadlines, renewals, and Google Calendar sync.'
              : 'View scheduled meetings, deadlines, and upcoming company events (read-only).'
          }
          actions={
            canManage ? (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  icon={<RefreshCw size={14} />}
                  onClick={async () => {
                    try {
                      const res = await api.post<{ synced_count: number }>('/calendar/sync-google');
                      pushToast({
                        title: `Google Calendar stub synced ${res.synced_count} events`,
                        variant: 'info',
                      });
                      void loadData();
                    } catch (err) {
                      pushToast({
                        title: err instanceof Error ? err.message : 'Sync failed',
                        variant: 'error',
                      });
                    }
                  }}
                >
                  Sync Google Calendar
                </Button>
                <Button size="sm" icon={<Plus size={14} />} onClick={() => setCreateOpen(true)}>
                  New Event
                </Button>
              </>
            ) : (
              <Badge variant="neutral">Read-Only</Badge>
            )
          }
        />
      </div>

      {error ? (
        <ErrorState description={error} onRetry={() => void loadData()} />
      ) : loading ? (
        <div className="cv-card p-10 text-sm text-cv-text-muted flex-1">Loading calendar...</div>
      ) : (
        <CalendarView
          className="flex-1 min-h-0"
          events={mapped}
          onEventClick={handleOpenEvent}
          onDateClick={canManage ? handleDateClick : undefined}
        />
      )}

      {/* Create Event Modal (HR / Super Admin only) */}
      {canManage && (
        <Modal isOpen={createOpen} onClose={() => setCreateOpen(false)} title="Schedule Event">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await api.post('/calendar/events', {
                  title: form.title,
                  event_type: form.event_type,
                  start_at: new Date(form.start_at).toISOString(),
                  notes: form.notes.trim() || null,
                });
                setCreateOpen(false);
                pushToast({ title: 'Event scheduled', variant: 'success' });
                void loadData();
              } catch (err) {
                pushToast({
                  title: err instanceof Error ? err.message : 'Failed to schedule event',
                  variant: 'error',
                });
              }
            }}
            className="space-y-4"
          >
            <Input
              label="Title"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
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
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Date"
                type="date"
                required
                value={(form.start_at || '').slice(0, 10)}
                onChange={(e) => {
                  const timePart = (form.start_at || '').slice(11, 16) || '09:00';
                  setForm({ ...form, start_at: e.target.value ? `${e.target.value}T${timePart}` : '' });
                }}
              />
              <Input
                label="Time"
                type="time"
                value={(form.start_at || '').slice(11, 16) || '09:00'}
                onChange={(e) => {
                  const datePart =
                    (form.start_at || '').slice(0, 10) || new Date().toISOString().slice(0, 10);
                  setForm({ ...form, start_at: `${datePart}T${e.target.value || '09:00'}` });
                }}
              />
            </div>
            <Textarea
              label="Notes (optional)"
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Schedule</Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Event Details Modal (Read-only for user; Edit/Delete for HR & Super Admin) */}
      <Modal
        isOpen={Boolean(selectedEvent)}
        onClose={() => setSelectedEvent(null)}
        title={canManage ? 'Edit Event' : selectedEvent?.title || 'Event Details'}
      >
        {selectedEvent &&
          (canManage ? (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await api.patch(`/calendar/events/${selectedEvent.id}`, {
                    title: editForm.title,
                    event_type: editForm.event_type,
                    start_at: new Date(editForm.start_at).toISOString(),
                    notes: editForm.notes.trim() || null,
                  });
                  setSelectedEvent(null);
                  pushToast({ title: 'Event updated', variant: 'success' });
                  void loadData();
                } catch (err) {
                  pushToast({
                    title: err instanceof Error ? err.message : 'Failed to update event',
                    variant: 'error',
                  });
                }
              }}
              className="space-y-4"
            >
              <Input
                label="Title"
                required
                value={editForm.title}
                onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
              />
              <Select
                label="Type"
                value={editForm.event_type}
                onChange={(e) => setEditForm({ ...editForm, event_type: e.target.value })}
                options={[
                  { label: 'Meeting', value: 'meeting' },
                  { label: 'Deadline', value: 'deadline' },
                  { label: 'Renewal', value: 'renewal' },
                ]}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  label="Date"
                  type="date"
                  required
                  value={(editForm.start_at || '').slice(0, 10)}
                  onChange={(e) => {
                    const timePart = (editForm.start_at || '').slice(11, 16) || '09:00';
                    setEditForm({
                      ...editForm,
                      start_at: e.target.value ? `${e.target.value}T${timePart}` : '',
                    });
                  }}
                />
                <Input
                  label="Time"
                  type="time"
                  value={(editForm.start_at || '').slice(11, 16) || '09:00'}
                  onChange={(e) => {
                    const datePart =
                      (editForm.start_at || '').slice(0, 10) || new Date().toISOString().slice(0, 10);
                    setEditForm({ ...editForm, start_at: `${datePart}T${e.target.value || '09:00'}` });
                  }}
                />
              </div>
              <Textarea
                label="Notes (optional)"
                rows={2}
                value={editForm.notes}
                onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
              />
              <div className="flex items-center justify-between pt-2">
                <Button
                  type="button"
                  variant="ghost"
                  icon={<Trash2 size={14} />}
                  className="text-cv-danger hover:bg-cv-danger-light"
                  onClick={async () => {
                    if (!window.confirm(`Delete event "${selectedEvent.title}"?`)) return;
                    try {
                      await api.delete(`/calendar/events/${selectedEvent.id}`);
                      setSelectedEvent(null);
                      pushToast({ title: 'Event deleted', variant: 'info' });
                      void loadData();
                    } catch (err) {
                      pushToast({
                        title: err instanceof Error ? err.message : 'Failed to delete event',
                        variant: 'error',
                      });
                    }
                  }}
                >
                  Delete
                </Button>
                <div className="flex gap-2">
                  <Button type="button" variant="ghost" onClick={() => setSelectedEvent(null)}>
                    Cancel
                  </Button>
                  <Button type="submit">Save Changes</Button>
                </div>
              </div>
            </form>
          ) : (
            <div className="space-y-4 text-sm">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-cv-text-muted">
                  <CalendarDays size={15} />
                  {new Date(selectedEvent.start_at).toLocaleString('en-IN', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}
                </span>
                <Badge variant="primary">{selectedEvent.event_type}</Badge>
              </div>
              {selectedEvent.notes ? (
                <div className="p-3.5 rounded-xl bg-cv-surface-subtle border border-cv-border text-cv-text-secondary whitespace-pre-wrap">
                  {selectedEvent.notes}
                </div>
              ) : (
                <p className="text-xs text-cv-text-muted">No additional notes for this event.</p>
              )}
              <div className="flex justify-end pt-1">
                <Button type="button" variant="outline" onClick={() => setSelectedEvent(null)}>
                  Close
                </Button>
              </div>
            </div>
          ))}
      </Modal>
    </div>
  );
}
