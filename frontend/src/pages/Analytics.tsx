import { useEffect, useState } from 'react';
import { useAuthStore } from '../store/auth';
import { CompanySelector } from '../components/ui/CompanySelector';
import { 
  BarChart3, 
  Briefcase, 
  FileText, 
  CheckCircle2, 
  Users, 
  Receipt,
  PieChart
} from 'lucide-react';
import { MetricCard } from '../components/ui/MetricCard';
import { Card, CardHeader, CardContent } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { API_BASE_URL } from '../lib/api';

export function Analytics() {
  const { token, user } = useAuthStore();
  const [metrics, setMetrics] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [selectedCompanyId, setSelectedCompanyId] = useState<number | undefined>(user?.company_id);

  const activeCompanyId = user?.is_admin ? selectedCompanyId : user?.company_id;

  useEffect(() => {
    fetchMetrics();
  }, [activeCompanyId]);

  const fetchMetrics = async () => {
    setLoading(true);
    try {
      const url = activeCompanyId 
        ? `${API_BASE_URL}/analytics?company_id=${activeCompanyId}`
        : `${API_BASE_URL}/analytics`;
        
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        setMetrics(await res.json());
      }
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (cents: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0
    }).format(cents / 100);
  };

  const hasAnyData = metrics && (
    (metrics.total_projects || 0) > 0 ||
    (metrics.total_briefs || 0) > 0 ||
    (metrics.total_invoices_paid || 0) > 0 ||
    (metrics.total_revenue_cents || 0) > 0
  );

  return (
    <div className="space-y-6 pb-10">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Business Analytics & Intelligence</h1>
        <p className="text-sm text-slate-500 mt-1">
          Quantitative performance metrics, project throughput, and financial settlement velocity.
        </p>
      </div>

      <CompanySelector 
        selectedId={selectedCompanyId} 
        onSelect={(id) => setSelectedCompanyId(id)} 
      />
      
      {user?.is_admin && !selectedCompanyId && (
        <div className="text-xs font-medium text-slate-500 bg-white border border-slate-200/80 px-4 py-2.5 rounded-xl shadow-2xs flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-blue-500" />
          <span>Displaying global organizational statistics. Select a client company above for filtered metrics.</span>
        </div>
      )}

      {loading ? (
        <div className="p-12 text-center text-sm text-slate-400">Loading business metrics...</div>
      ) : !metrics ? (
        <div className="p-12 text-center text-sm text-slate-400">Unable to load analytics metrics.</div>
      ) : (
        <>
          {/* Top 4 KPI Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <MetricCard
              title="Total Revenue Collected"
              value={formatCurrency(metrics.total_revenue_cents || 0)}
              icon={<Receipt size={20} />}
              color="emerald"
            />
            <MetricCard
              title="Total Projects"
              value={metrics.total_projects || 0}
              icon={<Briefcase size={20} />}
              color="blue"
            />
            <MetricCard
              title="Project Briefs"
              value={metrics.total_briefs || 0}
              icon={<FileText size={20} />}
              color="purple"
            />
            <MetricCard
              title="Active Collaborators"
              value={metrics.active_users || 0}
              icon={<Users size={20} />}
              color="amber"
            />
          </div>

          {/* Detailed Analytics Breakdown Grid */}
          {!hasAnyData ? (
            <EmptyState
              title="No operational data to analyze"
              description="Analytics charts and delivery velocity will populate once projects, briefs, and invoices are created."
              icon={<BarChart3 size={24} />}
            />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Project Throughput Card */}
              <Card>
                <CardHeader
                  title="Operational Throughput"
                  subtitle="Project and milestone completion velocity"
                  icon={<BarChart3 size={18} />}
                />
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs font-semibold">
                      <span className="text-slate-700">Active Projects Count</span>
                      <span className="text-blue-600">{metrics.total_projects || 0} projects</span>
                    </div>
                  </div>

                  <div className="space-y-2 pt-2 border-t border-slate-100">
                    <div className="flex justify-between text-xs font-semibold">
                      <span className="text-slate-700">Submitted Requirement Briefs</span>
                      <span className="text-emerald-600">{metrics.total_briefs || 0} briefs</span>
                    </div>
                  </div>

                  <div className="space-y-2 pt-2 border-t border-slate-100">
                    <div className="flex justify-between text-xs font-semibold">
                      <span className="text-slate-700">Paid Invoices</span>
                      <span className="text-purple-600">{metrics.total_invoices_paid || 0} settled</span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Invoicing & Commercials Breakdown */}
              <Card>
                <CardHeader
                  title="Commercial Settlement"
                  subtitle="Financial reconciliation overview"
                  icon={<PieChart size={18} />}
                />
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between p-3.5 bg-slate-50/70 rounded-xl border border-slate-100">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold text-xs">
                        <CheckCircle2 size={16} />
                      </div>
                      <div>
                        <span className="text-xs font-semibold text-slate-800 block">Invoices Paid</span>
                        <span className="text-[11px] text-slate-400">Successfully settled</span>
                      </div>
                    </div>
                    <span className="text-sm font-bold text-emerald-700">
                      {metrics.total_invoices_paid || 0} paid
                    </span>
                  </div>

                  <div className="flex items-center justify-between p-3.5 bg-slate-50/70 rounded-xl border border-slate-100">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center font-bold text-xs">
                        <Receipt size={16} />
                      </div>
                      <div>
                        <span className="text-xs font-semibold text-slate-800 block">Total Volume</span>
                        <span className="text-[11px] text-slate-400">Total remittance value</span>
                      </div>
                    </div>
                    <span className="text-sm font-bold text-slate-900">
                      {formatCurrency(metrics.total_revenue_cents || 0)}
                    </span>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </>
      )}
    </div>
  );
}
