import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Sparkles,
  AlertTriangle,
  Clock,
  Receipt,
  UserPlus,
  ArrowRight,
  GitBranch,
  CheckCircle2,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth';
import { ComposerBar } from '@/components/ai';
import { StatCard, Drawer, DealHealthRing, Button, Skeleton, useToastStore } from '@/components/ui';
import { ErrorState } from '@/components/feedback';
import { cn } from '@/lib/utils';

interface PulseFeedItem {
  id: string;
  category: 'followup' | 'overdue' | 'at_risk' | 'invoice' | 'new_lead';
  title: string;
  client: string;
  client_id: number;
  meta: string;
  health_score?: number;
  next_best_action: string;
  action_label: string;
  target_path: string;
}

interface PulseResponse {
  greeting_name: string;
  items: PulseFeedItem[];
  summary: {
    open_deals: number;
    open_tasks: number;
    pending_invoices: number;
    new_leads: number;
  };
}

const catConfig: Record<PulseFeedItem['category'], { label: string; icon: React.ReactNode; pill: string }> = {
  at_risk: {
    label: 'Deal at Risk',
    icon: <AlertTriangle size={13} />,
    pill: 'bg-cv-danger-light text-cv-danger border-cv-danger/25',
  },
  overdue: {
    label: 'Task Due',
    icon: <Clock size={13} />,
    pill: 'bg-cv-warning-light text-cv-warning border-cv-warning/25',
  },
  invoice: {
    label: 'Invoice Due',
    icon: <Receipt size={13} />,
    pill: 'bg-cv-warning-light text-cv-warning border-cv-warning/25',
  },
  followup: {
    label: 'Follow-up',
    icon: <Clock size={13} />,
    pill: 'bg-cv-primary-light text-cv-primary border-cv-primary-border',
  },
  new_lead: {
    label: 'New Lead',
    icon: <UserPlus size={13} />,
    pill: 'bg-cv-success-light text-cv-success border-cv-success/25',
  },
};

export function PulseHomePage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const pushToast = useToastStore((s) => s.push);

  const [data, setData] = useState<PulseResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<PulseFeedItem | null>(null);
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);

  const loadPulse = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<PulseResponse>('/home/pulse');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load Pulse');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPulse();
  }, [loadPulse]);

  const items = (data?.items || []).filter((i) => !dismissedIds.includes(i.id));
  const firstName = data?.greeting_name || user?.name?.split(' ')[0] || 'Studio';

  return (
    <div className="space-y-8 pb-8">
      {/* Claude-style centered greeting + composer bar */}
      <section className="pt-4 pb-2 text-center space-y-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full cv-glass text-xs font-medium text-cv-primary">
            <Sparkles size={13} />
            <span>codeVstudio Pulse</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-editorial font-semibold text-cv-text-primary">
            Good to see you, {firstName}.
          </h1>
          <p className="text-sm text-cv-text-secondary max-w-lg mx-auto">
            Your agency focus feed — deals at risk, due invoices, tasks, and next-best actions in one quiet workspace.
          </p>
        </div>

        <ComposerBar />
      </section>

      {/* Live Summary KPIs */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Open Deals"
          value={data?.summary.open_deals ?? 0}
          loading={loading}
          onClick={() => navigate('/deals')}
        />
        <StatCard
          label="Open Tasks"
          value={data?.summary.open_tasks ?? 0}
          loading={loading}
          onClick={() => navigate('/tasks')}
        />
        <StatCard
          label="Invoices Due"
          value={data?.summary.pending_invoices ?? 0}
          loading={loading}
          onClick={() => navigate('/finance')}
        />
        <StatCard
          label="New Leads"
          value={data?.summary.new_leads ?? 0}
          loading={loading}
          onClick={() => navigate('/leads')}
        />
      </section>

      {/* Focus Feed */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-editorial font-semibold text-cv-text-primary">
              Today&apos;s Focus Feed
            </h2>
            <p className="text-xs text-cv-text-muted">
              Click any item to inspect & act without losing your place.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            icon={<GitBranch size={14} />}
            onClick={() => navigate('/clients/1/thread')}
          >
            Open Client Thread
          </Button>
        </div>

        {error ? (
          <ErrorState description={error} onRetry={() => void loadPulse()} />
        ) : loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="cv-card p-5 space-y-3">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="cv-card p-10 text-center space-y-2">
            <CheckCircle2 size={28} className="mx-auto text-cv-success" />
            <p className="text-sm font-semibold text-cv-text-primary">All caught up for today</p>
            <p className="text-xs text-cv-text-muted">No overdue tasks, stalled deals, or due invoices.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {items.map((item) => {
              const cfg = catConfig[item.category];
              return (
                <div
                  key={item.id}
                  onClick={() => setSelected(item)}
                  className="cv-card p-5 cursor-pointer flex flex-col justify-between gap-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1.5 min-w-0">
                      <span
                        className={cn(
                          'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium border',
                          cfg.pill
                        )}
                      >
                        {cfg.icon}
                        {cfg.label}
                      </span>
                      <h3 className="text-sm font-semibold text-cv-text-primary truncate pt-0.5">
                        {item.title}
                      </h3>
                      <p className="text-xs text-cv-text-muted">
                        {item.client} · <span className="font-mono">{item.meta}</span>
                      </p>
                    </div>
                    {typeof item.health_score === 'number' && (
                      <DealHealthRing score={item.health_score} size={40} />
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-3 border-t border-cv-border">
                    <p className="text-xs text-cv-text-secondary truncate">
                      <span className="font-semibold text-cv-primary">Next:</span>{' '}
                      {item.next_best_action}
                    </p>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(item.target_path);
                      }}
                      className="inline-flex items-center gap-1 text-xs font-medium text-cv-primary hover:underline shrink-0 cursor-pointer"
                    >
                      {item.action_label}
                      <ArrowRight size={12} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.title}
        subtitle={selected?.client}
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
                <span className="text-cv-text-muted">Details</span>
                <span className="font-mono text-cv-text-primary">{selected.meta}</span>
              </div>
              {typeof selected.health_score === 'number' && (
                <div className="flex justify-between items-center py-2 border-b border-cv-border">
                  <span className="text-cv-text-muted">Health Score</span>
                  <DealHealthRing score={selected.health_score} showLabel />
                </div>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button className="flex-1" onClick={() => navigate(selected.target_path)}>
                {selected.action_label}
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setDismissedIds((prev) => [...prev, selected.id]);
                  setSelected(null);
                  pushToast({ title: 'Marked complete', variant: 'success' });
                }}
              >
                Done
              </Button>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
