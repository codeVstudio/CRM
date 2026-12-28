import { useState, useMemo } from 'react';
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
  Sparkles,
} from 'lucide-react';
import { Timeline, type TimelineItem } from '../components/ui/Timeline';
import { DealHealthRing, computeDealHealth } from '../components/ui/DealHealthRing';
import { Drawer } from '../components/ui/Drawer';
import { useToastStore } from '../components/ui/Toast';
import { cn } from '../lib/utils';

const lifecycleStages = [
  'Lead',
  'Project Brief',
  'Proposal',
  'Project',
  'Invoice',
  'Retention',
] as const;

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

const initialThreadItems: TimelineItem[] = [
  {
    id: 't-1',
    type: 'payment',
    title: 'Payment Received — ₹2,50,000',
    description: 'Milestone 1 (Architecture & Design System) settled via NEFT.',
    timestamp: 'Today, 11:20 AM',
    actor: 'Finance Bot',
    meta: 'INV-2026-041',
    badge: 'Paid',
    icon: iconForType.payment,
  },
  {
    id: 't-2',
    type: 'invoice',
    title: 'Invoice INV-2026-041 Issued',
    description: '50% upfront milestone invoice sent to billing@acmecorp.in.',
    timestamp: 'Yesterday, 4:15 PM',
    actor: 'Aarav Mehta',
    meta: '₹2,50,000 · Due in 7 days',
    icon: iconForType.invoice,
  },
  {
    id: 't-3',
    type: 'milestone',
    title: 'Milestone Approved: UI/UX & Component Library',
    description: 'Client signed off on Figma tokens and interactive prototype.',
    timestamp: '2 days ago',
    actor: 'Priya Nair',
    badge: 'Approved',
    icon: iconForType.milestone,
  },
  {
    id: 't-4',
    type: 'proposal',
    title: 'Proposal v2 Accepted & E-Signed',
    description: 'Full-stack SaaS portal build (React + FastAPI) — 12-week sprint.',
    timestamp: '5 days ago',
    actor: 'Rohan Kapoor (Client)',
    meta: '₹5,00,000 total',
    badge: 'Signed',
    icon: iconForType.proposal,
  },
  {
    id: 't-5',
    type: 'meeting',
    title: 'Discovery & Architecture Call',
    description: 'Reviewed SSO requirements, RBAC roles, and deployment timeline.',
    timestamp: '1 week ago',
    actor: 'Aarav Mehta',
    icon: iconForType.meeting,
  },
  {
    id: 't-6',
    type: 'email',
    title: 'Inbound Lead: Website Contact Form',
    description: 'Requested quote for custom client portal & billing automation.',
    timestamp: '2 weeks ago',
    actor: 'Rohan Kapoor',
    meta: 'UTM: google / cpc',
    icon: iconForType.email,
  },
];

export function ClientThread() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const pushToast = useToastStore((s) => s.push);

  const [items, setItems] = useState<TimelineItem[]>(initialThreadItems);
  const [filter, setFilter] = useState<'all' | TimelineItem['type']>('all');
  const [noteText, setNoteText] = useState('');
  const [noteType, setNoteType] = useState<'note' | 'call' | 'email' | 'meeting'>('note');
  const [selectedItem, setSelectedItem] = useState<TimelineItem | null>(null);

  const health = useMemo(
    () =>
      computeDealHealth({
        activityRecencyDays: 1,
        stageAgeDays: 5,
        valueScore: 22,
        responseTimeHours: 4,
      }),
    []
  );

  const filteredItems = useMemo(
    () => (filter === 'all' ? items : items.filter((i) => i.type === filter)),
    [items, filter]
  );

  const handleAddEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    const newItem: TimelineItem = {
      id: `t-${Date.now()}`,
      type: noteType,
      title: `${noteType.charAt(0).toUpperCase() + noteType.slice(1)} logged`,
      description: noteText.trim(),
      timestamp: 'Just now',
      actor: 'You',
      icon: iconForType[noteType],
    };
    setItems((prev) => [newItem, ...prev]);
    setNoteText('');
    pushToast({ title: 'Activity added to Client Thread', variant: 'success' });
  };

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="p-2 rounded-lg border border-cv-border bg-cv-surface hover:bg-cv-surface-hover text-cv-text-secondary transition-colors"
            aria-label="Go back"
          >
            <ArrowLeft size={16} />
          </button>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl font-bold tracking-tight text-cv-text-primary">
                Acme Corp India
              </h1>
              <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-cv-primary-light text-cv-primary border border-cv-primary-border">
                Client #{id || '1'}
              </span>
            </div>
            <p className="text-xs text-cv-text-muted mt-0.5">
              Unified Client Thread · Lead → Brief → Proposal → Project → Invoice → Retention
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <DealHealthRing score={health.score} showLabel size={40} />
          <button
            type="button"
            onClick={() => setSelectedItem(items[0] || null)}
            className="px-3.5 py-2 text-xs font-medium rounded-lg bg-cv-btn-primary text-white hover:bg-cv-primary-hover transition-colors"
          >
            Inspect Latest
          </button>
        </div>
      </div>

      {/* Lifecycle Progress Strip */}
      <div className="cv-card p-4">
        <div className="flex items-center justify-between gap-2 overflow-x-auto">
          {lifecycleStages.map((stage, idx) => {
            const active = idx <= 4; // Up to Invoice
            return (
              <div key={stage} className="flex items-center gap-2 shrink-0">
                <div
                  className={cn(
                    'flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors',
                    active
                      ? 'bg-cv-primary-light text-cv-primary border-cv-primary-border'
                      : 'bg-cv-surface-subtle text-cv-text-muted border-cv-border'
                  )}
                >
                  <span className="font-mono text-[10px]">{idx + 1}</span>
                  <span>{stage}</span>
                </div>
                {idx < lifecycleStages.length - 1 && (
                  <span className="h-px w-6 bg-cv-border hidden sm:block" />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Quick Log Form */}
      <form onSubmit={handleAddEntry} className="cv-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {(['note', 'call', 'email', 'meeting'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setNoteType(t)}
                className={cn(
                  'px-2.5 py-1 rounded-md text-xs font-medium capitalize transition-colors',
                  noteType === t
                    ? 'bg-cv-btn-primary text-white'
                    : 'bg-cv-surface-subtle text-cv-text-secondary hover:bg-cv-surface-hover'
                )}
              >
                {t}
              </button>
            ))}
          </div>
          <span className="inline-flex items-center gap-1 text-xs text-cv-text-muted">
            <Sparkles size={13} className="text-cv-primary" />
            Next best action: Schedule Milestone 2 kickoff
          </span>
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder={`Log a ${noteType} to this client's thread...`}
            className="flex-1 px-3 py-2 text-sm rounded-lg border border-cv-border bg-cv-surface-subtle text-cv-text-primary placeholder:text-cv-text-muted focus:outline-none focus:border-cv-primary"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg bg-cv-btn-primary text-white hover:bg-cv-primary-hover transition-colors"
          >
            <Plus size={15} />
            Log
          </button>
        </div>
      </form>

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        {(['all', 'email', 'call', 'meeting', 'proposal', 'milestone', 'invoice', 'payment', 'note'] as const).map(
          (f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={cn(
                'px-3 py-1 rounded-full text-xs font-medium capitalize border transition-colors',
                filter === f
                  ? 'bg-cv-primary-light text-cv-primary border-cv-primary-border'
                  : 'bg-cv-surface text-cv-text-secondary border-cv-border hover:bg-cv-surface-hover'
              )}
            >
              {f}
            </button>
          )
        )}
      </div>

      {/* Vertical Timeline */}
      <Timeline items={filteredItems} />

      {/* Right-side Inspector Drawer */}
      <Drawer
        open={Boolean(selectedItem)}
        onClose={() => setSelectedItem(null)}
        title={selectedItem?.title}
        subtitle={selectedItem?.timestamp}
      >
        {selectedItem && (
          <div className="space-y-4 text-sm">
            <div className="p-3 rounded-lg bg-cv-surface-subtle border border-cv-border">
              <p className="text-xs uppercase tracking-wider text-cv-text-muted mb-1">
                Summary
              </p>
              <p className="text-cv-text-primary leading-relaxed">
                {selectedItem.description || 'No additional details.'}
              </p>
            </div>
            {selectedItem.actor && (
              <div className="flex justify-between py-2 border-b border-cv-border">
                <span className="text-cv-text-muted">Actor</span>
                <span className="font-medium text-cv-text-primary">{selectedItem.actor}</span>
              </div>
            )}
            {selectedItem.meta && (
              <div className="flex justify-between py-2 border-b border-cv-border">
                <span className="text-cv-text-muted">Reference</span>
                <span className="font-mono text-cv-text-primary">{selectedItem.meta}</span>
              </div>
            )}
          </div>
        )}
      </Drawer>
    </div>
  );
}
