import { useEffect, useState } from 'react';
import { useAuthStore } from '../../store/auth';
import { Building2 } from 'lucide-react';
import { API_BASE_URL } from '../../lib/api';

interface CompanySelectorProps {
  onSelect: (companyId: number | undefined) => void;
  selectedId?: number;
}

export function CompanySelector({ onSelect, selectedId }: CompanySelectorProps) {
  const { token, user } = useAuthStore();
  const [companies, setCompanies] = useState<any[]>([]);

  useEffect(() => {
    if (user?.is_admin) {
      fetch(`${API_BASE_URL}/companies`, {
        headers: { Authorization: `Bearer ${token}` }
      })
      .then(res => res.json())
      .then(data => setCompanies(Array.isArray(data) ? data : []))
      .catch(err => console.error(err));
    }
  }, [user, token]);

  if (!user?.is_admin) return null;

  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-4 cv-glass-strong border border-cv-border p-4 rounded-xl shadow-xs">
      <div className="flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-lg bg-cv-primary-light text-cv-primary flex items-center justify-center">
          <Building2 size={16} />
        </div>
        <div>
          <span className="text-xs font-semibold text-cv-text-primary uppercase tracking-wider block">Company Filter</span>
          <span className="text-xs text-cv-text-muted">Filter workspace data by client company</span>
        </div>
      </div>
      
      <div className="flex items-center gap-2">
        <select 
          className="bg-cv-surface border border-cv-border hover:border-cv-primary-border rounded-lg px-3 py-1.5 text-sm font-medium text-cv-text-primary outline-none focus:ring-2 focus:ring-cv-primary/20 focus:border-cv-primary transition-all cursor-pointer min-w-[220px]"
          value={selectedId || ''}
          onChange={(e) => onSelect(e.target.value ? Number(e.target.value) : undefined)}
        >
          <option value="">All Companies (Global View)</option>
          {companies.map(c => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        {selectedId && (
          <button
            onClick={() => onSelect(undefined)}
            className="text-xs font-medium text-cv-text-muted hover:text-cv-text-primary px-2 py-1 rounded hover:bg-cv-surface-hover transition-colors"
          >
            Clear
          </button>
        )}
      </div>
    </div>
  );
}
