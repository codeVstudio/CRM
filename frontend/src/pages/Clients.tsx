import { useEffect, useState, useMemo } from 'react';
import { useAuthStore } from '../store/auth';
import { 
  Building2, 
  Search, 
  Globe, 
  Mail, 
  ExternalLink, 
  Briefcase,
  Users
} from 'lucide-react';
import { StatusBadge } from '../components/ui/Badge';
import { EmptyState } from '../components/ui/EmptyState';
import { API_BASE_URL } from '../lib/api';

export function Clients() {
  const { token } = useAuthStore();
  const [companies, setCompanies] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    fetchCompanies();
  }, []);

  const fetchCompanies = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/companies`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setCompanies(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const filteredCompanies = useMemo(() => {
    return companies.filter(c => {
      const matchesSearch = 
        c.name?.toLowerCase().includes(search.toLowerCase()) ||
        c.industry?.toLowerCase().includes(search.toLowerCase());
      const matchesFilter = filter === 'all' || c.status === filter;
      return matchesSearch && matchesFilter;
    });
  }, [companies, search, filter]);

  const activeCount = companies.filter(c => c.status === 'active').length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Client Directory</h1>
          <p className="text-sm text-slate-500 mt-1">
            Manage registered client accounts, business domains, and contract status.
          </p>
        </div>

        {/* Stats Summary */}
        <div className="flex items-center gap-3">
          <div className="bg-white border border-slate-200/90 px-3.5 py-1.5 rounded-xl shadow-2xs flex items-center gap-2">
            <span className="text-xs text-slate-500">Total Clients:</span>
            <span className="text-xs font-bold text-slate-900">{companies.length}</span>
          </div>
          <div className="bg-emerald-50 border border-emerald-200 px-3.5 py-1.5 rounded-xl shadow-2xs flex items-center gap-2">
            <span className="text-xs text-emerald-700">Active:</span>
            <span className="text-xs font-bold text-emerald-800">{activeCount}</span>
          </div>
        </div>
      </div>

      {/* Control Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200/90 shadow-xs">
        <div className="relative flex-1 max-w-md">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search clients by company name or industry..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-slate-50 hover:bg-slate-100/60 focus:bg-white border border-slate-200 focus:border-blue-500 rounded-xl text-xs text-slate-900 placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
          />
        </div>

        <div className="flex items-center gap-1.5">
          {['all', 'active', 'pending'].map((st) => (
            <button
              key={st}
              onClick={() => setFilter(st)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold capitalize transition-all ${
                filter === st
                  ? 'bg-blue-600 text-white shadow-2xs'
                  : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Client Directory Grid */}
      {loading ? (
        <div className="p-12 text-center text-sm text-slate-400">Loading client directory...</div>
      ) : filteredCompanies.length === 0 ? (
        <EmptyState
          title="No clients found"
          description="There are currently no registered clients matching your search."
          icon={<Building2 size={24} />}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredCompanies.map((c) => {
            const initials = c.name?.substring(0, 2).toUpperCase() || 'CO';
            return (
              <div
                key={c.id}
                className="bg-white border border-slate-200/90 p-5 rounded-2xl shadow-xs hover:border-slate-300 hover:shadow-sm transition-all duration-200 flex flex-col justify-between group"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center font-bold text-sm shadow-2xs border border-blue-100">
                        {initials}
                      </div>
                      <div>
                        <h3 className="text-base font-bold text-slate-900 group-hover:text-blue-600 transition-colors leading-tight">
                          {c.name}
                        </h3>
                        <span className="text-xs text-slate-500 mt-0.5 block">
                          {c.industry || 'Enterprise Client'}
                        </span>
                      </div>
                    </div>
                    <StatusBadge status={c.status || 'active'} />
                  </div>

                  {c.description && (
                    <p className="text-xs text-slate-600 mb-4 line-clamp-2 leading-relaxed">
                      {c.description}
                    </p>
                  )}

                  <div className="space-y-1.5 text-xs text-slate-500 pt-3 border-t border-slate-100">
                    {c.website && (
                      <div className="flex items-center gap-2">
                        <Globe size={14} className="text-slate-400 shrink-0" />
                        <a 
                          href={c.website.startsWith('http') ? c.website : `https://${c.website}`} 
                          target="_blank" 
                          rel="noreferrer" 
                          className="text-blue-600 hover:underline truncate inline-flex items-center gap-1"
                        >
                          {c.website.replace(/^https?:\/\//, '')}
                          <ExternalLink size={10} />
                        </a>
                      </div>
                    )}
                    {c.contact_name && (
                      <div className="flex items-center gap-2">
                        <Users size={14} className="text-slate-400 shrink-0" />
                        <span className="truncate">{c.contact_name}</span>
                      </div>
                    )}
                    {c.contact_email && (
                      <div className="flex items-center gap-2">
                        <Mail size={14} className="text-slate-400 shrink-0" />
                        <span className="truncate">{c.contact_email}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="text-slate-400 text-[11px]">Client ID: #{c.id}</span>
                  <button className="text-blue-600 font-semibold hover:text-blue-700 flex items-center gap-1">
                    <Briefcase size={13} />
                    View Projects
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
