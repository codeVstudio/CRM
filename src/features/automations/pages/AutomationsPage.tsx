import { useEffect, useState, useCallback } from 'react';
import { Plus, Play, ArrowRight, Workflow } from 'lucide-react';
import { api } from '@/lib/api';
import { formatRelativeTime } from '@/lib/formatters';
import { PageHeader } from '@/components/layout';
import { Button, Input, Select, Modal, Switch, Badge, useToastStore } from '@/components/ui';
import { ErrorState } from '@/components/feedback';

interface AutomationWf {
  id: number;
  name: string;
  trigger_event: string;
  conditions: Array<{ field: string; equals: string }>;
  actions: Array<{ type: string }>;
  is_active: boolean;
  run_count: number;
}

interface AutomationRunRow {
  id: number;
  workflow_id: number;
  status: string;
  executed_at: string;
}

export function AutomationsPage() {
  const pushToast = useToastStore((s) => s.push);
  const [workflows, setWorkflows] = useState<AutomationWf[]>([]);
  const [runs, setRuns] = useState<AutomationRunRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const [form, setForm] = useState({
    name: '',
    trigger_event: 'lead.created',
    condField: 'source',
    condValue: 'website',
    action1: 'assign_round_robin',
    action2: 'create_task',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<{ workflows: AutomationWf[]; runs: AutomationRunRow[] }>('/automations');
      setWorkflows(res.workflows);
      setRuns(res.runs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load automations');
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
        title="Workflow Automations"
        subtitle="Visual Trigger -> Condition -> Action rules with instant test execution and run logs."
        actions={<Button size="sm" icon={<Plus size={14} />} onClick={() => setCreateOpen(true)}>New Workflow</Button>}
      />

      {error ? (
        <ErrorState description={error} onRetry={() => void loadData()} />
      ) : loading ? (
        <div className="cv-card p-8 text-sm text-cv-text-muted">Loading workflows...</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            {workflows.map((wf) => (
              <div key={wf.id} className="cv-card p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="p-2 rounded-xl bg-cv-primary-light text-cv-primary">
                      <Workflow size={16} />
                    </span>
                    <div>
                      <h3 className="text-sm font-semibold text-cv-text-primary">{wf.name}</h3>
                      <p className="text-xs font-mono text-cv-text-muted">{wf.run_count} total runs</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Switch
                      checked={wf.is_active}
                      onChange={async () => {
                        await api.patch(`/automations/${wf.id}/toggle`);
                        void loadData();
                      }}
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      icon={<Play size={13} />}
                      onClick={async () => {
                        await api.post(`/automations/${wf.id}/run`);
                        pushToast({ title: `Executed workflow: ${wf.name}`, variant: 'success' });
                        void loadData();
                      }}
                    >
                      Run Now
                    </Button>
                  </div>
                </div>

                {/* Visual Trigger -> Condition -> Action chain */}
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="px-3 py-1.5 rounded-xl bg-cv-primary-light text-cv-primary border border-cv-primary-border font-mono">
                    Trigger: {wf.trigger_event}
                  </span>
                  <ArrowRight size={14} className="text-cv-text-muted" />
                  <span className="px-3 py-1.5 rounded-xl bg-cv-surface-subtle border border-cv-border font-mono">
                    If {wf.conditions[0]?.field || 'any'} = {wf.conditions[0]?.equals || '*'}
                  </span>
                  <ArrowRight size={14} className="text-cv-text-muted" />
                  {wf.actions.map((a, i) => (
                    <Badge key={i} variant="success">{a.type}</Badge>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="cv-card p-5 space-y-3 h-fit">
            <h3 className="text-sm font-semibold text-cv-text-primary">Recent Run History</h3>
            {runs.length === 0 ? (
              <p className="text-xs text-cv-text-muted">No runs recorded yet.</p>
            ) : (
              <div className="space-y-2">
                {runs.slice(0, 8).map((r) => (
                  <div key={r.id} className="p-2.5 rounded-xl bg-cv-surface-subtle text-xs flex justify-between">
                    <span className="font-mono">Workflow #{r.workflow_id}</span>
                    <span className="text-cv-success font-medium">{r.status} · {formatRelativeTime(r.executed_at)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <Modal isOpen={createOpen} onClose={() => setCreateOpen(false)} title="Build Automation Workflow">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await api.post('/automations', {
              name: form.name,
              trigger_event: form.trigger_event,
              conditions: [{ field: form.condField, equals: form.condValue }],
              actions: [{ type: form.action1 }, { type: form.action2 }],
            });
            setCreateOpen(false);
            pushToast({ title: 'Workflow saved', variant: 'success' });
            void loadData();
          }}
          className="space-y-4"
        >
          <Input label="Workflow Name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="New website lead -> assign + welcome" />
          <Select
            label="Trigger"
            value={form.trigger_event}
            onChange={(e) => setForm({ ...form, trigger_event: e.target.value })}
            options={[
              { label: 'New Lead Created', value: 'lead.created' },
              { label: 'Deal Stage Changed', value: 'deal.stage_changed' },
              { label: 'Proposal Accepted', value: 'proposal.accepted' },
              { label: 'Invoice Overdue', value: 'invoice.overdue' },
            ]}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Condition Field" value={form.condField} onChange={(e) => setForm({ ...form, condField: e.target.value })} />
            <Input label="Equals Value" value={form.condValue} onChange={(e) => setForm({ ...form, condValue: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Action 1" value={form.action1} onChange={(e) => setForm({ ...form, action1: e.target.value })} />
            <Input label="Action 2" value={form.action2} onChange={(e) => setForm({ ...form, action2: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit">Create Workflow</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
