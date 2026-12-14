import { useEffect, useState } from 'react';
import { useAuthStore } from '../store/auth';
import { CompanySelector } from '../components/ui/CompanySelector';
import { 
  Settings as SettingsIcon, 
  Key, 
  Sliders, 
  Plus, 
  CheckCircle2
} from 'lucide-react';
import { Card, CardHeader, CardContent } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { API_BASE_URL } from '../lib/api';

export function Settings() {
  const { token, user } = useAuthStore();
  const [settings, setSettings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [key, setKey] = useState('');
  const [value, setValue] = useState('');
  const [selectedCompanyId, setSelectedCompanyId] = useState<number | undefined>(user?.company_id);
  const [savedSuccess, setSavedSuccess] = useState(false);

  const activeCompanyId = user?.is_admin ? selectedCompanyId : user?.company_id;

  useEffect(() => {
    if (activeCompanyId) fetchSettings();
    else {
      setSettings([]);
      setLoading(false);
    }
  }, [activeCompanyId]);

  const fetchSettings = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/settings?company_id=${activeCompanyId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setSettings(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const saveSetting = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!key.trim() || !value.trim() || !activeCompanyId) return;
    
    await fetch(`${API_BASE_URL}/settings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ key: key.trim(), value: value.trim(), company_id: activeCompanyId })
    });
    setKey('');
    setValue('');
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
    fetchSettings();
  };

  return (
    <div className="space-y-6 max-w-4xl pb-10">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Platform & Workspace Settings</h1>
        <p className="text-sm text-slate-500 mt-1">
          Configure organization preferences, webhook integrations, and security variables.
        </p>
      </div>

      <CompanySelector selectedId={selectedCompanyId} onSelect={setSelectedCompanyId} />

      {!activeCompanyId && user?.is_admin ? (
        <EmptyState
          title="Select a company workspace"
          description="Choose a client workspace to view and edit their specific configurations."
          icon={<SettingsIcon size={24} />}
        />
      ) : (
        <div className="space-y-6">
          {savedSuccess && (
            <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl text-xs flex items-center gap-2">
              <CheckCircle2 size={16} />
              <span>Configuration variable saved successfully.</span>
            </div>
          )}

          {/* Add New Key-Value Parameter */}
          <Card>
            <CardHeader
              title="Add Configuration Parameter"
              subtitle="Define environment variables, notification webhooks, or custom ERP flags"
              icon={<Key size={18} />}
            />
            <CardContent>
              <form onSubmit={saveSetting} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                      Config Key
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. SLACK_WEBHOOK_URL or BILLING_CYCLE"
                      value={key}
                      onChange={(e) => setKey(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                      Config Value
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. https://hooks.slack.com/... or monthly"
                      value={value}
                      onChange={(e) => setValue(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    />
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-xs transition-colors"
                  >
                    <Plus size={14} />
                    <span>Save Setting</span>
                  </button>
                </div>
              </form>
            </CardContent>
          </Card>

          {/* Existing Config Variables Table */}
          <Card>
            <CardHeader
              title="Active Parameters"
              subtitle="Configured workspace flags for this organization"
              icon={<Sliders size={18} />}
            />
            <CardContent className="p-0">
              {loading ? (
                <div className="p-8 text-center text-xs text-slate-400">Loading settings...</div>
              ) : settings.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400">No custom settings configured yet.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 text-slate-400 font-semibold tracking-wider uppercase text-[10px] bg-slate-50/60">
                        <th className="py-3 px-5">KEY</th>
                        <th className="py-3 px-4">VALUE</th>
                        <th className="py-3 px-4 text-right">LAST UPDATED</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-600">
                      {settings.map((s) => (
                        <tr key={s.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3 px-5 font-mono font-semibold text-slate-800">
                            {s.key}
                          </td>
                          <td className="py-3 px-4 font-mono text-slate-500 truncate max-w-xs">
                            {s.value}
                          </td>
                          <td className="py-3 px-4 text-right text-slate-400">
                            {new Date(s.updated_at || s.created_at).toLocaleDateString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
