import { useEffect, useState } from 'react';
import { useAuthStore } from '../store/auth';
import { CompanySelector } from '../components/ui/CompanySelector';
import { 
  Users, 
  Mail 
} from 'lucide-react';
import { StatusBadge } from '../components/ui/Badge';
import { EmptyState } from '../components/ui/EmptyState';
import { API_BASE_URL } from '../lib/api';

export function Team() {
  const { token, user } = useAuthStore();
  const [team, setTeam] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCompanyId, setSelectedCompanyId] = useState<number | undefined>(user?.company_id);

  const activeCompanyId = user?.is_admin ? selectedCompanyId : user?.company_id;

  useEffect(() => {
    if (activeCompanyId) fetchTeam();
    else {
      setTeam([]);
      setLoading(false);
    }
  }, [activeCompanyId]);

  const fetchTeam = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/team?company_id=${activeCompanyId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setTeam(Array.isArray(data) ? data : []);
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Team Members</h1>
          <p className="text-sm text-slate-500 mt-1">
            Authorized personnel, project leads, and stakeholders with workspace access.
          </p>
        </div>
      </div>

      <CompanySelector selectedId={selectedCompanyId} onSelect={setSelectedCompanyId} />

      {!activeCompanyId && user?.is_admin ? (
        <EmptyState
          title="Select a company workspace"
          description="Select a client company above to inspect their assigned collaborators and staff."
          icon={<Users size={24} />}
        />
      ) : loading ? (
        <div className="p-12 text-center text-sm text-slate-400">Loading team members...</div>
      ) : team.length === 0 ? (
        <EmptyState
          title="No team members assigned"
          description="There are currently no team members or collaborators registered under this workspace."
          icon={<Users size={24} />}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {team.map((member) => {
            const initials = member.name ? member.name.substring(0, 2).toUpperCase() : 'U';
            return (
              <div
                key={member.id}
                className="bg-white border border-slate-200/90 p-5 rounded-2xl shadow-xs hover:border-slate-300 hover:shadow-sm transition-all flex flex-col justify-between group"
              >
                <div>
                  <div className="flex items-center justify-between gap-3 mb-4">
                    <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 font-bold flex items-center justify-center text-sm shadow-2xs">
                      {initials}
                    </div>
                    <StatusBadge status={member.status || 'active'} />
                  </div>

                  <h3 className="text-base font-bold text-slate-900 group-hover:text-blue-600 transition-colors leading-tight">
                    {member.name}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {member.is_admin ? 'Workspace Administrator' : 'Project Collaborator'}
                  </p>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center gap-2 text-xs text-slate-500">
                    <Mail size={14} className="text-slate-400 shrink-0" />
                    <span className="truncate">{member.email}</span>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-400">
                  <span className="text-[11px]">User ID: #{member.id}</span>
                  <span className="text-[11px]">
                    Joined {new Date(member.created_at).toLocaleDateString()}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
