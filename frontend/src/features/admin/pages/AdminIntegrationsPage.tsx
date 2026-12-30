import { useCallback, useEffect, useState } from 'react';
import { Cloud, GitBranch, Mail, RefreshCw, ShieldCheck } from 'lucide-react';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/layout';
import { Badge, Button, Skeleton } from '@/components/ui';
import { ErrorState } from '@/components/feedback';

interface IntegrationStatusItem {
  key: string;
  name: string;
  configured: boolean;
  detail: string;
  env_keys: string[];
}

function integrationIcon(key: string): React.ReactNode {
  switch (key) {
    case 'smtp':
      return <Mail size={18} className="text-cv-primary" />;
    case 'github':
      return <GitBranch size={18} className="text-cv-primary" />;
    case 'nextcloud':
      return <Cloud size={18} className="text-cv-primary" />;
    default:
      return <ShieldCheck size={18} className="text-cv-primary" />;
  }
}

export function AdminIntegrationsPage() {
  const [items, setItems] = useState<IntegrationStatusItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<IntegrationStatusItem[]>('/admin/integrations/status');
      setItems(Array.isArray(res) ? res : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load integration status');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Integrations"
        subtitle="Live server-side configuration health for email, GitHub verification, Nextcloud storage, and authentication."
        actions={
          <Button variant="outline" size="sm" icon={<RefreshCw size={14} />} onClick={() => void load()}>
            Refresh
          </Button>
        }
      />

      {error ? (
        <ErrorState description={error} onRetry={() => void load()} />
      ) : loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="cv-card rounded-2xl p-6">
              <Skeleton className="h-24 w-full" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {items.map((it) => (
            <section key={it.key} className="cv-card rounded-2xl p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="w-10 h-10 rounded-xl bg-cv-primary-light flex items-center justify-center shrink-0">
                    {integrationIcon(it.key)}
                  </span>
                  <div>
                    <h3 className="text-base font-semibold text-cv-text-primary">{it.name}</h3>
                    <p className="text-xs text-cv-text-muted mt-0.5">{it.detail}</p>
                  </div>
                </div>
                <Badge variant={it.configured ? 'success' : 'warning'}>
                  {it.configured ? 'Connected' : 'Not Configured'}
                </Badge>
              </div>
              <div className="pt-3 border-t border-cv-border/60 flex flex-wrap gap-1.5">
                {it.env_keys.map((k) => (
                  <span
                    key={k}
                    className="px-2 py-0.5 rounded-md font-mono text-[10px] bg-cv-surface-subtle border border-cv-border text-cv-text-secondary"
                  >
                    {k}
                  </span>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
