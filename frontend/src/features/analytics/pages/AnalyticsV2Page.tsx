import { useEffect, useState, useCallback } from 'react';
import { Download, Printer } from 'lucide-react';
import { api, API_BASE_URL } from '@/lib/api';
import { formatCurrency } from '@/lib/formatters';
import { PageHeader } from '@/components/layout';
import { BarChart, DonutChart, FunnelChart } from '@/components/charts';
import { Button, StatCard } from '@/components/ui';
import { ErrorState } from '@/components/feedback';

interface AnalyticsOverview {
  win_rate: number;
  pipeline_velocity_days: number;
  weighted_forecast: number;
  revenue_realized: number;
  conversion_by_source: Array<{ label: string; value: number }>;
  funnel: Array<{ label: string; value: number }>;
  project_profitability: Array<{ project: string; budget: number; actual_cost: number; margin: number }>;
}

export function AnalyticsV2Page() {
  const [data, setData] = useState<AnalyticsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<AnalyticsOverview>('/analytics-v2/overview');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load analytics');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const exportCsv = async () => {
    const token = localStorage.getItem('token');
    const res = await fetch(`${API_BASE_URL}/analytics-v2/export-csv`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'codevstudio-pipeline-report.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 pb-8">
      <PageHeader
        title="Reports & Revenue Forecast"
        subtitle="Pipeline velocity, conversion by source, win rate, weighted forecast, and project profitability."
        actions={
          <>
            <Button variant="outline" size="sm" icon={<Download size={14} />} onClick={() => void exportCsv()}>
              Export CSV
            </Button>
            <Button size="sm" icon={<Printer size={14} />} onClick={() => window.print()}>
              Export PDF
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Win Rate" value={`${data?.win_rate ?? 0}%`} loading={loading} />
        <StatCard label="Pipeline Velocity" value={`${data?.pipeline_velocity_days ?? 18}d`} loading={loading} />
        <StatCard label="Weighted Forecast" value={formatCurrency(data?.weighted_forecast ?? 0, 'INR')} loading={loading} />
        <StatCard label="Revenue Realized" value={formatCurrency(data?.revenue_realized ?? 0, 'INR')} loading={loading} />
      </div>

      {error ? (
        <ErrorState description={error} onRetry={() => void loadData()} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="cv-card p-6 space-y-4">
            <h3 className="text-base font-semibold text-cv-text-primary">Pipeline Funnel</h3>
            <FunnelChart data={data?.funnel || []} />
          </div>

          <div className="cv-card p-6 space-y-4">
            <h3 className="text-base font-semibold text-cv-text-primary">Leads by Source</h3>
            <DonutChart data={data?.conversion_by_source || []} centerLabel="Sources" />
          </div>

          <div className="cv-card p-6 space-y-4 lg:col-span-2">
            <h3 className="text-base font-semibold text-cv-text-primary">Project Margin (INR)</h3>
            <BarChart
              data={(data?.project_profitability || []).map((p) => ({
                label: p.project.slice(0, 14),
                value: Math.max(0, Math.round(p.margin / 1000)),
              }))}
            />
          </div>
        </div>
      )}
    </div>
  );
}
