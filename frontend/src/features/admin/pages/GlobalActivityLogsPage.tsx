import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Briefcase,
  GitCommitHorizontal,
  IndianRupee,
  RefreshCw,
  Search,
  ShieldCheck,
  Target,
  UserCheck,
} from 'lucide-react';
import { api } from '@/lib/api';
import { formatRelativeTime } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import { PageHeader } from '@/components/layout';
import { Badge, Button, Skeleton, type BadgeVariant } from '@/components/ui';
import { EmptyState, ErrorState } from '@/components/feedback';

interface GlobalActivityItem {
  id: string;
  module: string;
  actor_name: string;
  action: string;
  summary: string;
  created_at: string;
}

const MODULE_FILTERS = [
  { id: 'all', label: 'All Panels' },
  { id: 'projects', label: 'Projects & Tasks' },
  { id: 'standup', label: 'Daily Standups' },
  { id: 'hr', label: 'HR & People' },
  { id: 'crm', label: 'CRM & Sales' },
  { id: 'finance', label: 'Finance' },
  { id: 'admin', label: 'Admin' },
];

function moduleMeta(mod: string): { variant: BadgeVariant; icon: React.ReactNode } {
  const m = mod.toLowerCase();
  if (m.includes('standup')) return { variant: 'success', icon: <GitCommitHorizontal size={15} /> };
  if (m.includes('hr')) return { variant: 'warning', icon: <UserCheck size={15} /> };
  if (m.includes('project')) return { variant: 'primary', icon: <Briefcase size={15} /> };
  if (m.includes('crm')) return { variant: 'primary', icon: <Target size={15} /> };
  if (m.includes('finance')) return { variant: 'success', icon: <IndianRupee size={15} /> };
  if (m.includes('admin')) return { variant: 'neutral', icon: <ShieldCheck size={15} /> };
  return { variant: 'neutral', icon: <Activity size={15} /> };
}

export function GlobalActivityLogsPage() {
  const [items, setItems] = useState<GlobalActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [moduleFilter, setModuleFilter] = useState('all');
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<GlobalActivityItem[]>('/admin/global-activity-logs?limit=150');
      setItems(Array.isArray(res) ? res : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load activity logs');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (moduleFilter !== 'all' && !item.module.toLowerCase().includes(moduleFilter)) {
        return false;
      }
      if (!q) return true;
      return (
        item.actor_name.toLowerCase().includes(q) ||
        item.action.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.module.toLowerCase().includes(q)
      );
    });
  }, [items, moduleFilter, search]);

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Activity Logs"
        subtitle="Unified chronological feed across HR, Projects, Daily Standups, CRM & Sales, Finance, and Admin."
        actions={
          <Button variant="outline" size="sm" icon={<RefreshCw size={14} />} onClick={() => void load()}>
            Refresh
          </Button>
        }
      />

      <div className="cv-card rounded-2xl p-4 space-y-3">
        <div className="relative w-full lg:max-w-sm">
          <Search
            size={15}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-cv-text-muted"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search actor, action, or summary..."
            className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-cv-border bg-cv-surface-subtle text-xs text-cv-text-primary placeholder:text-cv-text-muted focus:outline-none focus:border-cv-primary"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {MODULE_FILTERS.map((pill) => (
            <button
              key={pill.id}
              type="button"
              onClick={() => setModuleFilter(pill.id)}
              className={cn(
                'px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-colors whitespace-nowrap',
                moduleFilter === pill.id
                  ? 'bg-cv-btn-primary text-white'
                  : 'bg-cv-surface-subtle text-cv-text-secondary border border-cv-border hover:bg-cv-surface-hover'
              )}
            >
              {pill.label}
            </button>
          ))}
        </div>
      </div>

      {error ? (
        <ErrorState description={error} onRetry={() => void load()} />
      ) : loading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="cv-card rounded-2xl p-4">
              <Skeleton className="h-10 w-full" />
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="cv-card rounded-2xl p-10">
          <EmptyState
            icon={<Activity size={26} />}
            title="No matching activity logs"
            description="Activity across your workspace will appear here automatically."
          />
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((item) => {
            const meta = moduleMeta(item.module);
            return (
              <div key={item.id} className="cv-card rounded-2xl p-4 flex items-start justify-between gap-4">
                <div className="flex items-start gap-3 min-w-0">
                  <span className="p-2 rounded-xl bg-cv-primary-light text-cv-primary shrink-0">
                    {meta.icon}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-cv-text-primary">{item.actor_name}</span>
                      <Badge variant={meta.variant}>{item.module}</Badge>
                      <span className="text-[11px] font-mono text-cv-text-muted">{item.action}</span>
                    </div>
                    <p className="text-xs text-cv-text-secondary mt-0.5 break-words">{item.summary}</p>
                  </div>
                </div>
                <span className="text-[11px] font-mono text-cv-text-muted shrink-0">
                  {formatRelativeTime(item.created_at)}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
