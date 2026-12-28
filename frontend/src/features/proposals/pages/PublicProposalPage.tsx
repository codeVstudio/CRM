import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/formatters';
import { Wallpaper, Logo } from '@/components/brand';
import { StatusBadge } from '@/components/ui';

interface PublicProposalData {
  id: number;
  title: string;
  company_name: string;
  version: number;
  status: string;
  currency: string;
  content?: string;
  line_items: Array<{ description: string; qty: number; unit_price: number }>;
  milestones: Array<{ title: string; amount: number }>;
  total_amount: number;
  signed_by?: string;
}

export function PublicProposalPage() {
  const { token } = useParams<{ token: string }>();
  const [data, setData] = useState<PublicProposalData | null>(null);

  useEffect(() => {
    if (!token) return;
    api
      .get<PublicProposalData>(`/public/proposal/${token}`, { skipAuth: true })
      .then(setData)
      .catch(() => {});
  }, [token]);

  return (
    <div className="relative min-h-screen flex items-center justify-center p-4">
      <Wallpaper />
      <div className="relative z-10 w-full max-w-2xl cv-glass-strong rounded-3xl p-8 space-y-6">
        <div className="flex items-center justify-between">
          <Logo variant="full" size="md" />
          {data && <StatusBadge status={data.status} />}
        </div>

        {!data ? (
          <p className="text-sm text-cv-text-muted">Loading proposal...</p>
        ) : (
          <div className="space-y-5">
            <div>
              <p className="text-xs font-mono text-cv-text-muted">
                Prepared for {data.company_name} · v{data.version}
              </p>
              <h1 className="text-2xl font-editorial font-semibold text-cv-text-primary mt-1">
                {data.title}
              </h1>
              {data.content && <p className="text-sm text-cv-text-secondary mt-2">{data.content}</p>}
            </div>

            <div className="rounded-2xl border border-cv-border p-4 space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-cv-text-muted">Line Items</p>
              {data.line_items.map((li, i) => (
                <div key={i} className="flex justify-between text-sm py-1.5 border-b border-cv-border last:border-0">
                  <span>{li.description}</span>
                  <span className="font-mono font-semibold">{formatCurrency(li.qty * li.unit_price, data.currency)}</span>
                </div>
              ))}
              <div className="flex justify-between pt-2 text-base font-bold">
                <span>Total</span>
                <span className="font-mono text-cv-primary">{formatCurrency(data.total_amount, data.currency)}</span>
              </div>
            </div>

            {data.signed_by && (
              <div className="p-3 rounded-xl bg-cv-success-light text-cv-success text-xs font-medium flex items-center gap-2">
                <CheckCircle2 size={15} />
                E-Signed by {data.signed_by}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
