import { useEffect, useState, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, AlertTriangle, Kanban as KanbanIcon, List, Calendar as CalendarIcon, GitBranch } from 'lucide-react';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/formatters';
import { useUiStore } from '@/store/ui';
import type { Deal, PipelineStage } from '@/types/crm';
import { PageHeader } from '@/components/layout';
import { DataTable, CalendarView, type DataTableColumn } from '@/components/data';
import { KanbanBoard, type KanbanColumn, StatCard, DealHealthRing, Drawer, Button, Input, Modal, StatusBadge, useToastStore } from '@/components/ui';
import { ErrorState } from '@/components/feedback';
import { cn } from '@/lib/utils';

interface ForecastData {
  total_pipeline: number;
  total_weighted: number;
  won_total: number;
}

export function PipelinePage() {
  const navigate = useNavigate();
  const pushToast = useToastStore((s) => s.push);
  const addRecentItem = useUiStore((s) => s.addRecentItem);

  const [deals, setDeals] = useState<Deal[]>([]);
  const [stages, setStages] = useState<PipelineStage[]>([]);
  const [forecast, setForecast] = useState<ForecastData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<'board' | 'list' | 'calendar'>('board');
  const [selected, setSelected] = useState<Deal | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const [form, setForm] = useState({
    title: '',
    value: '450000',
    stage: 'discovery',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [dRes, sRes, fRes] = await Promise.all([
        api.get<Deal[]>('/deals'),
        api.get<PipelineStage[]>('/settings-v2/pipeline-stages'),
        api.get<ForecastData>('/deals/forecast'),
      ]);
      setDeals(dRes);
      setStages(sRes);
      setForecast(fRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load pipeline');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleMove = async (itemId: string, toColumnId: string) => {
    const id = Number(itemId);
    const reason =
      toColumnId === 'lost'
        ? window.prompt('Loss reason (optional):') || 'Closed lost'
        : toColumnId === 'won'
          ? 'Approved & won'
          : undefined;

    // Optimistic update
    setDeals((prev) => prev.map((d) => (d.id === id ? { ...d, stage: toColumnId } : d)));
    try {
      await api.patch(`/deals/${id}/stage`, { stage: toColumnId, win_loss_reason: reason });
      pushToast({ title: `Deal moved to ${toColumnId}`, variant: 'success' });
      void loadData();
    } catch {
      void loadData();
    }
  };

  const columns: KanbanColumn<Deal>[] = useMemo(
    () =>
      stages.map((st) => ({
        id: st.slug,
        title: st.name,
        accentColor: st.color,
        items: deals.filter((d) => d.stage === st.slug),
      })),
    [stages, deals]
  );

  const tableCols: DataTableColumn<Deal>[] = [
    {
      key: 'title',
      header: 'Deal',
      sortable: true,
      sortValue: (d) => d.title,
      render: (d) => (
        <div>
          <p className="font-semibold text-cv-text-primary">{d.title}</p>
          <p className="text-xs text-cv-text-muted">{d.company_name || 'Prospect'}</p>
        </div>
      ),
    },
    {
      key: 'stage',
      header: 'Stage',
      render: (d) => <StatusBadge status={d.stage} />,
    },
    {
      key: 'value',
      header: 'Value (Weighted)',
      align: 'right',
      render: (d) => (
        <div className="font-mono">
          <p className="font-semibold">{formatCurrency(d.value, d.currency)}</p>
          <p className="text-[11px] text-cv-text-muted">Weighted {formatCurrency(d.weighted_value, d.currency)}</p>
        </div>
      ),
    },
    {
      key: 'health',
      header: 'Health',
      align: 'center',
      render: (d) => <DealHealthRing score={d.health_score} size={34} />,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sales Pipeline"
        subtitle="Drag & drop Kanban with configurable stages, stage-age alerts, weighted forecasts, and Deal Health Rings."
        actions={
          <>
            <div className="inline-flex rounded-xl cv-glass p-1 gap-1">
              {[
                { id: 'board' as const, icon: <KanbanIcon size={14} />, label: 'Board' },
                { id: 'list' as const, icon: <List size={14} />, label: 'List' },
                { id: 'calendar' as const, icon: <CalendarIcon size={14} />, label: 'Calendar' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setView(t.id)}
                  className={cn(
                    'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer',
                    view === t.id ? 'bg-cv-btn-primary text-white' : 'text-cv-text-secondary hover:text-cv-text-primary'
                  )}
                >
                  {t.icon}
                  {t.label}
                </button>
              ))}
            </div>
            <Button size="sm" icon={<Plus size={14} />} onClick={() => setCreateOpen(true)}>
              New Deal
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard label="Open Pipeline" value={formatCurrency(forecast?.total_pipeline ?? 0, 'INR')} loading={loading} />
        <StatCard label="Weighted Forecast" value={formatCurrency(forecast?.total_weighted ?? 0, 'INR')} loading={loading} />
        <StatCard label="Closed Won" value={formatCurrency(forecast?.won_total ?? 0, 'INR')} loading={loading} />
      </div>

      {error ? (
        <ErrorState description={error} onRetry={() => void loadData()} />
      ) : view === 'board' ? (
        <KanbanBoard
          columns={columns}
          getItemId={(d) => String(d.id)}
          onMoveItem={(id, col) => void handleMove(id, col)}
          onCardClick={(d) => {
            setSelected(d);
            addRecentItem({ id: String(d.id), label: d.title, path: '/deals', kind: 'deal' });
          }}
          renderCard={(d) => (
            <div className="space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-cv-text-primary truncate">{d.title}</p>
                  <p className="text-xs text-cv-text-muted truncate">{d.company_name || 'Prospect'}</p>
                </div>
                <DealHealthRing score={d.health_score} size={34} />
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="font-mono font-semibold text-cv-text-primary">
                  {formatCurrency(d.value, d.currency)}
                </span>
                <span className="font-mono text-cv-text-muted">{d.probability}%</span>
              </div>

              {d.stage_warning && (
                <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-cv-warning-light text-cv-warning text-[11px] font-medium">
                  <AlertTriangle size={11} />
                  {d.stage_age_days}d in stage
                </div>
              )}
            </div>
          )}
        />
      ) : view === 'list' ? (
        <DataTable data={deals} columns={tableCols} keyField={(d) => d.id} loading={loading} onRowClick={setSelected} />
      ) : (
        <CalendarView
          events={deals
            .filter((d) => d.expected_close_date)
            .map((d) => ({
              id: d.id,
              title: `${d.title} (${formatCurrency(d.value, d.currency)})`,
              date: (d.expected_close_date || '').slice(0, 10),
              type: 'deadline',
            }))}
        />
      )}

      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.title}
        subtitle={selected?.company_name || 'Deal Inspector'}
      >
        {selected && (
          <div className="space-y-5">
            <div className="p-4 rounded-2xl bg-cv-primary-light border border-cv-primary-border">
              <p className="text-xs font-semibold uppercase tracking-wider text-cv-primary mb-1">
                Next Best Action
              </p>
              <p className="text-sm text-cv-text-primary">{selected.next_best_action}</p>
            </div>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between py-2 border-b border-cv-border">
                <span className="text-cv-text-muted">Deal Value</span>
                <span className="font-mono font-semibold">{formatCurrency(selected.value, selected.currency)}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-cv-border">
                <span className="text-cv-text-muted">Weighted</span>
                <span className="font-mono">{formatCurrency(selected.weighted_value, selected.currency)}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-cv-border">
                <span className="text-cv-text-muted">Stage Age</span>
                <span className="font-mono">{selected.stage_age_days} days</span>
              </div>
            </div>
            {selected.company_id && (
              <Button
                className="w-full"
                icon={<GitBranch size={14} />}
                onClick={() => navigate(`/clients/${selected.company_id}/thread`)}
              >
                Open Client Thread
              </Button>
            )}
          </div>
        )}
      </Drawer>

      <Modal isOpen={createOpen} onClose={() => setCreateOpen(false)} title="Create Deal">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await api.post('/deals', {
              title: form.title,
              value: Number(form.value) || 250000,
              stage: form.stage,
              currency: 'INR',
            });
            setCreateOpen(false);
            setForm({ title: '', value: '450000', stage: 'discovery' });
            pushToast({ title: 'Deal added to pipeline', variant: 'success' });
            void loadData();
          }}
          className="space-y-4"
        >
          <Input label="Deal Title" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <Input label="Value (INR)" type="number" required value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit">Create Deal</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
