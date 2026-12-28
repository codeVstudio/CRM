import { useEffect, useState, useCallback } from 'react';
import { CheckCircle2, CreditCard, Send } from 'lucide-react';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/formatters';
import { PageHeader } from '@/components/layout';
import { Logo } from '@/components/brand';
import { Button, Card, CardContent, StatusBadge, useToastStore } from '@/components/ui';
import { ErrorState, LoadingScreen } from '@/components/feedback';

interface PortalOverview {
  company?: { id: number; name: string; industry?: string };
  projects: Array<{ id: number; name: string; status: string; health?: string }>;
  milestones: Array<{ id: number; name: string; amount?: number; status: string; approved_by_client?: boolean }>;
  invoices: Array<{ id: number; invoice_number: string; total_amount: number; currency?: string; status: string }>;
  files: Array<{ id: number; filename: string; file_url: string }>;
  messages: Array<{ id: number; content: string; created_at: string }>;
}

export function ClientPortalPage() {
  const pushToast = useToastStore((s) => s.push);
  const [data, setData] = useState<PortalOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [msgText, setMsgText] = useState('');

  const loadPortal = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<PortalOverview>('/client-portal/overview');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load client portal');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPortal();
  }, [loadPortal]);

  if (loading) return <LoadingScreen message="Loading Client Portal..." />;
  if (error || !data) return <ErrorState description={error || 'Portal unavailable'} onRetry={() => void loadPortal()} />;

  return (
    <div className="space-y-6 pb-8">
      <div className="cv-glass-strong rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <Logo variant="full" size="md" />
        <div className="text-right">
          <p className="text-xs uppercase tracking-wider text-cv-text-muted">Client Workspace</p>
          <p className="text-base font-semibold text-cv-text-primary">{data.company?.name || 'Acme Corp India'}</p>
        </div>
      </div>

      <PageHeader title="Client Portal" subtitle="Track live engineering milestones, approve deliverables, pay GST invoices, and message your codeVstudio squad." />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="cv-card">
          <CardContent className="space-y-4">
            <h2 className="text-base font-semibold text-cv-text-primary">Milestones & Approvals</h2>
            {data.milestones.length === 0 ? (
              <p className="text-xs text-cv-text-muted">No milestones yet.</p>
            ) : (
              <div className="space-y-2.5">
                {data.milestones.map((m) => (
                  <div key={m.id} className="p-3 rounded-xl bg-cv-surface-subtle border border-cv-border flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium">{m.name}</p>
                      <p className="text-xs font-mono text-cv-text-muted">{formatCurrency(m.amount || 0, 'INR')}</p>
                    </div>
                    {m.approved_by_client ? (
                      <StatusBadge status="approved" />
                    ) : (
                      <Button
                        size="sm"
                        icon={<CheckCircle2 size={13} />}
                        onClick={async () => {
                          await api.post(`/projects-v2/milestones/${m.id}/approve`);
                          pushToast({ title: `Approved ${m.name}`, variant: 'success' });
                          void loadPortal();
                        }}
                      >
                        Approve
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="cv-card">
          <CardContent className="space-y-4">
            <h2 className="text-base font-semibold text-cv-text-primary">Invoices</h2>
            {data.invoices.length === 0 ? (
              <p className="text-xs text-cv-text-muted">No invoices issued yet.</p>
            ) : (
              <div className="space-y-2.5">
                {data.invoices.map((inv) => (
                  <div key={inv.id} className="p-3 rounded-xl bg-cv-surface-subtle border border-cv-border flex items-center justify-between gap-3">
                    <div>
                      <p className="font-mono text-sm font-semibold">{inv.invoice_number}</p>
                      <p className="text-xs font-mono text-cv-text-muted">{formatCurrency(inv.total_amount, inv.currency || 'INR')}</p>
                    </div>
                    {inv.status === 'paid' ? (
                      <StatusBadge status="paid" />
                    ) : (
                      <Button
                        size="sm"
                        icon={<CreditCard size={13} />}
                        onClick={async () => {
                          await api.post(`/finance-v2/invoices/${inv.id}/pay`);
                          pushToast({ title: `Payment recorded for ${inv.invoice_number}`, variant: 'success' });
                          void loadPortal();
                        }}
                      >
                        Pay Now
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="cv-card">
        <CardContent className="space-y-4">
          <h2 className="text-base font-semibold text-cv-text-primary">Direct Message to Team</h2>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!msgText.trim() || !data.company) return;
              await api.post('/messages', { content: msgText.trim(), company_id: data.company.id });
              setMsgText('');
              pushToast({ title: 'Message sent to squad', variant: 'success' });
              void loadPortal();
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={msgText}
              onChange={(e) => setMsgText(e.target.value)}
              placeholder="Ask your PM or engineering team..."
              className="flex-1 px-3.5 py-2 text-sm rounded-xl border border-cv-border bg-cv-surface-subtle focus:outline-none focus:border-cv-primary"
            />
            <Button type="submit" size="sm" icon={<Send size={13} />}>Send</Button>
          </form>
          <div className="space-y-2">
            {data.messages.slice(0, 5).map((m) => (
              <div key={m.id} className="p-2.5 rounded-xl bg-cv-surface-subtle text-xs text-cv-text-primary">
                {m.content}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
