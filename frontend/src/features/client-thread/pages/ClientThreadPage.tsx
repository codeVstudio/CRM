import { useEffect, useState, useCallback, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Mail,
  Phone,
  FileText,
  Calendar,
  FolderOpen,
  CheckCircle2,
  Receipt,
  CreditCard,
  StickyNote,
  ArrowLeft,
  Plus,
} from 'lucide-react';
import { api } from '@/lib/api';
import { formatRelativeTime } from '@/lib/formatters';
import { useUiStore } from '@/store/ui';
import type { Company } from '@/types/crm';
import { Timeline, type TimelineItem } from '@/components/data';
import { Button, Stepper, useToastStore } from '@/components/ui';
import { ErrorState, LoadingScreen } from '@/components/feedback';
import { cn } from '@/lib/utils';

interface ThreadResponse {
  company: Company;
  timeline: Array<{
    id: string;
    type: TimelineItem['type'];
    title: string;
    description?: string;
    timestamp: string;
    actor?: string;
    meta?: string;
    badge?: string;
  }>;
  deals: Array<{ id: number; stage: string }>;
  projects: Array<{ id: number }>;
}

const iconForType: Record<TimelineItem['type'], React.ReactNode> = {
  email: <Mail size={14} />,
  call: <Phone size={14} />,
  note: <StickyNote size={14} />,
  meeting: <Calendar size={14} />,
  file: <FolderOpen size={14} />,
  proposal: <FileText size={14} />,
  milestone: <CheckCircle2 size={14} />,
  invoice: <Receipt size={14} />,
  payment: <CreditCard size={14} />,
};

export function ClientThreadPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const pushToast = useToastStore((s) => s.push);
  const addRecentItem = useUiStore((s) => s.addRecentItem);

  const companyId = Number(id || '1');
  const [data, setData] = useState<ThreadResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | TimelineItem['type']>('all');
  const [noteType, setNoteType] = useState<'note' | 'call' | 'email' | 'meeting'>('note');
  const [noteText, setNoteText] = useState('');

  const loadThread = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<ThreadResponse>(`/client-thread/${companyId}`);
      setData(res);
      addRecentItem({
        id: String(res.company.id),
        label: `${res.company.name} Thread`,
        path: `/clients/${res.company.id}/thread`,
        kind: 'thread',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load Client Thread');
    } finally {
      setLoading(false);
    }
  }, [companyId, addRecentItem]);

  useEffect(() => {
    void loadThread();
  }, [loadThread]);

  const timelineItems: TimelineItem[] = useMemo(() => {
    const raw = data?.timeline || [];
    return raw
      .filter((t) => filter === 'all' || t.type === filter)
      .map((t) => ({
        ...t,
        timestamp: formatRelativeTime(t.timestamp),
        icon: iconForType[t.type] || <StickyNote size={14} />,
      }));
  }, [data, filter]);

  const handleLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    await api.post('/activities', {
      entity_type: 'company',
      entity_id: companyId,
      company_id: companyId,
      activity_type: noteType,
      subject: `${noteType.charAt(0).toUpperCase() + noteType.slice(1)} logged`,
      body: noteText.trim(),
    });
    setNoteText('');
    pushToast({ title: 'Added to Client Thread', variant: 'success' });
    void loadThread();
  };

  if (loading) return <LoadingScreen message="Loading Client Thread..." />;
  if (error || !data) return <ErrorState description={error || 'Thread unavailable'} onRetry={() => void loadThread()} />;

  const stageIdx = data.projects.length > 0 ? 4 : data.deals.length > 0 ? 2 : 1;

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="icon" onClick={() => navigate(-1)} icon={<ArrowLeft size={16} />} />
          <div>
            <h1 className="text-2xl sm:text-3xl font-editorial font-semibold text-cv-text-primary">
              {data.company.name}
            </h1>
            <p className="text-xs text-cv-text-secondary">
              {data.company.industry || 'Software'} · Unified Client Thread
            </p>
          </div>
        </div>
      </div>

      <div className="cv-glass rounded-2xl p-4">
        <Stepper
          steps={['Lead', 'Project Brief', 'Proposal', 'Project', 'Invoice', 'Retention']}
          currentStep={stageIdx}
        />
      </div>

      <form onSubmit={handleLog} className="cv-card p-4 space-y-3">
        <div className="flex items-center gap-1.5">
          {(['note', 'call', 'email', 'meeting'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setNoteType(t)}
              className={cn(
                'px-3 py-1 rounded-full text-xs font-medium capitalize cursor-pointer',
                noteType === t ? 'bg-cv-btn-primary text-white' : 'bg-cv-surface-subtle text-cv-text-secondary'
              )}
            >
              {t}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder={`Log a ${noteType} to ${data.company.name}'s thread...`}
            className="flex-1 px-3.5 py-2 text-sm rounded-xl border border-cv-border bg-cv-surface-subtle text-cv-text-primary focus:outline-none focus:border-cv-primary"
          />
          <Button type="submit" size="sm" icon={<Plus size={14} />}>
            Log
          </Button>
        </div>
      </form>

      <div className="flex flex-wrap gap-1.5">
        {(['all', 'email', 'call', 'meeting', 'proposal', 'milestone', 'invoice', 'payment', 'file', 'note'] as const).map(
          (f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={cn(
                'px-3 py-1 rounded-full text-xs font-medium capitalize border cursor-pointer',
                filter === f
                  ? 'bg-cv-primary-light text-cv-primary border-cv-primary-border'
                  : 'cv-glass text-cv-text-secondary'
              )}
            >
              {f}
            </button>
          )
        )}
      </div>

      <Timeline items={timelineItems} />
    </div>
  );
}
