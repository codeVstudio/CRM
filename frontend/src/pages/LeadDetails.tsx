import { useEffect, useState } from 'react';
import { useAuthStore } from '../store/auth';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, 
  Globe, 
  Sparkles, 
  Send, 
  ExternalLink,
  Zap,
  Mail
} from 'lucide-react';
import { Badge } from '../components/ui/Badge';
import { Card, CardHeader, CardContent } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { API_BASE_URL } from '../lib/api';

export function LeadDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { token, user } = useAuthStore();
  
  const [lead, setLead] = useState<any>(null);
  const [research, setResearch] = useState<any[]>([]);
  const [opps, setOpps] = useState<any[]>([]);
  const [drafts, setDrafts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [researching, setResearching] = useState(false);

  useEffect(() => {
    fetchData();
  }, [id]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const headers = { Authorization: `Bearer ${token}` };
      const [lRes, rRes, oRes, dRes] = await Promise.all([
        fetch(`${API_BASE_URL}/acquisition/leads/${id}`, { headers }),
        fetch(`${API_BASE_URL}/acquisition/research/${id}`, { headers }),
        fetch(`${API_BASE_URL}/acquisition/opportunities/${id}`, { headers }),
        fetch(`${API_BASE_URL}/acquisition/outreach/${id}`, { headers })
      ]);
      if (lRes.ok) setLead(await lRes.json());
      if (rRes.ok) setResearch(await rRes.json());
      if (oRes.ok) setOpps(await oRes.json());
      if (dRes.ok) setDrafts(await dRes.json());
    } finally {
      setLoading(false);
    }
  };

  const runResearch = async () => {
    setResearching(true);
    try {
      await fetch(`${API_BASE_URL}/acquisition/research/run?lead_id=${id}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
      await fetchData();
    } finally {
      setResearching(false);
    }
  };
  
  const approveOutreach = async (draftId: number) => {
    await fetch(`${API_BASE_URL}/acquisition/outreach/${draftId}/approve`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}` }
    });
    fetchData();
  };

  const sendOutreach = async (draftId: number) => {
    await fetch(`${API_BASE_URL}/acquisition/outreach/${draftId}/send`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    });
    fetchData();
  };

  if (!user?.is_admin) {
    return (
      <div className="p-12 text-center text-sm text-cv-text-muted">
        Access Denied. Administrator privileges required.
      </div>
    );
  }

  if (loading) {
    return <div className="p-12 text-center text-sm text-cv-text-muted">Loading intelligence dossier...</div>;
  }

  if (!lead) {
    return (
      <EmptyState
        title="Prospect not found"
        description="The requested lead profile does not exist in the database."
        actionText="Back to Pipeline"
        onAction={() => navigate('/acquisition/leads')}
      />
    );
  }

  return (
    <div className="space-y-6 pb-10">
      {/* Back button */}
      <button 
        onClick={() => navigate('/acquisition/leads')}
        className="inline-flex items-center gap-2 text-xs font-semibold text-cv-text-muted hover:text-cv-text-primary transition-colors"
      >
        <ArrowLeft size={14} />
        <span>Back to Prospect Pipeline</span>
      </button>

      {/* Overview Card */}
      <div className="bg-cv-surface-solid border border-cv-border/90 rounded-2xl p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <h1 className="text-2xl font-bold text-cv-text-primary tracking-tight">
              {lead.business_name}
            </h1>
            <Badge variant="primary">
              {lead.acquisition_stage ? lead.acquisition_stage.toUpperCase() : 'DISCOVERED'}
            </Badge>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-cv-text-muted mt-2">
            <span>Industry: <strong className="text-cv-text-secondary">{lead.industry || 'General'}</strong></span>
            {lead.website_url && (
              <a 
                href={lead.website_url} 
                target="_blank" 
                rel="noreferrer"
                className="text-cv-primary hover:underline inline-flex items-center gap-1"
              >
                <Globe size={13} />
                <span>{lead.website_url}</span>
                <ExternalLink size={10} />
              </a>
            )}
          </div>
        </div>

        <button
          onClick={runResearch}
          disabled={researching}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white rounded-xl text-xs font-semibold shadow-xs transition-colors shrink-0"
        >
          <Sparkles size={15} />
          <span>{researching ? 'Running AI Synthesis...' : 'Trigger AI Research'}</span>
        </button>
      </div>

      {/* Grid: Research Signals & Detected Opportunities */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Research Signals */}
        <Card>
          <CardHeader
            title="Intelligence Signals & Architecture"
            subtitle="Signals gathered from external discovery"
            icon={<Globe size={18} />}
          />
          <CardContent className="space-y-3">
            {research.length === 0 ? (
              <div className="p-8 text-center text-xs text-cv-text-muted">
                No research records logged. Click "Trigger AI Research" to gather signals.
              </div>
            ) : (
              research.map((r) => (
                <div key={r.id} className="p-3.5 bg-cv-surface-subtle rounded-xl border border-cv-border-subtle text-xs">
                  <span className="font-semibold text-cv-text-primary block mb-1">Observation:</span>
                  <p className="text-cv-text-secondary leading-relaxed">{r.summary || r.content}</p>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Commercial Opportunities */}
        <Card>
          <CardHeader
            title="Detected Modernization Opportunities"
            subtitle="Identified engineering gaps & high-value deliverables"
            icon={<Zap size={18} />}
          />
          <CardContent className="space-y-3">
            {opps.length === 0 ? (
              <div className="p-8 text-center text-xs text-cv-text-muted">
                No opportunities identified yet. Run synthesis to scan tech stack.
              </div>
            ) : (
              opps.map((o) => (
                <div key={o.id} className="p-3.5 bg-purple-50/50 rounded-xl border border-purple-100 text-xs">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-bold text-purple-900">{o.title}</span>
                    <span className="text-[10px] font-semibold text-purple-700 bg-purple-100/80 px-2 py-0.5 rounded-full">
                      High Impact
                    </span>
                  </div>
                  <p className="text-purple-800/80 mt-1">{o.description}</p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Outreach Section */}
      <Card>
        <CardHeader
          title="Outreach Proposals & Executive Drafts"
          subtitle="Bespoke proposals ready for executive review and delivery"
          icon={<Mail size={18} />}
        />
        <CardContent className="space-y-4">
          {drafts.length === 0 ? (
            <div className="p-8 text-center text-xs text-cv-text-muted">
              No outreach messages drafted yet. AI synthesis will automatically propose tailored copy.
            </div>
          ) : (
            drafts.map((d) => (
              <div key={d.id} className="p-4 bg-cv-surface-subtle rounded-xl border border-cv-border space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-cv-text-primary text-xs">Subject: {d.subject || 'Engineering Modernization Proposal'}</span>
                  <Badge variant={d.status === 'sent' ? 'success' : d.status === 'approved' ? 'primary' : 'warning'}>
                    {d.status ? d.status.toUpperCase() : 'DRAFT'}
                  </Badge>
                </div>
                <div className="text-xs text-cv-text-secondary bg-cv-surface-solid p-3 rounded-lg border border-cv-border/60 leading-relaxed font-mono">
                  {d.body}
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  {d.status !== 'approved' && d.status !== 'sent' && (
                    <button
                      onClick={() => approveOutreach(d.id)}
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold"
                    >
                      Approve Copy
                    </button>
                  )}
                  {d.status === 'approved' && (
                    <button
                      onClick={() => sendOutreach(d.id)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs"
                    >
                      <Send size={13} />
                      <span>Send to Stakeholder</span>
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
