import { useEffect, useState } from 'react';
import { useAuthStore } from '../store/auth';
import { Link } from 'react-router-dom';
import { 
  Users, 
  Sparkles, 
  ArrowRight,
  Zap,
  Globe
} from 'lucide-react';
import { Card, CardHeader, CardContent } from '../components/ui/Card';
import { API_BASE_URL } from '../lib/api';

export function AcquisitionDashboard() {
  const { token, user } = useAuthStore();
  const [config, setConfig] = useState<any>(null);

  useEffect(() => {
    fetch(`${API_BASE_URL}/acquisition/config`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(r => r.json())
      .then(data => setConfig(data))
      .catch(() => {});
  }, [token]);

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
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Client Acquisition & Intelligence</h1>
        <p className="text-sm text-slate-500 mt-1">
          Automated prospecting engine, market intelligence gathering, and executive outreach CRM.
        </p>
      </div>

      {/* Navigation Hub Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Link 
          to="/acquisition/leads" 
          className="bg-white border border-slate-200/90 hover:border-blue-400 hover:shadow-md transition-all p-6 rounded-2xl flex flex-col justify-between group"
        >
          <div>
            <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mb-4 group-hover:scale-105 transition-transform shadow-2xs">
              <Users size={24} />
            </div>
            <h2 className="text-lg font-bold text-slate-900 group-hover:text-blue-600 transition-colors leading-tight">
              Prospect CRM Pipeline
            </h2>
            <p className="text-xs text-slate-500 mt-2 leading-relaxed">
              Track qualification stages, technical opportunity discovery, proposal generation, and client onboarding.
            </p>
          </div>
          <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-blue-600">
            <span>Open Pipeline</span>
            <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
          </div>
        </Link>

        <Link 
          to="/acquisition/leads" 
          className="bg-white border border-slate-200/90 hover:border-purple-400 hover:shadow-md transition-all p-6 rounded-2xl flex flex-col justify-between group"
        >
          <div>
            <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center mb-4 group-hover:scale-105 transition-transform shadow-2xs">
              <Sparkles size={24} />
            </div>
            <h2 className="text-lg font-bold text-slate-900 group-hover:text-purple-600 transition-colors leading-tight">
              Autonomous AI Research
            </h2>
            <p className="text-xs text-slate-500 mt-2 leading-relaxed">
              Scan target industries for software modernization signals, technical debt, and high-value contract opportunities.
            </p>
          </div>
          <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-purple-600">
            <span>Explore Signals</span>
            <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
          </div>
        </Link>
      </div>

      {/* Integration Providers Status Card */}
      {config && (
        <Card>
          <CardHeader
            title="Acquisition Engine Integrations"
            subtitle="API connection status for automated intelligence and research"
            icon={<Zap size={18} />}
          />
          <CardContent className="space-y-3">
            {/* Discovery API */}
            <div className="flex items-center justify-between p-3.5 bg-slate-50/70 rounded-xl border border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-white border border-slate-200/80 flex items-center justify-center text-slate-600">
                  <Globe size={16} />
                </div>
                <div>
                  <span className="text-xs font-semibold text-slate-900 block">Google Search Discovery API</span>
                  <span className="text-[11px] text-slate-400">External prospect discovery queries</span>
                </div>
              </div>
              <span className={`px-2.5 py-1 text-xs font-semibold rounded-full border ${
                config.discovery_api_configured 
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200' 
                  : 'bg-amber-50 text-amber-700 border-amber-200'
              }`}>
                {config.discovery_api_configured ? 'Active & Connected' : 'Mock Mode (Dev)'}
              </span>
            </div>

            {/* AI Research API */}
            <div className="flex items-center justify-between p-3.5 bg-slate-50/70 rounded-xl border border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-white border border-slate-200/80 flex items-center justify-center text-slate-600">
                  <Sparkles size={16} />
                </div>
                <div>
                  <span className="text-xs font-semibold text-slate-900 block">AI Synthesis & Opportunity Detection</span>
                  <span className="text-[11px] text-slate-400">Deep website and tech stack analysis</span>
                </div>
              </div>
              <span className={`px-2.5 py-1 text-xs font-semibold rounded-full border ${
                config.ai_api_configured 
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200' 
                  : 'bg-amber-50 text-amber-700 border-amber-200'
              }`}>
                {config.ai_api_configured ? 'Active & Connected' : 'Mock Mode (Dev)'}
              </span>
            </div>

            {/* Email Outreach API */}
            <div className="flex items-center justify-between p-3.5 bg-slate-50/70 rounded-xl border border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-white border border-slate-200/80 flex items-center justify-center text-slate-600">
                  <Zap size={16} />
                </div>
                <div>
                  <span className="text-xs font-semibold text-slate-900 block">Executive Outreach Delivery (Resend API)</span>
                  <span className="text-[11px] text-slate-400">Automated bespoke email deliverability</span>
                </div>
              </div>
              <span className={`px-2.5 py-1 text-xs font-semibold rounded-full border ${
                config.email_api_configured 
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200' 
                  : 'bg-amber-50 text-amber-700 border-amber-200'
              }`}>
                {config.email_api_configured ? 'Active & Connected' : 'Mock Mode (Dev)'}
              </span>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
