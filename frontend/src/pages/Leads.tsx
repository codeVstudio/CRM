import { useEffect, useState, useMemo } from 'react';
import { useAuthStore } from '../store/auth';
import { Link, useNavigate } from 'react-router-dom';
import { 
  Target, 
  Search, 
  Building2, 
  ChevronRight, 
  Filter, 
  Sparkles
} from 'lucide-react';
import { Badge } from '../components/ui/Badge';
import { EmptyState } from '../components/ui/EmptyState';
import { API_BASE_URL } from '../lib/api';

export function Leads() {
  const { token, user } = useAuthStore();
  const navigate = useNavigate();
  const [leads, setLeads] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState('all');

  useEffect(() => {
    fetch(`${API_BASE_URL}/acquisition/leads`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(r => r.json())
      .then(data => {
        setLeads(Array.isArray(data) ? data : []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [token]);

  const filteredLeads = useMemo(() => {
    return leads.filter(l => {
      const matchesSearch = 
        l.business_name?.toLowerCase().includes(search.toLowerCase()) ||
        l.industry?.toLowerCase().includes(search.toLowerCase());
      const matchesStage = stageFilter === 'all' || l.acquisition_stage === stageFilter;
      return matchesSearch && matchesStage;
    });
  }, [leads, search, stageFilter]);

  if (!user?.is_admin) {
    return (
      <div className="p-12 text-center text-sm text-slate-400">
        Access Denied. Administrator privileges required.
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Prospect CRM Pipeline</h1>
          <p className="text-sm text-slate-500 mt-1">
            Qualify software engineering leads, analyze technical opportunities, and orchestrate outreach.
          </p>
        </div>

        <Link
          to="/acquisition"
          className="inline-flex items-center gap-2 px-3.5 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-xl text-xs font-semibold shadow-2xs transition-colors"
        >
          <Sparkles size={14} className="text-purple-600" />
          <span>Acquisition Hub</span>
        </Link>
      </div>

      {/* Control Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200/90 shadow-xs">
        <div className="relative flex-1 max-w-md">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search prospects by business name or industry..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-slate-50 hover:bg-slate-100/60 focus:bg-white border border-slate-200 focus:border-blue-500 rounded-xl text-xs text-slate-900 placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
          <span className="text-xs font-semibold text-slate-400 mr-1 flex items-center gap-1">
            <Filter size={13} />
            Stage:
          </span>
          {['all', 'discovered', 'researched', 'contacted', 'converted'].map((st) => (
            <button
              key={st}
              onClick={() => setStageFilter(st)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold capitalize transition-all shrink-0 ${
                stageFilter === st
                  ? 'bg-blue-600 text-white shadow-2xs'
                  : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Leads Table */}
      <div className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-xs">
        {loading ? (
          <div className="p-12 text-center text-sm text-slate-400">Loading prospects...</div>
        ) : filteredLeads.length === 0 ? (
          <EmptyState
            title="No prospects found"
            description="Run discovery or import prospect companies into the pipeline."
            icon={<Target size={24} />}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 font-semibold tracking-wider uppercase text-[10px] bg-slate-50/60">
                  <th className="py-3 px-5">PROSPECT COMPANY</th>
                  <th className="py-3 px-4">INDUSTRY</th>
                  <th className="py-3 px-4">PIPELINE STAGE</th>
                  <th className="py-3 px-5 text-right">ACTION</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-600">
                {filteredLeads.map((lead) => (
                  <tr
                    key={lead.id}
                    onClick={() => navigate(`/acquisition/leads/${lead.id}`)}
                    className="hover:bg-slate-50/70 cursor-pointer transition-colors group"
                  >
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center font-bold text-xs shrink-0 shadow-2xs border border-purple-100">
                          <Building2 size={16} />
                        </div>
                        <div>
                          <span className="font-semibold text-slate-900 group-hover:text-blue-600 transition-colors block text-sm">
                            {lead.business_name}
                          </span>
                          {lead.website_url && (
                            <span className="text-slate-400 text-xs block mt-0.5 truncate max-w-xs">
                              {lead.website_url}
                            </span>
                          )}
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 font-medium text-slate-700">
                      {lead.industry || 'General Industry'}
                    </td>

                    <td className="py-3.5 px-4">
                      <Badge variant={lead.acquisition_stage === 'converted' ? 'success' : 'primary'}>
                        {lead.acquisition_stage ? lead.acquisition_stage.toUpperCase() : 'NEW'}
                      </Badge>
                    </td>

                    <td className="py-3.5 px-5 text-right">
                      <div className="flex items-center justify-end text-blue-600 font-semibold group-hover:translate-x-1 transition-transform">
                        <span>Intelligence</span>
                        <ChevronRight size={15} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
