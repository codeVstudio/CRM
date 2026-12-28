import { useEffect, useState } from 'react';
import { useAuthStore } from '../store/auth';
import { 
  Building2, 
  Globe, 
  Mail, 
  Phone, 
  User, 
  Save, 
  CheckCircle2, 
  AlertCircle
} from 'lucide-react';
import { Card, CardHeader, CardContent } from '../components/ui/Card';
import { API_BASE_URL } from '../lib/api';

export function CompanyProfile() {
  const { token } = useAuthStore();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isNew, setIsNew] = useState(false);
  
  const [formData, setFormData] = useState({
    name: '',
    website: '',
    industry: '',
    description: '',
    contact_name: '',
    contact_email: '',
    contact_phone: '',
  });

  useEffect(() => {
    fetchCompany();
  }, []);

  const fetchCompany = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/companies/me`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.status === 404) {
        setIsNew(true);
      } else if (res.ok) {
        const data = await res.json();
        setFormData({
          name: data.name || '',
          website: data.website || '',
          industry: data.industry || '',
          description: data.description || '',
          contact_name: data.contact_name || '',
          contact_email: data.contact_email || '',
          contact_phone: data.contact_phone || '',
        });
        setIsNew(false);
      } else {
        throw new Error('Failed to fetch company profile.');
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSaving(true);

    try {
      const url = isNew 
        ? `${API_BASE_URL}/companies/` 
        : `${API_BASE_URL}/companies/me`;
      const method = isNew ? 'POST' : 'PATCH';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(formData)
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.detail || 'Failed to save company profile.');
      }

      setSuccess('Company profile saved successfully!');
      setIsNew(false);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="p-12 text-center text-sm text-cv-text-muted">Loading company profile...</div>;
  }

  return (
    <div className="space-y-6 max-w-4xl pb-10">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-cv-text-primary tracking-tight">Company Workspace Profile</h1>
        <p className="text-sm text-cv-text-muted mt-1">
          Maintain your organization's business details, primary technical contact, and domain settings.
        </p>
      </div>

      {error && (
        <div className="p-4 bg-cv-danger-light border border-rose-200 text-cv-danger rounded-xl text-xs flex items-center gap-2.5">
          <AlertCircle size={16} className="shrink-0 text-cv-danger" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="p-4 bg-cv-success-light border border-emerald-200 text-cv-success rounded-xl text-xs flex items-center gap-2.5">
          <CheckCircle2 size={16} className="shrink-0 text-cv-success" />
          <span>{success}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Organization Info Card */}
        <Card>
          <CardHeader
            title="General Information"
            subtitle="Public organizational identity and industry classification"
            icon={<Building2 size={18} />}
          />
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-cv-text-secondary uppercase tracking-wider mb-1.5">
                  Company Legal Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Acme Corporation"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-cv-surface-subtle border border-cv-border rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-cv-text-secondary uppercase tracking-wider mb-1.5">
                  Industry / Domain
                </label>
                <input
                  type="text"
                  placeholder="e.g. Enterprise SaaS / Healthcare"
                  value={formData.industry}
                  onChange={(e) => setFormData({ ...formData, industry: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-cv-surface-subtle border border-cv-border rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-cv-text-secondary uppercase tracking-wider mb-1.5">
                Official Website URL
              </label>
              <div className="relative">
                <Globe size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-cv-text-muted" />
                <input
                  type="text"
                  placeholder="https://example.com"
                  value={formData.website}
                  onChange={(e) => setFormData({ ...formData, website: e.target.value })}
                  className="w-full pl-10 pr-3.5 py-2.5 bg-cv-surface-subtle border border-cv-border rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-cv-text-secondary uppercase tracking-wider mb-1.5">
                Company Description & Overview
              </label>
              <textarea
                rows={3}
                placeholder="Briefly describe what your organization does..."
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-cv-surface-subtle border border-cv-border rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
            </div>
          </CardContent>
        </Card>

        {/* Primary Contact Person Card */}
        <Card>
          <CardHeader
            title="Primary Contact Liaison"
            subtitle="Main stakeholder responsible for administrative coordination"
            icon={<User size={18} />}
          />
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-cv-text-secondary uppercase tracking-wider mb-1.5">
                  Contact Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. John Doe"
                  value={formData.contact_name}
                  onChange={(e) => setFormData({ ...formData, contact_name: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-cv-surface-subtle border border-cv-border rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-cv-text-secondary uppercase tracking-wider mb-1.5">
                  Contact Email
                </label>
                <div className="relative">
                  <Mail size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-cv-text-muted" />
                  <input
                    type="email"
                    placeholder="john@example.com"
                    value={formData.contact_email}
                    onChange={(e) => setFormData({ ...formData, contact_email: e.target.value })}
                    className="w-full pl-10 pr-3.5 py-2.5 bg-cv-surface-subtle border border-cv-border rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-cv-text-secondary uppercase tracking-wider mb-1.5">
                  Phone Number
                </label>
                <div className="relative">
                  <Phone size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-cv-text-muted" />
                  <input
                    type="tel"
                    placeholder="+1 (555) 000-0000"
                    value={formData.contact_phone}
                    onChange={(e) => setFormData({ ...formData, contact_phone: e.target.value })}
                    className="w-full pl-10 pr-3.5 py-2.5 bg-cv-surface-subtle border border-cv-border rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Submit Action */}
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-6 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl text-xs font-semibold shadow-xs hover:shadow-sm transition-all"
          >
            <Save size={15} />
            <span>{saving ? 'Saving Profile...' : 'Save Company Profile'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
