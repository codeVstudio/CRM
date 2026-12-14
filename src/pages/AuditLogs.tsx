import { useEffect, useState } from 'react';
import { useAuthStore } from '../store/auth';
import { CompanySelector } from '../components/ui/CompanySelector';
import { 
  ShieldCheck, 
  Clock, 
  User
} from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { API_BASE_URL } from '../lib/api';

export function AuditLogs() {
  const { token, user } = useAuthStore();
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCompanyId, setSelectedCompanyId] = useState<number | undefined>(user?.company_id);

  const activeCompanyId = user?.is_admin ? selectedCompanyId : user?.company_id;

  useEffect(() => {
    fetchLogs();
  }, [activeCompanyId]);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const url = activeCompanyId
        ? `${API_BASE_URL}/audit-logs?company_id=${activeCompanyId}`
        : `${API_BASE_URL}/audit-logs`;
        
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setLogs(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 pb-10">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Audit Logs & Security Events</h1>
        <p className="text-sm text-slate-500 mt-1">
          Immutable audit trail of authentication events, permission alterations, and resource state transitions.
        </p>
      </div>
      
      <CompanySelector 
        selectedId={selectedCompanyId} 
        onSelect={(id) => setSelectedCompanyId(id)} 
      />
      
      {user?.is_admin && !selectedCompanyId && (
        <div className="text-xs font-medium text-slate-500 bg-white border border-slate-200/80 px-4 py-2.5 rounded-xl shadow-2xs flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-blue-500" />
          <span>Showing global enterprise security audit trail. Filter by company for localized logs.</span>
        </div>
      )}

      <div className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-xs">
        {loading ? (
          <div className="p-12 text-center text-sm text-slate-400">Loading audit trail...</div>
        ) : logs.length === 0 ? (
          <EmptyState
            title="No audit events found"
            description="System activity and security events will be automatically logged here."
            icon={<ShieldCheck size={24} />}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 font-semibold tracking-wider uppercase text-[10px] bg-slate-50/60">
                  <th className="py-3 px-5">ACTION</th>
                  <th className="py-3 px-4">RESOURCE / ENTITY</th>
                  <th className="py-3 px-4">ACTOR</th>
                  <th className="py-3 px-5 text-right">TIMESTAMP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-600">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-5 font-semibold text-slate-900">
                      <div className="flex items-center gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
                        <span>{log.action}</span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 font-mono text-[11px] text-slate-500">
                      {log.resource_type || 'System'}
                    </td>

                    <td className="py-3.5 px-4 text-slate-700">
                      <div className="flex items-center gap-1.5">
                        <User size={13} className="text-slate-400" />
                        <span>User #{log.user_id || 'System'}</span>
                      </div>
                    </td>

                    <td className="py-3.5 px-5 text-right text-slate-400">
                      <div className="flex items-center justify-end gap-1.5">
                        <Clock size={13} className="text-slate-400" />
                        <span>{new Date(log.created_at).toLocaleString()}</span>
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
